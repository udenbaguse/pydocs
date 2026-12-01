# Pydocs

Popup-hover Documentation for Python

Repository: https://github.com/udenbaguse/pydocs.git

## Features

- Simple hover documentation for VS Code.
- Hover content is stored as JSON in `src/docs`.
- Supports English (`en`) and Bahasa Indonesia (`id`) via the `pydocs.language` setting.
- Active languages: `python`.

## Settings

- `pydocs.language`: Choose `"en"` (English, default) or `"id"` (Bahasa Indonesia) in VS Code Settings (`Extensions -> Pydocs`).

## Structure

- `src/extension.js`: extension entry point.
- `src/hoverProvider.js`: reusable hover provider.
- `src/textScanner.js`: string/comment scanner (including Python f-strings).
- `src/docLocalization.js`: English/Indonesian localization helper for hover entries and labels.
- `src/docsLoader.js`: JSON documentation loader.
- `src/docs/keywords.json`: Python keyword documentation data.
- `src/docs/builtins.json`: Python built-in function and type documentation data.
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
    "description": {
      "en": "A short explanation.",
      "id": "Penjelasan singkat."
    },
    "syntax": "keyword(value)",
    "example": "keyword(\"example\")"
  }
}
```

The key, such as `keyword`, is the editor text that triggers the hover.

## Validation

```bash
npm run check
npm test
```

## Packaging

```bash
npm run package
```
