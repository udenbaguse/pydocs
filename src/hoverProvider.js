const vscode = require("vscode");
const loadDocs = require("./docsLoader");
const { scanTextForStringOrComment } = require("./textScanner");
const {
  resolveDocEntry,
  getHoverLabels,
  normalizeDocLanguage,
} = require("./docLocalization");

const DEFAULT_LANGUAGES = ["python"];
const docs = loadDocs();

const MAX_SCAN_CHARS = 200000;

/**
 * Buat tampilan Markdown untuk hover.
 *
 * @param {Record<string, unknown>} doc
 * @param {string} [languageId]
 * @param {string} [fallbackTitle]
 * @param {string} [docLanguage]
 */
function createMarkdown(
  doc,
  languageId,
  fallbackTitle = "",
  docLanguage = "en",
) {
  const markdown = new vscode.MarkdownString();
  const resolved = resolveDocEntry(doc, docLanguage, fallbackTitle);
  const labels = getHoverLabels(docLanguage);
  const codeLanguage = resolved.language || languageId || "plaintext";

  if (resolved.title) {
    markdown.appendMarkdown(`## ${resolved.title}\n\n`);
  }

  if (resolved.description) {
    markdown.appendMarkdown(`${resolved.description}\n\n`);
  }

  if (resolved.syntax) {
    markdown.appendMarkdown(`### ${labels.syntax}\n`);
    markdown.appendCodeblock(resolved.syntax, codeLanguage);
  }

  if (resolved.example) {
    markdown.appendMarkdown(`### ${labels.example}\n`);
    markdown.appendCodeblock(resolved.example, codeLanguage);
  }

  return markdown;
}

/**
 * Hindari hover aktif di dalam string atau comment sederhana.
 *
 * @param {import('vscode').TextDocument} document
 * @param {import('vscode').Position} position
 */
function isInsideStringOrComment(document, position) {
  const offset = document.offsetAt(position);
  let startPosition = new vscode.Position(0, 0);

  if (offset > MAX_SCAN_CHARS) {
    const windowStart = document.positionAt(offset - MAX_SCAN_CHARS);
    startPosition = new vscode.Position(windowStart.line, 0);
  }

  const textBeforePosition = document.getText(
    new vscode.Range(startPosition, position),
  );

  return scanTextForStringOrComment(textBeforePosition, document.languageId);
}

/**
 * Baca bahasa dokumentasi aktif dari pengaturan ekstensi VS Code.
 *
 * @returns {"en" | "id"}
 */
function getConfiguredDocLanguage() {
  const config = vscode.workspace.getConfiguration("pydocs");
  return normalizeDocLanguage(config.get("language", "en"));
}

/**
 * Buat hover provider reusable.
 *
 * Data hover dibaca dari file JSON di folder src/docs.
 * Key JSON harus sama dengan kata yang akan diberi hover.
 *
 * @param {{ languages?: string[], getLanguage?: () => string }} [options]
 */
function createHoverProvider(options = {}) {
  const languages = options.languages || DEFAULT_LANGUAGES;
  const getLanguage = options.getLanguage || getConfiguredDocLanguage;

  return vscode.languages.registerHoverProvider(languages, {
    provideHover(document, position) {
      const range = document.getWordRangeAtPosition(position);
      if (!range) return null;

      if (isInsideStringOrComment(document, range.start)) return null;

      const word = document.getText(range);
      if (!Object.prototype.hasOwnProperty.call(docs, word)) return null;

      const doc = docs[word];
      if (!doc || typeof doc !== "object") return null;

      const docLanguage = normalizeDocLanguage(getLanguage());

      return new vscode.Hover(
        createMarkdown(
          /** @type {Record<string, unknown>} */ (doc),
          document.languageId,
          word,
          docLanguage,
        ),
        range,
      );
    },
  });
}

module.exports = createHoverProvider;
