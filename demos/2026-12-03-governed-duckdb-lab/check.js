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
    Date,
    Error,
    isFinite
  };
  context.globalThis = context;
  const code = readFileSync(new URL("./model.js", import.meta.url), "utf8");
  vm.runInNewContext(code, context, { filename: "model.js" });
  return context.GovernedLab;
}

const model = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const duck = readFileSync(new URL("./duckdb.js", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + duck + source;

function question(id) {
  return model.questionById(id);
}

test("the lab index lists this demo after the retrieval lab", function () {
  const previous = index.indexOf("demos/2026-12-02-hybrid-memory-retrieval/");
  const here = index.indexOf("demos/2026-12-03-governed-duckdb-lab/");
  const marker = index.indexOf("<!-- demos -->");
  assert.ok(previous !== -1 && previous < here && here < marker);
  const card = index.slice(here, marker);
  assert.match(card, /2026-12-03: Governed metrics \+ DuckDB post-processing/);
  assert.match(card, /Fernway Goods, a fictional small online home-goods shop/);
  assert.match(card, /datumnite\/status\/2128498195009290534/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|heating|cooling|Cincinnati/i);
});

test("the page names the shop, the post, and the three paths", function () {
  assert.match(page, /Governed metrics \+ DuckDB post-processing/);
  assert.match(page, /Fernway Goods/);
  assert.match(page, /fictional small online home-goods shop/);
  assert.match(page, /datumnite\/status\/2128498195009290534/);
  assert.match(page, /if it's not a simple group by, you're toast/);
  assert.match(page, /Why this matters/);
  assert.match(page, /% of answers on governed definitions/);
  assert.match(bundle, /Revenue by channel last quarter/);
  assert.match(bundle, /Week-over-week revenue growth by channel/);
  assert.match(bundle, /Top 3 products per category by net revenue/);
  assert.match(bundle, /Share of revenue from repeat customers by month/);
  assert.match(bundle, /Rolling 4-week average order value/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport-fit=cover/);
  assert.match(page, /<noscript>/);
  assert.match(page, /Can't express this|cannot/);
  assert.match(duck, /cdn\.jsdelivr\.net\/npm\/@duckdb\/duckdb-wasm@1\.32\.0/);
  assert.match(page, /Cast iron trivet/);
  assert.match(page, /\$36,902\.20/);
  assert.match(page, /\$45,359\.00/);
  assert.doesNotMatch(bundle, /HVAC|heating|cooling|Cincinnati/i);
  assert.doesNotMatch(bundle, /\u2014|\u2013/);
  assert.doesNotMatch(bundle, /fetch\(|XMLHttpRequest|google-analytics|gtag\(/);
});

test("the stylesheet stays plain and thumb-friendly", function () {
  assert.match(css, /system-ui/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  assert.match(css, /grid-template-columns:\s*repeat\(3/);
  assert.doesNotMatch(css, /@keyframes|animation\s*:/i);
});

test("the shop has about 1,500 fictional orders and one net revenue", function () {
  assert.equal(model.orderCount, 1500);
  assert.equal(model.LINES.length > 2000, true);
  assert.equal(model.statusCounts.completed > 1000, true);
  assert.equal(model.statusCounts.refunded > 0, true);
  assert.equal(model.statusCounts.cancelled > 0, true);
  assert.equal(model.statusCounts.test > 0, true);
  assert.match(model.NET_DEFINITION, /completed orders/);
  assert.match(model.NET_DEFINITION, /line discount/);
  assert.match(model.NET_DEFINITION, /Cancelled, refunded, and test orders are excluded/);
  const names = {};
  model.LINES.forEach(function (line) { names[line.product_name] = true; });
  assert.equal(names["Cast iron trivet"], true);
  assert.equal(names["Brass table lamp"], true);
  assert.equal(Object.keys(names).length >= 16, true);
});

test("only the channel question is a plain group-by", function () {
  assert.equal(model.QUESTIONS.length, 5);
  assert.equal(question("channel").expressible, true);
  ["wow", "top", "repeat", "rolling"].forEach(function (id) {
    assert.equal(question(id).expressible, false);
    assert.match(question(id).refusal, /Can't express this/);
  });
  assert.match(question("wow").postSql, /LAG\(/);
  assert.match(question("top").postSql, /ROW_NUMBER\(\)/);
  assert.match(question("repeat").postSql, /HAVING COUNT\(\*\) >= 2/);
  assert.match(question("rolling").postSql, /ROWS BETWEEN 3 PRECEDING AND CURRENT ROW/);
  assert.match(JSON.stringify(question("channel").request), /net_revenue/);
  assert.match(JSON.stringify(question("rolling").request), /net_revenue/);
});

test("raw SQL drifts off net revenue on every question", function () {
  const channel = question("channel");
  channel.rawRows.forEach(function (row, index) {
    assert.ok(row.revenue_cents > channel.postRows[index].revenue_cents);
  });
  assert.equal(channel.postRows[0].channel, "site");
  assert.equal(channel.postRows[0].revenue_cents, 3690220);

  const wow = question("wow");
  const siteNet = wow.postRows.find(function (row) {
    return row.week_start === "2026-11-23" && row.channel === "site";
  });
  const siteRaw = wow.rawRows.find(function (row) {
    return row.week_start === "2026-11-23" && row.channel === "site";
  });
  assert.ok(siteNet.wow_growth > 0);
  assert.ok(siteRaw.wow_growth < 0);

  const top = question("top");
  function names(rows, category) {
    return rows.filter(function (row) { return row.category === category; })
      .map(function (row) { return row.product_name; });
  }
  assert.equal(names(top.rawRows, "Kitchen").indexOf("Cast iron trivet") !== -1, true);
  assert.equal(names(top.postRows, "Kitchen").indexOf("Cast iron trivet"), -1);
  assert.equal(names(top.rawRows, "Lighting").indexOf("Brass table lamp") !== -1, true);
  assert.equal(names(top.postRows, "Lighting").indexOf("Brass table lamp"), -1);

  const repeat = question("repeat");
  const may = repeat.postRows.findIndex(function (row) { return row.month_start === "2026-05-01"; });
  assert.ok(repeat.rawRows[may].repeat_share - repeat.postRows[may].repeat_share > 0.1);

  const rolling = question("rolling");
  const last = rolling.postRows.length - 1;
  assert.ok(rolling.rawRows[last].rolling_aov_cents - rolling.postRows[last].rolling_aov_cents > 2000);
  assert.equal(rolling.postRows[last].week_start, "2026-11-23");
});

test("the tally counts governed answers, not refusals", function () {
  const none = model.tally([]);
  assert.equal(none.tried, 0);
  assert.equal(none.semantic.percent, null);
  assert.equal(none.raw.percent, null);
  const hard = model.tally(["wow", "top"]);
  assert.equal(hard.semantic.answers, 0);
  assert.equal(hard.semantic.refused, 2);
  assert.equal(hard.semantic.percent, null);
  assert.equal(hard.raw.percent, 0);
  assert.equal(hard.post.percent, 1);
  const all = model.tally(["channel", "wow", "top", "repeat", "rolling", "channel"]);
  assert.equal(all.tried, 5);
  assert.equal(all.semantic.answers, 1);
  assert.equal(all.semantic.governed, 1);
  assert.equal(all.semantic.refused, 4);
  assert.equal(all.semantic.percent, 1);
  assert.equal(all.raw.answers, 5);
  assert.equal(all.raw.governed, 0);
  assert.equal(all.post.governed, 5);
});
