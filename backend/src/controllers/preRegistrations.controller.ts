import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../lib/errors";
import { asyncHandler } from "../lib/asyncHandler";
import { logAudit } from "../lib/audit";
import { fromDbDate } from "../lib/dates";
import { nextId } from "../lib/ids";
import { checkLastDonation, emptyToUndefined, lastDonationFields } from "../lib/validators";
import { toDbDate } from "../lib/dates";
import { findMatchingDonor, serializeDonor, statsForDonors } from "./donors.controller";
import { dedupeKey } from "../lib/donorMatch";
import {
  ATTENDANCE_LABEL, BLOOD_TYPE_LABEL, OUTCOME_LABEL, SEX_LABEL,
  attendanceInput, bloodTypeInput, outcomeInput,
} from "../lib/labels";

const listQuerySchema = z.object({
  eventId: z.string().trim().optional(),
  attendance: attendanceInput.optional(),
  search: z.string().trim().optional(),
  // "true": only people who are not yet linked to a donor record (used by Donors > Add Donor)
  unregistered: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(500).default(200),
});

const updateSchema = z
  .object({
    attendance: attendanceInput.optional(),
    outcome: outcomeInput.optional(),
    // Staff can fill in or correct "When was your last blood donation?"
    // (firstTimeDonor: false with no date clears the answer).
    ...lastDonationFields,
  })
  .superRefine((d, ctx) => {
    if (d.attendance === undefined && d.outcome === undefined && d.lastDonationDate === undefined && d.firstTimeDonor === undefined) {
      ctx.addIssue({ code: "custom", message: "Send an attendance, outcome or last donation to update." });
    }
    checkLastDonation(d, ctx, false);
  });

const withRelations = {
  event: { select: { name: true } },
  donation: { select: { id: true } },
} satisfies Prisma.PreRegistrationInclude;

type PreRegWithRelations = Prisma.PreRegistrationGetPayload<{ include: typeof withRelations }>;

function serialize(p: PreRegWithRelations) {
  return {
    id: p.id,
    eventId: p.eventId,
    eventName: p.event.name,
    name: p.name,
    dob: p.dob ? fromDbDate(p.dob) : null,
    sex: p.sex ? SEX_LABEL[p.sex] : null,
    contact: p.contact,
    email: p.email,
    address: p.address,
    bloodType: p.bloodType ? BLOOD_TYPE_LABEL[p.bloodType] : null,
    lastDonationDate: p.lastDonationDate ? fromDbDate(p.lastDonationDate) : null,
    firstTimeDonor: p.firstTimeDonor,
    registeredAt: p.registeredAt,
    date: p.registeredAt.toISOString().slice(0, 10),
    attendance: ATTENDANCE_LABEL[p.attendance],
    outcome: OUTCOME_LABEL[p.outcome],
    donorId: p.donorId,
    donationId: p.donation?.id ?? null,
    verifiedAt: p.verifiedAt,
  };
}

export const listPreRegistrations = asyncHandler(async (req, res) => {
  const { eventId, attendance, search, unregistered, page, pageSize } = listQuerySchema.parse(req.query);

  const where: Prisma.PreRegistrationWhereInput = {
    ...(eventId ? { eventId } : {}),
    ...(attendance ? { attendance } : {}),
    ...(unregistered === "true" ? { donorId: null } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { contact: { contains: search, mode: "insensitive" } },
            { id: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.preRegistration.findMany({
      where,
      include: withRelations,
      orderBy: { registeredAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.preRegistration.count({ where }),
  ]);

  res.json({ items: rows.map(serialize), total, page, pageSize });
});

// Staff confirm who actually showed up, and what happened with their donation.
// They can also fill in or correct the "last blood donation" answer.
// The event's Pre-registered / Arrived counts are counted from these rows, so they
// follow this status automatically: Pre-registered -> Arrived moves one person from
// the first count to the second, and saving the same status again changes nothing.
export const updatePreRegistration = asyncHandler(async (req, res) => {
  const actor = req.user!;
  const data = updateSchema.parse(req.body);

  const existing = await prisma.preRegistration.findUnique({
    where: { id: String(req.params.id) },
    include: withRelations,
  });
  if (!existing) throw new AppError(404, "Pre-registration not found.");

  const touchesStatus = data.attendance !== undefined || data.outcome !== undefined;
  if (touchesStatus && existing.donation) {
    throw new AppError(409, "This person already has a donation record, so their status can no longer be changed here.");
  }

  if (data.outcome === "DONATED") {
    throw new AppError(400, "Donated is set automatically when the donation is recorded. Use Record Donation instead.");
  }

  const attendance = data.attendance ?? existing.attendance;
  let outcome = data.outcome ?? existing.outcome;

  // A donation outcome only makes sense for someone who actually arrived.
  if (attendance !== "ARRIVED") {
    if (data.outcome !== undefined && data.outcome !== "NONE") {
      throw new AppError(400, "Only people marked as Arrived can have a donation outcome.");
    }
    // Someone who has not arrived has no outcome (a donated record can only be here if it has no donation).
    outcome = "NONE";
  }

  // Last blood donation: a date, first time, or (first time = false, no date) to clear the answer.
  const lastDonationChange = data.lastDonationDate !== undefined || data.firstTimeDonor !== undefined;
  let lastDonation: { lastDonationDate: Date | null; firstTimeDonor: boolean | null } | null = null;
  if (lastDonationChange) {
    if (data.firstTimeDonor === true) lastDonation = { lastDonationDate: null, firstTimeDonor: true };
    else if (data.lastDonationDate) {
      if (existing.dob && data.lastDonationDate < fromDbDate(existing.dob)) {
        throw new AppError(400, "lastDonationDate: The last donation date cannot be before the date of birth.");
      }
      lastDonation = { lastDonationDate: toDbDate(data.lastDonationDate), firstTimeDonor: false };
    } else lastDonation = { lastDonationDate: null, firstTimeDonor: null };
  }

  const attendanceChanged = attendance !== existing.attendance;
  const statusChanged = attendanceChanged || outcome !== existing.outcome;
  const lastDonationChanged =
    lastDonation !== null &&
    (lastDonation.firstTimeDonor !== existing.firstTimeDonor ||
      (lastDonation.lastDonationDate?.getTime() ?? null) !== (existing.lastDonationDate?.getTime() ?? null));

  // Nothing would change (for example "Arrived" saved again): do not write or log anything.
  if (!statusChanged && !lastDonationChanged) {
    return res.json({ preRegistration: serialize(existing) });
  }

  const confirmed = attendance !== "PRE_REGISTERED";

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.preRegistration.update({
      where: { id: existing.id },
      data: {
        ...(statusChanged ? { attendance, outcome } : {}),
        // Record who confirmed attendance, and when.
        ...(attendanceChanged
          ? confirmed
            ? { verifiedAt: new Date(), verifiedById: actor.id }
            : { verifiedAt: null, verifiedById: null }
          : {}),
        ...(lastDonationChanged && lastDonation ? lastDonation : {}),
      },
      include: withRelations,
    });
    if (statusChanged) {
      await logAudit(tx, {
        userId: actor.id,
        userName: actor.name,
        userRole: actor.role,
        action: "Attendance Updated",
        details: `${existing.id}: ${ATTENDANCE_LABEL[existing.attendance]} → ${ATTENDANCE_LABEL[attendance]}, outcome ${OUTCOME_LABEL[outcome]}`,
        ipAddress: req.ip,
      });
    }
    if (lastDonationChanged) {
      await logAudit(tx, {
        userId: actor.id,
        userName: actor.name,
        userRole: actor.role,
        action: "Pre-Registration Updated",
        details: `${existing.id}: last blood donation answer updated`,
        ipAddress: req.ip,
      });
    }
    return row;
  });

  res.json({ preRegistration: serialize(updated) });
});

// ───────────── register an arrived person as a donor ─────────────

const registerDonorSchema = z.object({
  // Only needed when the person did not know their blood type when signing up.
  bloodType: z.preprocess(emptyToUndefined, bloodTypeInput.optional()),
  // Set by Donors > Add Donor > "From a pre-registration": register before the person has arrived.
  allowNotArrived: z.boolean().optional(),
});

// "Donor is registered/verified": turns an arrived pre-registrant into a donor
// record (or links them to the donor record they already have), so the
// donation can be recorded against it. Medical Staff only.
export const registerDonorFromPreReg = asyncHandler(async (req, res) => {
  const actor = req.user!;
  const { bloodType: bloodTypeOverride, allowNotArrived } = registerDonorSchema.parse(req.body ?? {});

  const preReg = await prisma.preRegistration.findUnique({
    where: { id: String(req.params.id) },
    include: withRelations,
  });
  if (!preReg) throw new AppError(404, "Pre-registration not found.");

  // Already done: hand back the existing donor.
  if (preReg.donorId) {
    const existing = await prisma.donor.findUnique({ where: { id: preReg.donorId } });
    if (existing) {
      const stats = await statsForDonors([existing.id]);
      return res.json({ donor: serializeDonor(existing, stats.get(existing.id)!), created: false });
    }
  }

  if (preReg.attendance !== "ARRIVED" && !allowNotArrived) {
    throw new AppError(409, "Mark this person as Arrived before registering them as a donor.");
  }
  if (!preReg.dob || !preReg.sex) {
    throw new AppError(400, "This pre-registration has no birth date or sex. Register the donor manually from the Donors page.");
  }
  const bloodType = bloodTypeOverride ?? preReg.bloodType;
  if (!bloodType) {
    throw new AppError(400, "Blood type is required to register a donor. Send bloodType (for example \"A+\").");
  }

  const dobText = fromDbDate(preReg.dob);
  const match = await findMatchingDonor(preReg.name, dobText);

  const result = await prisma.$transaction(async (tx) => {
    let donor = match;
    let created = false;
    if (!donor) {
      const id = await nextId(tx, "donor", "DNR-", 5);
      donor = await tx.donor.create({
        data: {
          id,
          name: preReg.name,
          dob: preReg.dob!,
          sex: preReg.sex!,
          bloodType,
          contact: preReg.contact,
          email: preReg.email,
          address: preReg.address,
          ...(preReg.addressDetails ? { addressDetails: preReg.addressDetails as Prisma.InputJsonValue } : {}),
          dedupeKey: dedupeKey(preReg.name, dobText),
        },
      });
      created = true;
    }
    await tx.preRegistration.update({ where: { id: preReg.id }, data: { donorId: donor.id } });
    await logAudit(tx, {
      userId: actor.id,
      userName: actor.name,
      userRole: actor.role,
      action: "Donor Registered",
      details: created
        ? `Registered donor ${donor.id} from pre-registration ${preReg.id}`
        : `Linked pre-registration ${preReg.id} to existing donor ${donor.id}`,
      ipAddress: req.ip,
    });
    return { donor, created };
  });

  const stats = await statsForDonors([result.donor.id]);
  res.status(result.created ? 201 : 200).json({ donor: serializeDonor(result.donor, stats.get(result.donor.id)!), created: result.created });
});
