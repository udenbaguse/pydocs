const fs = require("fs");
const path = require("path");

class CopyDocsPlugin {
  apply(compiler) {
    compiler.hooks.afterEmit.tap("CopyDocsPlugin", (compilation) => {
      const sourcePath = path.resolve(__dirname, "src/docs/docs.min.json");
      const outputDir =
        compilation.outputOptions.path || path.resolve(__dirname, "out");
      const targetPath = path.join(outputDir, "docs", "docs.json");

      if (!fs.existsSync(sourcePath)) {
        throw new Error(`Minified docs not found: ${sourcePath}`);
      }

      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.copyFileSync(sourcePath, targetPath);
    });
  }
}

module.exports = {
  mode: "production",
  target: "node",
  entry: "./src/extension.js",
  output: {
    path: path.resolve(__dirname, "out"),
    filename: "extension.js",
    library: {
      type: "commonjs2",
    },
    clean: true,
  },
  externals: {
    vscode: "commonjs vscode",
  },
  resolve: {
    extensions: [".js"],
  },
  plugins: [new CopyDocsPlugin()],
};
