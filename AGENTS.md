# doughknee.com (Studio Catalogue)

Personal portfolio and everything-me hub for Brandon Harris (`doughknee`), hosted on GitHub Pages at `https://doughknee.com`.

## Stack
- Vite + TypeScript + vanilla CSS (4px grid, self-hosted `Plus Jakarta Sans` + `IBM Plex Mono`, zero runtime framework bloat)
- Pure static output in `dist/` deployed via GitHub Actions Pages workflow

## Commands
- `npm run dev` — local Vite dev server
- `npm run build` — `tsc --noEmit && vite build`
- `npm run preview` — preview production `dist/`

## Guardrails
- Keep `public/peggy/privacy/index.html` intact (unlinked) so Google Play compliance for `com.peggy.app` never breaks.
- Never link unlisted YouTube videos (`P30`).
- Maintain WCAG AA contrast in both light (`#B53C1B` on `#F6F3EC`) and dark (`#E2714A` on `#151412`) themes, zero CLS (`M05`), and <=2 font families (`M08`).
