import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON, Boolean, Date, URL, RegExp, isFinite, Infinity };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.OpenHawkSwapLab;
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
  const here = index.indexOf("demos/2026-12-29-openhawk-swap-lab/");
  const previous = index.indexOf("demos/2026-12-28-trace-replay-lab/");
  const cardStart = index.lastIndexOf("<li>", here);
  const card = index.slice(cardStart, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-29: OpenHawk Swap Lab/);
  assert.match(card, /Velvet &amp; Vine Salon/);
  assert.match(card, /4-location hair salon and spa group/);
  assert.match(card, /bensenescu\/status\/2137626864990744724/);
  assert.match(card, /Source post/);
});

test("the page names Velvet & Vine, both posts, the repo, and the required sections", function () {
  assert.match(page, /OpenHawk Swap Lab/);
  assert.match(page, /Velvet &amp; Vine Salon/);
  assert.match(page, /4-location hair salon and spa group/);
  assert.match(page, /bensenescu\/status\/2137626864990744724/);
  assert.match(page, /sshkeda\/status\/2137624845227618372/);
  assert.match(page, /github.com\/every-app\/openhawk/);
  assert.match(page, /In-browser sample, not a live OpenHawk install/);
  assert.match(page, /The 2-line swap/);
  assert.match(page, /Booking funnel from sample events/);
  assert.match(page, /Cost dial/);
  assert.match(page, /Agent-friendly query/);
  assert.match(page, /Which salon location loses the most bookings at the stylist step/);
  assert.match(page, /Gotchas/);
  assert.match(page, /10x cheaper/);
  assert.match(page, /\$3k\/month Posthog bill to under \$200\/month/);
  assert.match(page, /works better with our agents/);
  assert.match(page, /phc_&lt;your PostHog token&gt;|swap-before/);
  assert.match(page, /id="events"/);
  assert.match(page, /id="hosted-bill"/);
  assert.match(page, /id="self-bill"/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport/);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning|heating|cooling/i);
  assert.doesNotMatch(bundle, /phc_[A-Za-z0-9]{8,}/);
});

test("the page is static, phone-friendly, and wired to the model", function () {
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(page, /href="\.\/styles\.css"/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(app, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.doesNotMatch(source, /fetch\s*\(|XMLHttpRequest|sendBeacon/);
  assert.match(app, /OpenHawkSwapLab/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x:\s*clip/);
});

test("the 2-line swap uses README placeholders and only those two lines change", function () {
  const snippets = lab.swapSnippets();
  assert.match(snippets.before, /phc_<your PostHog token>/);
  assert.match(snippets.before, /https:\/\/us\.i\.posthog\.com/);
  assert.match(snippets.after, /phc_<your OpenHawk token>/);
  assert.match(snippets.after, /https:\/\/openhawk\.apps\.yourcompany\.com/);
  assert.match(snippets.before, /defaults: "2025-11-30"/);
  assert.match(snippets.after, /defaults: "2025-11-30"/);
  assert.equal(snippets.changedLines.length, 2);
});

test("README cost rows stay exact and Maple Court loses the most at the stylist step", function () {
  const five = lab.costCompare({ events: 5000000 });
  assert.equal(five.openhawkReadme, 14);
  assert.equal(five.posthogReadme, 733);
  assert.equal(five.openhawkExact, true);
  const one = lab.costCompare({ events: 1000000 });
  assert.equal(one.openhawkReadme, 5);
  assert.equal(one.posthogReadme, 25);
  const fifty = lab.costCompare({ events: 50000000 });
  assert.equal(fifty.openhawkReadme, 195);
  assert.equal(fifty.posthogReadme, 4860);
  const mid = lab.costCompare({ events: 7000000 });
  assert.equal(mid.openhawkExact, false);
  const edited = lab.costCompare({ events: 5000000, hostedBill: 3000, selfHostBill: 200 });
  assert.equal(edited.hosted, 3000);
  assert.equal(edited.selfHost, 200);
  assert.equal(edited.hostedIsOverride, true);

  const sample = lab.generateSample(lab.SEED);
  const again = lab.generateSample(lab.SEED);
  assert.equal(sample.events.length, again.events.length);
  assert.equal(sample.sessions.length, 480);
  const funnel = lab.funnelFromSessions(sample.sessions, "all");
  assert.equal(funnel.steps[0].sessions, 480);
  assert.ok(funnel.steps[4].sessions < funnel.steps[0].sessions);
  assert.ok(funnel.steps[1].sessions <= funnel.steps[0].sessions);
  const answer = lab.answerStylistQuestion(sample);
  assert.equal(answer.location, "Maple Court");
  assert.ok(answer.lost_at_stylist > answer.rows[1].lost_at_stylist);
  assert.match(answer.sql, /Hypothetical HawkQL-style query/);
  const partial = lab.funnelFromEvents(sample.events.slice(0, 20), "all");
  assert.ok(partial.steps[0].sessions <= 20);
});
