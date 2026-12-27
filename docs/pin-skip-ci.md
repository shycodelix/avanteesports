# Pin skip-CI guard (R-545)

`scripts/check-pin-skip-ci.mjs` reads local git data and fails when HEAD, or any of the last 25 commits that changed `engine.lock.json`, carries a `[skip ci]` or `[ci skip]` marker in its commit message. It names the commit and the file.

Run it locally:

```sh
npm run check:pin-ci
```

Run the tests:

```sh
npm run test:pin-ci
```

Enable the checked-in pre-push hook once per clone:

```sh
git config core.hooksPath .githooks
```

The full history walk needs fetched history. CI checkouts are shallow unless the workflow fetches more history, so the guard runs as a local and pre-push check; the test fixtures create their own full git histories and run in CI.

Final pass-72 pin: `2bc45c6dd42129568fae0a06bc4ad9fdb6d9cc37`, the newest Avante Engine run that passed (#1786: 15 checks success, 8 skipped, 0 failed). The esports pin move `ccc1b577c155` carries no skip marker, and the guard passes at this tip.
