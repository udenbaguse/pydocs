const vscode = require("vscode");
const loadDocs = require("./docsLoader");

const DEFAULT_LANGUAGES = ["python"];
const docs = loadDocs();

const MAX_SCAN_CHARS = 200000;
const TEMPLATE_LANGUAGES = new Set([
  "javascript",
  "typescript",
  "javascriptreact",
  "typescriptreact",
]);
const HASH_COMMENT_LANGUAGES = new Set(["python", "php"]);
const HTML_COMMENT_LANGUAGES = new Set(["html", "markdown"]);
const TRIPLE_QUOTE_LANGUAGES = new Set(["python"]);
const RAW_BACKTICK_LANGUAGES = new Set(["go"]);
const NON_SLASH_COMMENT_LANGUAGES = new Set([
  "python",
  "json",
  "html",
  "markdown",
  "css",
]);
const NON_BLOCK_COMMENT_LANGUAGES = new Set([
  "python",
  "json",
  "html",
  "markdown",
]);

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
 * Scan source text up to the target position to determine if it is inside a string or comment.
 *
 * @param {string} text
 * @param {string} languageId
 * @returns {boolean}
 */
function scanTextForStringOrComment(text, languageId) {
  /** @type {Array<{ type: string, braceDepth?: number, quote?: string, triple?: boolean, escaped?: boolean }>} */
  const stack = [{ type: "code" }];
  const top = () => stack[stack.length - 1];

  for (let index = 0; index < text.length; index++) {
    const mode = top();
    const char = text[index];
    const next = text[index + 1];

    if (mode.type === "lineComment") {
      if (char === "\n" || char === "\r") {
        stack.pop();
      }
      continue;
    }

    if (mode.type === "blockComment") {
      if (char === "*" && next === "/") {
        stack.pop();
        index++;
      }
      continue;
    }

    if (mode.type === "htmlComment") {
      if (char === "-" && next === "-" && text[index + 2] === ">") {
        stack.pop();
        index += 2;
      }
      continue;
    }

    if (mode.type === "string") {
      if (mode.escaped !== false && char === "\\") {
        index++;
        continue;
      }

      if (mode.triple) {
        if (
          char === mode.quote &&
          next === mode.quote &&
          text[index + 2] === mode.quote
        ) {
          stack.pop();
          index += 2;
        }
        continue;
      }

      if (char === mode.quote) {
        stack.pop();
      }
      continue;
    }

    if (mode.type === "template") {
      if (char === "\\") {
        index++;
        continue;
      }

      if (char === "$" && next === "{") {
        stack.push({ type: "templateExpr", braceDepth: 0 });
        index++;
        continue;
      }

      if (char === "`") {
        stack.pop();
      }
      continue;
    }

    if (mode.type === "templateExpr") {
      if (char === "{") {
        mode.braceDepth = (mode.braceDepth || 0) + 1;
        continue;
      }

      if (char === "}") {
        if ((mode.braceDepth || 0) > 0) {
          mode.braceDepth -= 1;
        } else {
          stack.pop();
        }
        continue;
      }
    }

    if (HTML_COMMENT_LANGUAGES.has(languageId)) {
      if (
        char === "<" &&
        next === "!" &&
        text[index + 2] === "-" &&
        text[index + 3] === "-"
      ) {
        stack.push({ type: "htmlComment" });
        index += 3;
      }
      continue;
    }

    if (
      !NON_SLASH_COMMENT_LANGUAGES.has(languageId) &&
      char === "/" &&
      next === "/"
    ) {
      stack.push({ type: "lineComment" });
      index++;
      continue;
    }

    if (
      !NON_BLOCK_COMMENT_LANGUAGES.has(languageId) &&
      char === "/" &&
      next === "*"
    ) {
      stack.push({ type: "blockComment" });
      index++;
      continue;
    }

    if (HASH_COMMENT_LANGUAGES.has(languageId) && char === "#") {
      stack.push({ type: "lineComment" });
      continue;
    }

    if (char === "'" || char === '"') {
      if (languageId === "json" && char === "'") continue;

      if (
        TRIPLE_QUOTE_LANGUAGES.has(languageId) &&
        next === char &&
        text[index + 2] === char
      ) {
        stack.push({ type: "string", quote: char, triple: true, escaped: true });
        index += 2;
        continue;
      }

      stack.push({ type: "string", quote: char, triple: false, escaped: true });
      continue;
    }

    if (char === "`") {
      if (TEMPLATE_LANGUAGES.has(languageId)) {
        stack.push({ type: "template" });
        continue;
      }

      if (RAW_BACKTICK_LANGUAGES.has(languageId)) {
        stack.push({ type: "string", quote: "`", triple: false, escaped: false });
      }
    }
  }

  const finalMode = top();
  return finalMode.type !== "code" && finalMode.type !== "templateExpr";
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
