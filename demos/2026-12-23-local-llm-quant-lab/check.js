import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON, Boolean, isFinite };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.LocalLlmQuantLab;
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

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-9, actual + " ~= " + expected);
}

function models(rows) {
  return rows.map(function (row) { return row.model; });
}

test("required files exist and the lab index lists this demo first", function () {
  assert.ok(page.length > 0);
  assert.ok(app.length > 0);
  assert.ok(css.length > 0);
  assert.ok(source.length > 0);
  assert.ok(check.length > 0);
  assert.match(pkg, /"type": "module"/);
  const list = index.indexOf('<ul id="demos">');
  const here = index.indexOf("demos/2026-12-23-local-llm-quant-lab/");
  const previous = index.indexOf("demos/2026-12-22-symbolic-world-model-lab/");
  const card = index.slice(here, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-23: Local LLM Quant Lab/);
  assert.match(card, /Vance &amp; Holloway Law/);
  assert.match(card, /Local LLM Leaderboard v0\.1/);
  assert.match(card, /quant Pareto explorer/);
  assert.match(card, /NielsRogge\/status\/2135395429667750331/);
  assert.match(card, /Source post/);
});

test("the page names Vance & Holloway, the leaderboard, and the snapshot insights", function () {
  assert.match(page, /Local LLM Quant Lab/);
  assert.match(page, /Vance &amp; Holloway Law/);
  assert.match(page, /fictional 18-attorney boutique intellectual property and commercial litigation firm in Columbus, Ohio/);
  assert.match(page, /NielsRogge\/status\/2135395429667750331/);
  assert.match(page, /openevals-local-llm-leaderboard\.static\.hf\.space/);
  assert.match(page, /12,000 GPU hours/);
  assert.match(page, /50% DeepSWE/);
  assert.match(page, /Terminal-Bench 2\.1/);
  assert.match(page, /Pi agent harness/);
  assert.match(page, /262,144/);
  assert.match(page, /70\.25/);
  assert.match(page, /77\.1/);
  assert.match(page, /82\.65/);
  assert.match(page, /76\.5/);
  assert.match(page, /57,463/);
  assert.match(page, /82,820/);
  assert.match(page, /351,825/);
  assert.match(page, /134\.7/);
  assert.match(page, /Privilege-Log Regex &amp; CLI Audit/);
  assert.match(page, /Contract Redline Diff Pipeline/);
  assert.match(page, /eDiscovery Repo Extraction/);
  assert.match(page, /viewport/);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning|real estate|landscap|salon|dental|restaurant|shipping SaaS|auto repair|Bramwell|Alder/i);
});

test("the page is static, phone-friendly, and wired to the model", function () {
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(page, /href="\.\/styles\.css"/);
  assert.match(page, /id="hw-presets"/);
  assert.match(page, /id="memory-mode"/);
  assert.match(page, /id="memory-gb"/);
  assert.match(page, /id="x-axis"/);
  assert.match(page, /id="y-axis"/);
  assert.match(page, /id="family-pills"/);
  assert.match(page, /id="pareto-chart"/);
  assert.match(page, /id="inspector"/);
  assert.match(page, /id="family-compare"/);
  assert.match(page, /id="quant-grid"/);
  assert.match(page, /id="task-list"/);
  assert.match(page, /id="daily-runs"/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(app, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.match(app, /LocalLlmQuantLab/);
  assert.match(app, /paretoFrontier\(/);
  assert.match(app, /pointerdown/);
  assert.match(app, /paintWhiskers\(/);
  assert.doesNotMatch(app, /pointerover[\s\S]{0,180}renderScatter\(/);
  assert.match(app, /simulateWorkload\(/);
  assert.match(app, /compareFamily\(/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x:\s*clip/);
});

test("leaderboard snapshot rows keep the verified Dec 23 numbers", function () {
  assert.equal(lab.ROWS.length, 30);
  assert.equal(lab.localRows().length, 28);
  assert.equal(lab.GPU_HOURS, 12000);
  assert.equal(lab.DEEPSWE_TASKS, 113);
  assert.equal(lab.TB21_TASKS, 88);
  assert.equal(lab.CONTEXT_WINDOW, 262144);
  const api = lab.apiReference();
  assert.equal(api.model, "DeepSeek-V4.1-Flash FP8 (API, default)");
  assert.equal(api.index, 83.4);
  assert.equal(api.ci_low, 78);
  assert.equal(api.ci_high, 88.1);
  assert.equal(api.deepswe, 77);
  assert.equal(api.tb21, 89.8);
  assert.equal(api.output_tokens_per_task, 56978);
  assert.equal(api.agent_minutes, 10.3);
  assert.equal(api.cost_per_task, 0.061);
  assert.equal(api.min_vram_gb, null);
  const museNv = lab.rowByModel("Muse-Glimmer-1.5-30B NVFP4 (llama.cpp, default)");
  assert.equal(museNv.index, 70.25);
  assert.equal(museNv.min_vram_gb, 20);
  assert.equal(museNv.min_unified_gb, 21.4);
  const museQ8 = lab.rowByModel("Muse-Glimmer-1.5-30B Q8_0 (llama.cpp, default)");
  assert.equal(museQ8.index, 77.1);
  assert.equal(museQ8.min_unified_gb, 34.7);
  const dsQ2 = lab.rowByModel("DeepSeek-V4.1-Flash UD-Q2_K_XL (llama.cpp, default)");
  const dsIq1 = lab.rowByModel("DeepSeek-V4.1-Flash UD-IQ1_S (llama.cpp, default)");
  assert.equal(dsQ2.index, 82.65);
  assert.equal(dsIq1.index, 76.5);
  assert.equal(dsQ2.output_tokens_per_task, 57463);
  assert.equal(dsIq1.output_tokens_per_task, 82820);
  const nemo = lab.rowByModel("NemoChonk-Nano-95B-A7B UD-Q4_K_XL (llama.cpp, default)");
  assert.equal(nemo.index, 66);
  assert.equal(nemo.output_tokens_per_task, 351825);
  assert.equal(nemo.agent_minutes, 134.7);
  lab.ROWS.forEach(function (row) {
    near(row.index, (row.deepswe + row.tb21) / 2);
  });
});

test("hardware memory filtering respects unified memory versus discrete VRAM", function () {
  const q3 = lab.rowByModel("Qwen4 GSQ-RCO Q3_K_XL (llama.cpp, default)");
  assert.equal(lab.fits(q3, 24, "vram"), false);
  assert.equal(lab.fits(q3, 25, "vram"), true);
  assert.equal(lab.fits(q3, 36, "unified"), false);
  assert.equal(lab.fits(q3, 70, "unified"), true);
  const iq3 = lab.rowByModel("Muse-Glimmer-1.5-30B Magnitude QAD IQ3_XXS (llama.cpp, default)");
  assert.equal(lab.fits(iq3, 16, "vram"), true);
  assert.equal(lab.fits(iq3, 16, "unified"), false);
  assert.equal(lab.fits(lab.apiReference(), 400, "unified"), false);
  assert.equal(lab.fittingRows(24, "vram").length, 11);
  assert.equal(lab.fittingRows(24, "unified").length, 9);
  assert.equal(lab.bestPick(24, "vram").model, "Muse-Glimmer-1.5-30B NVFP4 (llama.cpp, default)");
  assert.equal(lab.bestPick(16, "unified").quant, "IQ3_S_RCO");
  assert.equal(lab.bestPick(16, "vram").quant, "IQ3_XXS");
  assert.equal(lab.bestPick(36, "unified").model, "Muse-Glimmer-1.5-30B Q8_0 (llama.cpp, default)");
  assert.equal(lab.bestPick(64, "unified").index, 77.1);
  assert.equal(lab.bestPick(128, "unified").index, 77.1);
  assert.equal(lab.bestPick(350, "unified").index, 82.65);
  assert.equal(lab.HARDWARE.length, 6);
  assert.equal(lab.hardwareById("rtx-24").gb, 24);
  assert.equal(lab.hardwareById("server-350").gb, 350);
});

test("Pareto frontier minimizes X and maximizes Y on the active axes", function () {
  const all = lab.localRows();
  const unified = lab.paretoFrontier(all, "memory", "index", "unified");
  const vram = lab.paretoFrontier(all, "memory", "index", "vram");
  assert.equal(models(unified).join("|"), [
    "Muse-Glimmer-1.5-30B Magnitude QAD IQ2_XXS (llama.cpp, default)",
    "Muse-Glimmer-1.5-30B Uncensored IQ3_S_RCO (llama.cpp, default)",
    "Muse-Glimmer-1.5-30B Magnitude QAD IQ3_XXS (llama.cpp, default)",
    "Muse-Glimmer-1.5-30B UD-Q4_K_XL (llama.cpp, default)",
    "Muse-Glimmer-1.5-30B NVFP4 (llama.cpp, default)",
    "Muse-Glimmer-1.5-30B Q8_0 (llama.cpp, default)",
    "DeepSeek-V4.1-Flash UD-IQ2_XXS (llama.cpp, default)",
    "DeepSeek-V4.1-Flash UD-Q2_K_XL (llama.cpp, default)"
  ].join("|"));
  assert.equal(vram.length, 7);
  assert.ok(models(vram).indexOf("Muse-Glimmer-1.5-30B UD-Q4_K_XL (llama.cpp, default)") === -1);
  assert.ok(models(unified).indexOf("DeepSeek-V4.1-Flash UD-IQ1_S (llama.cpp, default)") === -1);
  const tokens = lab.paretoFrontier(all, "tokens", "index", "unified");
  assert.equal(tokens.map(function (row) { return row.quant; }).join("|"), "Q4_K_M|Q8_0|UD-Q2_K_XL");
  const minutes = lab.paretoFrontier(all, "minutes", "index", "unified");
  assert.equal(minutes[0].quant, "IQ3_S_RCO");
  assert.equal(minutes[minutes.length - 1].index, 82.65);
  const fit24 = lab.fittingRows(24, "vram");
  const live = lab.paretoFrontier(fit24, "memory", "index", "vram");
  live.forEach(function (row) {
    fit24.forEach(function (other) {
      if (other.model === row.model) return;
      assert.equal(lab.dominates(other, row, "memory", "index", "vram"), false);
    });
  });
  const museOnly = lab.fittingRows(64, "unified", ["Muse Glimmer 1.5"]);
  assert.ok(museOnly.every(function (row) { return row.family === "Muse Glimmer 1.5"; }));
});

test("within-family quant comparison flags DeepSeek rambling and Muse 2-bit bloat", function () {
  const ds = lab.compareFamily("DeepSeek-V4.1-Flash", "unified");
  assert.equal(ds.length, 3);
  assert.equal(ds[2].row.quant, "UD-Q2_K_XL");
  const iq1 = ds.filter(function (item) { return item.row.quant === "UD-IQ1_S"; })[0];
  near(iq1.scoreDelta, 76.5 - 82.65);
  near(iq1.memorySavedGb, 337.2 - 235.4);
  assert.equal(iq1.tokenDelta, 82820 - 57463);
  assert.equal(iq1.rambling, true);
  const iq2 = ds.filter(function (item) { return item.row.quant === "UD-IQ2_XXS"; })[0];
  assert.equal(iq2.rambling, false);
  const muse = lab.compareFamily("Muse Glimmer 1.5", "vram");
  assert.equal(muse.length, 7);
  assert.equal(muse[muse.length - 1].row.quant, "Q8_0");
  const twoBit = muse.filter(function (item) { return item.row.quant === "IQ2_XXS"; })[0];
  assert.equal(twoBit.tokenBloat, true);
  near(twoBit.memorySavedGb, 33.3 - 13);
  const qwenApiOnly = lab.familyQuants("Qwen4-35B-A3B", "unified");
  assert.ok(qwenApiOnly.every(function (row) { return row.engine !== "API"; }));
  assert.equal(lab.familyBaseline("Muse Glimmer 1.5").quant, "Q8_0");
});

test("workload simulator compares a local quant with the API reference", function () {
  const sim = lab.simulateWorkload({
    model: "Muse-Glimmer-1.5-30B NVFP4 (llama.cpp, default)",
    taskId: "privilege-log",
    dailyRunsPerAttorney: 4,
    memoryGb: 24,
    mode: "vram"
  });
  assert.equal(sim.attorneys, 18);
  assert.equal(sim.dailyTasks, 72);
  assert.equal(sim.localFits, true);
  assert.equal(sim.local.index, 70.25);
  assert.equal(sim.api.index, 83.4);
  near(sim.scoreGap, 83.4 - 70.25);
  near(sim.minuteFactor, 0.7);
  near(sim.localMinutesPerTask, 26.6 * 0.7);
  near(sim.localCapacity, 18 * (480 / (26.6 * 0.7)));
  near(sim.apiCapacity, 18 * (480 / (10.3 * 0.7)));
  assert.equal(sim.localClearsDay, true);
  near(sim.apiCost, 72 * 0.061);
  near(sim.localCost, 72 * 0.426);
  assert.equal(sim.illustrative, true);
  assert.match(sim.privacyLocal, /Vance & Holloway/);
  assert.match(sim.privacyApi, /hosted provider/);
  const blocked = lab.simulateWorkload({
    model: "Muse-Glimmer-1.5-30B Q8_0 (llama.cpp, default)",
    taskId: "ediscovery",
    dailyRunsPerAttorney: 4,
    memoryGb: 24,
    mode: "vram"
  });
  assert.equal(blocked.localFits, false);
  assert.equal(blocked.localCapacity, 0);
  assert.equal(blocked.localClearsDay, false);
  const heavy = lab.simulateWorkload({
    model: "NemoChonk-Nano-95B-A7B UD-Q4_K_XL (llama.cpp, default)",
    taskId: "redline",
    dailyRunsPerAttorney: 8,
    memoryGb: 64,
    mode: "unified"
  });
  assert.equal(heavy.localFits, true);
  assert.equal(heavy.dailyTasks, 144);
  assert.equal(heavy.localClearsDay, false);
  assert.equal(lab.simulateWorkload({ dailyRunsPerAttorney: 0 }).dailyRunsPerAttorney, 1);
  assert.equal(lab.simulateWorkload({ dailyRunsPerAttorney: 99 }).dailyRunsPerAttorney, 24);
  assert.equal(lab.TASKS.length, 3);
  const redline = lab.simulateWorkload({
    model: "Muse-Glimmer-1.5-30B NVFP4 (llama.cpp, default)",
    taskId: "redline",
    dailyRunsPerAttorney: 4,
    memoryGb: 24,
    mode: "vram"
  });
  const discovery = lab.simulateWorkload({
    model: "Muse-Glimmer-1.5-30B NVFP4 (llama.cpp, default)",
    taskId: "ediscovery",
    dailyRunsPerAttorney: 4,
    memoryGb: 24,
    mode: "vram"
  });
  near(redline.minuteFactor, 1);
  near(discovery.minuteFactor, 1.45);
  assert.ok(sim.localCapacity > redline.localCapacity);
  assert.ok(redline.localCapacity > discovery.localCapacity);
});
