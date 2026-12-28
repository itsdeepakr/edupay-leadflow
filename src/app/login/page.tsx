"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { NocheVivaHero } from "@/components/NocheVivaHero";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fillDemoCredentials = () => {
    setUsername("admin");
    setPassword("password");
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json()) as { authenticated?: boolean; error?: string };

      if (!res.ok || !data.authenticated) {
        setError(data.error || "Invalid username or password.");
        setSubmitting(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <NocheVivaHero mode="login" title="EDUPAY LEADFLOW">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0b0b0c]/75 p-7 text-white shadow-2xl backdrop-blur-xl sm:p-8">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-orange-500/20">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="nv-title text-xl tracking-wide text-[#f4f2ee]">
                EDUPAY PORTAL
              </h2>
              <p className="nv-nav text-[11px] uppercase tracking-widest text-white/60">
                Sales Command Center
              </p>
            </div>
          </div>

          <Link
            href="/"
            className="nv-nav inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-white/75 transition hover:bg-white/15 hover:text-white"
          >
            <ArrowLeft className="h-3 w-3" />
            Hero
          </Link>
        </div>

        {/* Demo Credentials Pill */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-amber-200">
            <KeyRound className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              Demo: <code className="font-semibold text-white">admin</code> /{" "}
              <code className="font-semibold text-white">password</code>
            </span>
          </div>
          <button
            type="button"
            onClick={fillDemoCredentials}
            className="rounded-lg border border-amber-300/35 bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-100 transition hover:bg-amber-400/25"
          >
            Auto-fill
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="username"
              className="nv-nav mb-1.5 block text-xs font-medium text-white/80"
            >
              Username
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="h-11 w-full rounded-xl border border-white/15 bg-white/5 pl-10 pr-3 text-sm text-white placeholder:text-white/30 focus:border-amber-400/70 focus:bg-white/10 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="nv-nav mb-1.5 block text-xs font-medium text-white/80"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-xl border border-white/15 bg-white/5 pl-10 pr-10 text-sm text-white placeholder:text-white/30 focus:border-amber-400/70 focus:bg-white/10 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/50 hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="nv-nav flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-indigo-600 text-sm font-semibold text-white shadow-lg shadow-orange-900/30 transition hover:brightness-110 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in…
              </>
            ) : (
              <>
                Enter Command Center
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-[11px] text-white/50">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            HttpOnly signed session
          </span>
          <span>Bengaluru EdTech PG</span>
        </div>
      </div>
    </NocheVivaHero>
  );
}
