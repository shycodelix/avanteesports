# Client JS budgets

`scripts/js-budgets.mjs` gzips every JavaScript file in `.next/static/chunks`
after a build and compares the total and the largest single chunk against
`docs/js-budgets.json`.

```bash
npm run build
node scripts/js-budgets.mjs          # enforce
node scripts/js-budgets.mjs --report # print only
```

It reports the ten largest chunks, so a regression is attributable to a file
rather than to a route nobody can see. The ceilings in `js-budgets.json` are a
deliberately loose first pair, chosen to catch a runaway dependency rather than
to police a route:

| Figure | Ceiling |
| --- | --- |
| Total client JS, gzipped | 2600 kB |
| Largest single chunk | 700 kB |

## Baseline

The ceilings are the latest measured CI build (27 chunks, 319.2 kB total, largest
chunk 71.3 kB — the lookbook gained the stacked-wordmark jersey variant) plus
about 10%: `351 kB` total and `79 kB` for one chunk. CI runs the script without
`--report`, so a build that grows past either figure fails instead of being
noticed later.

When a dependency is added deliberately, re-measure and raise the number in the
same commit, with the reason in the message — a budget that is quietly lifted is
not a budget.

A route-level budget (a figure per page rather than per chunk) needs Next's
per-route output, which is not a stable file format across versions; until then
this measures what a browser is actually sent.
