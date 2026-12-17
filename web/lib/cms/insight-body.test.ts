import assert from "node:assert/strict";
import test from "node:test";
import { cmsInsightBodyLooksBroken, looksLikeSerializedCmsDump } from "./insight-body";

const markdown = [
  { type: "h1" as const, text: "OTA คืออะไร?" },
  { type: "p" as const, text: "OTA คือช่องทางจองโรงแรมออนไลน์" },
  { type: "h2" as const, text: "OTA ทำงานอย่างไร" },
  { type: "p" as const, text: "ลูกค้าค้นหา เปรียบเทียบ และจอง" },
];

test("truncated JSON insight bodies are treated as broken", () => {
  const truncated =
    '[{"type":"h1","text":"OTA คืออะไร? โรงแรมใช้เพิ่มยอดจองอย่างไรให้คุ้มค่า (อัปเดต 2569)"},{"type":"p","text":"OTA คืออะไร? OTA (Online Travel Agency) คือเว็บไซต์หรือแอปตัวแทนท่องเที่ยวออนไ';
  assert.equal(cmsInsightBodyLooksBroken(truncated, markdown), true);
});

test("complete handoff JSON is kept", () => {
  assert.equal(cmsInsightBodyLooksBroken(JSON.stringify(markdown), markdown), false);
});

test("serialized dump paragraphs are broken", () => {
  assert.equal(looksLikeSerializedCmsDump('[{"type":"h1","text":"OTA คืออะไร"}]'), true);
  assert.equal(
    cmsInsightBodyLooksBroken(JSON.stringify([{ type: "p", text: '[{"type":"h1","text":"OTA คืออะไร"}]' }]), markdown),
    true,
  );
});
