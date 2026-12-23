"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { loginAction, type AuthActionState } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/ui/submit-button";

const initialState: AuthActionState = {};

function LoginForm() {
  const [state, formAction] = useActionState(loginAction, initialState);
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/dashboard";
  const urlError = searchParams.get("error");
  const registered = searchParams.get("registered") === "1";
  const deleted = searchParams.get("deleted") === "1";
  const displayError = state.error ?? urlError;

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-white">Welcome back</h1>
      <p className="mt-1.5 text-sm text-slate-400">
        Sign in to continue your adaptive plan.
      </p>

      {deleted && !displayError && (
        <div className="mt-4 rounded-xl border border-slate-500/30 bg-slate-500/10 px-3.5 py-2.5 text-sm text-slate-200">
          Your FitSync account and stored data have been permanently deleted.
        </div>
      )}

      {registered && !displayError && (
        <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-300">
          Account created! Check your email to verify (if required), then sign in below.
        </div>
      )}

      {displayError && (
        <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
          {displayError}
        </div>
      )}

      <form action={formAction} className="mt-6 space-y-4">
        <input type="hidden" name="next" value={next} />

        <div>
          <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-slate-300">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition-colors focus:border-emerald-500"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="text-xs font-medium text-slate-300">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              Forgot password?
            </Link>
          </div>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            placeholder="••••••••"
            className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition-colors focus:border-emerald-500"
          />
        </div>

        <SubmitButton pendingText="Signing in...">Sign in</SubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-slate-400">
        New to FitSync?{" "}
        <Link href="/register" className="font-semibold text-emerald-400 hover:text-emerald-300">
          Create an account
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="py-6 text-center text-sm text-slate-400">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
