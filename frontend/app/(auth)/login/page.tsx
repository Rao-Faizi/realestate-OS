"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppLogo } from "@/components/icons/nav-icons";
import { GENERIC_LOGIN_ERROR, useAuth } from "@/lib/auth-context";

const inputClass =
  "h-12 w-full border-0 border-b border-white/20 bg-transparent px-0 text-base text-white outline-none transition placeholder:text-slate-500 focus:border-purple-400 focus:shadow-[0_4px_14px_-6px_rgba(168,85,247,0.65)] disabled:cursor-not-allowed disabled:opacity-50";

export default function LoginPage() {
  const { user, loading, signIn } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [user, loading, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email, password);
      router.replace("/dashboard");
    } catch {
      setError(GENERIC_LOGIN_ERROR);
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div
        className="flex h-screen w-full items-center justify-center overflow-hidden bg-slate-950 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url(/login-bg.png)" }}
      >
        <div className="absolute inset-0 bg-slate-950/80" />
        <div className="relative h-8 w-8 animate-pulse rounded-full bg-purple-500/40" aria-hidden />
      </div>
    );
  }

  return (
    <div className="relative h-screen w-full overflow-hidden">
      {/* Full-screen background */}
      <div
        className="absolute inset-0 min-h-screen w-full bg-slate-950 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url(/login-bg.png)" }}
        aria-hidden
      />

      {/* Mobile readability overlay — centered form */}
      <div className="absolute inset-0 bg-slate-950/75 lg:bg-slate-950/25" aria-hidden />

      {/* Desktop — subtle left vignette so the form sits over negative space */}
      <div
        className="absolute inset-0 hidden bg-gradient-to-r from-slate-950/55 via-slate-950/15 to-transparent lg:block"
        aria-hidden
      />

      <main className="relative z-10 flex h-full w-full items-center justify-center px-6 py-8 sm:px-10 lg:justify-start lg:px-12 lg:py-0 xl:px-24 2xl:px-32">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-950/40 p-8 shadow-2xl backdrop-blur-xl sm:p-10 lg:w-[38%] lg:max-w-xl">
          <div className="animate-fade-in-up mb-8">
            <div className="mb-4 flex items-center gap-3">
              <AppLogo className="h-10 w-10 sm:h-11 sm:w-11" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              RealEstate-OS
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">Sign in to your workspace</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6" noValidate>
            <div className="animate-fade-in-up [animation-delay:120ms]">
              <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-300">
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                placeholder="you@company.com"
                className={inputClass}
              />
            </div>

            <div className="animate-fade-in-up [animation-delay:240ms]">
              <label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-300">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                placeholder="••••••••"
                className={inputClass}
              />
            </div>

            {error && (
              <p
                role="alert"
                className="animate-fade-in-up rounded-lg border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-300 backdrop-blur-sm [animation-delay:300ms]"
              >
                {error}
              </p>
            )}

            <div className="animate-fade-in-up pt-2 [animation-delay:360ms]">
              <button
                type="submit"
                disabled={submitting || !email || !password}
                className="h-12 w-full rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 text-sm font-semibold text-white shadow-[0_0_22px_rgba(168,85,247,0.45)] transition-transform hover:scale-[1.02] hover:shadow-[0_0_32px_rgba(168,85,247,0.6)] active:scale-[0.98] disabled:scale-100 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
              >
                {submitting ? "Signing in…" : "Sign in"}
              </button>
            </div>
          </form>

          <p className="animate-fade-in-up mt-6 text-xs leading-relaxed text-slate-500 [animation-delay:480ms]">
            Accounts are created by your company administrator. There is no public
            registration.
          </p>
        </div>
      </main>
    </div>
  );
}
