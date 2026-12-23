import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Check,
  Dumbbell,
  ShieldCheck,
  Sparkles,
  Users,
  Utensils,
} from "lucide-react";
import { FitSyncLogo } from "@/components/ui/logo";

const highlights = [
  {
    icon: Sparkles,
    title: "Adaptive Daily Coach",
    description:
      "Missed breakfast or only have 25 minutes to train? FitSync adjusts safely with deterministic rules and Gemini AI explanations.",
  },
  {
    icon: Utensils,
    title: "Indian Portion Tracking",
    description:
      "160+ Indian staple foods with katori, roti, tbsp, and piece servings—plus natural-language AI Quick Log.",
  },
  {
    icon: Dumbbell,
    title: "Gym-to-Home Continuity",
    description:
      "Swap exercises by movement pattern when switching between gym machines and 5 kg home dumbbells.",
  },
  {
    icon: ShieldCheck,
    title: "Privacy-First Buddies",
    description:
      "Weight, waist, calories, and progress photos stay locked private unless you explicitly opt in to share.",
  },
];

const pricingTiers = [
  {
    name: "Personal & Friends",
    price: "₹0",
    cadence: "forever",
    desc: "Everything you and your fitness circle need.",
    features: [
      "Adaptive meal & workout coach",
      "161 Indian foods + AI meal parser",
      "Private progress photos & 1RM charts",
      "Buddies, groups & step challenges",
      "Weekly email digest & JSON export",
    ],
    cta: "Start Free",
    href: "/register",
    featured: false,
  },
  {
    name: "Gym Starter",
    price: "₹2,499",
    cadence: "/ month",
    desc: "For independent trainers & boutique studios (up to 50 clients).",
    features: [
      "Multi-tenant isolated gym workspace",
      "Trainer roster & risk/plateau flags",
      "1-tap workout & nutrition target pushes",
      "Custom gym invite links (/join/CODE)",
      "White-label gym logo & accent color",
    ],
    cta: "Create Gym Workspace",
    href: "/register",
    featured: true,
  },
  {
    name: "Gym Pro",
    price: "Custom",
    cadence: "white-label",
    desc: "Custom domain, dedicated Supabase Pro, and branded PDF reports.",
    features: [
      "Unlimited coaches & client seats",
      "Custom domain + Brevo/Resend SMTP",
      "Immutable audit logs & RBAC",
      "Razorpay / Stripe seat billing ready",
      "Dedicated onboarding & support",
    ],
    cta: "Get Started",
    href: "/register",
    featured: false,
  },
];

export default function HomePage() {
  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#07111a]">
      <div className="pointer-events-none absolute -top-40 right-0 h-[32rem] w-[32rem] rounded-full bg-emerald-500/15 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 -left-24 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <FitSyncLogo />
        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/login"
            className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-300 transition-colors hover:text-white"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
          >
            Get started
          </Link>
        </nav>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pt-18">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-300">
            Adaptive Fitness SaaS · Individuals &amp; Gyms
          </span>
          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Your fitness. Your people.{" "}
            <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
              Your progress.
            </span>
          </h1>
          <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg">
            FitSync is an adaptive personal fitness platform and white-label gym coach workspace —
            adjusting meals and workouts when real life disrupts your schedule, while keeping body
            metrics strictly private.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition-colors hover:bg-emerald-400"
            >
              Create Free Account <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl border border-[#1e3346] bg-[#0d1a26] px-6 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500"
            >
              Open dashboard
            </Link>
          </div>
        </div>

        {/* Core Features */}
        <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {highlights.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-2xl border border-[#1e3346] bg-[#0d1a26]/80 p-5 backdrop-blur"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-sm font-bold text-white">{title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{description}</p>
            </div>
          ))}
        </section>

        {/* Gym & Coach SaaS Callout */}
        <section className="mt-16 grid gap-4 rounded-3xl border border-[#1e3346] bg-gradient-to-br from-[#0d1a26] to-[#0a2322] p-6 sm:grid-cols-2 sm:items-center sm:p-8">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <Building2 className="h-3.5 w-3.5" /> Built for Trainers &amp; Gyms
            </span>
            <h2 className="mt-2 text-2xl font-extrabold text-white">
              Launch your own branded fitness platform in minutes.
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Isolated multi-tenant workspaces, consent-first client adherence monitoring, invite
              links, custom logo/colors, and immutable audit logs.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-2xl border border-[#1e3346] bg-[#07111a]/70 p-4">
              <Users className="h-4 w-4 text-emerald-400" />
              <p className="mt-2 font-bold text-white">Client Consent</p>
              <p className="mt-1 text-slate-400">Weight &amp; calories stay hidden until opted in.</p>
            </div>
            <div className="rounded-2xl border border-[#1e3346] bg-[#07111a]/70 p-4">
              <Sparkles className="h-4 w-4 text-cyan-400" />
              <p className="mt-2 font-bold text-white">Smart Templates</p>
              <p className="mt-1 text-slate-400">Push workout splits &amp; dated macro targets.</p>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section className="mt-16" id="pricing">
          <h2 className="text-center text-2xl font-extrabold text-white sm:text-3xl">
            Simple, honest pricing
          </h2>
          <p className="mt-2 text-center text-sm text-slate-400">
            Free forever for individuals &amp; friend circles. Scale smoothly when onboarding gym
            clients.
          </p>
          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {pricingTiers.map((tier) => (
              <div
                key={tier.name}
                className={`flex flex-col rounded-2xl border p-6 ${
                  tier.featured
                    ? "border-emerald-500/60 bg-[#0d1a26] shadow-xl shadow-emerald-500/10"
                    : "border-[#1e3346] bg-[#0d1a26]/80"
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">{tier.name}</h3>
                  {tier.featured && (
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                      Popular
                    </span>
                  )}
                </div>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-white">{tier.price}</span>
                  <span className="text-xs text-slate-400">{tier.cadence}</span>
                </div>
                <p className="mt-2 text-xs text-slate-400">{tier.desc}</p>
                <ul className="mt-5 flex-1 space-y-2.5 text-xs text-slate-200">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={tier.href}
                  className={`mt-6 block rounded-xl py-2.5 text-center text-xs font-bold transition-colors ${
                    tier.featured
                      ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                      : "border border-[#1e3346] bg-[#07111a] text-slate-200 hover:border-slate-500"
                  }`}
                >
                  {tier.cta}
                </Link>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-[#1e3346] bg-[#07111a]/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-slate-400 sm:px-6">
          <p>© {new Date().getFullYear()} FitSync. Your fitness. Your people. Your progress.</p>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-white">
              Terms of Service
            </Link>
            <Link href="/login" className="hover:text-white">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
