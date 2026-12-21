# AI SDLC Radar

A view of AI-assisted software delivery and QA: a radar of signals, how each one has moved over time, and every daily edition.

The site is static and served by GitHub Pages from `docs/` on `main`.

| Path | What it is |
|---|---|
| `content/board/` | One JSON file per board review. The newest is the current board. |
| `content/editions/` | Daily editions |
| `content/archive.json` | Title and one-line summary of every edition |
| `content/weekend/` | Retired weekend digests |
| `tools/build.py` | Builds `docs/data/` and the edition link pages from `content/` |
| `docs/index.html`, `site.css`, `site.js` | The site itself |

To publish an edition or a board review, follow [PUBLISHING.md](PUBLISHING.md). To preview locally: `python3 -m http.server -d docs`.
