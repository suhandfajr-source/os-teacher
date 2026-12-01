"use client";

import { useState } from "react";
import { CheckCircle2, Clock3 } from "lucide-react";
import { PaymentTracking } from "@/components/payment/PaymentTracking";
import { disableMarketingTracking, type PaymentState } from "@/lib/meta-pixel";

// Kanal bantuan resmi — satu nomor dengan landing page (kontak.html).
const SUPPORT_WA_URL = `https://wa.me/6281586951677?text=${encodeURIComponent(
  "Halo Tim KLASSA, saya sudah menyelesaikan pembayaran namun belum menerima email aktivasi akun. Mohon dibantu ya."
)}`;

export default function PaymentSuccessPage() {
  const [status, setStatus] = useState<PaymentState>("CHECKING");
  const [attempt, setAttempt] = useState(0);
  const [environment, setEnvironment] = useState("unknown");
  const sandbox = environment === "sandbox";
  const [trackingOff, setTrackingOff] = useState(false);
  const paid = status === "PAID";
  const messages: Record<PaymentState, string> = {
    CHECKING: "Memeriksa status pembayaran…",
    PENDING: "Menunggu konfirmasi penyedia pembayaran",
    PAID: "Pembayaran berhasil dikonfirmasi",
    FAILED: "Pembayaran belum berhasil",
    EXPIRED: "Sesi pembayaran telah kedaluwarsa",
    UNVERIFIED: "Transaksi belum dapat diverifikasi",
    UNAVAILABLE: "Pemeriksaan sementara tidak tersedia",
  };
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <PaymentTracking onStatus={setStatus} onEnvironment={setEnvironment} attempt={attempt} />
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 shadow-sm text-center">
        
        {/* Success Icon */}
        <div className="w-16 h-16 bg-teal-50 border border-teal-100 rounded-full flex items-center justify-center mx-auto mb-6 text-teal-600">
          {paid ? <CheckCircle2 className="w-8 h-8" /> : <Clock3 className="w-8 h-8" />}
        </div>

        <span role="status" aria-live="polite" className="inline-block bg-teal-50 text-teal-700 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider mb-3">
          {sandbox ? `MODE UJI — ${messages[status]}` : messages[status]}
        </span>

        <h1 className="text-2xl font-bold text-slate-900 mb-2">
          {paid ? "Terima Kasih Atas Kepercayaan Anda!" : "Status Pembayaran Anda"}
        </h1>

        <p className="text-sm text-slate-600 mb-6 leading-relaxed">
          {sandbox ? "Ini transaksi sandbox. Tidak ada langganan production yang diaktifkan atau email aktivasi yang dikirim."
            : paid ? "Silakan periksa email untuk aktivasi akun baru atau konfirmasi perpanjangan paket. Pengiriman dapat memerlukan beberapa saat; periksa juga folder spam."
            : "Halaman ini belum menjadi bukti pembayaran lunas. Jika Anda sudah membayar, tunggu konfirmasi penyedia pembayaran lalu periksa kembali. Jangan melakukan pembayaran ulang hanya karena status belum diperbarui."}
        </p>

        {/* Info Box */}
        {paid && !sandbox && <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 text-left mb-6 space-y-2.5">
          <div className="flex items-start gap-2.5 text-xs text-slate-700">
            <span className="font-bold text-teal-600 mt-0.5">1.</span>
            <span>Buka inbox atau folder spam email Anda.</span>
          </div>
          <div className="flex items-start gap-2.5 text-xs text-slate-700">
            <span className="font-bold text-teal-600 mt-0.5">2.</span>
            <span>Ikuti tautan aktivasi untuk akun baru. Untuk akun lama, langsung masuk dengan kata sandi Anda.</span>
          </div>
          <div className="flex items-start gap-2.5 text-xs text-slate-700">
            <span className="font-bold text-teal-600 mt-0.5">3.</span>
            <span>Ikuti panduan singkat onboarding untuk mengatur ruang kelas Anda.</span>
          </div>
        </div>}

        {!paid && <button type="button" onClick={() => setAttempt(value => value + 1)} className="mb-6 rounded-xl border border-teal-600 px-4 py-2 text-sm font-semibold text-teal-700">
          Periksa Status Lagi
        </button>}

        {paid && !sandbox && <div className="mb-4 space-y-2.5">
          <p className="text-xs text-slate-500">
            Tidak menerima email dalam 5 menit? Periksa folder spam/promosi, lalu hubungi bantuan.
          </p>
          <a
            href={SUPPORT_WA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-green-600 hover:bg-green-700 text-white px-4 py-2.5 text-sm font-semibold transition shadow-sm"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.347-.347.52-.52.174-.174.232-.297.347-.495.116-.198.058-.371-.024-.52-.08-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.885-9.885 9.885m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
            </svg>
            Hubungi via WhatsApp
          </a>
        </div>}

        <button type="button" className="text-xs text-slate-500 underline" onClick={() => { disableMarketingTracking(); setTrackingOff(true); }}>
          {trackingOff ? "Pelacakan dinonaktifkan pada halaman ini" : "Nonaktifkan pelacakan pemasaran di browser ini"}
        </button>

      </div>
    </div>
  );
}
