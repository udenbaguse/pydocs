const fs = require("fs");
const path = require("path");

const GENERATED_FILES = new Set(["docs.json", "docs.min.json"]);

/**
 * Merge all source JSON documentation files inside `docsDir`.
 *
 * @param {string} docsDir
 * @returns {Record<string, unknown>}
 */
function mergeDocs(docsDir) {
  const entries = fs
    .readdirSync(docsDir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));
  const merged = Object.create(null);
  const keySources = new Map();

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
    if (GENERATED_FILES.has(entry.name)) continue;

    const filePath = path.join(docsDir, entry.name);
    let parsed;

    try {
      parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to parse ${entry.name}: ${message}`);
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error(`Expected a JSON object in ${entry.name}`);
    }

    for (const key of Object.keys(parsed)) {
      if (Object.prototype.hasOwnProperty.call(merged, key)) {
        throw new Error(
          `Duplicate key "${key}" in ${entry.name} (already defined in ${keySources.get(key)})`,
        );
      }

      const value = parsed[key];
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error(`Expected an object entry for key "${key}" in ${entry.name}`);
      }

      merged[key] = value;
      keySources.set(key, entry.name);
    }
  }

  return merged;
}

function main() {
  const rootDir = path.join(__dirname, "..");
  const docsDir = path.join(rootDir, "src", "docs");
  const outputPath = path.join(docsDir, "docs.json");

  if (!fs.existsSync(docsDir)) {
    throw new Error(`Docs directory not found: ${docsDir}`);
  }

  const mergedDocs = mergeDocs(docsDir);
  fs.writeFileSync(outputPath, JSON.stringify(mergedDocs, null, 2), "utf8");

  console.log(
    `Merged docs written to: ${outputPath} (${Object.keys(mergedDocs).length} keys)`,
  );
}

if (require.main === module) {
  main();
}

module.exports = { mergeDocs };
