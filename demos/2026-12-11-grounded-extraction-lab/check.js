import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Number, Object, String, Array, Boolean, JSON, Error };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.GroundedExtractionLab;
}

const lab = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css;

function email(id) {
  return lab.emails.find((item) => item.id === id);
}

function cell(id, examples, grounding, field) {
  return lab.buildRows(email(id), examples, grounding).find((row) => row.id === field);
}

test("the lab index lists this demo after the governance lab", () => {
  const previous = index.indexOf("demos/2026-12-10-agent-governance-lab/");
  const here = index.indexOf("demos/2026-12-11-grounded-extraction-lab/");
  const marker = index.indexOf("<!-- demos -->");
  const card = index.slice(here, marker);
  assert.ok(previous !== -1 && previous < here && here < marker);
  assert.match(card, /2026-12-11: Grounded Extraction Lab — Foxglove Barn/);
  assert.match(card, /https:\/\/x\.com\/mdancho84\/status\/2131063664773877929/);
  assert.doesNotMatch(card, /HVAC|hvac/);
});

test("six fictional inquiries, and Sam never states money", () => {
  assert.equal(lab.emails.length, 6);
  const sam = email("sam");
  assert.equal(sam.text.includes("$"), false);
  assert.equal(sam.text.toLowerCase().includes("budget"), false);
  assert.equal(sam.text.includes("@"), false);
  lab.emails.forEach((item) => {
    assert.equal(item.text.includes("@"), false);
    assert.doesNotMatch(item.text, /\b\d{3}[-.)]\d{3}[-.]\d{4}\b/);
  });
});

test("every span is a unique exact slice and spans do not overlap", () => {
  lab.validate();
  lab.emails.forEach((item) => {
    ["0", "1", "3"].forEach((count) => {
      const rows = lab.buildRows(item, Number(count), true);
      const marks = rows.flatMap((row) => row.marks);
      marks.forEach((mark) => {
        assert.equal(item.text.slice(mark.start_pos, mark.end_pos), mark.extractionText);
      });
    });
  });
});

test("grounding refuses invented fills and grounding off writes them", () => {
  ["0", "1", "3"].forEach((count) => {
    const n = Number(count);
    const on = cell("sam", n, true, "budget");
    const off = cell("sam", n, false, "budget");
    assert.equal(on.sheet, "Not filled");
    assert.equal(on.refused, "$6,500 total");
    assert.equal(on.marks.length, 0);
    assert.equal(off.sheet, "$6,500 total");
    assert.equal(off.refused, "");
    assert.equal(off.marks.length, 0);
    assert.equal(cell("marcus", n, false, "budget").sheet, "$2,380 total");
    assert.equal(cell("willa", n, false, "budget").sheet, "$4,000 total");
    assert.equal(cell("jonah", n, false, "date").sheet, "May 7–9, 2027");
  });
  assert.equal(email("sam").text.includes("$6,500"), false);
  assert.equal(email("marcus").text.includes("$2,380"), false);
  assert.equal(email("marcus").text.includes("2380"), false);
  assert.equal(email("willa").text.includes("$4,000"), false);
  assert.equal(email("jonah").text.includes("May 7–9"), false);
});

test("three examples tighten formats and move the corrected date", () => {
  assert.match(cell("elena", 0, true, "date").sheet, /June 12, 2027/);
  assert.equal(cell("elena", 3, true, "date").sheet, "2027-06-19");
  const elena3 = cell("elena", 3, true, "date");
  assert.ok(elena3.marks.some((mark) => mark.role === "retracted" && mark.extractionText.includes("June 12")));
  assert.equal(cell("jonah", 0, true, "guest_count").sheet, "maybe 120ish people");
  assert.equal(cell("jonah", 3, true, "guest_count").sheet, "about 120");
  assert.equal(cell("jonah", 0, true, "date").sheet, "Friday, May 7, 2027");
  assert.equal(cell("jonah", 3, true, "date").sheet, "2027-05-07 to 2027-05-09");
  assert.equal(cell("jonah", 3, true, "date").marks.filter((mark) => mark.role === "value").length, 2);
  assert.equal(cell("marcus", 0, true, "budget").sheet, "$85");
  assert.equal(cell("marcus", 1, true, "budget").sheet, "$85 total");
  assert.match(cell("marcus", 1, true, "budget").hint, /a head/);
  assert.equal(cell("marcus", 3, true, "budget").sheet, "$85 per guest");
  assert.equal(cell("willa", 3, true, "budget").sheet, "Not stated");
  assert.equal(cell("willa", 3, true, "budget").marks[0].extractionText, "We don't have a budget yet");
  assert.equal(cell("willa", 0, true, "budget").sheet, "Not filled");
  assert.match(cell("willa", 3, true, "date").sheet, /2027-04-03 or 2027-04-10/);
  assert.equal(cell("priya", 0, true, "date").sheet, "Saturday, September 18, 2027");
  assert.equal(cell("priya", 3, true, "date").sheet, "2027-09-18");
  assert.equal(cell("priya", 0, true, "special_requests").sheet, "Not extracted");
  assert.equal(cell("priya", 3, true, "special_requests").sheet, "ramp at the garden entrance");
  lab.emails.forEach((item) => {
    const early = lab.buildRows(item, 0, true).map((row) => row.sheet).join("|");
    const late = lab.buildRows(item, 3, true).map((row) => row.sheet).join("|");
    assert.notEqual(early, late, item.id);
  });
});

test("the page is labeled simulated and does not invent a benchmark", () => {
  assert.match(page, /pip install langextract/);
  assert.match(page, /lx\.data\.ExampleData/);
  assert.match(page, /extraction_class/);
  assert.match(page, /extraction_text/);
  assert.match(page, /char_interval/);
  assert.match(page, /lx\.visualize/);
  assert.match(page, /extraction_passes/);
  assert.match(page, /max_char_buffer/);
  assert.match(page, /gemini-3\.5-flash/);
  assert.match(page, /Simulated/);
  assert.match(page, /https:\/\/github\.com\/google\/langextract/);
  assert.match(page, /https:\/\/x\.com\/mdancho84\/status\/2131063664773877929/);
  assert.match(page, /does not test it/);
  assert.match(page, /Better than \$100K enterprise tools/);
  assert.match(page, /price comparison is the post/);
  assert.doesNotMatch(page, /LangExtract is better/i);
  assert.doesNotMatch(bundle, /api_key|LANGEXTRACT_API_KEY|sk-/);
  assert.doesNotMatch(bundle, /HVAC|hvac/);
  assert.match(page, /No claim here about accuracy/);
  assert.match(app, /No model was called/);
});

test("attributes in the snippet are strings, and the example text contains the span", () => {
  const snippet = page.slice(page.indexOf("import langextract as lx"));
  assert.match(snippet, /attributes=\{"start": "2027-07-03"\}/);
  assert.match(snippet, /text="Amina Shah\. Wedding on July 3, 2027/);
  assert.match(snippet, /extraction_text="July 3, 2027"/);
});
