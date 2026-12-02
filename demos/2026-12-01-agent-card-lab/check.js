import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Number, Object, String, Array, Boolean, JSON, Error, isFinite };
  context.globalThis = context;
  const code = readFileSync(new URL("./model.js", import.meta.url), "utf8");
  vm.runInNewContext(code, context, { filename: "model.js" });
  return context.AgentCardLab;
}

const model = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;

function ids(flags) {
  return flags.map(function (flag) { return flag.id; });
}

function reviewed(id) {
  return model.freshDraft(id, "reviewed");
}

test("the lab index lists this demo after the previous day", function () {
  const previous = index.indexOf("demos/2026-11-30-rsa-exposure-triage/");
  const here = index.indexOf("demos/2026-12-01-agent-card-lab/");
  const marker = index.indexOf("<!-- demos -->");
  assert.ok(previous !== -1 && previous < here && here < marker);
  const card = index.slice(here, marker);
  assert.match(card, /2026-12-01: Agent Card Lab/);
  assert.match(card, /Ridgeline Auto Repair, a fictional 6-bay independent auto repair shop/);
  assert.match(card, /agent card/);
  assert.match(card, /PawelHuryn\/status\/2127499453439312088/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|Keystone|Northside|Bellwether|Tallgrass|Saltbox|Copperline|Juniper|Kessler/i);
});

test("the page names the shop, the post, and the skill", function () {
  assert.match(page, /Agent Card Lab/);
  assert.match(page, /Ridgeline Auto Repair/);
  assert.match(page, /fictional 6-bay/);
  assert.match(page, /Lena/);
  assert.match(page, /Chris/);
  assert.match(page, /PawelHuryn\/status\/2127499453439312088/);
  assert.match(page, /martin_casado\/status\/2126750247309426780/);
  assert.match(page, /phuryn\/product-engineering\/tree\/main\/app-stack\/skills\/embedded-agents/);
  assert.match(page, /What this means/);
  assert.match(page, /Workspace agents: just use them/);
  assert.match(page, /Embedded agents: card, review, evals, then Go/);
  assert.match(page, /viewport/);
  assert.doesNotMatch(bundle, /HVAC|Keystone|Northside|Bellwether|Tallgrass|Saltbox|Copperline|Juniper|Kessler/i);
  assert.doesNotMatch(bundle, /\u2014|\u2013/);
  assert.doesNotMatch(bundle, /fonts\.google|analytics|gtag|fetch\(|XMLHttpRequest/);
});

test("the stylesheet stays plain", function () {
  assert.match(css, /system-ui/);
  assert.doesNotMatch(css, /\bInter\b|\bGeist\b|monospace|@keyframes|animation\s*:/i);
  assert.match(css, /min-height:\s*48px/);
  const colors = css.match(/#[0-9a-fA-F]{3,8}/g) || [];
  colors.forEach(function (color) {
    assert.match(color, /#1c1916|#7a341f|#f6f3ee|#fffcf8|#ddd6cc|#5c564e|#fff/i);
  });
});

test("six ideas split into workspace and embedded", function () {
  assert.equal(model.IDEAS.length, 6);
  assert.equal(model.IDEAS.map(function (idea) { return idea.kind; }).join(","),
    "workspace,workspace,embedded,embedded,workspace,embedded");
  model.IDEAS.forEach(function (idea) {
    assert.match(idea.reason, /uses it|Customers/);
    assert.match(idea.reason, /before|nobody checking|nobody reading/);
  });
  const wrong = model.judgePick(model.ideaById("car-status"), "workspace");
  assert.equal(wrong.correct, false);
  assert.match(wrong.text, /embedded agent/);
  assert.match(wrong.text, /nobody reading/);
  const right = model.judgePick(model.ideaById("parts-order"), "workspace");
  assert.equal(right.correct, true);
  assert.match(right.text, /^Workspace\. /);
  assert.equal(JSON.stringify(model.score({ "parts-order": "workspace", "car-status": "workspace" })),
    JSON.stringify({ matched: 1, total: 6 }));
});

test("the first status draft flags a price, no handoff, and no evals", function () {
  const card = model.freshDraft("car-status", "first");
  const flags = ids(model.review(card, []));
  assert.ok(flags.indexOf("promise") !== -1);
  assert.ok(flags.indexOf("handoff") !== -1);
  assert.ok(flags.indexOf("evals") !== -1);
  assert.ok(flags.indexOf("limits") !== -1);
  assert.ok(flags.indexOf("never") !== -1);
  assert.equal(model.canGo(card, []), false);
  assert.match(model.review(card, [])[flags.indexOf("promise")].text, /promise a price/);
});

test("a reviewed card with its cases can go, and the markdown stays on the skill's fields", function () {
  ["car-status", "brake-quote", "bay-booking"].forEach(function (id) {
    const card = reviewed(id);
    const cases = model.allCaseIds(id);
    assert.ok(cases.length >= 3 && cases.length <= 5);
    assert.equal(JSON.stringify(ids(model.review(card, cases))), "[]");
    assert.equal(model.canGo(card, cases), true);
    assert.equal(model.canGo(card, []), false);
    const md = model.renderMarkdown(card);
    assert.match(md, new RegExp("### Agent card: " + id));
    assert.match(md, /Job: /);
    assert.match(md, /Who talks to it and where: /);
    assert.match(md, /What it sees: /);
    assert.match(md, /\| Tool \| Kind \| What it does \|/);
    assert.match(md, /\| `propose_/);
    assert.match(md, /\| proposes \|/);
    assert.match(md, /Never: /);
    assert.match(md, /Limits: /);
    assert.match(md, /\(assumption\)/);
    assert.match(md, /\| Enforced in code \| Asked in the instructions \| Left to the agent \|/);
    assert.doesNotMatch(md, /Eval cases|Risk level|Go:/);
    assert.doesNotMatch(md, /model's sentence|model's number/);
  });
});

test("an undoable write is not treated as a customer promise", function () {
  const card = reviewed("car-status");
  card.tools.push({
    name: "save_draft_note",
    kind: "writes",
    does: "Saves a private draft. Undo restores the version before it."
  });
  assert.equal(ids(model.review(card, model.allCaseIds("car-status"))).indexOf("promise"), -1);
});

test("dropping one eval case keeps the card from Go", function () {
  const card = reviewed("brake-quote");
  const flags = model.review(card, ["off-list"]);
  assert.equal(JSON.stringify(ids(flags)), JSON.stringify(["evals"]));
  assert.match(flags[0].text, /1 of 4/);
});

test("the page wires the sorter, the editor, and copy", function () {
  assert.match(app, /Workspace/);
  assert.match(app, /Embedded/);
  assert.match(app, /Say Go/);
  assert.match(app, /renderMarkdown/);
  assert.match(app, /clipboard/);
  assert.match(page, /Copy markdown card/);
  assert.match(page, /reads, shows, writes, proposes, asks, and wrapper/);
});
