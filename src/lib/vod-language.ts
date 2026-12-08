import { extractCountryCode } from "@/lib/geo-continent";
import type { Category } from "@/lib/xtream-types";

/** Panel prefix tokens → canonical 2-letter language codes. */
const LANGUAGE_ALIASES: Record<string, string> = {
  EN: "EN",
  ENG: "EN",
  ENGLISH: "EN",
  FR: "FR",
  FRA: "FR",
  FRENCH: "FR",
  NL: "NL",
  NED: "NL",
  DUTCH: "NL",
  HOL: "NL",
  DE: "DE",
  GER: "DE",
  DEU: "DE",
  GERMAN: "DE",
  ES: "ES",
  ESP: "ES",
  SPANISH: "ES",
  IT: "IT",
  ITA: "IT",
  ITALIAN: "IT",
  PT: "PT",
  POR: "PT",
  PORTUGUESE: "PT",
  PORTUGUES: "PT",
  // Brazilian panels often use country codes as language tags on VOD rows.
  BR: "PT",
  BRA: "PT",
  BRAZIL: "PT",
  BRASIL: "PT",
  AR: "AR",
  ARA: "AR",
  ARABIC: "AR",
  RU: "RU",
  RUS: "RU",
  RUSSIAN: "RU",
  PL: "PL",
  POL: "PL",
  POLISH: "PL",
  TR: "TR",
  TUR: "TR",
  TURKISH: "TR",
  JP: "JA",
  JPN: "JA",
  JAPANESE: "JA",
  JA: "JA",
  KO: "KO",
  KOR: "KO",
  KOREAN: "KO",
  ZH: "ZH",
  CHI: "ZH",
  CHINESE: "ZH",
  SV: "SV",
  SWE: "SV",
  SWEDISH: "SV",
  NO: "NO",
  NOR: "NO",
  NORWEGIAN: "NO",
  DA: "DA",
  DAN: "DA",
  DANISH: "DA",
  FI: "FI",
  FIN: "FI",
  FINNISH: "FI",
  RO: "RO",
  ROM: "RO",
  ROMANIAN: "RO",
  HU: "HU",
  HUN: "HU",
  HUNGARIAN: "HU",
  EL: "EL",
  GRC: "EL",
  GREEK: "EL",
  HE: "HE",
  HEB: "HE",
  HEBREW: "HE",
  HI: "HI",
  HINDI: "HI",
  MULTI: "MULTI",
  INT: "MULTI",
  GLOBAL: "MULTI",
};

/**
 * Country tags panels use for English-language rows (US | Movies, [UK], AU - …).
 * Not language aliases: "Au-delà" must not become English just because it
 * starts with "Au-".
 */
const ENGLISH_COUNTRY_TAGS = new Set([
  "US",
  "USA",
  "UK",
  "GB",
  "GBR",
  "AU",
  "AUS",
  "NZ",
  "NZL",
  "CA",
  "CAN",
  "IE",
  "IRL",
]);

/** Flag emoji → spoken language. AR is Argentina here, not Arabic. */
const FLAG_ISO_TO_LANGUAGE: Record<string, string> = {
  US: "EN",
  GB: "EN",
  AU: "EN",
  CA: "EN",
  NZ: "EN",
  IE: "EN",
  FR: "FR",
  DE: "DE",
  AT: "DE",
  ES: "ES",
  MX: "ES",
  AR: "ES",
  CO: "ES",
  CL: "ES",
  IT: "IT",
  PT: "PT",
  BR: "PT",
  NL: "NL",
  PL: "PL",
  TR: "TR",
  RU: "RU",
  SE: "SV",
  NO: "NO",
  DK: "DA",
  FI: "FI",
  GR: "EL",
  JP: "JA",
  KR: "KO",
  CN: "ZH",
  SA: "AR",
  AE: "AR",
};

const LANGUAGE_WORD_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\benglish\b/i, "EN"],
  [/\bfrench\b/i, "FR"],
  [/\bdutch\b/i, "NL"],
  [/\bgerman\b/i, "DE"],
  [/\bspanish\b/i, "ES"],
  [/\bitalian\b/i, "IT"],
  [/\bportuguese\b/i, "PT"],
  [/\bportugu[eê]s\b/i, "PT"],
  [/\bbrasileir[oa]s?\b|\bbrasil\b/i, "PT"],
  [/\bbrazilian\b/i, "PT"],
  [/\barabic\b/i, "AR"],
  [/\brussian\b/i, "RU"],
  [/\bpolish\b/i, "PL"],
  [/\bturkish\b/i, "TR"],
  [/\bjapanese\b/i, "JA"],
  [/\bkorean\b/i, "KO"],
  [/\bchinese\b/i, "ZH"],
  [/\bswedish\b/i, "SV"],
  [/\bnorwegian\b/i, "NO"],
  [/\bdanish\b/i, "DA"],
  [/\bfinnish\b/i, "FI"],
  [/\bromanian\b/i, "RO"],
  [/\bhungarian\b/i, "HU"],
  [/\bgreek\b/i, "EL"],
  [/\bhebrew\b/i, "HE"],
  [/\bhindi\b/i, "HI"],
];

export const VOD_LANGUAGE_LABELS: Record<string, string> = {
  EN: "English",
  FR: "French",
  NL: "Dutch",
  DE: "German",
  ES: "Spanish",
  IT: "Italian",
  PT: "Português",
  AR: "Arabic",
  RU: "Russian",
  PL: "Polish",
  TR: "Turkish",
  JA: "Japanese",
  KO: "Korean",
  ZH: "Chinese",
  SV: "Swedish",
  NO: "Norwegian",
  DA: "Danish",
  FI: "Finnish",
  RO: "Romanian",
  HU: "Hungarian",
  EL: "Greek",
  HE: "Hebrew",
  HI: "Hindi",
  MULTI: "Multi-language",
};

/** Human label for a canonical language code (e.g. EN → English). */
export function vodLanguageLabel(code: string): string {
  const u = code.trim().toUpperCase();
  return VOD_LANGUAGE_LABELS[u] ?? u;
}

/** Normalize a provider prefix token to a canonical language code, if known. */
export function normalizeVodLanguageCode(
  token: string | null | undefined
): string | null {
  if (!token?.trim()) return null;
  const u = token.trim().toUpperCase();
  return LANGUAGE_ALIASES[u] ?? null;
}

function languageFromWords(text: string): string | null {
  for (const [re, code] of LANGUAGE_WORD_PATTERNS) {
    if (re.test(text)) return code;
  }
  return null;
}

function languageFromTagToken(token: string): string | null {
  return (
    normalizeVodLanguageCode(token) ??
    (ENGLISH_COUNTRY_TAGS.has(token.trim().toUpperCase()) ? "EN" : null)
  );
}

/** 🇺🇸 / 🇫🇷 anywhere in a title or category. */
function languageFromFlags(text: string): string | null {
  const flags = text.match(/[\u{1F1E6}-\u{1F1FF}]{2}/gu);
  if (!flags) return null;
  for (const flag of flags) {
    const iso = [...flag]
      .map((ch) => String.fromCharCode(ch.codePointAt(0)! - 0x1f1e6 + 65))
      .join("");
    const code = FLAG_ISO_TO_LANGUAGE[iso];
    if (code) return code;
  }
  return null;
}

/**
 * Language marks that are not the first token.
 * "VOD - ACTION [EN]", "Movie (2024) [EN]", "VOD | EN | Action", "US | Top Gun".
 * A hyphenated title ("Spider-Man", "Multi-Audio") is not a tag unless the
 * whole segment is a language code.
 */
function languageFromDelimitedTags(text: string): string | null {
  const wrapped = /[\[(|]\s*([A-Za-z]{2,12})\s*[\]|)]/g;
  for (const match of text.matchAll(wrapped)) {
    const code = languageFromTagToken(match[1] ?? "");
    if (code) return code;
  }

  const segments = text.split(/\s*[|:\-–—/\\]\s*/);
  for (const segment of segments) {
    const token = segment.trim();
    if (!/^[A-Za-z]{2,12}$/.test(token)) continue;
    const alias = normalizeVodLanguageCode(token);
    if (alias) return alias;
    if (
      token === token.toUpperCase() &&
      ENGLISH_COUNTRY_TAGS.has(token.toUpperCase())
    ) {
      return "EN";
    }
  }
  return null;
}

/**
 * "UK MOVIES" / "MOVIES EN" with no separator. Uppercase only, so French
 * "en" and "Au-delà" stay untagged.
 */
function languageFromEnglishLabels(text: string): string | null {
  if (
    /\b(?:usa|u\.s\.a\.|united states|great britain|british|england)\b/i.test(
      text
    )
  ) {
    return "EN";
  }
  if (
    /(?:^|[^A-Za-z0-9])(?:ENG|USA|GBR|AUS|UK|GB|US|EN|CA|NZ|IE)(?=[^A-Za-z0-9]|$)/.test(
      text
    )
  ) {
    return "EN";
  }
  return null;
}

/** Extract a language code from a provider title or category name. */
export function extractVodLanguageCode(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const fromPrefix = normalizeVodLanguageCode(extractCountryCode(trimmed));
  if (fromPrefix) return fromPrefix;
  return (
    languageFromWords(trimmed) ??
    languageFromFlags(trimmed) ??
    languageFromDelimitedTags(trimmed) ??
    languageFromEnglishLabels(trimmed)
  );
}

type NamedVodRow = { name: string; category_id?: string | number };

/** Best-effort language for a catalog row (title prefix, then category). */
export function vodItemLanguage(
  name: string,
  categoryName?: string | null
): string | null {
  return (
    extractVodLanguageCode(name) ??
    (categoryName ? extractVodLanguageCode(categoryName) : null)
  );
}

export function vodItemMatchesLanguage(
  name: string,
  lang: string,
  categoryName?: string | null
): boolean {
  const needle = normalizeVodLanguageCode(lang);
  if (!needle) return true;
  const itemLang = vodItemLanguage(name, categoryName);
  return itemLang === needle;
}

/** Languages detected across stream titles and category names. */
export function collectVodLanguages(
  streams: NamedVodRow[],
  categories: Category[]
): string[] {
  const catById = new Map(
    categories.map((c) => [String(c.category_id), c.category_name])
  );
  const langs = new Set<string>();

  for (const c of categories) {
    const code = extractVodLanguageCode(c.category_name);
    if (code) langs.add(code);
  }

  for (const s of streams) {
    const code = vodItemLanguage(
      s.name,
      catById.get(String(s.category_id ?? ""))
    );
    if (code) langs.add(code);
  }

  return [...langs].sort((a, b) =>
    vodLanguageLabel(a).localeCompare(vodLanguageLabel(b))
  );
}

export function isVodLanguageFilterActive(
  lang: string | "all" | null | undefined
): boolean {
  return Boolean(lang && lang !== "all");
}

/** All language codes the filter UI and server accept. */
export const ALL_VOD_LANGUAGE_CODES: readonly string[] = Object.keys(
  VOD_LANGUAGE_LABELS
).sort((a, b) => vodLanguageLabel(a).localeCompare(vodLanguageLabel(b)));

/** Popular shortcuts shown before opening the full picker. */
export const POPULAR_VOD_LANGUAGE_CODES: readonly string[] = [
  "EN",
  "FR",
  "NL",
  "DE",
  "ES",
  "IT",
  "PT",
  "PL",
  "TR",
  "AR",
  "RU",
  "JA",
  "KO",
  "ZH",
];

export function isKnownVodLanguageCode(
  code: string | null | undefined
): boolean {
  const normalized = normalizeVodLanguageCode(code);
  return Boolean(normalized && VOD_LANGUAGE_LABELS[normalized]);
}

/** Detected catalog codes first, then popular shortcuts (deduped). */
export function buildVodLanguageFeaturedOptions(detected: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of detected) {
    const code = normalizeVodLanguageCode(raw);
    if (!code || seen.has(code)) continue;
    seen.add(code);
    out.push(code);
  }
  for (const code of POPULAR_VOD_LANGUAGE_CODES) {
    if (seen.has(code)) continue;
    seen.add(code);
    out.push(code);
  }
  return out;
}
