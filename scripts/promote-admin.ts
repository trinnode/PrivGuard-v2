import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const email = process.argv[2];
if (!email) {
  throw new Error("Usage: npx tsx scripts/promote-admin.ts <email>");
}
const targetEmail = email.toLowerCase();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
  const user = await prisma.user.update({
    where: { email: targetEmail },
    data: { role: "ADMIN" },
    select: { id: true, email: true, role: true },
  });
  console.log("Promoted:", user);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
