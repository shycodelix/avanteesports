import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

// eslint and eslint-config-next are pinned devDependencies, so the resolver finds
// them in node_modules; the PATH scan stays for an isolated npm exec cache.
const moduleRoots = [
  path.join(process.cwd(), "node_modules"),
  ...(process.env.PATH ?? "")
    .split(path.delimiter)
    .map((entry) => path.resolve(entry, "..")),
];
const modulesRoot = moduleRoots.find((root) =>
  existsSync(path.join(root, "eslint-config-next", "package.json")),
);

if (!modulesRoot) {
  throw new Error("Run ESLint through `npm run lint` so its pinned config is available.");
}

const requireFromTools = createRequire(path.join(modulesRoot, "eslint-config-loader.cjs"));

async function loadConfig(name) {
  const configPath = requireFromTools.resolve(name);
  const loaded = await import(pathToFileURL(configPath).href);
  const config = loaded.default ?? loaded;
  return Array.isArray(config) ? config : [config];
}

const [nextVitals, nextTypescript] = await Promise.all([
  loadConfig("eslint-config-next/core-web-vitals"),
  loadConfig("eslint-config-next/typescript"),
]);

const config = [
  ...nextVitals,
  ...nextTypescript,
  {
    name: "avante/ignores",
    // `.engine-source/` is the pinned Avante Engine checkout CI reads for its
    // own tests; the engine's scripts are linted by the engine's repository.
    ignores: ["**/node_modules/**", ".next/**", "out/**", "build/**", ".engine-source/**", "next-env.d.ts"],
  },
];

export default config;
