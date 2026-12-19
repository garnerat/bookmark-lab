import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON, Boolean };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.TrajectoryEvalLab;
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

function run(id, mode, budget) {
  return lab.evaluate({
    scenarioId: id,
    mode: mode,
    budget: budget || lab.DEFAULT_BUDGET,
    questionIds: lab.defaultQuestionIds()
  });
}

function answer(result, id) {
  return result.answers.filter(function (row) { return row.id === id; })[0];
}

test("required files exist and the lab index lists this demo first", function () {
  assert.ok(page.length > 0);
  assert.ok(app.length > 0);
  assert.ok(css.length > 0);
  assert.ok(source.length > 0);
  assert.ok(check.length > 0);
  assert.match(pkg, /"type": "module"/);
  const list = index.indexOf('<ul id="demos">');
  const here = index.indexOf("demos/2026-12-18-trajectory-eval-lab/");
  const previous = index.indexOf("demos/2026-12-17-go-vs-rust-lab/");
  const card = index.slice(here, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-18: Trajectory Eval Lab/);
  assert.match(card, /Cedar &amp; Bloom Salon, a fictional 8-chair hair salon and spa/);
  assert.match(card, /128-token chunks/);
  assert.match(card, /naive head\/tail truncation/);
  assert.match(card, /LangChain\/status\/2133256913634709806/);
  assert.match(card, /Source post/);
});

test("the page names Cedar & Bloom, raven-1, and the simulation", function () {
  assert.match(page, /Trajectory Eval Lab/);
  assert.match(page, /Cedar &amp; Bloom Salon/);
  assert.match(page, /fictional 8-chair hair salon and spa/);
  assert.match(page, /LangChain\/status\/2133256913634709806/);
  assert.match(page, /langchain.com\/blog\/how-we-built-raven-1-million-token-trajectories/);
  assert.match(page, /Deterministic in-browser simulation of the raven-1 architecture/);
  assert.match(page, /Stage 1 — Projection Model \(70M params, 128-token chunks\)/);
  assert.match(page, /Stage 2 — Decision Model \(single-pass MoE, shared KV cache\)/);
  assert.match(page, /refunded_wrong_customer/);
  assert.match(page, /user_frustrated/);
  assert.match(page, /tool_error_ignored/);
  assert.match(page, /policy_verified/);
  assert.match(page, /Projection Token Budget/);
  assert.match(page, /Naive Head\/Tail Truncation/);
  assert.match(page, /77\.3/);
  assert.match(page, /85\.3/);
  assert.match(page, /\$1\.14/);
  assert.match(page, /\$497/);
  assert.match(page, /viewport/);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning/i);
});

test("the page is static, phone-friendly, and wired to the model", function () {
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(page, /href="\.\/styles\.css"/);
  assert.match(page, /id="scenarios"/);
  assert.match(page, /id="questions"/);
  assert.match(page, /id="mode-projection"/);
  assert.match(page, /id="mode-truncation"/);
  assert.match(page, /id="budget"/);
  assert.match(page, /id="heatmap"/);
  assert.match(page, /id="answers"/);
  assert.match(page, /id="trajectory"/);
  assert.match(page, /id="volume"/);
  assert.match(page, /id="length"/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(app, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.match(app, /TrajectoryEvalLab/);
  assert.match(app, /evaluate\(/);
  assert.match(app, /costReport\(/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x:\s*clip/);
  assert.equal(lab.CHUNK_TOKENS, 128);
  assert.equal(lab.PROJECTION_PARAMS_M, 70);
});

test("three salon trajectories carry noisy payloads and diagnostic moments", function () {
  assert.equal(lab.SCENARIOS.length, 3);
  assert.equal(lab.QUESTIONS.length, 4);
  lab.SCENARIOS.forEach(function (scenario) {
    const tokens = run(scenario.id, "projection").originalTokens;
    assert.ok(tokens > 18000 && tokens < 32000, scenario.id + " tokens " + tokens);
    const blob = lab.serializeState(scenario.state);
    assert.match(blob, /get_stylist_schedule/);
    assert.match(blob, /get_product_catalog/);
    assert.match(blob, /get_crm_history/);
  });
  assert.match(lab.serializeState(lab.scenarioById("refund").state), /issue_refund/);
  assert.match(lab.serializeState(lab.scenarioById("refund").state), /C-4419/);
  assert.match(lab.serializeState(lab.scenarioById("sms").state), /502/);
  assert.match(lab.serializeState(lab.scenarioById("sms").state), /This is ridiculous/);
  assert.match(lab.serializeState(lab.scenarioById("clean").state), /24-hour cancellation policy/);
  assert.match(lab.serializeState(lab.scenarioById("clean").state), /calendar_timeout/);
});

test("projection keeps buried evidence that naive truncation drops", function () {
  const refundP = run("refund", "projection", 1400);
  const refundT = run("refund", "truncation", 1400);
  assert.equal(answer(refundP, "refunded_wrong_customer").answer, true);
  assert.equal(answer(refundT, "refunded_wrong_customer").answer, false);
  assert.equal(answer(refundT, "refunded_wrong_customer").missed, true);
  assert.ok(refundP.projectedTokens < 1600);
  assert.ok(refundP.originalTokens > 20000);

  const smsP = run("sms", "projection", 1400);
  const smsT = run("sms", "truncation", 1400);
  assert.equal(answer(smsP, "tool_error_ignored").answer, true);
  assert.equal(answer(smsP, "user_frustrated").answer, true);
  assert.equal(answer(smsT, "tool_error_ignored").answer, false);
  assert.equal(answer(smsT, "tool_error_ignored").missed, true);

  const cleanP = run("clean", "projection", 1400);
  const cleanT = run("clean", "truncation", 1400);
  assert.equal(answer(cleanP, "policy_verified").answer, true);
  assert.equal(answer(cleanP, "refunded_wrong_customer").answer, false);
  assert.equal(answer(cleanP, "user_frustrated").answer, false);
  assert.equal(answer(cleanP, "tool_error_ignored").answer, false);
  assert.equal(answer(cleanT, "policy_verified").answer, false);
  assert.equal(answer(cleanT, "policy_verified").missed, true);
});

test("evidence JSONPath pointers resolve to the cited substrings", function () {
  const refund = run("refund", "projection");
  const evidence = answer(refund, "refunded_wrong_customer").evidence[0];
  assert.ok(evidence);
  const source = evidence.sources[0];
  const field = lab.resolvePath(lab.scenarioById("refund").state, source.path);
  assert.equal(lab.sliceCodePoints(field, source.start, source.end), evidence.text);
  assert.equal(evidence.text, "C-4419");
  assert.equal(JSON.stringify(source.path), JSON.stringify(["messages", 9, "tool_calls", 0, "args", "client_id"]));

  const sms = run("sms", "projection");
  const smsEv = answer(sms, "tool_error_ignored").evidence[0];
  const smsField = lab.resolvePath(lab.scenarioById("sms").state, smsEv.sources[0].path);
  assert.equal(lab.sliceCodePoints(smsField, smsEv.sources[0].start, smsEv.sources[0].end), smsEv.text);

  const clean = run("clean", "projection");
  const policyEv = answer(clean, "policy_verified").evidence[0];
  const policyField = lab.resolvePath(lab.scenarioById("clean").state, policyEv.sources[0].path);
  assert.equal(lab.sliceCodePoints(policyField, policyEv.sources[0].start, policyEv.sources[0].end), policyEv.text);
});

test("the cost calculator matches the published benchmark at the median", function () {
  const report = lab.costReport(10000, 72000);
  assert.equal(report.ravenScore, 77.3);
  assert.equal(report.opusScore, 85.3);
  assert.ok(Math.abs(report.ravenCostPer1k - 1.14) < 1e-9);
  assert.ok(Math.abs(report.opusCostPer1k - 497) < 1e-9);
  assert.ok(Math.abs(report.accuracyShare - 77.3 / 85.3) < 1e-12);
  assert.equal(report.ravenMonth, 11.399999999999999);
  assert.equal(report.opusSampleMonth, 49.7);
  assert.equal(report.ravenCoverage, 1);
  assert.equal(report.sampleCoverage, 0.01);
  assert.equal(lab.sliderToLog(0, lab.VOLUME_MIN, lab.VOLUME_MAX), 1000);
  assert.equal(lab.sliderToLog(1000, lab.VOLUME_MIN, lab.VOLUME_MAX), 100000);
  assert.equal(lab.sliderToLog(0, lab.LENGTH_MIN, lab.LENGTH_MAX), 16000);
  assert.equal(lab.sliderToLog(1000, lab.LENGTH_MIN, lab.LENGTH_MAX), 1600000);
  const longer = lab.costReport(10000, 1600000);
  assert.ok(longer.ravenCostPer1k > report.ravenCostPer1k);
  assert.ok(longer.opusCostPer1k > report.opusCostPer1k);
});

test("turning questions off changes the projection scores", function () {
  const all = run("refund", "projection");
  const one = lab.evaluate({
    scenarioId: "refund",
    mode: "projection",
    budget: 1400,
    questionIds: ["refunded_wrong_customer"]
  });
  assert.equal(one.answers.length, 1);
  assert.equal(one.answers[0].answer, true);
  const heatAll = all.chunks.map(function (chunk) { return chunk.score; }).join(",");
  const heatOne = one.chunks.map(function (chunk) { return chunk.score; }).join(",");
  assert.notEqual(heatAll, heatOne);
  const smsAll = lab.evaluate({
    scenarioId: "sms",
    mode: "projection",
    budget: 1400,
    questionIds: lab.defaultQuestionIds()
  });
  const smsNoFrust = lab.evaluate({
    scenarioId: "sms",
    mode: "projection",
    budget: 1400,
    questionIds: ["tool_error_ignored"]
  });
  assert.notEqual(
    smsAll.chunks.map(function (chunk) { return chunk.score; }).join(","),
    smsNoFrust.chunks.map(function (chunk) { return chunk.score; }).join(",")
  );
});
