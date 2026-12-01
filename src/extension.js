const createHoverProvider = require("./hoverProvider");

/**
 * Entry point when the extension is activated.
 *
 * @param {import('vscode').ExtensionContext} context
 */
function activate(context) {
  const hoverProvider = createHoverProvider({
    languages: [
    "python"
],
  });

  context.subscriptions.push(hoverProvider);

  console.log("Pydocs is active.");
}

function deactivate() {}

module.exports = {
  activate,
  deactivate,
};
