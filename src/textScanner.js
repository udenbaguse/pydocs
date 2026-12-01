const TEMPLATE_LANGUAGES = new Set([
  "javascript",
  "typescript",
  "javascriptreact",
  "typescriptreact",
]);
const HASH_COMMENT_LANGUAGES = new Set(["python", "php"]);
const HTML_COMMENT_LANGUAGES = new Set(["html", "markdown"]);
const TRIPLE_QUOTE_LANGUAGES = new Set(["python"]);
const FSTRING_LANGUAGES = new Set(["python"]);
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

const PYTHON_FSTRING_PREFIXES = new Set(["f", "rf", "fr"]);

/**
 * @param {string | undefined} char
 * @returns {boolean}
 */
function isIdentifierChar(char) {
  return Boolean(char && /[A-Za-z0-9_]/.test(char));
}

/**
 * Check whether the quote at `quoteIndex` is preceded by a Python f-string prefix
 * (`f`, `rf`, `fr`, case-insensitive).
 *
 * @param {string} text
 * @param {number} quoteIndex
 * @returns {boolean}
 */
function isPythonFStringPrefix(text, quoteIndex) {
  if (quoteIndex <= 0) return false;

  const oneBefore = text[quoteIndex - 1].toLowerCase();
  if (oneBefore !== "f" && oneBefore !== "r") return false;

  if (oneBefore === "f" && !isIdentifierChar(text[quoteIndex - 2])) {
    return true;
  }

  if (quoteIndex >= 2) {
    const twoBefore = text[quoteIndex - 2].toLowerCase() + oneBefore;
    if (
      PYTHON_FSTRING_PREFIXES.has(twoBefore) &&
      !isIdentifierChar(text[quoteIndex - 3])
    ) {
      return true;
    }
  }

  return false;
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

    if (mode.type === "string" || mode.type === "fstring") {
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
          continue;
        }
      } else if (char === mode.quote) {
        stack.pop();
        continue;
      }

      if (mode.type === "fstring" && char === "{") {
        if (next === "{") {
          index++;
        } else {
          stack.push({ type: "fstringExpr", braceDepth: 0 });
        }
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

    if (mode.type === "templateExpr" || mode.type === "fstringExpr") {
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

      const isFString =
        FSTRING_LANGUAGES.has(languageId) &&
        isPythonFStringPrefix(text, index);
      const stringType = isFString ? "fstring" : "string";

      if (
        TRIPLE_QUOTE_LANGUAGES.has(languageId) &&
        next === char &&
        text[index + 2] === char
      ) {
        stack.push({ type: stringType, quote: char, triple: true, escaped: true });
        index += 2;
        continue;
      }

      stack.push({ type: stringType, quote: char, triple: false, escaped: true });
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
  return (
    finalMode.type !== "code" &&
    finalMode.type !== "templateExpr" &&
    finalMode.type !== "fstringExpr"
  );
}

module.exports = {
  scanTextForStringOrComment,
  isPythonFStringPrefix,
};
