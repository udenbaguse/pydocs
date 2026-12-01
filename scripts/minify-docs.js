const fs = require("fs");
const path = require("path");

function main() {
  const rootDir = path.join(__dirname, "..");
  const docsJsonPath = path.join(rootDir, "src", "docs", "docs.json");
  const minifiedDocsPath = path.join(rootDir, "src", "docs", "docs.min.json");

  if (!fs.existsSync(docsJsonPath)) {
    throw new Error(`Merged docs not found: ${docsJsonPath}`);
  }

  const raw = fs.readFileSync(docsJsonPath, "utf8");
  const parsed = JSON.parse(raw);

  fs.writeFileSync(minifiedDocsPath, JSON.stringify(parsed), "utf8");

  console.log(
    `Minified docs written to: ${minifiedDocsPath} (${Object.keys(parsed).length} keys)`,
  );
}

main();
