import { copyFile, mkdir, rm, readdir, lstat } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const output = new URL("../dist/", import.meta.url);

await rm(output, { force: true, recursive: true });
await mkdir(output);

for (const file of [
  "index.html",
  "404.html",
  "icon.svg",
  "icon-192.png",
  "icon-512.png",
  "icon-192-maskable.png",
  "icon-512-maskable.png",
  "apple-touch-icon.png",
  "manifest.webmanifest",
  "sw.js",
  "register-sw.js",
  "checklist.html",
]) {
  await copyFile(
    fileURLToPath(new URL(file, root)),
    fileURLToPath(new URL(file, output))
  );
}

await mkdir(new URL("assets/", output));
for (const file of ["assets/site.css", "assets/print.js"]) {
  await copyFile(
    fileURLToPath(new URL(file, root)),
    fileURLToPath(new URL(file, output))
  );
}

// Extra public assets are opt-in. Never publish repository tooling or draft pages.
async function copyPublic(source, target) {
  for (const entry of await readdir(source, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.isSymbolicLink())
      throw new Error("Unexpected hidden file or symlink in public assets");
    const src = new URL(encodeURIComponent(entry.name), source);
    const dst = new URL(encodeURIComponent(entry.name), target);
    if (entry.isDirectory()) {
      await mkdir(dst);
      await copyPublic(new URL(src.href + "/"), new URL(dst.href + "/"));
    } else if (entry.isFile()) await copyFile(src, dst, 1);
    else throw new Error("Unsupported public asset");
  }
}
const extra = new URL("public/", root);
if (await lstat(extra).catch(e => { if (e.code !== "ENOENT") throw e; }))
  await copyPublic(extra, output);
