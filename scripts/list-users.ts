import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";

dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true },
  });
  console.log("=== DAFTAR USER DI DATABASE ===");
  console.log("Total user:", users.length);
  for (const u of users) {
    console.log(`- [${u.role || "teacher"}] ${u.name} <${u.email}>`);
  }
}

main()
  .catch((err) => {
    console.error("Error query:", err);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
