"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Lock, CheckCircle2, AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";

function SetupPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [orderInfo, setOrderInfo] = useState<{ email: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Verifikasi keabsahan token saat halaman dibuka
  useEffect(() => {
    if (!token) {
      setError("Tautan aktivasi tidak ditemukan atau tidak lengkap.");
      setChecking(false);
      return;
    }

    async function verifyToken() {
      try {
        const res = await fetch(`/api/payment/verify-token?token=${token}`);
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Tautan aktivasi tidak valid atau telah kedaluwarsa.");
        } else {
          setOrderInfo(data);
        }
      } catch (err) {
        setError("Gagal menghubungi server untuk memvalidasi token.");
      } finally {
        setChecking(false);
      }
    }

    verifyToken();
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError("Kata sandi minimal harus 8 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/payment/setup-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal mengaktifkan akun.");
      }

      setSuccess(true);
      // New accounts are signed in immediately; existing accounts keep their old
      // password (the token never resets it), so they go through normal login.
      if (data.existing === false) {
        try {
          const signIn = await authClient.signIn.email({ email: data.email, password });
          if (!signIn.error) {
            router.push("/onboarding");
            return;
          }
        } catch { /* fall through to manual login */ }
      }
      setTimeout(() => {
        router.push("/login");
      }, 1500);
    } catch (err: any) {
      setError(err.message || "Terjadi kesalahan saat memproses aktivasi.");
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-teal-600 mb-3" />
        <p className="text-sm">Memverifikasi tautan aktivasi Anda...</p>
      </div>
    );
  }

  if (error && !orderInfo) {
    return (
      <div className="text-center p-4">
        <div className="w-12 h-12 bg-red-50 border border-red-100 rounded-full flex items-center justify-center mx-auto mb-4 text-red-500">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-800 mb-2">Tautan Tidak Valid</h2>
        <p className="text-sm text-slate-600 mb-6">{error}</p>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 text-sm font-semibold text-teal-600 hover:text-teal-700"
        >
          <span>Kembali ke Halaman Masuk</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  if (success) {
    return (
      <div className="text-center p-4">
        <div className="w-12 h-12 bg-teal-50 border border-teal-100 rounded-full flex items-center justify-center mx-auto mb-4 text-teal-600">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-800 mb-2">Akun Berhasil Diaktifkan!</h2>
        <p className="text-sm text-slate-600 mb-4">
          Mengalihkan Anda ke langkah pengisian profil mengajar (onboarding)...
        </p>
        <Loader2 className="w-5 h-5 animate-spin text-teal-600 mx-auto" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 text-center">
        <div className="w-12 h-12 bg-teal-50 border border-teal-100 rounded-full flex items-center justify-center mx-auto mb-3 text-teal-600">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Buat Kata Sandi Akun</h1>
        <p className="text-xs text-slate-500 mt-1">
          Akun untuk <strong>{orderInfo?.email}</strong>
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Nama Lengkap
          </label>
          <input
            type="text"
            value={orderInfo?.name || ""}
            disabled
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 text-sm cursor-not-allowed"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Kata Sandi Baru (Min. 8 Karakter)
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Ulangi Kata Sandi
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 px-4 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition shadow-sm mt-6"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Menyimpan Kata Sandi...</span>
            </>
          ) : (
            <>
              <span>Aktifkan & Lanjut ke Onboarding</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}

export default function SetupPasswordPage() {
  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-950 via-teal-950 to-emerald-950 flex flex-col items-center justify-between p-4 sm:p-6 overflow-y-auto font-sans relative">
      {/* Ambient Glowing Orbs — senada dengan onboarding */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-96 bg-gradient-to-r from-teal-500/25 via-emerald-500/20 to-indigo-500/15 blur-3xl pointer-events-none rounded-full" />
      <div className="absolute bottom-0 right-10 w-[28rem] h-[28rem] bg-teal-500/15 blur-3xl pointer-events-none rounded-full" />
      <div className="absolute top-1/3 left-0 w-72 h-72 bg-emerald-500/10 blur-3xl pointer-events-none rounded-full" />

      {/* Top Navbar Header */}
      <header className="w-full max-w-2xl flex items-center justify-center gap-2.5 py-2 z-10">
        <span className="font-bold text-base tracking-tight text-white">KLASSA</span>
        <span className="h-1 w-1 rounded-full bg-teal-400/60" aria-hidden="true" />
        <span className="text-sm font-semibold text-white/95">Aktivasi Akun</span>
      </header>

      {/* Main Form Card */}
      <main className="w-full max-w-md z-10 my-auto py-6">
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <Suspense fallback={<div className="text-center p-4 text-sm text-slate-500">Memuat...</div>}>
            <SetupPasswordForm />
          </Suspense>
        </div>
      </main>

      {/* Footer Info */}
      <footer className="w-full max-w-2xl text-center py-3 z-10 text-[11px] text-slate-400">
        Platform Guru Terpadu · Data tersimpan aman dan terenkripsi
      </footer>
    </div>
  );
}
