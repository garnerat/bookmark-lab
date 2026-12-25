import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON, Boolean, isFinite };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.SkyfallCascadeLab;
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

function run(command, extra) {
  return lab.runCascade(Object.assign({
    command: command,
    confidence: "balanced",
    visionCache: false,
    treeFresh: true,
    permissionMode: "ask",
    passwordPrompt: false,
    appAllowed: false
  }, extra || {}));
}

test("required files exist and the lab index lists this demo first", function () {
  assert.ok(page.length > 0);
  assert.ok(app.length > 0);
  assert.ok(css.length > 0);
  assert.ok(source.length > 0);
  assert.ok(check.length > 0);
  assert.match(pkg, /"type": "module"/);
  const list = index.indexOf('<ul id="demos">');
  const here = index.indexOf("demos/2026-12-24-skyfall-cascade-lab/");
  const previous = index.indexOf("demos/2026-12-23-local-llm-quant-lab/");
  const cardStart = index.lastIndexOf("<li>", here);
  const card = index.slice(cardStart, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-24: Skyfall Cascade Lab/);
  assert.match(card, /Maplewood Dental Studio, a fictional 4-chair family dental practice/);
  assert.match(card, /instant rules &lt;1 ms/);
  assert.match(card, /KamilPyc\/status\/2135131770118909999/);
  assert.match(card, /Source post/);
  assert.equal(
    card,
    '<li><a href="demos/2026-12-24-skyfall-cascade-lab/">2026-12-24: Skyfall Cascade Lab</a> — Maplewood Dental Studio, a fictional 4-chair family dental practice, simulates Skyfall\'s local-first macOS computer-use decision cascade (instant rules &lt;1 ms, Gemma 4 E2B router, AX tree and on-device OCR grounding, vision grounding, and irreversible-action / per-app permission guardrails) to keep patient charts 100% on-device on Apple\'s Neural Engine. <a href="https://x.com/KamilPyc/status/2135131770118909999">Source post</a>'
  );
});

test("the page names Maplewood Dental Studio, Skyfall, and the published figures", function () {
  assert.match(page, /Skyfall Cascade Lab/);
  assert.match(page, /Maplewood Dental Studio/);
  assert.match(page, /fictional 4-chair family dental practice/);
  assert.match(page, /Maya Patel/);
  assert.match(page, /Jordan Brooks/);
  assert.match(page, /Elena Alvarez/);
  assert.match(page, /Dr\. Lin/);
  assert.match(page, /KamilPyc\/status\/2135131770118909999/);
  assert.match(page, /github.com\/PycKamil\/skyfall/);
  assert.match(page, /Interactive browser simulation/);
  assert.match(page, /1,154/);
  assert.match(page, /381/);
  assert.match(page, /1,194/);
  assert.match(page, /1,170/);
  assert.match(page, /2,037/);
  assert.match(page, /51–56 tok\/s/);
  assert.match(page, /4,500–5,400/);
  assert.match(page, /0\.22–0\.25 s TTFT/);
  assert.match(page, /3\.2 GB/);
  assert.match(page, /CORRECT_INSTANT/);
  assert.match(page, /indication rather than a head-to-head race/);
  assert.match(page, /viewport/);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning/i);
});

test("the page is static, phone-friendly, and wired to the model", function () {
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(page, /href="\.\/styles\.css"/);
  assert.match(page, /id="preset-list"/);
  assert.match(page, /id="command-input"/);
  assert.match(page, /id="confidence-mode"/);
  assert.match(page, /id="vision-cache"/);
  assert.match(page, /id="tree-fresh"/);
  assert.match(page, /id="permission-mode"/);
  assert.match(page, /id="password-prompt"/);
  assert.match(page, /id="mac-window"/);
  assert.match(page, /id="confirm-card"/);
  assert.match(page, /id="latency-chart"/);
  assert.match(page, /Allow Once/);
  assert.match(page, /Always Allow/);
  assert.match(page, /Just Show Me/);
  assert.match(page, /0 B uploaded · Apple Neural Engine/);
  assert.match(page, /1\.4 MB PHI screenshot/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(app, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.match(app, /SkyfallCascadeLab/);
  assert.match(app, /runCascade\(/);
  assert.match(app, /latencyRows\(/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x:\s*clip/);
});

test("instant layer handles scroll, closed menus, and spoken corrections", function () {
  const scroll = run("Scroll down");
  assert.equal(scroll.winningStage, "instant");
  assert.equal(scroll.modelCalls, 0);
  assert.equal(scroll.latencyMs, 1);
  assert.equal(scroll.target, "chart-notes");
  assert.equal(scroll.outcome, "confirm");

  const exp = run("Export as PDF");
  assert.equal(exp.winningStage, "instant");
  assert.equal(exp.target, "export-pdf");
  assert.match(exp.stages[0].detail, /ClosedMenus/);
  assert.equal(exp.modelCalls, 0);

  const corr = lab.applyCorrections("Open Billing, actually open Schedule");
  assert.equal(corr.applied, true);
  assert.equal(corr.text, "open Schedule");
  const opened = run("Open Billing, actually open Schedule");
  assert.equal(opened.correctionApplied, true);
  assert.equal(opened.settled, "open Schedule");
  assert.equal(opened.winningStage, "instant");
  assert.equal(opened.target, "tab-schedule");
  assert.equal(opened.modelCalls, 0);
});

test("router, AX click, OCR, and vision follow the cascade", function () {
  const pass = run("Pass this intake form to Dr. Lin");
  assert.equal(pass.winningStage, "ax");
  assert.equal(pass.target, "pass-lin");
  assert.equal(pass.shuffledCheck.pass, true);
  assert.ok(pass.latencyMs >= 290);
  assert.equal(pass.modelCalls, 2);
  assert.ok(pass.routes.some(function (row) { return row.name === "click" && row.p >= 0.8; }));

  const cold = run("Pass this intake form to Dr. Lin", { treeFresh: false });
  assert.equal(cold.latencyMs, pass.latencyMs + 37);

  const ocr = run("Press the Verify Coverage button");
  assert.equal(ocr.winningStage, "ax");
  assert.equal(ocr.target, "verify-coverage");
  assert.equal(ocr.ocrLine, "Verify Coverage");
  assert.ok(ocr.breakdown.some(function (row) { return /OCR/.test(row.label); }));

  const vision = run("Click the molar X-ray icon");
  assert.equal(vision.winningStage, "vision");
  assert.equal(vision.target, "molar-xray");
  assert.equal(vision.visionFallback, true);
  assert.equal(vision.needsConfirmation, true);
  assert.ok(vision.breakdown.some(function (row) { return row.ms === 1154; }));

  const cached = run("Click the molar X-ray icon", { visionCache: true });
  assert.equal(cached.visionCacheHit, true);
  assert.ok(cached.breakdown.some(function (row) { return row.ms === 381; }));
  assert.ok(cached.latencyMs < vision.latencyMs);
});

test("guardrails halt, abstain, and never auto-act on irreversible words", function () {
  const vague = run("Fix the thing");
  assert.equal(vague.winningStage, "router");
  assert.equal(vague.abstain, true);
  assert.equal(vague.outcome, "ask");
  const best = vague.routes.slice().sort(function (a, b) { return b.p - a.p; })[0];
  assert.ok(best.p < 0.8);

  const submit = run("Submit insurance claim for Patel, Maya", { permissionMode: "always", appAllowed: true });
  assert.equal(submit.irreversible, "submit");
  assert.equal(submit.needsConfirmation, true);
  assert.equal(submit.p, 1);
  assert.equal(submit.outcome, "confirm");

  const del = run("Delete patient chart", { permissionMode: "always" });
  assert.equal(del.irreversible, "delete");
  assert.equal(del.needsConfirmation, true);
  assert.equal(del.outcome, "confirm");

  const halt = run("Scroll down", { passwordPrompt: true });
  assert.equal(halt.halted, true);
  assert.equal(halt.outcome, "halt");
  assert.match(halt.reason, /SystemPrompts/);

  const show = run("Scroll down", { permissionMode: "show" });
  assert.equal(show.outcome, "preview");

  const allowed = run("Scroll down", { permissionMode: "always" });
  assert.equal(allowed.outcome, "acted");

  const cautious = lab.confidenceById("cautious");
  const balanced = lab.confidenceById("balanced");
  const faster = lab.confidenceById("faster");
  assert.equal(balanced.route, 0.8);
  assert.equal(balanced.click, 0.9);
  assert.ok(cautious.route > balanced.route);
  assert.ok(faster.route < balanced.route);

  const careful = run("Pass this intake form to Dr. Lin", { confidence: "cautious" });
  assert.equal(careful.abstain, true);
});

test("latency explorer keeps published M4 Pro and cloud p50 figures", function () {
  const cold = lab.latencyRows(false);
  const warm = lab.latencyRows(true);
  assert.equal(cold.length, 5);
  assert.equal(cold[0].skyfallMs, 0);
  assert.equal(cold[0].cloudMs, 1194);
  assert.equal(cold[1].skyfallMs, 1);
  assert.equal(cold[1].cloudMs, 1170);
  assert.equal(cold[2].cloudMs, 6);
  assert.equal(cold[3].skyfallMs, 1154);
  assert.equal(cold[3].cloudMs, 1660);
  assert.equal(warm[3].skyfallMs, 381);
  assert.equal(cold[4].skyfallMs, 2037);
  assert.equal(cold[4].cloudMs, 1200);
  assert.equal(lab.VISION_COLD_MS, 1154);
  assert.equal(lab.VISION_CACHED_MS, 381);
  assert.equal(lab.TREE_COLD_MS, 37);
  assert.equal(lab.ROUTES.length, 8);
  assert.equal(lab.PRESETS.length, 9);
});
