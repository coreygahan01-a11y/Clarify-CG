import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { access, readdir, readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../dist/", import.meta.url);
const repo = new URL("../", import.meta.url);

async function exists(url) {
  try {
    await access(url);
    return true;
  } catch {
    return false;
  }
}

async function walk(dirUrl, prefix = "") {
  const entries = await readdir(dirUrl, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const rel = prefix + entry.name;
    if (entry.isDirectory()) files.push(...(await walk(new URL(entry.name + "/", dirUrl), rel + "/")));
    else files.push(rel);
  }
  return files;
}

function idsIn(html) {
  return new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
}

function localRefs(html) {
  return [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
}

function assertSafeMarkup(html, label) {
  assert(!/\son[a-z]+\s*=/i.test(html), `${label} has inline event handlers`);
  assert(!/javascript:/i.test(html), `${label} has a javascript: URL`);
  assert(!/data:text\/html/i.test(html), `${label} has a data:text/html URL`);
  assert.equal((html.match(/<html[\s>]/gi) || []).length, 1, `${label} should have one <html>`);
  assert.equal((html.match(/<\/html>/gi) || []).length, 1, `${label} should have one </html>`);
  assert.equal((html.match(/<body[\s>]/gi) || []).length, 1, `${label} should have one <body>`);
  assert.equal((html.match(/<\/body>/gi) || []).length, 1, `${label} should have one </body>`);
  assert(!/localStorage\s*=\s*\{/.test(html), `${label} stubs localStorage`);
}

async function assertPage(rel, { allowRootAbsolute = false } = {}) {
  const html = await readFile(new URL(rel, root), "utf8");
  assertSafeMarkup(html, rel);
  assert(/<html[^>]*\slang="en"/i.test(html), `${rel} is missing lang=en`);
  assert(/<meta[^>]*name="viewport"/i.test(html), `${rel} is missing a viewport meta tag`);
  assert(/<title>[^<]+<\/title>/i.test(html), `${rel} is missing a title`);
  const ids = idsIn(html);
  const pageDir = new URL(rel.replace(/[^/]+$/, ""), root);
  for (const ref of localRefs(html)) {
    if (ref.startsWith("#")) {
      assert(ids.has(ref.slice(1)), `Broken anchor in ${rel}: ${ref}`);
      continue;
    }
    if (/^[\w+.-]+:/.test(ref)) continue;
    if (ref.startsWith("/")) {
      assert(allowRootAbsolute, `${rel} uses root-absolute path ${ref}`);
      continue;
    }
    const target = new URL(ref, pageDir);
    const path = fileURLToPath(target);
    if (await exists(target)) continue;
    if (await exists(new URL(ref.replace(/\/?$/, "/index.html"), pageDir))) continue;
    assert.fail(`Missing local asset from ${rel}: ${ref} (${path})`);
  }
  return html;
}

const html = await assertPage("index.html");
assert(!html.includes("only the shell was deployed"), "Placeholder homepage");
assert(html.includes('href="#main"') || html.includes('href="#content"'), "Homepage needs a skip link");
assert(html.includes('id="main"'), "Homepage needs a main landmark id");
assert(html.includes("register-sw.js"), "Homepage should register the service worker");
assert(html.includes('rel="apple-touch-icon"'), "Homepage needs an apple-touch-icon");
assert(!/outline:\s*none/.test(html), "Homepage CSS should keep a visible focus outline");

const money = await assertPage("money-finder/index.html");
assert(money.includes('href="../') || money.includes('href="../index.html"'), "Money-Finder home link must be relative");
assert(!/href="\/"/.test(money), "Money-Finder should not use href=\"/\"");
assert(money.includes("bot-system-prompt.md"), "Money-Finder is missing the prompt download");
assert(money.includes("compliance-guardrail-SKILL.md"), "Money-Finder is missing the compliance download");

const notFound = await assertPage("404.html");
const inlineScript = notFound.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert(inlineScript, "404 page needs an inline recovery script");
const scriptHash = createHash("sha256").update(inlineScript).digest("base64");
const vercel = JSON.parse(await readFile(new URL("vercel.json", repo), "utf8"));
const csp = vercel.headers
  .flatMap((entry) => entry.headers)
  .find((header) => header.key === "Content-Security-Policy")?.value;
assert(csp?.includes(`'sha256-${scriptHash}'`), "CSP hash must match the 404 recovery script");

const manifest = JSON.parse(await readFile(new URL("manifest.webmanifest", root), "utf8"));
assert(manifest.name && manifest.start_url && manifest.display, "Manifest is missing required fields");
const iconSrcs = manifest.icons.map((icon) => icon.src);
assert(iconSrcs.some((src) => src.endsWith(".png")), "Manifest needs PNG icons for installability");
for (const icon of manifest.icons) {
  await access(new URL(icon.src, root));
  if (icon.src.endsWith(".png")) {
    const buf = await readFile(new URL(icon.src, root));
    assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", `${icon.src} is not a PNG`);
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    if (icon.sizes && icon.sizes !== "any") {
      const [w, h] = icon.sizes.split("x").map(Number);
      assert.equal(width, w, `${icon.src} width`);
      assert.equal(height, h, `${icon.src} height`);
    }
  }
}
assert(
  manifest.icons.some((icon) => icon.sizes === "192x192" && icon.type === "image/png"),
  "Manifest needs a 192x192 PNG icon"
);
assert(
  manifest.icons.some((icon) => icon.sizes === "512x512" && icon.type === "image/png"),
  "Manifest needs a 512x512 PNG icon"
);

for (const file of [
  "icon.svg",
  "apple-touch-icon.png",
  "sw.js",
  "register-sw.js",
  "images/small-habits-steady-days.webp",
  "money-finder/bot-system-prompt.md",
  "money-finder/compliance-guardrail-SKILL.md",
]) {
  await access(new URL(file, root));
}

const sw = await readFile(new URL("sw.js", root), "utf8");
assert(sw.includes("caches.open"), "Service worker should cache static assets");
assert(sw.includes("index.html"), "Service worker should cache the homepage");
assert(sw.includes("./money-finder/"), "Service worker should cache the Money-Finder directory URL");
assert(sw.includes("clarity-static-"), "Service worker caches should be namespaced");
assert(!/https?:\/\//.test(sw), "Service worker should not depend on remote URLs");

const published = await walk(root);
for (const forbidden of ["package.json", "README.md", "scripts/build.mjs", "wrangler.jsonc", ".git/HEAD"]) {
  assert(!published.includes(forbidden), `Repository tooling leaked into dist: ${forbidden}`);
}
assert(published.includes("index.html"));
assert(published.includes("money-finder/index.html"));

const sourceHtml = await readFile(new URL("index.html", repo), "utf8");
assertSafeMarkup(sourceHtml, "source index.html");

const wrangler = await readFile(new URL("wrangler.jsonc", repo), "utf8");
assert(wrangler.includes('"command": "npm run build"'), "Wrangler should build dist before deploy or preview");
assert(wrangler.includes('"directory": "./dist"'), "Wrangler should publish the dist directory");

const distStat = await stat(fileURLToPath(root));
assert(distStat.isDirectory(), "dist/ was not built");

console.log("Homepage, Money-Finder, PWA assets, and published files verified.");
