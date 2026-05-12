import { cookies } from "next/headers";
import { DEFAULT_LOCALE, getDict, LOCALES, LOCALE_COOKIE, type Locale } from "./i18n";

export async function getLocale(): Promise<Locale> {
  const jar = await cookies();
  const v = jar.get(LOCALE_COOKIE)?.value;
  return (LOCALES as string[]).includes(v ?? "") ? (v as Locale) : DEFAULT_LOCALE;
}

export async function getServerDict() {
  return getDict(await getLocale());
}
