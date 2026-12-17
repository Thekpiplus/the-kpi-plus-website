import assert from "node:assert/strict";
import test from "node:test";
import { prefersMarkdown } from "./accept";
import { isMarkdownDocumentPath, normalizePublicPath } from "./paths";

test("Accept: text/markdown prefers markdown", () => {
  assert.equal(prefersMarkdown("text/markdown"), true);
});

test("browser Accept stays HTML", () => {
  assert.equal(prefersMarkdown("text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"), false);
});

test("markdown ranked above HTML wins", () => {
  assert.equal(prefersMarkdown("text/markdown, text/html;q=0.8"), true);
});

test("normalize markdown suffix and legacy aliases", () => {
  assert.equal(normalizePublicPath("/index.md"), "/");
  assert.equal(normalizePublicPath("/about-us.md"), "/about-us");
  assert.equal(normalizePublicPath("/about"), "/about-us");
  assert.equal(normalizePublicPath("/en/contact.md"), "/en/contact-us");
});

test("private and asset paths are not markdown documents", () => {
  assert.equal(isMarkdownDocumentPath("/"), true);
  assert.equal(isMarkdownDocumentPath("/dashboard"), false);
  assert.equal(isMarkdownDocumentPath("/media/hero.webp"), false);
});
