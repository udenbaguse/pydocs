# Pydocs

Popup-hover Documentation for Python

Repository: https://github.com/udenbaguse/pydocs.git

## Features

- Simple hover documentation for VS Code.
- Hover content is stored as JSON in `src/docs`.
- Active languages: `python`.

## Structure

- `src/extension.js`: extension entry point.
- `src/hoverProvider.js`: reusable hover provider.
- `src/docsLoader.js`: JSON documentation loader.
- `src/docs/example.json`: example documentation data.
- `webpack.config.js`: production bundle configuration.
- `scripts/merge-docs.js`: merges JSON hover docs before bundling.
- `scripts/minify-docs.js`: creates the minified docs file used by webpack.

## Running

```bash
npm install
npm run compile
```

Open this folder in VS Code, press `F5`, and choose the **Run Extension** configuration.
The launch configuration also runs `npm: compile` before starting the Extension Host.

## Adding Hover Data

Add a new key to any JSON file inside `src/docs`.

```json
{
  "keyword": {
    "title": "Hover title",
    "description": "A short explanation.",
    "syntax": "keyword(value)",
    "example": "keyword(\"example\");"
  }
}
```

The key, such as `keyword`, is the editor text that triggers the hover.

## Validation

```bash
npm run check
```

## Packaging

```bash
npm run package
```
