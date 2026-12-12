# The Avante Engine pin

`engine.lock.json` names a commit of `shycodelix/avante`. Three things have to be
true about it, and `scripts/check-engine-pin.mjs` checks all three:

1. **It is the commit this app is built against.** With a checkout path as the
   first argument, the script reads that checkout's `HEAD` and fails unless it
   matches the lock. Passing no path checks only that the lock is well-formed.
2. **It is reachable.** A full commit SHA proves nothing on its own: a commit
   made on one machine and never pushed builds there and nowhere else. When the
   checkout has an `origin/master`, the script asks git whether the pin is an
   ancestor of it (`merge-base --is-ancestor`).
3. **It is the tip of `master`.** Ancestry is not enough: a pin sixty commits
   behind the branch is still an ancestor, and it passed while claiming to be
   the engine this site builds against. `--remote` now compares the pin with the
   head of `origin/master` and fails with the distance in commits when the pin is
   behind it. `engine:pin` calls the same check, so a stale revision is written
   and then rejected, and the previous one comes back.

## Why the CI step passes `--fetch`

CI checks the engine out with `actions/checkout` at the pinned revision, which
leaves a detached HEAD with no remote-tracking refs. Without `--fetch` the
script would print `origin/master is not fetched here; reachability not checked`
and pass — a green tick for a check that did not run. With `--fetch` it creates
`origin/master` itself (`fetch origin master:refs/remotes/origin/master`, with a
`--depth 1` retry for shallow clones) and then does the ancestor check.

```sh
npm run check:engine                       # lock is well-formed
npm run check:engine -- .engine-source     # checkout is at the lock
npm run check:engine -- .engine-source --fetch  # and the pin is on master
```

The command appears as `npm run check:engine`, which is `node
scripts/check-engine-pin.mjs`.


## A scheduled run resolves its own revision

Moving the pin needs one fact that comes from `shycodelix/avante` itself: the
newest commit on `master` whose `Avante Engine` workflow finished successfully.
`scripts/engine-revision.mjs` reads that from the public API
(`…/actions/workflows/engine.yml/runs?branch=master&status=success`), checks the
branch and the conclusion again, and prints the revision. A scheduled run
therefore pins without a person and without a credential in another repository:
a cross-repository *dispatch* needs a token, a public read does not.

The workflow runs it daily after the engine's own nightly build, and a manual
run can still name a revision. A run that finds nothing to commit is only a pass
if the lock already names the resolved revision.

```sh
npm run engine:revision         # print the newest revision whose engine CI passed
npm run engine:pin -- <sha>     # pin one, after the remote check
```
