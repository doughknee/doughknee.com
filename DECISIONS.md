# Decisions

- **2026-12-14 — Studio Catalogue direction (D01, D38, D02):** Built `doughknee.com` as a printed studio specimen catalogue (`§01 Work`, `§02 Sound & Picture`, `§03 Index`, `§04 Contact`) with numbered plate captions on real assets, Plus Jakarta Sans + IBM Plex Mono, and warm studio paper (`#F6F3EC`) + studio-at-night dark mode (`#151412`). Audited across Gemini + Claude Opus 5.5 + Codex Astra before build.
- **2026-12-14 — WCAG AA contrast split for terracotta (M02):** Light mode uses `#B53C1B` (5.22:1 on `#F6F3EC`), dark mode uses `#E2714A` (~5.8:1 on `#151412`), keeping `#D84A24` only for artwork/decorative hairlines.
- **2026-12-14 — Silent `/peggy/privacy/` preservation (Play compliance):** Removed Peggy marketing from `doughknee.com` per Brandon's direction while silently keeping `public/peggy/privacy/index.html` unlinked so `com.peggy.app` Play Console privacy URL stays live.
- **2026-12-14 — Zero-CLS editorial dimming in Index (D10, M05):** Filter tabs dim non-matching rows in place instead of collapsing height so footer/scroll position never shifts during interaction.
- **2026-12-14 — Single signature interactive moment (D21):** *Never More Sure* sleeve glides open on click (`transform` only, reduced-motion crossfade) and plays a real 20s MP3 excerpt of *Not Going Anywhere* with a persistent mini now-playing control in the sticky top bar.
