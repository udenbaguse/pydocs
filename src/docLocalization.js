const DEFAULT_DOC_LANGUAGE = "en";
const SUPPORTED_DOC_LANGUAGES = new Set(["en", "id"]);

const HOVER_LABELS = {
  en: {
    syntax: "Syntax",
    example: "Example",
  },
  id: {
    syntax: "Sintaks",
    example: "Contoh",
  },
};

/**
 * Normalize a configured documentation language code.
 *
 * @param {unknown} lang
 * @returns {"en" | "id"}
 */
function normalizeDocLanguage(lang) {
  if (typeof lang !== "string") return DEFAULT_DOC_LANGUAGE;
  const normalized = lang.trim().toLowerCase();
  if (SUPPORTED_DOC_LANGUAGES.has(normalized)) {
    return /** @type {"en" | "id"} */ (normalized);
  }
  return DEFAULT_DOC_LANGUAGE;
}

/**
 * Resolve a field that may be either a plain string or a `{ en, id }` map.
 *
 * @param {unknown} value
 * @param {"en" | "id"} lang
 * @returns {string}
 */
function resolveLocalizedValue(value, lang) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";

  const record = /** @type {Record<string, unknown>} */ (value);
  if (typeof record[lang] === "string" && record[lang]) {
    return record[lang];
  }
  if (
    typeof record[DEFAULT_DOC_LANGUAGE] === "string" &&
    record[DEFAULT_DOC_LANGUAGE]
  ) {
    return record[DEFAULT_DOC_LANGUAGE];
  }

  for (const candidate of Object.values(record)) {
    if (typeof candidate === "string" && candidate) {
      return candidate;
    }
  }

  return "";
}

/**
 * Resolve a documentation entry for the active UI language.
 * Supports field-level `{ en, id }` maps as well as optional `doc[lang]` or `doc.locales[lang]` overrides.
 *
 * @param {Record<string, unknown>} doc
 * @param {unknown} language
 * @param {string} [fallbackTitle]
 * @returns {{ title: string, description: string, syntax: string, example: string, language: string }}
 */
function resolveDocEntry(doc, language, fallbackTitle = "") {
  const lang = normalizeDocLanguage(language);
  const localesBlock =
    doc.locales && typeof doc.locales === "object" && !Array.isArray(doc.locales)
      ? /** @type {Record<string, unknown>} */ (doc.locales)[lang]
      : undefined;
  const directLocaleBlock = doc[lang];
  const localeOverride =
    (directLocaleBlock &&
    typeof directLocaleBlock === "object" &&
    !Array.isArray(directLocaleBlock)
      ? /** @type {Record<string, unknown>} */ (directLocaleBlock)
      : undefined) ||
    (localesBlock &&
    typeof localesBlock === "object" &&
    !Array.isArray(localesBlock)
      ? /** @type {Record<string, unknown>} */ (localesBlock)
      : undefined);

  const pick = (field) => {
    if (localeOverride && field in localeOverride) {
      const overridden = resolveLocalizedValue(localeOverride[field], lang);
      if (overridden) return overridden;
    }
    return resolveLocalizedValue(doc[field], lang);
  };

  return {
    title: pick("title") || fallbackTitle,
    description: pick("description"),
    syntax: pick("syntax"),
    example: pick("example"),
    language: pick("language"),
  };
}

/**
 * Get localized section headings for hover markdown.
 *
 * @param {unknown} language
 * @returns {{ syntax: string, example: string }}
 */
function getHoverLabels(language) {
  const lang = normalizeDocLanguage(language);
  return HOVER_LABELS[lang];
}

module.exports = {
  DEFAULT_DOC_LANGUAGE,
  normalizeDocLanguage,
  resolveLocalizedValue,
  resolveDocEntry,
  getHoverLabels,
};
