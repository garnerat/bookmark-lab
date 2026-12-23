import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON, Boolean };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.SymbolicWorldModelLab;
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
  const here = index.indexOf("demos/2026-12-22-symbolic-world-model-lab/");
  const previous = index.indexOf("demos/2026-12-21-spannercg-graph-lab/");
  const card = index.slice(here, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-22: Symbolic World Model Lab/);
  assert.match(card, /Bramwell Motors &amp; Auto Repair, a fictional 6-bay independent auto repair shop/);
  assert.match(card, /bare 26.4B local model, expansive memory notes, and a compressive Symbolic World Model/);
  assert.match(card, /shop-floor ERP tasks, live policy edits, model portability, and pass\^k reliability/);
  assert.match(card, /ysu_nlp\/status\/2135058002109751521/);
  assert.match(card, /Source post/);
});

test("the page names Bramwell Motors, the SWM loop, and the published figures", function () {
  assert.match(page, /Symbolic World Model Lab/);
  assert.match(page, /Bramwell Motors &amp; Auto Repair/);
  assert.match(page, /fictional 6-bay independent auto repair shop/);
  assert.match(page, /ysu_nlp\/status\/2135058002109751521/);
  assert.match(page, /neocognition.io\/blog\/continual-learning-is-world-modeling/);
  assert.match(page, /Work → Learn → Consolidate → Reuse/);
  assert.match(page, /European water-pump OEM parts rule/);
  assert.match(page, /Municipal fleet tax-exempt PO invoice/);
  assert.match(page, /customer SMS approval gate/);
  assert.match(page, /Hybrid\/EV high-voltage Bay 5\/6 routing/);
  assert.match(page, /Brake-recall safety hold/);
  assert.match(page, /Edit the World Model, Not the Weights/);
  assert.match(page, /72–76%/);
  assert.match(page, /OSWorld 2.1/);
  assert.match(page, /\$0.14/);
  assert.match(page, /\$12.29/);
  assert.match(page, /\$312/);
  assert.match(page, /\$6,820/);
  assert.match(page, /viewport/);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning|real estate|landscap|salon|dental|restaurant|shipping SaaS/i);
  assert.doesNotMatch(bundle, /accounting/i);
});

test("the page is static, phone-friendly, and wired to the model", function () {
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(page, /href="\.\/styles\.css"/);
  assert.match(page, /id="mode-switch"/);
  assert.match(page, /id="step-btn"/);
  assert.match(page, /id="run-all-btn"/);
  assert.match(page, /id="swm-inspector"/);
  assert.match(page, /id="apply-btn"/);
  assert.match(page, /id="model-switch"/);
  assert.match(page, /id="task-volume"/);
  assert.match(page, /id="pass-k"/);
  assert.match(page, /id="ram-switch"/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(app, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.match(app, /SymbolicWorldModelLab/);
  assert.match(app, /runNextJob\(/);
  assert.match(app, /rerunAfterEdits\(/);
  assert.match(app, /portability\(/);
  assert.match(app, /reliability\(/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x:\s*clip/);
});

test("published figures and shop shape are locked", function () {
  assert.equal(lab.INKLING_PARAMS_B, 26.4);
  assert.equal(lab.INKLING_PEAK_RAM_GB, 40);
  assert.equal(lab.APPRENTICE_BARE_MAX, 0.2);
  assert.equal(lab.APPRENTICE_SWM_MIN, 0.72);
  assert.equal(lab.APPRENTICE_SWM_MAX, 0.76);
  assert.equal(lab.OSWORLD_BARE, 0.2);
  assert.equal(lab.OSWORLD_SWM, 0.75);
  assert.equal(lab.AUTOMATION_BARE, 0.36);
  assert.equal(lab.AUTOMATION_SWM, 0.63);
  assert.equal(lab.SERVE_BARE, 0.13);
  assert.equal(lab.SERVE_SWM, 0.77);
  assert.equal(lab.DEEPSEEK_SWM_COST, 0.14);
  assert.equal(lab.OPUS_NOTES_COST, 12.29);
  assert.equal(lab.SWM_LEARN_COST, 312);
  assert.equal(lab.RL_LEARN_COST, 6820);
  assert.equal(lab.QWEN_SWM_SUCCESS, 0.8);
  assert.equal(lab.QWEN_RL_SUCCESS_MAX, 0.11);
  assert.equal(lab.JOBS.length, 5);
  assert.equal(lab.MODES.length, 3);
  assert.equal(lab.MODELS.length, 3);
  assert.equal(lab.POLICY_EDITS.length, 3);
  assert.equal(lab.benchmarks().length, 4);
});

test("the five-job loop compresses SWM context and cuts later step counts", function () {
  const bare = lab.runAll("bare");
  const notes = lab.runAll("notes");
  const swm = lab.runAll("swm");
  assert.equal(bare.successes, 0);
  assert.equal(notes.successes, 2);
  assert.equal(swm.successes, 4);
  assert.equal(swm.results[0].success, false);
  assert.equal(swm.results[4].success, true);
  assert.ok(swm.results[4].steps < swm.results[0].steps);
  assert.ok(swm.results[4].steps <= 5);
  assert.ok(notes.tokens > swm.tokens);
  assert.ok(notes.tokens > notes.results[0].tokensAfter);
  assert.ok(swm.tokens < notes.results[4].tokensAfter);
  assert.equal(swm.skills.join(","), "check_oem_rule(),apply_fleet_po(),sms_approval_gate(),route_hv_bay(),brake_recall_hold()");
  assert.ok(swm.swmText.indexOf("check_oem_rule()") !== -1);
  assert.ok(notes.notes.length >= 5);
  const session = lab.createSession("swm");
  lab.runNextJob(session);
  assert.equal(session.jobIndex, 1);
  assert.equal(session.results[0].success, false);
  lab.runNextJob(session);
  assert.equal(session.results[1].success, true);
});

test("policy edits adapt the SWM and leave notes and RL stale", function () {
  const edited = lab.applyEdits(lab.defaultPolicy(), ["fleet-threshold", "subaru-oem", "partstech-ship"]);
  assert.equal(edited.fleetApprovalThreshold, 400);
  assert.ok(edited.oemMakes.indexOf("Subaru") !== -1);
  assert.equal(edited.partsTechFreeShipMin, 250);
  const report = lab.rerunAfterEdits(["fleet-threshold", "subaru-oem", "partstech-ship"], "inkling");
  assert.equal(report.retrained, false);
  assert.equal(report.swmSuccess, 1);
  assert.equal(report.notesSuccess, 0);
  assert.equal(report.rlSuccess, 0);
  assert.match(report.swmText, /Subaru/);
  assert.match(report.swmText, /fleet_402_manager_preapproval: 400/);
  assert.match(report.swmText, /partstech_free_ship_min: 250/);
  const one = lab.rerunAfterEdits(["subaru-oem"], "qwen");
  assert.equal(one.probes.filter(function (probe) { return probe.active; }).length, 1);
  assert.equal(one.swmSuccess, 1);
});

test("the same SWM ports across models with zero retraining", function () {
  const inkling = lab.portability("inkling");
  const qwen = lab.portability("qwen");
  const deepseek = lab.portability("deepseek");
  assert.equal(inkling.retrained, false);
  assert.equal(qwen.sameSwm, true);
  assert.equal(inkling.swmText, qwen.swmText);
  assert.equal(qwen.swmText, deepseek.swmText);
  assert.equal(inkling.swm.successRate, qwen.swm.successRate);
  assert.equal(qwen.swm.successRate, deepseek.swm.successRate);
  assert.match(inkling.swmText, /route_hv_bay\(\)/);
  const editedPort = lab.portability("deepseek", lab.applyEdits(lab.defaultPolicy(), ["subaru-oem", "fleet-threshold", "partstech-ship"]));
  assert.match(editedPort.swmText, /Subaru/);
  assert.match(editedPort.swmText, /fleet_402_manager_preapproval: 400/);
  assert.equal(editedPort.swmText, lab.portability("inkling", lab.applyEdits(lab.defaultPolicy(), ["subaru-oem", "fleet-threshold", "partstech-ship"])).swmText);
});

test("pareto, pass^k, and RAM fit follow the published relationships", function () {
  const month = lab.pareto(220);
  assert.equal(month.volume, 220);
  assert.equal(month.deepseekSwm.monthly, 220 * 0.14);
  assert.equal(month.opusNotes.monthly, 220 * 12.29);
  assert.equal(month.inklingSwm.monthly, 0);
  assert.ok(month.ratio > 80 && month.ratio < 95);
  assert.equal(lab.pareto(5).volume, 20);
  assert.equal(lab.pareto(9000).volume, 2000);
  const k1 = lab.reliability(1);
  const k4 = lab.reliability(4);
  const k10 = lab.reliability(10);
  assert.equal(k1.notesGap, 0);
  assert.equal(k1.swmGap, 0);
  assert.ok(k4.swmGap > 0);
  assert.ok(Math.abs(k4.swmGap - k4.notesGap * 0.5) < 1e-12);
  assert.ok(Math.abs(k10.gapCut - 0.5) < 1e-12);
  assert.ok(k4.swmPassK > k4.notesPassK);
  assert.equal(lab.ramFit(32).fits, false);
  assert.equal(lab.ramFit(48).fits, true);
  assert.equal(lab.ramFit(64).fits, true);
  assert.equal(lab.ramFit(128).fits, true);
  assert.equal(lab.ramFit(48).headroomGb, 8);
});
