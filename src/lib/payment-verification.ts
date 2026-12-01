import crypto from "crypto";
import prisma from "@/lib/prisma";

// Verification token sekali pakai yang dihasilkan setelah OTP lolos
// dan wajib dikonsumsi endpoint checkout. Terikat ke (email, planId).

export function hashOtpCode(email: string, planId: string, code: string) {
  return crypto
    .createHmac("sha256", process.env.BETTER_AUTH_SECRET || "klassa")
    .update(`otp:${email}:${planId}:${code}`)
    .digest("hex");
}

export function hashVerificationToken(email: string, token: string) {
  return crypto
    .createHmac("sha256", process.env.BETTER_AUTH_SECRET || "klassa")
    .update(`vtok:${email}:${token}`)
    .digest("hex");
}

/**
 * Konsumsi atomik verification token. Mengembalikan true hanya jika token
 * cocok dengan (email, planId), belum dipakai, dan masih berlaku.
 */
export async function consumeVerificationToken(
  email: string,
  planId: string,
  verificationToken: string
): Promise<boolean> {
  const tokenHash = hashVerificationToken(email, verificationToken);
  const record = await prisma.paymentEmailVerification.findUnique({ where: { tokenHash } });
  if (!record) return false;
  if (record.email !== email || record.planId !== planId) return false;
  if (record.consumedAt) return false;
  if (!record.tokenExpiresAt || record.tokenExpiresAt.getTime() < Date.now()) return false;
  const consumed = await prisma.paymentEmailVerification.updateMany({
    where: { id: record.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  return consumed.count === 1;
}
