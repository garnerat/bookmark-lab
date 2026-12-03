import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = {
    console,
    Math,
    Number,
    Object,
    String,
    Array,
    Boolean,
    JSON,
    Error,
    isFinite,
    Date,
    RegExp
  };
  context.globalThis = context;
  const code = readFileSync(new URL("./model.js", import.meta.url), "utf8");
  vm.runInNewContext(code, context, { filename: "model.js" });
  return context.HybridMemory;
}

const model = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;

function preset(id) {
  return model.PRESETS.find(function (item) { return item.id === id; });
}

function ids(list) {
  return list.slice(0, 5).map(function (row) { return row.note.id; });
}

function has(list, id) {
  return ids(list).indexOf(id) !== -1;
}

test("the lab index lists this demo after the agent card lab", function () {
  const previous = index.indexOf("demos/2026-12-01-agent-card-lab/");
  const here = index.indexOf("demos/2026-12-02-hybrid-memory-retrieval/");
  const marker = index.indexOf("<!-- demos -->");
  assert.ok(previous !== -1 && previous < here && here < marker);
  const card = index.slice(here, marker);
  assert.match(card, /2026-12-02: Cheap Company Brain Retrieval/);
  assert.match(card, /Ledgerline Bookkeeping &amp; Tax, a fictional small accounting practice/);
  assert.match(card, /toy vector/);
  assert.match(card, /rerank/);
  assert.match(card, /_philliping\/status\/2127601302066937994/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|heating|cooling/i);
});

test("the page names the practice, the post, and the way back", function () {
  assert.match(page, /Cheap Company Brain Retrieval/);
  assert.match(page, /Ledgerline Bookkeeping &amp; Tax/);
  assert.match(page, /fictional small accounting practice/);
  assert.match(page, /_philliping\/status\/2127601302066937994/);
  assert.match(page, /Simple Postgres full text search and pgvector/);
  assert.match(page, /small classifier model like Jev/);
  assert.match(page, /How you'd do this for real/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport-fit=cover/);
  assert.match(page, /<noscript>/);
  assert.match(page, /tsvector/);
  assert.match(page, /USING GIN/);
  assert.match(page, /vector\(384\)/);
  assert.match(page, /USING hnsw \(embedding vector_cosine_ops\)/);
  assert.match(page, /ivfflat/);
  assert.match(page, /1\.0 \/ \(60 \+ keyword\.rank\)/);
  assert.match(page, /ts_rank_cd/);
  assert.match(page, /Retrieval needs maintenance/);
  assert.doesNotMatch(bundle, /HVAC|heating|cooling/i);
  assert.doesNotMatch(bundle, /fetch\(|XMLHttpRequest|google-analytics|gtag\(/);
  assert.doesNotMatch(bundle, /\u2014|\u2013/);
});

test("the stylesheet stays plain and thumb-friendly", function () {
  assert.match(css, /system-ui/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  assert.match(css, /grid-template-columns:\s*repeat\(3/);
  assert.doesNotMatch(css, /@keyframes|animation\s*:/i);
});

test("the cabinet holds a few dozen fictional notes", function () {
  assert.ok(model.NOTES.length >= 30 && model.NOTES.length <= 40);
  const ids = model.NOTES.map(function (note) { return note.id; });
  assert.equal(new Set(ids).size, model.NOTES.length);
  model.NOTES.forEach(function (note) {
    assert.match(note.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(note.text.length > 20);
    assert.ok(note.status === "current" || note.status === "superseded");
  });
  assert.equal(model.noteById("n18").status, "superseded");
  assert.ok(model.noteById("n18").date < model.noteById("n19").date);
  assert.match(model.noteById("n01").text, /INV-4418/);
  assert.match(model.noteById("n27").text, /LL-1042/);
  assert.doesNotMatch(model.noteById("n05").text, /bill|behind|client/i);
  assert.doesNotMatch(model.noteById("n14").text, /nonemployee|form/i);
  assert.doesNotMatch(model.noteById("n15").text, /nonemployee|form/i);
  assert.match(model.noteById("n17").text, /form/i);
});

test("codes stay one token and the concept map ignores invoice numbers", function () {
  assert.equal(model.tokenize("What was billed on INV-4418?").join(","), "billed,inv-4418");
  assert.equal(model.tokenize("client id LL-1042").join(","), "client,id,ll-1042");
  assert.equal(model.tokenize("Who needs a nonemployee form?").join(","), "needs,nonemployee,form");
  const only = model.search("INV-4418");
  assert.equal(only.vector.length, 0);
  assert.equal(only.keyword[0].note.id, "n01");
  assert.equal(only.hybrid[0].note.id, "n01");
  assert.equal(only.hybrid[0].features.identifier, 1);
});

test("keyword misses a paraphrase and the rerank recovers it", function () {
  const result = model.search(preset("arrears").question);
  assert.equal(has(result.keyword, "n05"), false);
  assert.equal(result.vector[0].note.id, "n05");
  assert.equal(result.hybrid[0].note.id, "n05");
  assert.ok(result.keyword[0].score > 0);
});

test("the vector misses an exact invoice number and an exact client id", function () {
  const invoice = model.search(preset("invoice").question);
  assert.equal(invoice.keyword[0].note.id, "n01");
  assert.equal(has(invoice.vector, "n01"), false);
  assert.equal(invoice.hybrid[0].note.id, "n01");
  assert.equal(invoice.hybrid[0].features.identifier, 1);
  const client = model.search(preset("clientid").question);
  assert.equal(client.keyword[0].note.id, "n27");
  assert.equal(has(client.vector, "n27"), false);
  assert.equal(client.hybrid[0].note.id, "n27");
  assert.equal(client.vector[0].note.type, "policy");
});

test("1099-NEC is a concept and the desk-drawer form is only a keyword hit", function () {
  const result = model.search(preset("form").question);
  assert.equal(has(result.keyword, "n14"), false);
  assert.equal(has(result.keyword, "n15"), false);
  assert.equal(result.keyword[0].note.id, "n17");
  assert.equal(has(result.vector, "n14"), true);
  assert.equal(has(result.vector, "n15"), true);
  assert.ok(ids(result.hybrid).indexOf("n14") < ids(result.hybrid).indexOf("n17"));
  assert.ok(ids(result.hybrid).indexOf("n15") < ids(result.hybrid).indexOf("n17"));
});

test("a superseded sales-tax note leads until the rerank counts age", function () {
  const question = preset("deadline").question;
  const on = model.search(question, { maintenance: true });
  const off = model.search(question, { maintenance: false });
  assert.equal(on.keyword[0].note.id, "n18");
  assert.equal(on.vector[0].note.id, "n18");
  assert.equal(on.hybrid[0].note.id, "n19");
  assert.equal(off.hybrid[0].note.id, "n18");
  assert.equal(on.hybrid[0].features.current, 1);
  assert.equal(findScore(on.hybrid, "n18").features.current, 0);
  assert.ok(findScore(on.hybrid, "n19").features.recency > findScore(on.hybrid, "n18").features.recency);
  const stale = on.fused.find(function (row) { return row.note.id === "n18"; });
  const keyword = on.keyword.find(function (row) { return row.note.id === "n18"; });
  const vector = on.vector.find(function (row) { return row.note.id === "n18"; });
  assert.ok(Math.abs(stale.rrf - (1 / (60 + keyword.rank) + 1 / (60 + vector.rank))) < 1e-12);
});

test("client match keeps Maple ahead of the office promise", function () {
  const result = model.search(preset("scope").question);
  assert.equal(has(result.keyword, "n23"), false);
  assert.equal(result.keyword[0].note.id, "n26");
  assert.equal(result.vector[0].note.id, "n23");
  assert.equal(result.hybrid[0].note.id, "n23");
  assert.equal(result.hybrid[0].features.client, 1);
  assert.equal(findScore(result.hybrid, "n26").features.client, 0);
});

test("an empty question and a miss do not throw", function () {
  const empty = model.search("   ");
  assert.equal(empty.empty, true);
  assert.equal(empty.keyword.length, 0);
  const miss = model.search("hello there");
  assert.equal(miss.keyword.length, 0);
  assert.equal(miss.vector.length, 0);
  assert.match(model.formulaLine(true), /0\.40 meaning/);
  assert.match(model.formulaLine(true), /0\.16 age/);
  assert.doesNotMatch(model.formulaLine(false), /age/);
});

function findScore(list, id) {
  return list.find(function (row) { return row.note.id === id; });
}
