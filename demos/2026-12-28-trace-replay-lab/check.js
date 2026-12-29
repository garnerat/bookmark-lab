import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON, Boolean, Date, URL, RegExp, isFinite, Infinity };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.TraceReplayLab;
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
  const here = index.indexOf("demos/2026-12-28-trace-replay-lab/");
  const previous = index.indexOf("demos/2026-12-27-tailnet-acl-audit-lab/");
  const cardStart = index.lastIndexOf("<li>", here);
  const card = index.slice(cardStart, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-28: Trace Replay Lab/);
  assert.match(card, /Fernbrook Scheduling/);
  assert.match(card, /9-person SaaS startup/);
  assert.match(card, /Suhail\/status\/2135823514016022969/);
  assert.match(card, /Source post/);
});

test("the page names Fernbrook, both sources, TraceBench facts, and the required sections", function () {
  assert.match(page, /Trace Replay Lab/);
  assert.match(page, /Fernbrook Scheduling/);
  assert.match(page, /9-person SaaS startup/);
  assert.match(page, /field crews/);
  assert.match(page, /Suhail\/status\/2135823514016022969/);
  assert.match(page, /particle\.ai\/blog\/tracebench-agentic/);
  assert.match(page, /Toy simulation with synthetic data, not TraceBench data/);
  assert.match(page, /5,000 sequential coding-agent episodes/);
  assert.match(page, /six weeks of production traffic/);
  assert.match(page, /25 windows/);
  assert.match(page, /122,793 requests/);
  assert.match(page, /155 to 85 ms/);
  assert.match(page, /371 → 443 ms/);
  assert.match(page, /9\.22 to 11\.23 ms/);
  assert.match(page, /5,842 to 5,634/);
  assert.match(page, /lost CPU\/GPU overlap/);
  assert.match(page, /Workload A: synthetic queueing test/);
  assert.match(page, /Workload B: synthetic agent-trace replay/);
  assert.match(page, /What a TraceBench-style record keeps/);
  assert.match(page, /Try it on your own stack/);
  assert.match(page, /id="chunk"/);
  assert.match(page, /id="prep"/);
  assert.match(page, /id="overlap"/);
  assert.match(page, /id="long"/);
  assert.match(page, /id="episode"/);
  assert.match(page, /id="arrival"/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport/);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning|heating|cooling/i);
});

test("the page is static, phone-friendly, and wired to the model", function () {
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(page, /href="\.\/styles\.css"/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(app, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.match(app, /TraceReplayLab/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x:\s*clip/);
});

test("default sliders make the wait win on the queueing test and lose on the replay", function () {
  const result = lab.compare(lab.DEFAULTS);
  assert.equal(result.queueing.baseline.unfinished, 0);
  assert.equal(result.queueing.wait.unfinished, 0);
  assert.equal(result.replay.baseline.unfinished, 0);
  assert.equal(result.replay.wait.unfinished, 0);
  assert.ok(result.queueing.wait.p99Ttft < result.queueing.baseline.p99Ttft);
  assert.ok(result.replay.wait.p99Ttft > result.replay.baseline.p99Ttft);
  assert.ok(result.replay.wait.p99Tpot > result.replay.baseline.p99Tpot);
  assert.ok(result.replay.wait.throughput < result.replay.baseline.throughput);
  assert.equal(lab.headlineHolds(result), true);
  assert.ok(result.replay.baseline.cacheHitRate > result.queueing.baseline.cacheHitRate);
  assert.ok(result.queueing.workload.requests.some(function (req) { return req.kind === "long" && req.inputTokens >= 32768 && req.inputTokens <= 65536; }));
  assert.ok(result.replay.workload.requests.some(function (req) { return req.parentId && req.sharedPrefixTokens > 0; }));
});

test("the synthetic trace record keeps counts, timing, parent, and prefix id, and no text", function () {
  const record = lab.sampleTraceRecord(lab.DEFAULTS);
  assert.equal(record.original_text, null);
  assert.equal(record.synthetic_token_ids, true);
  assert.ok(record.input_tokens > 0);
  assert.ok(record.output_tokens > 0);
  assert.ok(record.parent_id);
  assert.ok(record.shared_prefix_id);
  assert.ok(record.shared_prefix_tokens > 0);
  assert.equal("prompt" in record, false);
  assert.equal("text" in record, false);
  const blob = JSON.stringify(record);
  assert.doesNotMatch(blob, /function |SELECT |TODO|crew schedule/i);
  const again = lab.compare(lab.DEFAULTS);
  const once = lab.compare(lab.DEFAULTS);
  assert.equal(again.queueing.baseline.p99Ttft, once.queueing.baseline.p99Ttft);
  assert.equal(again.replay.wait.throughput, once.replay.wait.throughput);
});
