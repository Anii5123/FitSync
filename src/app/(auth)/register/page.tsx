"use client";

import { useActionState } from "react";
import Link from "next/link";
import { registerAction, type AuthActionState } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/ui/submit-button";

const initialState: AuthActionState = {};

export default function RegisterPage() {
  const [state, formAction] = useActionState(registerAction, initialState);

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-white">Create account</h1>
      <p className="mt-1.5 text-sm text-slate-400">
        Start tracking meals, workouts, and real progress.
      </p>

      {state.error && (
        <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
          {state.error}
        </div>
      )}

      {state.success && (
        <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-300">
          {state.success}
        </div>
      )}

      <form action={formAction} className="mt-6 space-y-4">
        <div>
          <label htmlFor="fullName" className="mb-1.5 block text-xs font-medium text-slate-300">
            Full name
          </label>
          <input
            id="fullName"
            name="fullName"
            type="text"
            required
            placeholder="Aniket"
            className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition-colors focus:border-emerald-500"
          />
        </div>

        <div>
          <label htmlFor="username" className="mb-1.5 block text-xs font-medium text-slate-300">
            Username
          </label>
          <input
            id="username"
            name="username"
            type="text"
            required
            pattern="[a-zA-Z0-9_]{3,30}"
            placeholder="aniket_fit"
            className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition-colors focus:border-emerald-500"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Lowercase letters, numbers, and underscores only. Used later for Buddy Connect.
          </p>
        </div>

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
          <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-slate-300">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
            className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition-colors focus:border-emerald-500"
          />
        </div>

        <SubmitButton pendingText="Creating account...">Create account</SubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-slate-400">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-emerald-400 hover:text-emerald-300">
          Sign in
        </Link>
      </p>
    </div>
  );
}
