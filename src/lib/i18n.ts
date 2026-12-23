export type SupportedLocale = "en" | "hi" | "mr";

export const LOCALE_LABELS: Record<SupportedLocale, string> = {
  en: "English",
  hi: "हिन्दी (Hindi)",
  mr: "मराठी (Marathi)",
};

const TRANSLATIONS: Record<SupportedLocale, Record<string, string>> = {
  en: {
    dashboard: "Dashboard",
    nutrition: "Nutrition",
    workouts: "Workouts",
    coach: "Coach",
    buddies: "Buddies",
    challenges: "Challenges",
    progress: "Progress",
    reports: "Reports",
    settings: "Settings",
  },
  hi: {
    dashboard: "डैशबोर्ड",
    nutrition: "आहार",
    workouts: "वर्कआउट",
    coach: "कोच",
    buddies: "दोस्त",
    challenges: "चुनौतियाँ",
    progress: "प्रगति",
    reports: "रिपोर्ट",
    settings: "सेटिंग्स",
  },
  mr: {
    dashboard: "डॅशबोर्ड",
    nutrition: "आहार",
    workouts: "व्यायाम",
    coach: "कोच",
    buddies: "मित्र",
    challenges: "आव्हाने",
    progress: "प्रगती",
    reports: "अहवाल",
    settings: "सेटिंग्ज",
  },
};

export function t(key: string, locale: SupportedLocale = "en"): string {
  return TRANSLATIONS[locale]?.[key] ?? TRANSLATIONS.en[key] ?? key;
}
