import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

function ids(html) {
  return [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
}

function localRefs(html) {
  return [...html.matchAll(/\s(?:href|src)="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((ref) => !/^(https?:|mailto:|#)/.test(ref))
    .map((ref) => ref.split("?")[0].split("#")[0]);
}

const pages = ["index.html", "checklist.html"];

test("pages use one h1, landmarks, and resolved labelled-by targets", () => {
  for (const page of pages) {
    const html = read(page);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${page} needs one h1`);
    assert.match(html, /<main[\s>]/, `${page} needs a main landmark`);
    const present = new Set(ids(html));
    for (const match of html.matchAll(/aria-labelledby="([^"]+)"/g)) {
      for (const id of match[1].split(/\s+/)) {
        assert.ok(present.has(id), `${page} aria-labelledby ${id} is missing`);
      }
    }
    const headings = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
    for (let i = 1; i < headings.length; i += 1) {
      assert.ok(headings[i] <= headings[i - 1] + 1, `${page} skips a heading level`);
    }
  }
});

test("checklist stays read-only and keeps the legal notices", () => {
  const html = read("checklist.html");
  assert.equal((html.match(/<(input|select|textarea)\b/gi) || []).length, 0);
  assert.match(html, /not legal advice/i);
  assert.match(html, /© 2026 Corey Gahan \/ SUD Desk/);
  assert.match(html, /Do not redistribute/);
  assert.ok((html.match(/not legal advice/gi) || []).length >= 2);
});

test("checklist states the corrected regulatory milestones", () => {
  const html = read("checklist.html");
  assert.match(html, /21 CFR 1307\.43/);
  assert.match(html, /August 15, 2027/);
  assert.match(html, /while DEA review is pending/);
  assert.match(html, /initial six-month supply/i);
  assert.doesNotMatch(html, /prescribed for 30 days/i);
  assert.match(html, /January 1, 2027/);
  assert.match(html, /patient chart/i);
  assert.match(html, /January 1, 2028/);
  assert.match(html, /outside the chart/i);
});

test("local assets resolve, scripts are external, and pages have no trackers or secrets", () => {
  const files = [...pages, "assets/site.css", "assets/print.js"];
  for (const page of pages) {
    const html = read(page);
    assert.doesNotMatch(html, /\son[a-z]+=/i, `${page} has an inline handler`);
    assert.doesNotMatch(html, /fonts\.googleapis\.com|googletagmanager|google-analytics/i);
    for (const ref of localRefs(html)) {
      assert.ok(existsSync(join(root, ref)), `${page} missing ${ref}`);
    }
  }
  for (const file of files) {
    const text = read(file);
    assert.doesNotMatch(text, /(api[_-]?key|secret|password|BEGIN (RSA |OPENSSH )?PRIVATE KEY)\s*[:=]/i);
  }
});
