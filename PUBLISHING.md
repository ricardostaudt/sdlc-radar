# Publishing

Never edit anything in `docs/data/`, `docs/editions/` or `docs/weekend/` by hand. Edit `content/`, then build.

## Every weekday: the edition

1. Add `content/editions/YYYY-MM-DD.html`, using the newest edition in that folder as the model. Its "Radar summary" table is what feeds the Trends page, so each row must use the signal's exact board title, or be marked `New candidate, <sector>.`
2. Add its entry at the top of `content/archive.json`: `date`, `type` (`daily`), `title` (the first signal's headline) and `summary` (one line).
3. Never include the LinkedIn draft. It is email-only.
   Leave out the company name and the subtitle line under the title too. Both are email-only.
4. Build, check and commit (below).

This updates the latest edition, the archive, the evidence marks and the trend words. It does not change any signal's stage.

## Every Friday: the board review

Do this before writing the Friday edition, so its stages match the new board.

1. Read every edition since the newest file in `content/board/`. If a Friday was missed, that covers the skipped week too.
2. Decide on each signal: promote, move back, keep or drop. Also decide on each new candidate. "No moves" is a valid result: save the board file with the new date anyway, so the site shows the review happened.
3. Copy the newest board file to `content/board/YYYY-MM-DD.json`, set `date` and `label`, and make the changes there. Never edit an older board file.

### Signals that lose ground

Evidence against a signal counts as much as evidence for it.

- **Move back** when recent evidence weakens the case for its current stage.
- **Drop** when the practice was replaced, absorbed into another signal, proved wrong, or became so standard that it no longer needs tracking.
- The build lists signals that no edition has mentioned in the last 20. Each one needs a decision: keep it and say why in `why`, move it back, or drop it. Silence alone is not a reason to drop.

To drop a signal, remove it from `radar` and record the reason in the same file:

    "dropped": [{"id": "example-id", "reason": "One or two plain sentences the reader will see."}]

`dropped` lists only what this review dropped, so clear it when you copy the file. The build fails if a signal disappears without a reason. A dropped signal keeps its page, evidence and lane on Trends, and stays visible on the radar's rim for four weeks.

A signal that comes back keeps its original `id`. When a candidate joins under a different title, list the old title in the signal's `aliases`.

Stages are `production`, `experiment` and `watch`. Sectors are `engineering-flow`, `governance`, `qa-testing` and `tooling`. The `x` and `y` values in older files are no longer used.

## Build, check, commit

    pip install beautifulsoup4
    python3 tools/build.py

If the build stops, it writes nothing and lists what to fix. Commit `content/` and `docs/` together to `main`. GitHub Pages then updates the site.
