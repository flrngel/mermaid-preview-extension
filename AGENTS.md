# Repository Guidelines

## Project Structure & Module Organization
Source code lives in `src/` and is organized by extension surface:
- `src/sidepanel/`: React app shown in the Chrome side panel (`sidepanel.html`).
- `src/fullscreen/`: Full-screen Mermaid preview page (`fullscreen.html`).
- `src/content/`: Content-script entry for tab injection and styling.
- `src/background/`: Extension service worker and background lifecycle hooks.

Project entry files: `background.html`/`sidepanel.html`/`fullscreen.html` (bundled copies in `dist`).
Static assets and extension manifest are in `public/` (`manifest.json`, icons).
Build artifacts are written to `dist/`.

## Build, Test, and Development Commands
- `npm install` — install dependencies.
- `npm run dev` — start Vite dev server.
- `npm run build` — run `tsc` then `vite build` and output to `dist/`.
- `npm run preview` — preview the build locally.

Typical dev loop: edit code → `npm run build` → load `dist/` in `chrome://extensions` (developer mode).

## Coding Style & Naming Conventions
- Language: TypeScript + React with `strict` compiler options (`noUnusedLocals`, `noUnusedParameters`, `strict`).
- Use 2-space indentation, semicolons, and single quotes to match existing files.
- Components: PascalCase file/named exports (`App.tsx`, `SettingsModal.tsx`).
- Hooks/state/helpers: camelCase (`useEffect`, `handleCodeChange`).
- Prefer colocating UI and logic with the feature entry file in the same folder.
- Keep CSS adjacent (`index.css`) or scoped to component files when practical.

## Testing Guidelines
- No automated test runner is configured in this repo currently.
- Validate changes manually by rebuilding and loading the extension.
- For each change, confirm: side panel opens, editor updates, Mermaid renders, settings persist in `chrome.storage`, and fullscreen view works.
- If you add tests, use colocated file names like `*.test.tsx` and cover settings + rendering flows first.

## Commit & Pull Request Guidelines
- Existing history uses short, imperative commits (for example: `rename`, `update README.md`).
- Continue with concise imperative subjects and keep them under ~72 characters.
- PRs should include: summary, why change was needed, manual test steps, and any UI/screenshots for visual behavior changes.

## Security & Configuration Notes
- `public/manifest.json` defines extension permissions (`sidePanel`, `activeTab`, `storage`, `contextMenus`, `<all_urls>` host access).
- Minimize permission changes and document rationale whenever updating `manifest.json`.
