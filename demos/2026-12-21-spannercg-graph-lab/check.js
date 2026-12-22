import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON, Boolean };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.SpannerCGGraphLab;
}

const lab = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const check = readFileSync(new URL("./check.js", import.meta.url), "utf8");
const pkg = readFileSync(new URL("./package.json", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;

test("required files exist and the lab index lists this demo first", function () {
  assert.ok(page.length > 0);
  assert.ok(app.length > 0);
  assert.ok(css.length > 0);
  assert.ok(source.length > 0);
  assert.ok(check.length > 0);
  assert.match(pkg, /"type": "module"/);
  const list = index.indexOf('<ul id="demos">');
  const here = index.indexOf("demos/2026-12-21-spannercg-graph-lab/");
  const previous = index.indexOf("demos/2026-12-20-kirinki-dictation-lab/");
  const card = index.slice(here, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-21: SpannerCG Graph Lab/);
  assert.match(card, /Alder &amp; Grant CPAs, a fictional 40-person regional accounting practice/);
  assert.match(card, /three interconnected repos/);
  assert.match(card, /early file-scan tokens compound across stateful turns/);
  assert.match(card, /up to 50% of input tokens and 65% of tool calls/);
  assert.match(card, /plain grep still wins/);
  assert.match(card, /mark_k\/status\/2134987138684899572/);
  assert.match(card, /Source post/);
});

test("the page names Alder & Grant, SpannerCG, and the simulation", function () {
  assert.match(page, /SpannerCG Graph Lab/);
  assert.match(page, /Alder &amp; Grant CPAs/);
  assert.match(page, /fictional 40-person regional accounting and bookkeeping practice/);
  assert.match(page, /tax-filing-worker/);
  assert.match(page, /client-billing-api/);
  assert.match(page, /portal-web/);
  assert.match(page, /mark_k\/status\/2134987138684899572/);
  assert.match(page, /github.com\/cloudspannerecosystem\/spannercg/);
  assert.match(page, /Illustrative simulation based on Google’s published figures/);
  assert.match(page, /Signature Change Blast Radius/);
  assert.match(page, /Cross-Repo Bug Trace/);
  assert.match(page, /Targeted Test Selection/);
  assert.match(page, /Tiny Single-File Copy Tweak/);
  assert.match(page, /spannercg setup/);
  assert.match(page, /spannercg connect/);
  assert.match(page, /Spanner Omni/);
  assert.match(page, /viewport/);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning|real estate|landscap|salon|dental|restaurant|law firm/i);
});

test("the page is static, phone-friendly, and wired to the model", function () {
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(page, /href="\.\/styles\.css"/);
  assert.match(page, /id="scenarios"/);
  assert.match(page, /id="code-graph"/);
  assert.match(page, /id="step-btn"/);
  assert.match(page, /id="play-btn"/);
  assert.match(page, /id="reset-btn"/);
  assert.match(page, /id="team-size"/);
  assert.match(page, /id="compound-chart"/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(app, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.match(app, /SpannerCGGraphLab/);
  assert.match(app, /runRace\(/);
  assert.match(app, /calculator\(/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x:\s*clip/);
});

test("published SpannerCG figures and graph shape are locked", function () {
  assert.equal(lab.SEARCH_TURN_SHARE_MIN, 0.4);
  assert.equal(lab.SEARCH_TURN_SHARE_MAX, 0.6);
  assert.equal(lab.EARLY_EXPLORATORY_TOKENS, 50000);
  assert.equal(lab.INPUT_TOKEN_REDUCTION_MAX, 0.5);
  assert.equal(lab.TOOL_CALL_REDUCTION_MAX, 0.65);
  assert.equal(lab.TEST_TREE_SIZE, 86);
  assert.equal(lab.TEAM_MIN, 1);
  assert.equal(lab.TEAM_MAX, 50);
  assert.equal(lab.REPOS.length, 3);
  assert.equal(lab.NODES.length, 18);
  assert.equal(lab.SCENARIOS.length, 4);
  assert.equal(lab.scenarioById("test-selection").relevantTests.length, 4);
});

test("compounding re-bills early exploratory tokens on later turns", function () {
  const blast = lab.runRace("blast-radius");
  assert.ok(blast.grep.rows[2].resentTokens > blast.grep.rows[0].resentTokens);
  assert.ok(blast.grep.rows[2].billedThisTurn > blast.grep.rows[2].newTokens);
  assert.ok(blast.grepFull.billed > blast.grepFull.uniqueTotal);
  const series = lab.compoundingSeries(12, 50000, 900);
  assert.equal(series.rows[0].newTokens, 50000);
  assert.ok(series.rows[1].resentTokens >= 50000);
  assert.ok(series.rows[11].resentTokens > series.rows[1].resentTokens);
});

test("graph-friendly tasks cut tokens and tools; the copy tweak lets grep win", function () {
  ["blast-radius", "late-fee-trace", "test-selection"].forEach(function (id) {
    const race = lab.runRace(id);
    const uniqueSave = 1 - race.graphFull.uniqueNew / race.grepFull.uniqueNew;
    assert.ok(uniqueSave > 0.4 && uniqueSave <= 0.55, id + " unique save " + uniqueSave);
    assert.ok(race.toolSave > 0.55 && race.toolSave <= 0.7, id + " tool save " + race.toolSave);
    assert.ok(race.graphFull.billed < race.grepFull.billed);
  });
  const tweak = lab.runRace("label-tweak");
  assert.equal(tweak.scenario.grepWins, true);
  assert.ok(tweak.graphFull.uniqueNew > tweak.grepFull.uniqueNew);
  assert.ok(tweak.graphFull.billed > tweak.grepFull.billed);
});

test("calculator covers team size, SCIP, and Cloud Spanner versus Omni", function () {
  const cloud = lab.calculator({ team: 6, tasksPerDev: 8, turns: 12, scip: true, backend: "cloud" });
  const omni = lab.calculator({ team: 6, tasksPerDev: 8, turns: 12, scip: true, backend: "omni" });
  const named = lab.calculator({ team: 6, tasksPerDev: 8, turns: 12, scip: false, backend: "cloud" });
  assert.equal(cloud.coveredEngineers, 6);
  assert.equal(omni.coveredEngineers, 1);
  assert.ok(cloud.dailySave > omni.dailySave);
  assert.ok(named.graphEarly > cloud.graphEarly);
  assert.ok(cloud.grep.rows[0].newTokens === 50000);
  const tiny = lab.calculator({ team: 1, backend: "omni" });
  const wide = lab.calculator({ team: 50, backend: "cloud" });
  assert.equal(tiny.team, 1);
  assert.equal(wide.team, 50);
  assert.equal(lab.calculator({ team: 99 }).team, 50);
});
