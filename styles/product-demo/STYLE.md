# Product & SaaS demo

Clean dark-slate product demonstration style for SaaS launches, developer tools, AI apps, and hardware feature showcases (`genre: "commercial"`).

## 1. Look

- Deep studio slate stage (`#0f141e`) with soft radial top lighting, rounded glass-chrome application windows (`#182030` + `#32415c` border), bright white/ice typography, and electric blue accent (`#3b82f6`, customizable per brand).

## 2. Helpers

- `kit.window({ key, x, y, w, h, title, url, asset, clip, t, lines, p })` — crisp macOS/browser frame displaying a real screenshot (`asset`), screen-recording clip (`clip`), or structured code UI lines.
- `kit.cursor({ key, from, to, clickAt, p })` — smooth pointer glide with crisp click ripple.
- `kit.callout({ key, x, y, to, title, sub, p })` — clean studio pointer badge highlighting a UI button or hardware spec.
- `kit.steps({ key, items, active, x, y, p })` — horizontal step progress strip (`01 Connect · 02 Automate · 03 Ship`).

## 3. What to avoid

- Unreadable tiny UI screenshots without zooming or magnifying the active control.
