import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";

dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const schools = await prisma.school.findMany({
    select: { id: true, name: true, npsn: true },
  });
  console.log("=== DAFTAR SEKOLAH ===", JSON.stringify(schools, null, 2));

  const periods = await prisma.academicPeriod.findMany({
    select: { id: true, year: true, semester: true, schoolId: true, status: true },
  });
  console.log("=== DAFTAR PERIODE AKADEMIK ===", JSON.stringify(periods, null, 2));
}

main().finally(async () => {
  await prisma.$disconnect();
  await pool.end();
});
