import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { hashOtpCode, hashVerificationToken } from "@/lib/payment-verification";
import { sendOtpEmail } from "@/lib/otp-email";

// OTP tersimpan di DB (tabel payment_email_verification) agar tahan restart
// dan selalu terikat ke (email, planId). Verifikasi sukses menghasilkan
// verificationToken sekali pakai yang wajib disertakan saat checkout.
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
const VERIFICATION_TOKEN_TTL_MS = 30 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function safeEqual(a: string, b: string) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function setCorsHeaders(response: NextResponse) {
  response.headers.set("Access-Control-Allow-Origin", "*");
  response.headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  response.headers.set("Access-Control-Allow-Headers", "Content-Type");
  return response;
}

export async function OPTIONS() {
  const response = new NextResponse(null, { status: 200 });
  return setCorsHeaders(response);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = body.action; // "send" | "verify"
    const email = (body.email || "").trim().toLowerCase();
    const name = (body.name || "Pendidik").trim().slice(0, 120);
    const planId = (body.planId || "").trim();
    const now = new Date();

    if (!email || !email.includes("@")) {
      const res = NextResponse.json({ error: "Alamat email tidak valid." }, { status: 400 });
      return setCorsHeaders(res);
    }

    // ACTION 1: SEND OTP
    if (action === "send") {
      if (!planId) {
        const res = NextResponse.json({ error: "Paket tidak valid." }, { status: 400 });
        return setCorsHeaders(res);
      }

      const latest = await prisma.paymentEmailVerification.findFirst({
        where: { email },
        orderBy: { sentAt: "desc" },
      });

      const sentAt = latest?.sentAt ? latest.sentAt.getTime() : 0;
      const retryAfterSeconds = Math.ceil((sentAt + OTP_RESEND_COOLDOWN_MS - now.getTime()) / 1000);
      if (retryAfterSeconds > 0) {
        const res = NextResponse.json(
          { error: `Kode OTP sudah dikirim. Coba lagi dalam ${retryAfterSeconds} detik.`, retryAfterSeconds },
          { status: 429 }
        );
        res.headers.set("Retry-After", String(retryAfterSeconds));
        return setCorsHeaders(res);
      }

      // Generate 4 digit angka. Simpan hanya setelah email benar-benar berhasil dikirim.
      const code = Math.floor(1000 + Math.random() * 9000).toString();
      const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

      try {
        await sendOtpEmail({ to: email, name, code });
      } catch (err) {
        console.error("Gagal kirim OTP via SMTP:", err);
        const res = NextResponse.json(
          { error: "Gagal mengirim email verifikasi ke alamat tersebut. Pastikan alamat email benar." },
          { status: 500 }
        );
        return setCorsHeaders(res);
      }

      await prisma.paymentEmailVerification.create({
        data: {
          email,
          planId,
          name,
          codeHash: hashOtpCode(email, planId, code),
          sentAt: now,
          expiresAt,
        },
      });

      const res = NextResponse.json({ success: true, message: "Kode OTP berhasil dikirim." });
      return setCorsHeaders(res);
    }

    // ACTION 2: VERIFY OTP
    if (action === "verify") {
      const inputCode = (body.code || "").trim();
      if (!planId || inputCode.length !== 4) {
        const res = NextResponse.json({ error: "Kode verifikasi tidak valid." }, { status: 400 });
        return setCorsHeaders(res);
      }

      const entry = await prisma.paymentEmailVerification.findFirst({
        where: { email, verifiedAt: null },
        orderBy: { sentAt: "desc" },
      });

      if (!entry || now > entry.expiresAt) {
        const res = NextResponse.json(
          { error: "Kode verifikasi tidak ditemukan atau sudah kadaluarsa. Silakan minta kode baru." },
          { status: 400 }
        );
        return setCorsHeaders(res);
      }

      if (entry.attempts >= MAX_ATTEMPTS) {
        const res = NextResponse.json(
          { error: "Terlalu banyak percobaan salah. Silakan minta kode baru." },
          { status: 400 }
        );
        return setCorsHeaders(res);
      }

      // OTP selalu terikat ke paket yang diverifikasi — mencegah kode dipakai
      // lintas paket (mis. OTP paket murah dipakai untuk paket mahal).
      if (entry.planId !== planId) {
        const res = NextResponse.json(
          { error: "Kode verifikasi tidak berlaku untuk paket ini. Silakan minta kode baru." },
          { status: 400 }
        );
        return setCorsHeaders(res);
      }

      if (!safeEqual(entry.codeHash, hashOtpCode(email, planId, inputCode))) {
        await prisma.paymentEmailVerification.update({
          where: { id: entry.id },
          data: { attempts: { increment: 1 } },
        });
        const res = NextResponse.json(
          { error: "Kode verifikasi salah. Mohon periksa kembali email Anda." },
          { status: 400 }
        );
        return setCorsHeaders(res);
      }

      // Valid: tandai terverifikasi, generate verification token sekali pakai
      const verificationToken = crypto.randomBytes(32).toString("hex");
      await prisma.paymentEmailVerification.update({
        where: { id: entry.id },
        data: {
          verifiedAt: now,
          tokenHash: hashVerificationToken(email, verificationToken),
          tokenExpiresAt: new Date(now.getTime() + VERIFICATION_TOKEN_TTL_MS),
        },
      });

      const res = NextResponse.json({
        success: true,
        message: "Email berhasil diverifikasi.",
        verificationToken,
      });
      return setCorsHeaders(res);
    }

    const res = NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
    return setCorsHeaders(res);
  } catch (err) {
    console.error("OTP API Error:", err);
    const message = err instanceof Error ? err.message : "Terjadi kesalahan server.";
    const res = NextResponse.json({ error: message }, { status: 500 });
    return setCorsHeaders(res);
  }
}
