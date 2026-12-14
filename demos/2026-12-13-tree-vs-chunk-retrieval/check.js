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
    parseInt,
    RegExp,
    Date
  };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.TreeChunk;
}

const lab = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;

function question(id) {
  return lab.QUESTIONS.filter(function (row) { return row.id === id; })[0];
}

function statuses(chunkWords, topK) {
  return lab.tally(chunkWords, topK).rows.map(function (row) { return row.id + ":" + row.status; }).join(",");
}

test("the lab index lists this demo after the tutor fit check", function () {
  const previous = index.indexOf("demos/2026-12-12-tutor-fit-check/");
  const here = index.indexOf("demos/2026-12-13-tree-vs-chunk-retrieval/");
  const marker = index.indexOf("<!-- demos -->");
  const card = index.slice(here, marker);
  assert.ok(previous !== -1 && previous < here && here < marker);
  assert.match(card, /2026-12-13: Tree vs Chunk Retrieval Lab/);
  assert.match(card, /Brakeline Auto Care, a fictional independent 6-bay auto repair shop/);
  assert.match(card, /thisguyknowsai\/status\/2131691092630499435/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|heating|cooling/i);
});

test("the page names the shop, the post, and PageIndex", function () {
  assert.match(page, /Tree vs Chunk Retrieval Lab/);
  assert.match(page, /Brakeline Auto Care/);
  assert.match(page, /fictional independent 6-bay auto repair shop/);
  assert.match(page, /thisguyknowsai\/status\/2131691092630499435/);
  assert.match(page, /Normal RAG chops your document up/);
  assert.match(page, /table of contents/);
  assert.match(page, /98\.7%/);
  assert.match(page, /did not measure them/);
  assert.match(page, /VectifyAI\/PageIndex/);
  assert.match(page, /MIT/);
  assert.match(page, /When to use which/);
  assert.match(page, /extra model call|another model call/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport-fit=cover/);
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(page, /Scripted/);
  assert.match(page, /stands in for embeddings/);
  assert.match(page, /stand-in for nearest embeddings/);
  assert.match(bundle, /node_id/);
  assert.match(bundle, /start_index/);
  assert.match(bundle, /end_index/);
  assert.doesNotMatch(bundle, /HVAC|heating|cooling/i);
  assert.doesNotMatch(bundle, /\bfetch\s*\(|XMLHttpRequest|WebSocket|gtag|google-analytics/);
  assert.doesNotMatch(bundle, /sk_live|AKIA|api_key\s*=/i);
});

test("the handbook is 29 pages and the tree uses PageIndex fields", function () {
  assert.equal(lab.PAGE_COUNT, 29);
  assert.equal(lab.PAGES.length, 29);
  const words = lab.handbookText.match(/[A-Za-z0-9]+/g);
  assert.ok(words.length > 4000);
  assert.equal(lab.TREE.node_id, "0000");
  assert.equal(lab.TREE.start_index, 1);
  assert.equal(lab.TREE.end_index, 29);
  assert.ok(lab.TREE.summary.length > 40);
  assert.ok(lab.TREE.nodes.length >= 8);
  const flat = lab.flatten(lab.TREE);
  flat.forEach(function (row) {
    const node = row.node;
    assert.match(node.node_id, /^\d{4}$/);
    assert.ok(node.title);
    assert.ok(node.summary);
    assert.ok(node.start_index >= 1 && node.end_index <= 29);
    assert.ok(node.start_index <= node.end_index);
    assert.ok(!node.children);
  });
  const appendix = lab.findNode("0017");
  assert.equal(appendix.title.indexOf("Appendix B") !== -1, true);
  assert.equal(appendix.start_index, 27);
  assert.match(lab.clauseById("b-customer-labor").text, /Labor is 90 days or 3000 miles/);
  assert.match(lab.clauseById("fleet-labor-24").text, /24 months or 24000 miles/);
  assert.match(lab.handbookText, /except as listed in Appendix B/);
  assert.match(lab.handbookText, /Section 9 overrides/);
  assert.match(lab.handbookText, /except as listed in Appendix D/);
  assert.match(lab.handbookText, /except as listed in Appendix C/);
});

test("preset walks cite the page that holds the deciding sentence", function () {
  assert.equal(lab.QUESTIONS.length, 6);
  lab.QUESTIONS.forEach(function (row) {
    assert.ok(row.phrase);
    assert.equal(lab.handbookText.split(row.phrase).length - 1, 1);
    const last = row.walk[row.walk.length - 1];
    const node = lab.findNode(last.node_id);
    assert.ok(node, row.id);
    assert.ok(row.pages.indexOf(node.start_index) !== -1 || row.pages.indexOf(node.end_index) !== -1);
    const home = lab.clauseById(row.need[0]);
    assert.ok(row.pages.indexOf(home.page) !== -1);
    assert.match(home.text, new RegExp(row.phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    row.walk.forEach(function (step) {
      assert.ok(lab.findNode(step.node_id));
      assert.ok(step.why);
    });
    assert.equal(row.walk[0].node_id, "0000");
  });
});

test("default chunks get the alternator and the fleet job wrong", function () {
  assert.equal(lab.DEFAULT_CHUNK_WORDS, 80);
  assert.equal(lab.DEFAULT_TOP_K, 3);
  assert.equal(statuses(80, 3), [
    "alternator:wrong",
    "fleet-brake:wrong",
    "reman-starter:incomplete",
    "diagnostic:incomplete",
    "tow:right",
    "late-fee:incomplete"
  ].join(","));
  const tally = lab.tally(80, 3);
  assert.equal(tally.counts.wrong, 2);
  assert.equal(tally.counts.incomplete, 3);
  assert.equal(tally.counts.right, 1);
  assert.equal(tally.treeRight, 6);

  const alternator = lab.verdictFor("alternator", 80, 3);
  assert.equal(alternator.missing, true);
  assert.equal(alternator.chunks.some(function (chunk) {
    return chunk.marks.some(function (mark) { return mark.kind === "general"; });
  }), true);
  assert.equal(alternator.chunks.some(function (chunk) {
    return chunk.text.indexOf(question("alternator").phrase) !== -1;
  }), false);
  assert.match(alternator.answer, /Yes/);
  assert.match(alternator.treeAnswer, /No/);

  const fleet = lab.verdictFor("fleet-brake", 80, 3);
  assert.match(fleet.answer, /No/);
  assert.match(fleet.treeAnswer, /Yes/);
  assert.equal(fleet.pages.join(","), "10,20");

  const diagnostic = lab.verdictFor("diagnostic", 80, 3);
  assert.equal(diagnostic.cutOff, true);
  assert.equal(diagnostic.chunks.some(function (chunk) {
    return chunk.marks.some(function (mark) { return mark.kind === "cutoff"; });
  }), true);

  const late = lab.verdictFor("late-fee", 80, 3);
  assert.equal(late.cutOff, true);

  const reman = lab.verdictFor("reman-starter", 80, 3);
  assert.equal(reman.chunks.some(function (chunk) {
    return chunk.marks.some(function (mark) { return mark.kind === "pointer" && /Appendix B/.test(mark.text); });
  }), true);

  const tow = lab.verdictFor("tow", 80, 3);
  assert.equal(tow.status, "right");
  assert.ok(tow.decisiveRank > 1);
});

test("chunk size and top-k change which questions fail", function () {
  assert.equal(statuses(160, 3), [
    "alternator:incomplete",
    "fleet-brake:right",
    "reman-starter:incomplete",
    "diagnostic:right",
    "tow:right",
    "late-fee:incomplete"
  ].join(","));
  assert.equal(lab.verdictFor("reman-starter", 160, 3).status, "incomplete");
  assert.equal(lab.verdictFor("reman-starter", 160, 5).status, "right");
  assert.equal(lab.verdictFor("late-fee", 160, 3).status, "incomplete");
  assert.equal(lab.verdictFor("late-fee", 320, 3).status, "right");
  assert.equal(lab.verdictFor("alternator", 320, 8).status, "incomplete");
  assert.notEqual(statuses(80, 3), statuses(160, 3));
  assert.notEqual(statuses(80, 3), statuses(80, 5));
});

test("tf-idf is a real ranking, and a typed question stays a heuristic", function () {
  assert.equal(Array.from(lab.tokenize("Do we cover the covered labor?")).join(","), "cover,cover,labor");
  const ranked = lab.ask("What is the grace flag on Millwright Machine?", 80, 3);
  assert.equal(ranked.custom, true);
  assert.equal(ranked.status, null);
  assert.ok(ranked.chunks.length === 3);
  assert.ok(ranked.chunks[0].score >= ranked.chunks[1].score);
  assert.match(ranked.chunks[0].text, /Millwright Machine/);
  const nodes = ranked.nodes.slice(0, 3);
  assert.ok(nodes[0].score > 0);
  assert.equal(nodes.some(function (row) { return row.node_id === "0018"; }), true);
  const preset = lab.ask(question("alternator").question, 80, 3);
  assert.equal(preset.custom, false);
  assert.equal(preset.status, "wrong");
});
