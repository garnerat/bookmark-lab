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
    isFinite
  };
  context.globalThis = context;
  const code = readFileSync(new URL("./model.js", import.meta.url), "utf8");
  vm.runInNewContext(code, context, { filename: "model.js" });
  return context.EffortDial;
}

const model = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;

function task(id) {
  return model.TASKS.find(function (item) { return item.id === id; });
}

function withLevel(selection, taskId, levelId) {
  const effort = Object.assign({}, selection.effort);
  effort[taskId] = levelId;
  return { interview: selection.interview, effort: effort };
}

test("the lab index lists this demo after the previous day", function () {
  const previous = index.indexOf("demos/2026-11-27-agent-spend-ledger/");
  const here = index.indexOf("demos/2026-11-28-effort-dial-lab/");
  const marker = index.indexOf("<!-- demos -->");
  assert.ok(previous !== -1 && previous < here && here < marker);
  const card = index.slice(here, marker);
  assert.match(card, /2026-11-28: Effort Dial Lab/);
  assert.match(card, /Bellwether Insurance Agency/);
  assert.match(card, /fictional/);
  assert.match(card, /Providence/);
  assert.match(card, /trq212\/status\/2103576349499855160/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|auto repair|real estate|veterinar|bed and breakfast|physical therapy|restaurant|marketing agency/i);
});

test("the page names the agency, the post, and stays a simulation", function () {
  assert.match(page, /Effort Dial Lab/);
  assert.match(page, /Illustrative/);
  assert.match(page, /not benchmark data/);
  assert.match(page, /Bellwether Insurance Agency/);
  assert.match(page, /Providence/);
  assert.match(page, /fictional/);
  assert.match(page, /Larkspur Mutual/);
  assert.match(page, /Nora/);
  assert.match(page, /Eli/);
  assert.match(page, /trq212\/status\/2103576349499855160/);
  assert.match(page, /claude\.dev\/blog\/spending-your-effort/);
  assert.match(page, /What is effort really/);
  assert.match(page, /how much compute you want it to spend/);
  assert.match(page, /1\/5 at low to 5\/5 at xhigh/);
  assert.match(page, /about 2 minutes/);
  assert.match(page, /about 33 minutes/);
  assert.match(page, /single handwritten page/);
  assert.match(page, /viewport-fit=cover/);
  assert.match(page, /<noscript>/);
  assert.match(page, /51 min, 46 units, 29 min of expected rework/);
  assert.match(page, /sanitizer catches 7 of 8/);
  assert.match(page, /15 min, 12 units, 2 h 15 min of expected rework/);
  assert.match(page, /sanitizer catches 1 of 8/);
  assert.match(page, /4 h 33 min, 355 units, 11 min of expected rework/);
  assert.match(page, /1 min to 32 min/);
  assert.match(page, /97% and 99%/);
  assert.match(page, /Low catches 1 of 8\. High catches 7 of 8\. xhigh catches 8 of 8/);
  assert.match(page, /Have the model interview you for missing details/);
  assert.match(page, /Implement on low effort/);
  assert.match(page, /Verify and test on high effort/);
  assert.match(page, /does not parse them as HTML/);
  assert.doesNotMatch(bundle, /HVAC|auto repair|real estate|veterinar|bed and breakfast|physical therapy|restaurant|marketing agency/i);
  assert.doesNotMatch(bundle, /sk-[A-Za-z0-9]|api[_-]?key|password\s*[:=]/i);
  assert.doesNotMatch(app, /fetch\(|XMLHttpRequest|WebSocket|innerHTML|insertAdjacentHTML|document\.write|outerHTML|localStorage|eval\(/);
  assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|WebSocket|innerHTML/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.match(app, /text: item\.sample/);
  assert.doesNotMatch(page + app + css, /javascript:/);
  assert.match(source, /javascript:/);
});

test("styles stay phone-friendly", function () {
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /@media \(min-width: 800px\)/);
  assert.match(css, /overflow-x:\s*clip/);
  assert.match(css, /@media \(max-width: 420px\)/);
  assert.doesNotMatch(css, /@import|url\(https?:|:hover/);
  assert.match(page, /viewport-fit=cover/);
});

test("external links stay on the source post and the companion write-up", function () {
  const urls = bundle.match(/https?:\/\/[^\s"'<>)]+/g) || [];
  assert.ok(urls.length >= 2);
  urls.forEach(function (url) {
    if (url === "http://www.w3.org/2000/svg") return;
    assert.ok(
      url === model.SOURCE || url === model.BLOG,
      url
    );
  });
  assert.equal(model.SOURCE, "https://x.com/trq212/status/2103576349499855160");
  assert.equal(model.BLOG, "https://claude.dev/blog/spending-your-effort/");
  assert.equal(model.AGENCY, "Bellwether Insurance Agency");
});

test("the backlog is six tasks and five effort levels", function () {
  assert.equal(model.LEVELS.map(function (level) { return level.id; }).join(","), "low,medium,high,xhigh,max");
  assert.equal(model.TASKS.length, 6);
  assert.equal(model.TASKS.map(function (item) { return item.id; }).join(","), "button,sketch,field,csv,sanitizer,review");
  model.TASKS.forEach(function (item) {
    assert.equal(item.levels.length, 5);
    item.levels.forEach(function (level, index) {
      assert.equal(level.id, model.LEVELS[index].id);
    });
  });
  assert.equal(model.VECTORS.length, 8);
  assert.equal(model.ISSUES.length, 6);
  assert.equal(task("sanitizer").cases, 8);
  assert.equal(task("review").cases, 6);
});

test("catch curves are flat, converging, or steep by task", function () {
  assert.ok(model.spread(task("button"), false) <= 0.03);
  assert.ok(model.spread(task("field"), false) <= 0.05);
  assert.ok(model.spread(task("field"), false) < model.spread(task("csv"), false));
  assert.ok(model.spread(task("csv"), false) < 0.3);
  assert.ok(model.spread(task("sanitizer"), false) >= 0.8);
  assert.ok(model.spread(task("review"), false) >= 0.8);
  assert.equal(task("button").levels[0].caught, 97);
  assert.equal(task("button").levels[4].caught, 99);
  assert.equal(task("button").levels[0].minutes, 1);
  assert.equal(task("button").levels[4].minutes, 32);
  assert.equal(task("field").levels[0].caught, 92);
  assert.equal(task("field").levels[4].caught, 96);
  const sketch = task("sketch");
  assert.equal(sketch.levels[0].assumptions, 1);
  assert.equal(sketch.levels[4].assumptions, 22);
  assert.equal(sketch.levels[4].caught, 48);
  assert.ok(sketch.levels[4].caught < sketch.levels[0].caught);
  assert.equal(sketch.interviewed[0].caught, 90);
  assert.equal(sketch.interviewed[4].caught, 95);
  assert.equal(sketch.interviewed[4].assumptions, 2);
  assert.ok(model.spread(sketch, true) <= 0.06);
});

test("the sanitizer suite is inert text and scores 1, 7, and 8", function () {
  assert.deepEqual(
    ["low", "medium", "high", "xhigh", "max"].map(function (level) {
      return model.caughtCount(model.VECTORS, level);
    }),
    [1, 3, 7, 8, 8]
  );
  const lowOnly = model.VECTORS.filter(function (item) { return item.minLevel === 0; });
  assert.equal(lowOnly.length, 1);
  assert.equal(lowOnly[0].id, "script");
  assert.match(lowOnly[0].sample, /<script>alert\(1\)<\/script>/);
  const highMiss = model.VECTORS.filter(function (item) { return item.minLevel > model.levelIndex("high"); });
  assert.equal(highMiss.length, 1);
  assert.equal(highMiss[0].id, "comment");
  model.VECTORS.forEach(function (item) {
    assert.match(item.sample, /</);
    assert.equal(item.sample.indexOf("\n"), -1);
    assert.ok(item.detail.length > 20);
  });
  assert.equal(task("sanitizer").levels[0].minutes, 2);
  assert.equal(task("sanitizer").levels[3].minutes, 33);
  assert.match(task("sanitizer").levels[0].note, /one pass/);
  assert.match(task("sanitizer").levels[0].note, /handwritten/);
  assert.doesNotMatch(page, /<script>alert\(1\)<\/script>/);
  assert.doesNotMatch(page, /onerror=/);
});

test("the loop is the balance, low ships holes, and max barely helps the button", function () {
  const loop = model.evaluate(model.selectionFromPreset("loop"));
  const low = model.evaluate(model.selectionFromPreset("low"));
  const max = model.evaluate(model.selectionFromPreset("max"));
  assert.equal(loop.illustrative, true);
  assert.equal(loop.preset, "loop");
  assert.equal(loop.interview, true);
  assert.equal(loop.totals.minutes, 51);
  assert.equal(loop.totals.units, 46);
  assert.equal(loop.totals.rework, 29);
  assert.equal(loop.totals.burden, 80);
  assert.equal(loop.byId.sanitizer.caught, 7);
  assert.equal(loop.byId.review.caught, 5);
  assert.equal(loop.byId.button.levelId, "low");
  assert.equal(loop.byId.sketch.levelId, "low");
  assert.equal(loop.byId.sketch.caught, 90);
  assert.equal(loop.byId.sketch.assumptions, 1);
  assert.equal(loop.lines[0].id, "interview");
  assert.equal(loop.lines[0].minutes, 6);
  assert.equal(loop.flags[0].tone, "ok");
  assert.match(loop.verdict, /The balance on this backlog/);
  assert.match(loop.verdict, /51 min, 46 units, and 29 min of expected rework/);

  assert.equal(low.preset, "low");
  assert.equal(low.interview, false);
  assert.equal(low.totals.minutes, 15);
  assert.equal(low.totals.units, 12);
  assert.equal(low.totals.rework, 135);
  assert.equal(low.totals.burden, 150);
  assert.equal(low.byId.sanitizer.caught, 1);
  assert.equal(low.byId.sanitizer.rework, 70);
  assert.equal(low.byId.review.caught, 1);
  assert.equal(low.byId.review.rework, 50);
  assert.equal(low.sanitizer.items.filter(function (item) { return item.caught; }).length, 1);
  assert.equal(low.sanitizer.items[0].sample, model.VECTORS[0].sample);
  assert.match(low.verdict, /2 h 15 min/);
  assert.equal(low.flags.filter(function (flag) { return flag.tone === "bad"; }).length, 2);

  assert.equal(max.preset, "max");
  assert.equal(max.totals.minutes, 273);
  assert.equal(max.totals.units, 355);
  assert.equal(max.totals.rework, 11);
  assert.equal(max.totals.burden, 284);
  assert.equal(max.byId.button.minutes, 32);
  assert.equal(max.byId.button.caught, 99);
  assert.equal(max.byId.sketch.assumptions, 22);
  assert.equal(max.byId.sketch.caught, 48);
  assert.equal(max.byId.sanitizer.caught, 8);
  assert.equal(model.caughtCount(model.VECTORS, "xhigh"), max.byId.sanitizer.caught);
  assert.match(max.verdict, /4 h 33 min and 355 units/);
  assert.match(max.verdict, /97% to 99%/);
  assert.ok(max.byId.button.warn);
  assert.ok(max.byId.sketch.warn);

  assert.ok(loop.totals.burden < low.totals.burden);
  assert.ok(loop.totals.burden < max.totals.burden);
  assert.ok(loop.totals.minutes < max.totals.minutes);
  assert.ok(loop.totals.units < max.totals.units);
  assert.ok(loop.totals.rework < low.totals.rework);
  assert.ok(max.totals.rework < loop.totals.rework);
  assert.equal(model.formatMinutes(51), "51 min");
  assert.equal(model.formatMinutes(135), "2 h 15 min");
  assert.equal(model.formatMinutes(273), "4 h 33 min");
  assert.equal(model.formatUnits(1), "1 unit");
  assert.equal(model.formatUnits(46), "46 units");
});

test("closing the last sanitizer hole costs more than the loop saves", function () {
  const loop = model.selectionFromPreset("loop");
  const base = model.evaluate(loop);
  const closed = model.evaluate(withLevel(loop, "sanitizer", "xhigh"));
  const buttonMax = model.evaluate(withLevel(loop, "button", "max"));
  assert.equal(closed.preset, "");
  assert.equal(closed.byId.sanitizer.caught, 8);
  assert.equal(closed.byId.sanitizer.minutes, 33);
  assert.ok(closed.totals.burden > base.totals.burden);
  assert.ok(closed.totals.units > base.totals.units);
  assert.equal(buttonMax.totals.minutes, 82);
  assert.equal(buttonMax.totals.units, 85);
  assert.equal(buttonMax.totals.rework, base.totals.rework);
  assert.equal(buttonMax.byId.button.caught - base.byId.button.caught, 2);
});

test("the interview pins the sketch, and a missed level is rejected", function () {
  const pinned = model.evaluate({
    interview: true,
    effort: {
      button: "max",
      sketch: "max",
      field: "low",
      csv: "low",
      sanitizer: "low",
      review: "low"
    }
  });
  const open = model.evaluate({
    interview: false,
    effort: pinned.byId.button && {
      button: "max",
      sketch: "max",
      field: "low",
      csv: "low",
      sanitizer: "low",
      review: "low"
    }
  });
  assert.equal(pinned.byId.sketch.caught, 95);
  assert.equal(pinned.byId.sketch.assumptions, 2);
  assert.equal(pinned.byId.sketch.minutes, 18);
  assert.equal(open.byId.sketch.caught, 48);
  assert.equal(open.byId.sketch.assumptions, 22);
  assert.equal(open.byId.sketch.minutes, 58);
  assert.match(pinned.byId.sketch.caption, /After the interview/);
  assert.match(open.byId.sketch.caption, /assumptions climb from 1 to 22/);
  assert.throws(function () {
    model.evaluate({ interview: false, effort: { button: "huge" } });
  });
});

test("carrier review catches climb 1, 2, 5, 6, and the high pass misses the retry", function () {
  assert.deepEqual(
    ["low", "medium", "high", "xhigh", "max"].map(function (level) {
      return model.caughtCount(model.ISSUES, level);
    }),
    [1, 2, 5, 6, 6]
  );
  const high = model.evaluate(withLevel(model.selectionFromPreset("loop"), "review", "high"));
  const missed = high.review.items.filter(function (item) { return !item.caught; });
  assert.equal(missed.length, 1);
  assert.equal(missed[0].id, "retry");
  const low = model.evaluate(model.selectionFromPreset("low"));
  assert.equal(low.review.items.filter(function (item) { return item.caught; })[0].id, "early-log");
  assert.equal(task("review").levels[2].caught, 5);
  assert.match(task("review").levels[2].note, /timeout retry/);
});
