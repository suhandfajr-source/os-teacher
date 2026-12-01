import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";

async function run() {
  const email = process.argv[2] || process.env.SUPERADMIN_EMAILS || "suhandfajr5@gmail.com";
  const newPass = process.argv[3] || process.env.SUPERADMIN_INITIAL_PASSWORD || "AdminKlassa2026!";

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
  });

  if (!user) {
    console.error("User tidak ditemukan untuk email:", email);
    await pool.end();
    process.exit(1);
  }

  const hash = await hashPassword(newPass);

  const account = await prisma.account.findFirst({
    where: { userId: user.id, providerId: "credential" },
  });

  if (account) {
    await prisma.account.update({
      where: { id: account.id },
      data: { password: hash, updatedAt: new Date() },
    });
    console.log("SUKSES: Password lama berhasil di-update untuk", email);
  } else {
    await prisma.account.create({
      data: {
        id: crypto.randomUUID(),
        accountId: email,
        providerId: "credential",
        userId: user.id,
        password: hash,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    console.log("SUKSES: Akun credential baru berhasil dibuat untuk", email);
  }

  console.log(`Password baru sekarang: ${newPass}`);
  await pool.end();
}

run().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
