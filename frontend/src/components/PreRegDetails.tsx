import { useState } from "react";
import { Modal, PrimaryButton, SecondaryButton, Badge } from "./ui";
import LastDonationField, { lastDonationProblem, type LastDonationValue } from "./LastDonationField";
import { api, errorMessage, type ApiPreReg } from "../lib/api";
import { useData } from "../context/DataContext";

// How the "last blood donation" answer is shown in lists and details.
export function lastDonationText(p: Pick<ApiPreReg, "lastDonationDate" | "firstTimeDonor">): string {
  if (p.firstTimeDonor) return "First-time donor";
  if (p.lastDonationDate) return p.lastDonationDate;
  return "Not provided";
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10px] text-[#9CA3AF] font-semibold uppercase tracking-wide">{label}</div>
      <div className="text-sm text-[#1C1C2E] mt-0.5 break-words">{children}</div>
    </div>
  );
}

// Registration details of one pre-registered person, including their last blood
// donation, which staff can fill in or correct here.
export default function PreRegDetails({
  preReg, open, onClose, onChanged,
}: {
  preReg: ApiPreReg;
  open: boolean;
  onClose: () => void;
  onChanged: () => void | Promise<void>;
}) {
  const { showToast } = useData();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState<LastDonationValue>({ lastDonationDate: "", firstTimeDonor: false });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const startEdit = () => {
    setValue({ lastDonationDate: preReg.lastDonationDate ?? "", firstTimeDonor: preReg.firstTimeDonor === true });
    setError("");
    setEditing(true);
  };

  const save = async () => {
    const problem = lastDonationProblem(value, false, preReg.dob);
    if (problem) return setError(problem);
    setSaving(true);
    setError("");
    try {
      await api(`/pre-registrations/${preReg.id}`, {
        method: "PATCH",
        // "first time = false" with no date clears the answer.
        body: value.firstTimeDonor
          ? { firstTimeDonor: true }
          : value.lastDonationDate
          ? { lastDonationDate: value.lastDonationDate }
          : { firstTimeDonor: false },
      });
      setEditing(false);
      await onChanged();
      showToast(`Last donation updated for "${preReg.name}".`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const close = () => { setEditing(false); onClose(); };

  return (
    <Modal open={open} onClose={close} title={`Registration — ${preReg.name}`} size="md">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono text-[#6B7280]">{preReg.id}</span>
          <Badge status={preReg.attendance} />
          {preReg.outcome !== "—" && <Badge status={preReg.outcome} />}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Row label="Event">{preReg.eventName}</Row>
          <Row label="Registered on">{preReg.date}</Row>
          <Row label="Date of birth">{preReg.dob ?? "—"}</Row>
          <Row label="Sex">{preReg.sex ?? "—"}</Row>
          <Row label="Blood type">{preReg.bloodType ?? "Unknown"}</Row>
          <Row label="Contact">{preReg.contact}</Row>
          <Row label="Email">{preReg.email || "—"}</Row>
          <Row label="Address">{preReg.address || "—"}</Row>
        </div>

        <div className="border-t border-[#E8E5E2] pt-4">
          {!editing ? (
            <div className="flex items-start justify-between gap-3">
              <Row label="Last blood donation">
                <span data-testid="last-donation-text">{lastDonationText(preReg)}</span>
              </Row>
              <button onClick={startEdit} className="text-xs font-medium text-[#7C2D3E] hover:underline cursor-pointer whitespace-nowrap">Edit</button>
            </div>
          ) : (
            <div className="space-y-3">
              {error && <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3 py-2">{error}</div>}
              <LastDonationField
                idPrefix={`edit-${preReg.id}`}
                label="When was the last blood donation?"
                required={false}
                value={value}
                onChange={setValue}
                hint="Leave the date empty and the box unticked to clear the answer."
              />
              <div className="flex items-center gap-3">
                <PrimaryButton onClick={() => void save()} disabled={saving}>{saving ? "Saving..." : "Save"}</PrimaryButton>
                <SecondaryButton onClick={() => setEditing(false)}>Cancel</SecondaryButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
