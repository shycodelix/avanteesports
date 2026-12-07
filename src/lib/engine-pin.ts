import lock from "../../engine.lock.json";

/**
 * What this repository pins, read straight from `engine.lock.json` — the file
 * whose only writer is the scheduled pin job, and whose only content is a
 * public claim: the engine repository is public, and so is the commit it
 * names. The links point at that exact commit and at the engine workflow whose
 * green run chose it, so a health reader can see both the claim and its proof.
 */
export const enginePin = {
  repository: lock.repository,
  revision: lock.revision,
  short: lock.revision.slice(0, 7),
  commit: `https://github.com/${lock.repository}/commit/${lock.revision}`,
  runs: `https://github.com/${lock.repository}/actions/workflows/engine.yml`,
};
