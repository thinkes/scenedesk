# Mixed-media collage & data

Editorial collage and data-journalism visual style inspired by *Vox* explainers (`genre: "commercial"`): tactile warm newsprint, torn-edge photo cutouts, yellow highlighter sweeps, press clippings, and animated bar/line data charts.

## 1. Look

- Warm newsprint paper (`#f2ede2`) with bold condensed headlines (`Barlow Semi Condensed`), vibrant yellow highlighter bars (`#ffe14d`), and editorial vermilion/blue data accents.

## 2. Helpers

- `kit.clipping({ key, x, y, w, h, kicker, headline, body, highlight, source, rotate, p })` — torn-paper newspaper/magazine clipping card with animated yellow highlighter sweep behind key words.
- `kit.chart({ key, x, y, w, h, type, title, data, unit, p })` — animated editorial bar or line chart (`data: [{ label, value, highlight? }]`).
- `kit.cutout({ key, x, y, w, h, asset, label, rotate, p })` — photo cutout framed with crisp white paper border and tape tab.
- `kit.highlight({ key, text, x, y, size, align, p })` — standalone bold statement with animated yellow marker sweep behind it.

## 3. What to avoid

- Crowding more than one chart and one clipping onto the same frame.
