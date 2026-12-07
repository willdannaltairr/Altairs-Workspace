import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNextPath } from "../src/lib/safe-redirect.ts";

test("path internal diizinkan apa adanya", () => {
  assert.equal(safeNextPath("/"), "/");
  assert.equal(safeNextPath("/today"), "/today");
  assert.equal(safeNextPath("/notes?capture=1"), "/notes?capture=1");
  assert.equal(safeNextPath("/library/anime?id=1#ep2"), "/library/anime?id=1#ep2");
});

test("open redirect ditolak", () => {
  assert.equal(safeNextPath(null), "/");
  assert.equal(safeNextPath(""), "/");
  assert.equal(safeNextPath("//evil.com"), "/");
  assert.equal(safeNextPath("/\\evil.com"), "/");
  assert.equal(safeNextPath("\\evil.com"), "/");
  assert.equal(safeNextPath("/..//evil.com"), "/");
  assert.equal(safeNextPath("https://evil.com"), "/");
  assert.equal(safeNextPath("javascript:alert(1)"), "/");
  assert.equal(safeNextPath("/\tevil"), "/");
  assert.equal(safeNextPath(`/${"a".repeat(400)}`), "/");
});
