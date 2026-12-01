import { getRscAuthContext } from "@/lib/rsc-auth-context";
import { isCurrentPlatformAdmin } from "@/lib/superadmin";
import { redirect } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeToggle";

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  // Single-Admin Lane I4 — superadmin tidak pernah disodori wizard guru.
  if (await isCurrentPlatformAdmin()) {
    redirect("/admin");
  }

  let authContext = null;

  try {
    authContext = await getRscAuthContext();
  } catch {
    authContext = null;
  }

  // If already fully onboarded with active school, send to dashboard
  if (authContext && authContext.profile?.onboardingCompleted && authContext.activeSchoolId) {
    redirect("/");
  }

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-950 via-teal-950 to-emerald-950 dark:from-slate-950 dark:via-teal-950 dark:to-emerald-950 flex flex-col items-center justify-between p-4 sm:p-6 overflow-y-auto font-sans relative">
      {/* Ambient Glowing Orbs — richer */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-96 bg-gradient-to-r from-teal-500/25 via-emerald-500/20 to-indigo-500/15 blur-3xl pointer-events-none rounded-full" />
      <div className="absolute bottom-0 right-10 w-[28rem] h-[28rem] bg-teal-500/15 blur-3xl pointer-events-none rounded-full" />
      <div className="absolute top-1/3 left-0 w-72 h-72 bg-emerald-500/10 blur-3xl pointer-events-none rounded-full" />

      {/* Top Navbar Header */}
      <header className="w-full max-w-2xl flex items-center justify-between py-2 z-10">
        <div className="flex items-center gap-2.5">
          <span className="font-bold text-base tracking-tight text-white">KLASSA</span>
          <span className="h-1 w-1 rounded-full bg-teal-400/60" aria-hidden="true" />
          <span className="text-sm font-semibold text-white/95">Setup Awal · ±2 menit</span>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle onDark />
        </div>
      </header>

      {/* Main Form Container */}
      <main className="w-full max-w-2xl z-10 my-auto py-6">
        {children}
      </main>

      {/* Footer Info */}
      <footer className="w-full max-w-2xl text-center py-3 z-10 text-[11px] text-slate-400">
        Platform Guru Terpadu · Data tersimpan aman dan terenkripsi
      </footer>
    </div>
  );
}
