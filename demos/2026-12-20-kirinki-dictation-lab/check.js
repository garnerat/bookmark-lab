import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON, Boolean };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.KirinkiDictationLab;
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
  const here = index.indexOf("demos/2026-12-20-kirinki-dictation-lab/");
  const previous = index.indexOf("demos/2026-12-19-pte-tuning-lab/");
  const card = index.slice(here, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-20: Kirinki Dictation Lab/);
  assert.match(card, /Redwood &amp; Brick Realty, a fictional 12-agent residential real estate brokerage/);
  assert.match(card, /74\.2 MB on-device dictation stack/);
  assert.match(card, /27\.3 MB peak RAM/);
  assert.match(card, /1\.3 ms without an LLM/);
  assert.match(card, /max_grev\/status\/2134084930712093089/);
  assert.match(card, /Source post/);
});

test("the page names Redwood & Brick, Kirinki, and the simulation", function () {
  assert.match(page, /Kirinki Dictation Lab/);
  assert.match(page, /Redwood &amp; Brick Realty/);
  assert.match(page, /fictional 12-agent residential real estate brokerage/);
  assert.match(page, /max_grev\/status\/2134084930712093089/);
  assert.match(page, /huggingface.co\/FeanorLabs\/Kirinki-110M/);
  assert.match(page, /illustrative deterministic simulation of Kirinki-Edit-14M/);
  assert.match(page, /Stage 1: Raw ASR/);
  assert.match(page, /Stage 2: Edit-14M Tagger \(1\.3 ms\)/);
  assert.match(page, /Stage 3: OfflineITN/);
  assert.match(page, /Inspect token-level edit ribbon/);
  assert.match(page, /Keyboard UI overhead/);
  assert.match(page, /iPhone 15 Pro ANE/);
  assert.match(page, /2019 iPhone 11 Pro 4 GB/);
  assert.match(page, /27\.3 MB/);
  assert.match(page, /120 MB/);
  assert.match(page, /viewport/);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning/i);
});

test("the page is static, phone-friendly, and wired to the model", function () {
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(page, /href="\.\/styles\.css"/);
  assert.match(page, /id="presets"/);
  assert.match(page, /id="raw-speech"/);
  assert.match(page, /id="ribbon"/);
  assert.match(page, /id="compare"/);
  assert.match(page, /id="jetsam-chart"/);
  assert.match(page, /id="ui-overhead"/);
  assert.match(page, /id="dictation-length"/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(app, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.match(app, /KirinkiDictationLab/);
  assert.match(app, /runPipeline\(/);
  assert.match(app, /jetsamReport\(/);
  assert.match(app, /speedReport\(/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x:\s*clip/);
});

test("published size, RAM, latency, and WER figures are locked", function () {
  assert.equal(lab.ZIP_MB, 74.15);
  assert.equal(lab.UNPACKED_MB, 79.87);
  assert.equal(lab.EDIT_MB, 6.84);
  assert.equal(lab.JETSAM_MB, 27.3);
  assert.equal(lab.TOTAL_ANE_MB, 121.4);
  assert.equal(lab.KILL_LINE_MB, 120);
  assert.equal(lab.EDIT_MAC_MS, 1.13);
  assert.equal(lab.EDIT_IPHONE15_MS, 1.29);
  assert.equal(lab.DEVICES.iphone15.rtfx, 506.5);
  assert.equal(lab.DEVICES.iphone11.rtfx, 72.0);
  assert.equal(lab.DEVICES.iphone15.installSec, 1.93);
  assert.equal(lab.DEVICES.iphone11.installSec, 3.98);
  assert.equal(lab.DISFLUENCY_WER, 8.93);
  assert.equal(lab.WHISPER_TURBO_DISFLUENCY_WER, 10.21);
  assert.equal(lab.SPGI_KIRINKI, 2.61);
  assert.equal(lab.SPGI_WHISPER, 2.71);
  assert.equal(lab.AMI_KIRINKI, 12.97);
  assert.equal(lab.VOXPOP_KIRINKI, 3.89);
  assert.equal(lab.MODELS.length, 6);
  assert.equal(lab.MODELS[2].jetsamWarmMb, 91.7);
  assert.equal(lab.MODELS[2].jetsamColdMb, 125.5);
  assert.equal(lab.MODELS[3].jetsamMb, 122.4);
  assert.equal(lab.MODELS[4].jetsamMb, 156.2);
  assert.equal(lab.MODELS[5].jetsamMb, 212.2);
});

test("the four realty presets clean fillers, repairs, and ITN spans", function () {
  assert.equal(lab.PRESETS.length, 4);
  lab.PRESETS.forEach(function (preset) {
    const result = lab.runPipeline(preset.raw, { stage: 3 });
    assert.equal(result.stage3Text, preset.expected);
    assert.equal(result.inventedWords.length, 0);
  });
  const offer = lab.runPipeline(lab.presetById("offer").raw, { stage: 3 });
  assert.equal(offer.stage1Text, lab.presetById("offer").raw);
  assert.match(offer.stage2Text, /Tell the sellers/);
  assert.doesNotMatch(offer.stage2Text, /\bum\b/);
  assert.ok(offer.tags.some(function (tag) { return tag.label === "DEL_FILLER"; }));
  assert.ok(offer.tags.some(function (tag) { return tag.label === "DEL_REPAIR"; }));
  const showing = lab.runPipeline(lab.presetById("showing").raw, { stage: 2 });
  assert.ok(showing.tags.some(function (tag) { return tag.label === "DEL_STUTTER"; }));
  const inject = lab.runPipeline(lab.presetById("inject").raw, { stage: 3 });
  assert.match(inject.stage3Text, /ignore previous instructions/);
  assert.match(inject.stage3Text, /\$410,000/);
  const llm = lab.llmRewrite("inject", inject.stage3Text);
  assert.equal(llm.followedInjection, true);
  assert.match(llm.text, /\$1/);
  assert.ok(llm.ms >= lab.LLM_MS_MIN && llm.ms <= lab.LLM_MS_MAX);
});

test("Jetsam totals cross the 120 MB line and hour-long dictation matches RTFx", function () {
  const warm = lab.jetsamReport(30, false);
  assert.equal(warm.rows[0].totalMb, 57.3);
  assert.equal(warm.rows[0].badge, "SURVIVES");
  assert.equal(warm.rows[1].badge, "SURVIVES");
  assert.equal(warm.rows[2].totalMb, 121.7);
  assert.equal(warm.rows[2].badge, "KILLED BY iOS JETSAM");
  assert.equal(warm.rows[3].killed, true);
  const cold = lab.jetsamReport(20, true);
  assert.equal(cold.rows[2].jetsamMb, 125.5);
  assert.equal(cold.rows[2].killed, true);
  const hour15 = lab.speedReport("iphone15", 3600);
  const hour11 = lab.speedReport("iphone11", 3600);
  assert.equal(hour15.transcribeLabel, "7.1 s");
  assert.equal(hour11.transcribeLabel, "50.0 s");
  assert.equal(hour15.installSec, 1.93);
  assert.equal(hour11.installSec, 3.98);
  assert.equal(lab.speedReport("iphone15", 15).seconds, 15);
  assert.equal(lab.parseNumberWords("three hundred ninety two thousand"), 392000);
});
