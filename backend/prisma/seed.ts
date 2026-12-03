import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

// The only built-in account. Everyone else is created from the Users page
// by an Admin, who can create Admins and Medical Staff.
const ADMIN_USER = {
  id: "USR-001",
  name: "Administrator",
  username: "superadmin", // kept so an existing database does not get a second admin
  email: "superadmin@cvrbc.doh.gov.ph",
  password: "admin123",
} as const;

async function main() {
  const passwordHash = await bcrypt.hash(ADMIN_USER.password, 10);

  // upsert = safe to run the seed more than once. Re-running will NOT reset
  // the password of an account that already exists.
  await prisma.user.upsert({
    where: { username: ADMIN_USER.username },
    update: {},
    create: {
      id: ADMIN_USER.id,
      name: ADMIN_USER.name,
      username: ADMIN_USER.username,
      email: ADMIN_USER.email,
      passwordHash,
      role: "ADMIN",
      status: "ACTIVE",
    },
  });

  // The user counter must start at 1 so the next account becomes USR-002.
  await prisma.counter.upsert({
    where: { name: "user" },
    update: {},
    create: { name: "user", value: 1 },
  });

  console.log("Seed complete.");
  console.log(`  Admin -> username: ${ADMIN_USER.username}  password: ${ADMIN_USER.password}`);
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });