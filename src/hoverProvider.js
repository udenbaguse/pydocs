const vscode = require("vscode");
const loadDocs = require("./docsLoader");
const { scanTextForStringOrComment } = require("./textScanner");

const DEFAULT_LANGUAGES = ["python"];
const docs = loadDocs();

const MAX_SCAN_CHARS = 200000;

/**
 * Buat tampilan Markdown untuk hover.
 *
 * @param {{ title?: string, description?: string, syntax?: string, example?: string, language?: string }} doc
 * @param {string} [languageId]
 * @param {string} [fallbackTitle]
 */
function createMarkdown(doc, languageId, fallbackTitle = "") {
  const markdown = new vscode.MarkdownString();
  const title = doc.title || fallbackTitle;
  const codeLanguage = doc.language || languageId || "plaintext";

  if (title) {
    markdown.appendMarkdown(`## ${title}\n\n`);
  }

  if (doc.description) {
    markdown.appendMarkdown(`${doc.description}\n\n`);
  }

  if (doc.syntax) {
    markdown.appendMarkdown("### Syntax\n");
    markdown.appendCodeblock(doc.syntax, codeLanguage);
  }

  if (doc.example) {
    markdown.appendMarkdown("### Example\n");
    markdown.appendCodeblock(doc.example, codeLanguage);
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
 * Buat hover provider reusable.
 *
 * Data hover dibaca dari file JSON di folder src/docs.
 * Key JSON harus sama dengan kata yang akan diberi hover.
 *
 * @param {{ languages?: string[] }} [options]
 */
function createHoverProvider(options = {}) {
  const languages = options.languages || DEFAULT_LANGUAGES;

  return vscode.languages.registerHoverProvider(languages, {
    provideHover(document, position) {
      const range = document.getWordRangeAtPosition(position);
      if (!range) return null;

      if (isInsideStringOrComment(document, range.start)) return null;

      const word = document.getText(range);
      if (!Object.prototype.hasOwnProperty.call(docs, word)) return null;

      const doc = docs[word];
      if (!doc || typeof doc !== "object") return null;

      return new vscode.Hover(
        createMarkdown(doc, document.languageId, word),
        range,
      );
    },
  });
}

module.exports = createHoverProvider;
