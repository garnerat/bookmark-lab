import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON, Boolean, Date, URL, RegExp, isFinite, Infinity };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.AgentCiCostLab;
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
  const here = index.indexOf("demos/2026-12-31-agent-ci-cost-lab/");
  const previous = index.indexOf("demos/2026-12-30-harness-rot-ablation-lab/");
  const cardStart = index.lastIndexOf("<li>", here);
  const card = index.slice(cardStart, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-31: Agent CI Cost Lab/);
  assert.match(card, /Tallyroom/);
  assert.match(card, /6-person/);
  assert.match(card, /BradGroux\/status\/2138300008214774149/);
  assert.match(card, /Source post/);
});

test("the page names Tallyroom, the source post, the article, and the required sections", function () {
  assert.match(page, /Agent CI Cost Lab/);
  assert.match(page, /Tallyroom/);
  assert.match(page, /appointment-scheduling/);
  assert.match(page, /BradGroux\/status\/2138300008214774149/);
  assert.match(page, /vincent\.build\/openclaw-ci-cost-reduction/);
  assert.match(page, /Made-up example data/);
  assert.match(page, /Seven techniques/);
  assert.match(page, /Test the change/);
  assert.match(page, /Pack and balance shards/);
  assert.match(page, /Try it on your repo/);
  assert.match(page, /npx skills add vincentkoc\/vstack --skill tune-ci -y/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport/);
  assert.match(bundle, /158,546/);
  assert.match(bundle, /21,395/);
  assert.match(bundle, /86\.5%/);
  assert.match(bundle, /95\.5%/);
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
  assert.match(app, /AgentCiCostLab/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x:\s*clip/);
});

test("the baseline week is internally consistent made-up example data", function () {
  assert.equal(lab.BUSINESS, "Tallyroom");
  assert.equal(lab.PRS_PER_DAY, 120);
  assert.equal(lab.PRS_PER_WEEK, 840);
  assert.equal(lab.PR_RUNS_PER_WEEK, 2016);
  assert.equal(lab.BASELINE_JOBS, 18408);
  assert.equal(lab.BASELINE_MINUTES, 238080);
  assert.equal(lab.BASELINE_HOURS, 3968);
  assert.equal(lab.RATE_PER_MINUTE, 0.008);
  const base = lab.simulate(lab.blankFlags());
  assert.equal(base.hours, 3968);
  assert.equal(base.jobs, 18408);
  assert.equal(base.feedback, 22.4);
  assert.equal(Math.round(base.weekly * 100) / 100, 1904.64);
  assert.equal(Math.round(base.monthly), 8163);
  assert.equal(lab.TECHNIQUES.length, 7);
  assert.equal(lab.MODULES.length, 12);
});

test("techniques stack multiplicatively, not additively", function () {
  const waste = lab.simulate({ waste: true });
  const select = lab.simulate({ select: true });
  const both = lab.simulate({ waste: true, select: true });
  assert.ok(waste.hours < lab.BASELINE_HOURS);
  assert.ok(select.hours < waste.hours);
  const expected = lab.BASELINE_HOURS * 0.74 * 0.28;
  assert.ok(Math.abs(both.hours - expected) < 1e-9);
  const additive = lab.additiveHours({ waste: true, select: true });
  assert.ok(both.hours > additive);
  const all = lab.simulate(lab.allFlags());
  assert.ok(all.hours < both.hours);
  assert.ok(all.hoursSavedPct > 90);
  assert.ok(all.hoursSavedPct < 97);
  assert.ok(all.feedback < 5);
  assert.ok(all.monthly < lab.simulate(lab.blankFlags()).monthly);
});

test("test selection follows owners and reverse imports, and falls back when uncertain", function () {
  const retry = lab.selectTests("retry");
  assert.equal(retry.fallback, false);
  assert.equal(retry.confidence, "high");
  assert.ok(retry.selected.indexOf("retry.test.ts") !== -1);
  assert.ok(retry.selected.indexOf("booking.test.ts") !== -1);
  assert.ok(retry.selected.indexOf("dashboard.test.ts") !== -1);
  assert.ok(retry.skipped.indexOf("clients.test.ts") !== -1);
  assert.ok(retry.skipped.indexOf("auth.test.ts") !== -1);
  assert.ok(retry.skipped.indexOf("billing.test.ts") !== -1);

  const dash = lab.selectTests("dashboard");
  assert.equal(dash.selected.length, 1);
  assert.equal(dash.selected[0], "dashboard.test.ts");
  assert.equal(dash.skipped.length, 11);

  const hours = lab.selectTests("hours");
  assert.ok(hours.selected.indexOf("slots.test.ts") !== -1);
  assert.ok(hours.selected.indexOf("booking.test.ts") !== -1);
  assert.ok(hours.skipped.indexOf("auth.test.ts") !== -1);

  const lock = lab.selectTests("lockfile");
  assert.equal(lock.fallback, true);
  assert.equal(lock.confidence, "low");
  assert.equal(lock.selected.length, 12);
  assert.equal(lock.skipped.length, 0);
  assert.match(lock.reason, /full suite/);
});

test("balanced shards finish sooner than naive packing, and wall-clock is the longest shard", function () {
  const packed = lab.packComparison(4);
  assert.equal(packed.naive.shards.length, 4);
  assert.equal(packed.balanced.shards.length, 4);
  const naiveMax = Math.max.apply(null, packed.naive.shards.map(function (shard) { return shard.total; }));
  const balancedMax = Math.max.apply(null, packed.balanced.shards.map(function (shard) { return shard.total; }));
  assert.equal(packed.naive.wallClock, naiveMax);
  assert.equal(packed.balanced.wallClock, balancedMax);
  assert.ok(packed.balanced.wallClock < packed.naive.wallClock);
  packed.naive.shards.forEach(function (shard) {
    assert.equal(shard.setup, 1.5);
    assert.ok(Math.abs(shard.total - (shard.work + shard.setup)) < 1e-9);
  });
  const naiveWork = packed.naive.shards.reduce(function (sum, shard) { return sum + shard.work; }, 0);
  const balancedWork = packed.balanced.shards.reduce(function (sum, shard) { return sum + shard.work; }, 0);
  assert.ok(Math.abs(naiveWork - balancedWork) < 1e-9);
});
