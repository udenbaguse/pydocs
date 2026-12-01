const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { scanTextForStringOrComment } = require("../src/textScanner");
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
  assert.match(String(merged.map.description), /iterator/i);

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
