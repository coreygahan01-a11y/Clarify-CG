import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json",
  ".md": "text/markdown; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function startServer() {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      let rel = decodeURIComponent(url.pathname);
      if (rel.endsWith("/")) rel += "index.html";
      const safe = normalize(rel).replace(/^(\.\.(\/|\\|$))+/, "");
      let file = join(dist, safe);
      try {
        const info = await stat(file);
        if (info.isDirectory()) file = join(file, "index.html");
      } catch {
        const fallback = join(dist, "404.html");
        const body = await readFile(fallback);
        res.writeHead(404, { "content-type": "text/html; charset=utf-8" });
        res.end(body);
        return;
      }
      const body = await readFile(file);
      res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream" });
      res.end(body);
    } catch (error) {
      res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
      res.end(String(error));
    }
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, origin: `http://127.0.0.1:${port}` });
    });
  });
}

async function withPage(browser, origin, viewport, fn, { allowFailedNavigation = false } = {}) {
  const context = await browser.newContext({ viewport, serviceWorkers: "allow" });
  const page = await context.newPage();
  const logs = [];
  page.on("console", (msg) => {
    if (["error", "warning"].includes(msg.type())) logs.push(`${msg.type()}: ${msg.text()}`);
  });
  page.on("pageerror", (err) => logs.push(`pageerror: ${err.message}`));
  page.on("requestfailed", (req) => logs.push(`requestfailed: ${req.url()} ${req.failure()?.errorText || ""}`));
  try {
    await fn(page, logs);
    const unexpected = allowFailedNavigation
      ? logs.filter((entry) => !/status of 404/.test(entry) && !/icon\.svg/.test(entry))
      : logs;
    assert.deepEqual(unexpected, [], `Console/runtime errors at ${viewport.width}x${viewport.height}: ${unexpected.join(" | ")}`);
  } finally {
    await context.close();
  }
}

async function assertNoOverflow(page) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return Math.max(doc.scrollWidth, document.body.scrollWidth) - window.innerWidth;
  });
  assert(overflow <= 1, `Horizontal overflow of ${overflow}px`);
}

async function assertFocusVisible(page) {
  await page.keyboard.press("Tab");
  const focus = await page.evaluate(() => {
    const el = document.activeElement;
    const cs = getComputedStyle(el);
    return {
      tag: el.tagName,
      text: (el.innerText || el.getAttribute("aria-label") || "").trim(),
      outlineWidth: cs.outlineWidth,
      outlineStyle: cs.outlineStyle,
      boxShadow: cs.boxShadow,
    };
  });
  assert.notEqual(focus.tag, "BODY", "Tab should move focus to a control");
  const visible =
    (focus.outlineStyle !== "none" && focus.outlineWidth !== "0px") ||
    (focus.boxShadow && focus.boxShadow !== "none");
  assert(visible, `Focused ${focus.tag} "${focus.text}" has no visible focus indicator`);
}

const { server, origin } = await startServer();
const browser = await chromium.launch({ headless: true });
const viewports = [
  { width: 1280, height: 800, name: "desktop" },
  { width: 390, height: 844, name: "mobile" },
  { width: 320, height: 568, name: "small-mobile" },
];

try {
  for (const viewport of viewports) {
    await withPage(browser, origin, viewport, async (page) => {
      const response = await page.goto(origin + "/", { waitUntil: "networkidle" });
      assert.equal(response?.status(), 200);
      await assertNoOverflow(page);
      await page.getByRole("heading", { name: "Notice patterns. Support recovery." }).waitFor();
      await page.getByRole("img", { name: /Small habits/i }).waitFor();
      const imgOk = await page.locator("img").evaluate((img) => img.complete && img.naturalWidth > 0);
      assert(imgOk, "Homepage artwork failed to load");

      await page.keyboard.press("Tab");
      const skip = page.getByRole("link", { name: /skip to content/i });
      await skip.waitFor();
      assert.equal(await page.evaluate(() => document.activeElement?.textContent?.trim()), "Skip to content");
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => location.hash), "#main");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "main");

      await page.goto(origin + "/", { waitUntil: "networkidle" });
      await assertFocusVisible(page);

      for (const [label, id] of [
        ["Features", "features"],
        ["About", "about"],
        ["Journal preview", "preview"],
      ]) {
        await page.getByRole("link", { name: label, exact: true }).click();
        await page.waitForFunction((target) => location.hash === "#" + target, id);
        await page.waitForTimeout(500);
        const visible = await page.evaluate((target) => {
          const el = document.getElementById(target);
          if (!el) return false;
          const r = el.getBoundingClientRect();
          return r.bottom > 0 && r.top < window.innerHeight;
        }, id);
        assert(visible, `${label} did not bring #${id} into view at ${viewport.name}`);
      }

      const storage = await page.evaluate(() => ({
        local: { ...localStorage },
        session: { ...sessionStorage },
      }));
      assert.deepEqual(storage.local, {}, "Homepage wrote unexpected localStorage");
      assert.deepEqual(storage.session, {}, "Homepage wrote unexpected sessionStorage");
    });

    await withPage(browser, origin, viewport, async (page) => {
      const dialogs = [];
      page.on("dialog", (dialog) => {
        dialogs.push(dialog.message());
        dialog.dismiss();
      });
      await page.goto(origin + "/?q=" + encodeURIComponent('<img src=x onerror=alert(1)>') + "&next=javascript:alert(1)", {
        waitUntil: "networkidle",
      });
      await assertNoOverflow(page);
      const injected = await page.evaluate(() => document.body.innerHTML.includes("<img src=x onerror=alert(1)>"));
      assert.equal(injected, false, "Query-string markup was reflected into the page");
      await page.waitForTimeout(200);
      assert.deepEqual(dialogs, [], "Unexpected dialog from XSS payload");
    });

    await withPage(browser, origin, viewport, async (page) => {
      const response = await page.goto(origin + "/money-finder/", { waitUntil: "networkidle" });
      assert.equal(response?.status(), 200);
      await assertNoOverflow(page);
      await page.getByRole("heading", { name: /Money-Finder Bot/i }).waitFor();
      const home = page.getByRole("link", { name: /Clarify/i }).first();
      const href = await home.getAttribute("href");
      assert(href && !href.startsWith("/"), `Money-Finder home href should be relative, got ${href}`);
      await home.click();
      await page.waitForURL((url) => url.pathname === "/" || url.pathname.endsWith("/index.html"));
      await page.getByRole("heading", { name: "Notice patterns. Support recovery." }).waitFor();
    });
  }

  await withPage(browser, origin, { width: 1280, height: 800 }, async (page) => {
    await page.goto(origin + "/", { waitUntil: "networkidle" });
    const sw = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return { scope: reg.scope, script: reg.active?.scriptURL || "" };
    });
    assert(sw.script.endsWith("/sw.js"), "Service worker did not activate");

    await page.reload({ waitUntil: "networkidle" });
    await page.context().setOffline(true);
    const offline = await page.reload({ waitUntil: "domcontentloaded" });
    assert(offline, "Offline reload produced no response");
    await page.getByRole("heading", { name: "Notice patterns. Support recovery." }).waitFor();
    await page.context().setOffline(false);
  });

  await withPage(browser, origin, { width: 390, height: 844 }, async (page) => {
    const response = await page.goto(origin + "/missing-page", { waitUntil: "domcontentloaded" });
    assert.equal(response?.status(), 404);
    await page.getByRole("heading", { name: /not found/i }).waitFor();
    await page.waitForFunction(() => document.getElementById("home-link")?.getAttribute("href") === "/");
    await page.getByRole("link", { name: /back to clarity/i }).click();
    await page.getByRole("heading", { name: "Notice patterns. Support recovery." }).waitFor();
  }, { allowFailedNavigation: true });

  await withPage(browser, origin, { width: 390, height: 844 }, async (page) => {
    const response = await page.goto(origin + "/missing/deeper", { waitUntil: "networkidle" });
    assert.equal(response?.status(), 404);
    await page.getByRole("heading", { name: /not found/i }).waitFor();
    const homeHref = await page.getByRole("link", { name: /back to clarity/i }).getAttribute("href");
    assert.equal(new URL(homeHref, page.url()).pathname, "/");
    await page.getByRole("link", { name: /back to clarity/i }).click();
    await page.getByRole("heading", { name: "Notice patterns. Support recovery." }).waitFor();
  }, { allowFailedNavigation: true });

  await withPage(browser, origin, { width: 1280, height: 800 }, async (page) => {
    await page.goto(origin + "/", { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      await caches.open("foreign-app-cache");
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
    });
    await page.reload({ waitUntil: "networkidle" });
    await page.evaluate(() => navigator.serviceWorker.ready);
    const cacheNames = await page.evaluate(() => caches.keys());
    assert(cacheNames.includes("foreign-app-cache"), "Service worker deleted another app's cache");
    assert(cacheNames.some((name) => name.startsWith("clarity-static-")), "Clarity cache was not created");
  });

  const prompt = await fetch(origin + "/money-finder/bot-system-prompt.md");
  assert.equal(prompt.status, 200);
  assert.match(await prompt.text(), /Money-Finder Orchestrator/);
  const manifest = await fetch(origin + "/manifest.webmanifest");
  assert.equal(manifest.status, 200);
  const icon = await fetch(origin + "/icon-192.png");
  assert.equal(icon.status, 200);

  console.log("Browser flows, XSS, persistence, PWA offline, and desktop/mobile layouts verified.");
} finally {
  await browser.close();
  server.close();
}
