import en from "@/messages/en.json";
import hi from "@/messages/hi.json";

export type Locale = "en" | "hi";
export const LOCALES: Locale[] = ["en", "hi"];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "lw_locale";

type Dict = typeof en;
const DICTS: Record<Locale, Dict> = { en, hi: hi as Dict };

export function getDict(locale: Locale | string | undefined | null): Dict {
  const key = (locale as Locale) in DICTS ? (locale as Locale) : DEFAULT_LOCALE;
  return DICTS[key];
}

export function t(dict: Dict, path: string): string {
  return path
    .split(".")
    .reduce<unknown>((acc, k) => (acc && typeof acc === "object" ? (acc as Record<string, unknown>)[k] : undefined), dict) as string ?? path;
}
