const fs = require("fs");
const path = require("path");

const GENERATED_FILES = new Set(["docs.json", "docs.min.json"]);

/**
 * Load hover documentation from merged `docs.json`, or fall back to reading
 * individual JSON files inside `src/docs`.
 *
 * @returns {Record<string, { title?: string, description?: string, syntax?: string, example?: string, language?: string }>}
 */
function loadDocs() {
  // Saat dibundle ke out/extension.js, `__dirname` akan mengarah ke folder bundel.
  const docsDir = path.join(__dirname, "docs");
  const docsJsonPath = path.join(docsDir, "docs.json");
  const allDocs = Object.create(null);

  // Prefer file gabungan (lebih cepat)
  if (fs.existsSync(docsJsonPath)) {
    const parsed = JSON.parse(fs.readFileSync(docsJsonPath, "utf8"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      Object.assign(allDocs, parsed);
    }
    return allDocs;
  }

  // Fallback: load semua file json jika docs.json belum tersedia
  if (!fs.existsSync(docsDir)) return allDocs;

  const entries = fs
    .readdirSync(docsDir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
    if (GENERATED_FILES.has(entry.name)) continue;

    const filePath = path.join(docsDir, entry.name);
    const json = JSON.parse(fs.readFileSync(filePath, "utf8"));

    if (json && typeof json === "object" && !Array.isArray(json)) {
      Object.assign(allDocs, json);
    }
  }

  return allDocs;
}

module.exports = loadDocs;
