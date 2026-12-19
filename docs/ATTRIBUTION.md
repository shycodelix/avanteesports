# Attribution

The rule, from Andy (2026-12-11): **a block that shows another source's data
credits that source, quietly, in the block.**

- Use `<SourceCredit label="…" href="…" />` from `src/components/source-credit.tsx`.
- Name the source as a reader can check it: `chiro.gg/data/query`, not "our
  data partner".
- Put it under the block, in the same card: one muted line, no logo wall.
- A block that counts only our own rows does not need one.
- Where it applies today: the chiro pro board, the live stats block (one line
  naming the providers it counted), and any future standings or schedule block.
- A credit is never a claim of a partnership; it says where the numbers came
  from.
- Sheep Esports (studied 2026-12-12, continued 2026-12-19 and 2026-12-20):
  layout and motion patterns only, recorded in `docs/REFERENCE.md` (R-155 adds
  the match list state tabs, match detail scoreboard, team presentation and
  truthful form empty state). No Sheep code, copy, logo, photography or data is
  included. Match rows and form blocks read Avante's own provider board, credit
  the providers in the block, and render no rows when the provider returns none.
