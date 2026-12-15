# doughknee.com (Dual-Mode Bento)

Personal portfolio and everything-me hub for Brandon Harris (`doughknee`), hosted on GitHub Pages at `https://doughknee.com`.

One page, one DOM, two approved designs: **Daylight Desk** (`data-theme="light"`) and **True Black Architectural** (`data-theme="dark"`). First visit follows the system; the top-bar toggle saves the choice in `localStorage` (`theme`).

## Stack
- Vite + TypeScript + vanilla CSS (4px grid, self-hosted `Plus Jakarta Sans` + `IBM Plex Mono`, zero runtime framework bloat)
- Pure static output in `dist/` deployed via GitHub Actions Pages workflow

## Layout of the code
- `index.html` — all content and metadata, plus the inline `<head>` script that sets the theme before first paint.
- `src/style.css` — shared rules first, then one nested block per theme (`[data-theme="light"] { … }`, `[data-theme="dark"] { … }`). Vite flattens the nesting at build (`cssTarget` in `vite.config.ts`).
- `src/main.ts` — progressive enhancement only: filter, theme, copy, AspectShift modes, Scrollr ticker and video, RelentNet switcher, audio preview.
- `public/media/` — only files the page references. Delete a file when its last reference goes.

## Commands
- `npm run dev` — local Vite dev server
- `npm run build` — `tsc --noEmit && vite build`
- `npm run preview` — preview production `dist/`

## Guardrails
- Keep `public/peggy/privacy/index.html` intact (unlinked) so Google Play compliance for `com.peggy.app` never breaks.
- Never link unlisted YouTube videos (`P30`).
- Any visual change has to be made and checked in **both** themes at 390, 768 and 1440px. The mockups are approved (`D34`): don't redesign either system.
- WCAG AA contrast in both themes. Light: text accent `#B53C1B` (hairlines `#C23B1A`), muted `#5A5750`, on paper `#F3F1EC`, white and stone `#EAE7DF`. Dark: ink `#F3F2EE`, muted `#9A9892`, lime `#C6FF3D`, on cells `#0C0C0E`.
- Nothing moves on interaction (`M05`): filters dim in place and set `inert`, image swaps happen inside fixed boxes, every label that changes shares a grid cell with its alternate. Ticker cell widths are pinned for the same reason.
- At most 2 font families and the 8 sizes listed at the top of `style.css` (`M08`); spacing in multiples of 4 (`M09`).
- No gradient text, sparkles, rainbow pills, fake browser chrome, boxed stats or monogram squares.
- The page must stay usable without JS: controls that need script carry `js-only`, every destination is a real link, the audio falls back to native controls, and anything a switch would have revealed (OBS packs, the Cambridge capture, the Scrollr recording) has a plain `nojs-only` link.
- Images other than the portrait are `loading="lazy"` in the markup and switched to eager by `main.ts` when the portrait lands. Keep that pairing: plain eager costs about 0.7s of phone LCP, plain lazy leaves them unloaded until scroll.
