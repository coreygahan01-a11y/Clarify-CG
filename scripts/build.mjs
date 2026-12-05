import { copyFile, mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const output = new URL("../dist/", import.meta.url);

await rm(output, { force: true, recursive: true });
await mkdir(output);

for (const file of ["index.html", "icon.svg", "manifest.webmanifest"]) {
  await copyFile(
    fileURLToPath(new URL(file, root)),
    fileURLToPath(new URL(file, output))
  );
}
