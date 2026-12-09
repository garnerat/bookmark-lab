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
    RegExp
  };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.LocalMoeFitLab;
}

const lab = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-6, actual + " ~= " + expected);
}

test("the lab index lists this demo after the memory recall lab", function () {
  const previous = index.indexOf("demos/2026-12-07-agent-memory-recall-lab/");
  const here = index.indexOf("demos/2026-12-08-local-moe-fit-lab/");
  const marker = index.indexOf("<!-- demos -->");
  const card = index.slice(here, marker);
  assert.ok(previous !== -1 && previous < here && here < marker);
  assert.match(card, /2026-12-08: Local MoE Fit Lab/);
  assert.match(card, /Brightpath Veterinary Clinic, a fictional 4-vet animal hospital/);
  assert.match(card, /Alibaba_Qwen\/status\/2128672205282435077/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|heating|cooling|furnace|Cincinnati/i);
});

test("the page names the clinic, the posts, and the estimate limits", function () {
  assert.match(page, /Local MoE Fit Lab/);
  assert.match(page, /Brightpath Veterinary Clinic/);
  assert.match(page, /fictional 4-vet animal hospital/);
  assert.match(page, /open-weight under Apache 2\.0/);
  assert.match(page, /35B total, 3B activated/);
  assert.match(page, /1M-token native context/);
  assert.match(page, /Outperforms dense Qwen3\.8-27B/);
  assert.match(page, /Qwen3\.8-Flash-Next/);
  assert.match(page, /Runs on a single GPU when quantized/);
  assert.match(page, /Alibaba_Qwen\/status\/2128672205282435077/);
  assert.match(page, /CerebralCoding_\/status\/2129573996630839495/);
  assert.match(page, /mlx-serve/);
  assert.match(page, /4,000 tok\/s/);
  assert.match(page, /prefill/);
  assert.match(page, /not a decode measurement of Qwen4-35B-A3B/);
  assert.match(page, /not official specs/);
  assert.match(page, /EXAMPLE/);
  assert.match(page, /weights GB = total billions × bits per weight ÷ 8/);
  assert.match(page, /KV bytes per token = 2 × layers × KV heads × head dim × bytes per element/);
  assert.match(page, /decode tok\/s upper bound/);
  assert.match(page, /Try it on your Mac/);
  assert.match(page, /Ollama/);
  assert.match(page, /LM Studio/);
  assert.match(page, /mlx-lm/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport-fit=cover/);
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(css, /min-height:\s*48px/);
  assert.doesNotMatch(page, /src="http/);
  assert.doesNotMatch(bundle, /HVAC|heating|cooling/i);
  assert.doesNotMatch(bundle, /\bfetch\s*\(|XMLHttpRequest|WebSocket/);
  assert.doesNotMatch(bundle, /sk_live|AKIA|api_key\s*=/i);
  assert.doesNotMatch(bundle, /ollama pull|q4_k_m|Q4_K_M|mlx-community\//i);
  assert.doesNotMatch(page, /Qwen4-35B-A3B decodes at|Qwen4 decodes at/i);
});

test("default q4 MoE fits a 36 GB machine and the dense weights are smaller", function () {
  const result = lab.estimate();
  assert.equal(result.ok, true);
  const fit = result.fit;
  assert.equal(fit.selected.id, "moe");
  assert.equal(fit.quant, "q4");
  near(fit.moe.weightsGB, 17.5);
  near(fit.dense.weightsGB, 13.5);
  assert.ok(fit.dense.weightsGB < fit.moe.weightsGB);
  assert.equal(fit.moe.kvBytesPerToken, 131072);
  near(fit.moe.kvGB, 8192 * 131072 / 1e9);
  near(fit.moe.usedGB, 17.5 + fit.moe.kvGB + 6);
  assert.equal(fit.moe.verdict, "FITS");
  assert.equal(fit.moe.verdictLabel, "Fits");
  assert.match(fit.why, /Fits/);
  assert.match(fit.why, /17\.5 GB/);
  assert.match(fit.why, /assumption/i);
  assert.match(fit.steps[1], /2 × 32 × 8 × 128 × 2 = 131,072/);
  assert.match(fit.steps[1], /not official specs/);
  assert.match(fit.contrast, /Memory follows the total/);
  assert.match(fit.assumptionNote, /not official specs/);
});

test("quant bits, context, and headroom move the verdict", function () {
  assert.equal(lab.quantForBits(4), "q4");
  assert.equal(lab.quantForBits(6), "q6");
  assert.equal(lab.quantForBits(8), "q8");
  assert.equal(lab.quantForBits(16), "bf16");
  assert.equal(lab.quantForBits(4.5), "custom");

  const q8 = lab.fitSection({ bits: 8, ramGB: 36 });
  near(q8.moe.weightsGB, 35);
  assert.equal(q8.moe.verdict, "NO_FIT");
  assert.match(q8.why, /Doesn't fit/);

  const bf16 = lab.fitSection({ bits: 16, ramGB: 128, context: 8192 });
  near(bf16.moe.weightsGB, 70);
  assert.equal(bf16.moe.verdict, "FITS");

  const million = lab.fitSection({ context: 1048576, ramGB: 128, bits: 4 });
  assert.ok(million.moe.kvGB > 100);
  assert.equal(million.moe.verdict, "NO_FIT");

  const tight = lab.fitSection({ ramGB: 24, bits: 4, context: 4096, headroomGB: 2 });
  assert.equal(tight.moe.verdict, "TIGHT");
  assert.ok(tight.moe.spareGB < lab.TIGHT_GB);
  assert.match(tight.why, /Tight/);

  const roomy = lab.fitSection({ ramGB: 24, bits: 4, context: 2048, headroomGB: 2 });
  assert.equal(roomy.moe.verdict, "FITS");

  const sixteen = lab.fitSection({ ramGB: 16, bits: 4, headroomGB: 0, context: 256 });
  assert.equal(sixteen.moe.verdict, "NO_FIT");
  assert.ok(sixteen.moe.weightsGB > 16);

  const custom = lab.fitSection({ bits: 5 });
  near(custom.moe.weightsGB, 35 * 5 / 8);
  assert.equal(custom.quant, "custom");
  assert.equal(custom.moe.totalB, 35);
  assert.equal(custom.moe.activeB, 3);
});

test("KV assumptions are editable and labeled as assumptions", function () {
  const halved = lab.fitSection({ elemBytes: 1 });
  assert.equal(halved.moe.kvBytesPerToken, 65536);
  near(halved.moe.kvGB, lab.estimate().fit.moe.kvGB / 2);
  const short = lab.fitSection({ layers: 8, kvHeads: 2, headDim: 128, elemBytes: 2, context: 1048576, ramGB: 36, bits: 4 });
  assert.equal(short.moe.kvBytesPerToken, 2 * 8 * 2 * 128 * 2);
  assert.ok(short.moe.kvGB < 10);
  assert.equal(short.moe.verdict, "TIGHT");
  assert.ok(short.moe.spareGB > 0);
  assert.match(short.assumptionNote, /assumptions/);
});

test("decode ceiling follows active params, and real speed is not the related prefill figure", function () {
  const speeds = lab.speedSection();
  near(speeds.moe.activeGB, 1.5);
  near(speeds.dense.activeGB, 13.5);
  near(speeds.moe.tokPerSec, 200 / 1.5);
  near(speeds.dense.tokPerSec, 200 / 13.5);
  near(speeds.ratio, 9);
  assert.equal(speeds.preset, "pro");
  assert.match(speeds.line, /Real decode is lower/);
  assert.match(speeds.line, /Estimate, not a benchmark/);
  assert.doesNotMatch(speeds.line, /4,000|4000/);

  const fast = lab.speedSection({ bandwidthGBps: 400, bits: 4 });
  near(fast.moe.tokPerSec, 400 / 1.5);
  near(fast.ratio, 9);
  assert.equal(fast.preset, "max");

  const customBw = lab.speedSection({ bandwidthGBps: 273 });
  assert.equal(customBw.preset, "custom");
  near(customBw.moe.tokPerSec / customBw.dense.tokPerSec, 9);
});

test("the clinic day uses the upper bound and an example cloud price", function () {
  const work = lab.workSection();
  assert.equal(work.clinic, "Brightpath Veterinary Clinic");
  assert.equal(work.vets, 4);
  assert.equal(work.tokens, 48 * 750);
  near(work.selected.seconds, 270);
  assert.equal(work.selected.duration, "4 min 30 sec");
  near(work.other.seconds, 2430);
  assert.equal(work.other.duration, "40 min 30 sec");
  assert.equal(work.selected.id, "moe");
  assert.equal(work.other.id, "dense");
  near(work.cost, 0.072);
  assert.equal(work.costText, "$0.072");
  assert.match(work.priceNote, /EXAMPLE/);
  assert.match(work.priceNote, /Not a vendor rate/);
  assert.match(work.formula, /36,000/);

  const priced = lab.workSection({ pricePerMillion: 4 });
  near(priced.cost, 0.144);
  const quiet = lab.workSection({ notesPerDay: 0 });
  assert.equal(quiet.tokens, 0);
  assert.equal(quiet.cost, 0);
  assert.equal(quiet.empty, true);
  const denseDay = lab.workSection({ model: "dense" });
  assert.equal(denseDay.selected.id, "dense");
  near(denseDay.selected.seconds, 2430);
  near(denseDay.other.seconds, 270);
});

test("bad inputs fail the section they belong to", function () {
  assert.equal(lab.fitSection({ bits: 0 }).ok, false);
  assert.equal(lab.fitSection({ ramGB: 32 }).ok, false);
  assert.equal(lab.fitSection({ model: "other" }).ok, false);
  assert.equal(lab.fitSection({ layers: 0 }).ok, false);
  assert.equal(lab.fitSection({ context: "" }).ok, false);
  assert.equal(lab.speedSection({ bandwidthGBps: 0 }).ok, false);
  assert.equal(lab.workSection({ pricePerMillion: -1 }).ok, false);
  assert.equal(lab.workSection({ notesPerDay: "" }).ok, false);
  const partial = lab.estimate({ pricePerMillion: "" });
  assert.equal(partial.ok, false);
  assert.equal(partial.fit.ok, true);
  assert.equal(partial.speeds.ok, true);
  assert.equal(partial.work.ok, false);
  assert.equal(lab.judge(4), "FITS");
  assert.equal(lab.judge(3.9), "TIGHT");
  assert.equal(lab.judge(-0.1), "NO_FIT");
  assert.equal(lab.verdictLabel("NO_FIT"), "Doesn't fit");
});
