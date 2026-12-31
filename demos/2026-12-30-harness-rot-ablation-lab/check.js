import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON, Boolean, Date, URL, RegExp, isFinite, Infinity };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.HarnessRotAblationLab;
}

const lab = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const check = readFileSync(new URL("./check.js", import.meta.url), "utf8");
const pkg = readFileSync(new URL("./package.json", import.meta.url), "utf8");
const readme = readFileSync(new URL("./README.md", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source + readme;

test("required files exist and the lab index lists this demo first", function () {
  assert.ok(page.length > 0);
  assert.ok(app.length > 0);
  assert.ok(css.length > 0);
  assert.ok(source.length > 0);
  assert.ok(check.length > 0);
  assert.ok(readme.length > 0);
  assert.match(pkg, /"type": "module"/);
  const list = index.indexOf('<ul id="demos">');
  const here = index.indexOf("demos/2026-12-30-harness-rot-ablation-lab/");
  const previous = index.indexOf("demos/2026-12-29-openhawk-swap-lab/");
  const cardStart = index.lastIndexOf("<li>", here);
  const card = index.slice(cardStart, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-30: Harness Rot Ablation Lab/);
  assert.match(card, /Fernbrook Landscaping/);
  assert.match(card, /PatrickToulme\/status\/2137622937284833301/);
  assert.match(card, /Source post/);
});

test("the page names Fernbrook, the source post, and the required sections", function () {
  assert.match(page, /Harness Rot Ablation Lab/);
  assert.match(page, /Fernbrook Landscaping/);
  assert.match(page, /PatrickToulme\/status\/2137622937284833301/);
  assert.match(page, /Simulated example data/);
  assert.match(page, /What ablation means here/);
  assert.match(page, /Run ablation/);
  assert.match(page, /Proposed cleanup PR/);
  assert.match(page, /Keep every reply to exactly three sentences|Model generation/);
  assert.match(page, /id="run-ablation"/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport/);
  assert.match(bundle, /always restate the address|Always restate the address/);
  assert.match(bundle, /Never quote a firm price above \$850 without a site visit/);
  assert.match(bundle, /Think step by step before answering/);
  assert.match(bundle, /Quote estimator/);
  assert.match(bundle, /Rain-delay rescheduler/);
  assert.match(bundle, /Plant-care FAQ/);
  assert.match(bundle, /Calendar/);
  assert.match(bundle, /CRM/);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning|heating|cooling/i);
});

test("the page is static, phone-friendly, and wired to the model", function () {
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(page, /href="\.\/styles\.css"/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(app, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.doesNotMatch(source, /fetch\s*\(|XMLHttpRequest|sendBeacon/);
  assert.match(app, /HarnessRotAblationLab/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x:\s*clip/);
});

test("the example harness has 12 components and 19 tasks", function () {
  assert.equal(lab.COMPONENTS.length, 12);
  assert.equal(lab.TASKS.length, 19);
  assert.equal(lab.COMPONENTS.filter(function (row) { return row.kind === "AGENTS.md"; }).length, 5);
  assert.equal(lab.COMPONENTS.filter(function (row) { return row.kind === "Skill"; }).length, 4);
  assert.equal(lab.COMPONENTS.filter(function (row) { return row.kind === "MCP"; }).length, 3);
});

test("the current model is hurt by leftover harness pieces, and cleanup restores the suite", function () {
  const full = lab.defaultEnabled();
  const mid = lab.evaluate("mid2026", full);
  const current = lab.evaluate("current", full);
  assert.equal(mid.passed, 19);
  assert.ok(current.passed < mid.passed);
  assert.ok(current.passed <= 10);

  const currentAblation = lab.ablate("current", full);
  const xml = currentAblation.rows.find(function (row) { return row.id === "skill-xml-wrapper"; });
  const weather = currentAblation.rows.find(function (row) { return row.id === "mcp-weather-legacy"; });
  const calendarMasked = currentAblation.rows.find(function (row) { return row.id === "mcp-calendar"; });
  assert.equal(xml.label, "Cut");
  assert.ok(xml.passDeltaTasks > 0);
  assert.equal(weather.label, "Cut");
  assert.ok(weather.passDeltaTasks > 0);
  assert.equal(calendarMasked.label, "Investigate");
  assert.equal(calendarMasked.passDeltaTasks, 0);

  const midAblation = lab.ablate("mid2026", full);
  assert.equal(midAblation.rows.find(function (row) { return row.id === "skill-xml-wrapper"; }).label, "Keep");
  assert.equal(midAblation.rows.find(function (row) { return row.id === "rule-cot"; }).label, "Keep");
  assert.equal(midAblation.rows.find(function (row) { return row.id === "rule-three-sentences"; }).label, "Cut");

  const proposal = lab.cleanupProposal("current", full);
  const cutIds = proposal.cut.map(function (row) { return row.id; });
  assert.ok(cutIds.indexOf("skill-xml-wrapper") !== -1);
  assert.ok(cutIds.indexOf("mcp-weather-legacy") !== -1);
  assert.ok(cutIds.indexOf("rule-cot") !== -1);
  assert.equal(proposal.keep.some(function (row) { return row.id === "mcp-calendar"; }), true);
  assert.equal(proposal.keep.some(function (row) { return row.id === "skill-quote"; }), true);
  assert.equal(proposal.investigate.some(function (row) { return row.id === "skill-plants"; }), true);
  assert.equal(proposal.after.passed, 19);
  assert.ok(proposal.after.tokensPerRun < current.tokensPerRun);
  assert.match(proposal.text, /Proposed cleanup PR/);
  assert.match(proposal.text, /simulated example data/i);
});

test("turning a needed tool off drops the pass rate and monthly cost uses the example rate", function () {
  const enabled = lab.defaultEnabled();
  enabled["skill-xml-wrapper"] = false;
  enabled["mcp-weather-legacy"] = false;
  const before = lab.evaluate("current", enabled);
  enabled["mcp-calendar"] = false;
  const after = lab.evaluate("current", enabled);
  assert.ok(after.passed < before.passed);
  assert.ok(after.tokensPerRun < before.tokensPerRun);
  assert.equal(lab.monthlyCost(1000000), lab.RUNS_PER_MONTH * lab.PRICE_PER_MILLION);
});
