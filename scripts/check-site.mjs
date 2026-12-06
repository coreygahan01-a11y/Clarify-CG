import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
const root = new URL("../dist/", import.meta.url);
const html = await readFile(new URL("index.html", root), "utf8");
assert(!html.includes("only the shell was deployed"), "Placeholder homepage");
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
for (const [, ref] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
  if (ref.startsWith("#")) assert(ids.has(ref.slice(1)), "Broken anchor: " + ref);
  else if (!/^[\w+.-]+:/.test(ref)) await access(new URL(ref, root));
}
const manifest = JSON.parse(await readFile(new URL("manifest.webmanifest",root)));
for (const {src} of manifest.icons) await access(new URL(src,root));
console.log("Homepage, navigation and manifest assets verified.");
