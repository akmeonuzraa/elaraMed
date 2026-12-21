// Verifies lib/bodyMapping.ts against the installed open-anatomy-3d catalog.
// Run: node body-mapping.test.mjs  (wired into CI frontend job)
import { readFileSync, existsSync } from "node:fs";

const catalogPath = new URL("./node_modules/open-anatomy-3d/catalog.json", import.meta.url);
if (!existsSync(catalogPath)) {
  console.log("SKIP: open-anatomy-3d not installed (run npm ci first)");
  process.exit(0);
}
const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
const catalogKeys = new Set(catalog.map((s) => s.key));
const systems = new Set(catalog.map((s) => s.system));

const src = readFileSync(new URL("./lib/bodyMapping.ts", import.meta.url), "utf8");
const block = src.split("ZONE_STRUCTURES")[1].split("};")[0];
const mapped = new Set([...block.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]));

let failures = 0;
const missing = [...mapped].filter((k) => !catalogKeys.has(k));
console.log(missing.length === 0 ? "PASS all mapped keys exist in catalog" : `FAIL missing keys: ${missing.join(", ")}`);
if (missing.length) failures++;

// View systems must exist in the catalog
for (const sys of ["skin", "skeleton", "nerves", "organs", "muscles"]) {
  const ok = systems.has(sys);
  console.log(`${ok ? "PASS" : "FAIL"} system '${sys}' in catalog`);
  if (!ok) failures++;
}

// Self-hosted .glb files (served from frontend/public/models/)
for (const f of ["anatomy-male.glb", "anatomy-female.glb", "ATTRIBUTION.md"]) {
  const exists = existsSync(new URL(`./public/models/${f}`, import.meta.url));
  console.log(`${exists ? "PASS" : "FAIL"} self-hosted models/${f} exists`);
  if (!exists) failures++;
}

console.log(failures === 0 ? "ALL BODY-MAPPING CHECKS PASSED" : `${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
