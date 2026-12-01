const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const os = require("node:os");
const path = require("node:path");

const { scanTextForStringOrComment } = require("../src/textScanner");
const {
  normalizeDocLanguage,
  resolveDocEntry,
  getHoverLabels,
} = require("../src/docLocalization");
const { mergeDocs } = require("../scripts/merge-docs");

test("scanTextForStringOrComment handles Python code, comments, and strings", () => {
  assert.equal(scanTextForStringOrComment("x = ", "python"), false);
  assert.equal(scanTextForStringOrComment("# ", "python"), true);
  assert.equal(scanTextForStringOrComment("# comment\n", "python"), false);
  assert.equal(scanTextForStringOrComment("s = 'hello ", "python"), true);
  assert.equal(scanTextForStringOrComment("s = 'hello' + ", "python"), false);
  assert.equal(scanTextForStringOrComment('s = """multi\nline ', "python"), true);
  assert.equal(scanTextForStringOrComment('s = """multi"""\n', "python"), false);
  assert.equal(scanTextForStringOrComment('s = "escaped \\" ', "python"), true);
});

test("scanTextForStringOrComment handles Python f-string expressions and escaped braces", () => {
  assert.equal(scanTextForStringOrComment('msg = f"hello {', "python"), false);
  assert.equal(scanTextForStringOrComment('msg = f"hello {len(x)} ', "python"), true);
  assert.equal(scanTextForStringOrComment('msg = f"hello {len(x)}" + ', "python"), false);
  assert.equal(scanTextForStringOrComment('msg = f"{{', "python"), true);
  assert.equal(scanTextForStringOrComment('msg = rf"""a={', "python"), false);
  assert.equal(scanTextForStringOrComment('msg = f"{ {"a": 1} ', "python"), false);
  assert.equal(scanTextForStringOrComment('printf("{', "python"), true);
});

test("mergeDocs merges src/docs and rejects duplicate keys", () => {
  const docsDir = path.resolve(__dirname, "..", "src", "docs");
  const merged = mergeDocs(docsDir);

  assert.ok(merged.def);
  assert.ok(merged.print);
  assert.ok(merged.map);
  assert.match(String(merged.map.description.en), /iterator/i);
  assert.match(String(merged.map.description.id), /iterator/i);

  for (const [key, entry] of Object.entries(merged)) {
    assert.equal(
      typeof entry.description,
      "object",
      `Expected localized description object for "${key}"`,
    );
    assert.ok(
      entry.description.en && entry.description.id,
      `Missing en/id translation for "${key}"`,
    );
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pydocs-merge-"));
  try {
    fs.writeFileSync(
      path.join(tmpDir, "a.json"),
      JSON.stringify({ print: { title: "print" } }),
    );
    fs.writeFileSync(
      path.join(tmpDir, "b.json"),
      JSON.stringify({ print: { title: "duplicate" } }),
    );

    assert.throws(() => mergeDocs(tmpDir), /Duplicate key "print"/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("mergeDocs rejects invalid entry values", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pydocs-invalid-"));
  try {
    fs.writeFileSync(
      path.join(tmpDir, "a.json"),
      JSON.stringify({ bad: "not-an-object" }),
    );

    assert.throws(() => mergeDocs(tmpDir), /Expected an object entry/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("loadDocs loads merged docs.json and supports fallback directory loading", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pydocs-loader-"));
  try {
    const loaderPath = path.resolve(__dirname, "..", "src", "docsLoader.js");
    const docsDir = path.join(tmpDir, "docs");
    fs.mkdirSync(docsDir, { recursive: true });
    fs.writeFileSync(
      path.join(docsDir, "custom.json"),
      JSON.stringify({ len: { title: "len(s)" } }),
    );

    // Copy docsLoader into temp dir so __dirname points to tmpDir
    const tempLoaderPath = path.join(tmpDir, "docsLoader.js");
    fs.copyFileSync(loaderPath, tempLoaderPath);
    delete require.cache[require.resolve(tempLoaderPath)];
    const loadDocsFromTmp = require(tempLoaderPath);

    const loaded = loadDocsFromTmp();
    assert.equal(loaded.len.title, "len(s)");
    assert.equal(Object.getPrototypeOf(loaded), null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("docLocalization resolves English, Indonesian, fallbacks, and labels", () => {
  assert.equal(normalizeDocLanguage("id"), "id");
  assert.equal(normalizeDocLanguage(" ID "), "id");
  assert.equal(normalizeDocLanguage("en"), "en");
  assert.equal(normalizeDocLanguage("fr"), "en");
  assert.equal(normalizeDocLanguage(undefined), "en");

  const entry = {
    title: "len(obj)",
    description: {
      en: "Returns item count.",
      id: "Mengembalikan jumlah item.",
    },
    syntax: "len(s)",
    example: "len([1, 2])",
  };

  assert.equal(resolveDocEntry(entry, "en").description, "Returns item count.");
  assert.equal(
    resolveDocEntry(entry, "id").description,
    "Mengembalikan jumlah item.",
  );
  assert.equal(resolveDocEntry(entry, "unknown").description, "Returns item count.");

  const plainEntry = { description: "Plain fallback" };
  assert.equal(resolveDocEntry(plainEntry, "id", "kw").title, "kw");
  assert.equal(resolveDocEntry(plainEntry, "id", "kw").description, "Plain fallback");

  const overrideEntry = {
    title: "custom",
    description: "Default EN",
    id: { description: "Deskripsi ID khusus" },
  };
  assert.equal(resolveDocEntry(overrideEntry, "id").description, "Deskripsi ID khusus");

  assert.deepEqual(getHoverLabels("en"), { syntax: "Syntax", example: "Example" });
  assert.deepEqual(getHoverLabels("id"), { syntax: "Sintaks", example: "Contoh" });
});

test("hoverProvider renders hover in configured language dynamically", () => {
  let activeLang = "en";
  let registeredProvider = null;

  class MockMarkdownString {
    constructor() {
      this.value = "";
    }
    appendMarkdown(text) {
      this.value += text;
    }
    appendCodeblock(code, lang) {
      this.value += `\`\`\`${lang}\n${code}\n\`\`\`\n`;
    }
  }

  class MockPosition {
    constructor(line, character) {
      this.line = line;
      this.character = character;
    }
  }

  class MockRange {
    constructor(start, end) {
      this.start = start;
      this.end = end;
    }
  }

  class MockHover {
    constructor(contents, range) {
      this.contents = contents;
      this.range = range;
    }
  }

  const mockVscode = {
    MarkdownString: MockMarkdownString,
    Position: MockPosition,
    Range: MockRange,
    Hover: MockHover,
    workspace: {
      getConfiguration: () => ({
        get: (_key, fallback) => activeLang ?? fallback,
      }),
    },
    languages: {
      registerHoverProvider: (_langs, provider) => {
        registeredProvider = provider;
        return { dispose() {} };
      },
    },
  };

  const originalLoad = Module._load;
  const providerPath = path.resolve(__dirname, "..", "src", "hoverProvider.js");
  delete require.cache[providerPath];
  Module._load = function (request, parent, isMain) {
    if (request === "vscode") return mockVscode;
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    const createHoverProvider = require(providerPath);
    createHoverProvider({ languages: ["python"] });
  } finally {
    Module._load = originalLoad;
  }

  const fakeDoc = {
    languageId: "python",
    getWordRangeAtPosition: () => new MockRange(new MockPosition(0, 0), new MockPosition(0, 3)),
    offsetAt: () => 0,
    getText: (range) => (range.start.character === 0 && range.end.character === 3 ? "len" : ""),
  };

  const enHover = registeredProvider.provideHover(fakeDoc, new MockPosition(0, 1));
  assert.match(enHover.contents.value, /Returns the number of items/);
  assert.match(enHover.contents.value, /### Syntax/);
  assert.match(enHover.contents.value, /### Example/);

  activeLang = "id";
  const idHover = registeredProvider.provideHover(fakeDoc, new MockPosition(0, 1));
  assert.match(idHover.contents.value, /Mengembalikan jumlah item/);
  assert.match(idHover.contents.value, /### Sintaks/);
  assert.match(idHover.contents.value, /### Contoh/);
});
