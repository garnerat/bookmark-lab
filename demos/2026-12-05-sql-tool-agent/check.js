import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import initSqlJs from "sql.js";

const require = createRequire(import.meta.url);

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
    isFinite,
    parseInt
  };
  context.globalThis = context;
  const code = readFileSync(new URL("./model.js", import.meta.url), "utf8");
  vm.runInNewContext(code, context, { filename: "model.js" });
  return context.SqlToolLab;
}

function rowsOf(result) {
  if (!result.length) return { columns: [], rows: [] };
  const columns = result[0].columns;
  const rows = result[0].values.map(function (vals) {
    const row = {};
    columns.forEach(function (col, i) { row[col] = vals[i]; });
    return row;
  });
  return { columns: columns, rows: rows };
}

function run(db, lab, sql) {
  const guarded = lab.guard(sql);
  if (!guarded.ok) return { error: guarded.reason, rejected: true };
  try {
    const out = rowsOf(db.exec(guarded.sql));
    return { rows: out.rows, columns: out.columns, capped: out.rows.length >= lab.ROW_CAP };
  } catch (err) {
    return { error: String(err && err.message ? err.message : err) };
  }
}

const lab = load();
const SQL = await initSqlJs({
  wasmBinary: readFileSync(require.resolve("sql.js/dist/sql-wasm.wasm"))
});
const db = new SQL.Database();
lab.statementGroups().forEach(function (sql) { db.exec(sql); });

function question(id) {
  return lab.questions.filter(function (q) { return q.id === id; })[0];
}

function play(q) {
  const ctx = { results: [] };
  q.steps.forEach(function (step) {
    if (step.op !== "sql") return;
    const out = run(db, lab, step.sql);
    if (out.rows && step.sortRows) out.rows = step.sortRows(out.rows);
    ctx.results.push(out);
  });
  const answerStep = q.steps.filter(function (step) { return step.op === "answer"; })[0];
  const last = ctx.results[ctx.results.length - 1];
  return {
    ctx: ctx,
    answer: answerStep.build(last.rows, ctx)
  };
}

test("the books are eight fictional weeks for Larder and Vine", function () {
  assert.equal(lab.SHOP, "Larder & Vine");
  assert.equal(lab.summary.seats, 60);
  assert.equal(lab.summary.seed, 20261205);
  assert.equal(lab.allDates.length, 56);
  assert.equal(lab.allDates[0], "2026-10-11");
  assert.equal(lab.allDates[55], "2026-12-05");
  assert.equal(lab.summary.openDays, 48);
  assert.equal(lab.summary.menuItems, 18);
  assert.ok(lab.summary.orders > 800);
  assert.ok(lab.summary.orderItems > 200);
  assert.equal(lab.summary.wasteRows > 100, true);
  const mondays = lab.allDates.filter(function (iso) { return lab.dow(iso) === 1; });
  assert.equal(mondays.length, 8);
  const orderDates = {};
  lab.data.orders.forEach(function (order) {
    orderDates[order.opened_at.slice(0, 10)] = true;
  });
  mondays.forEach(function (iso) { assert.equal(orderDates[iso], undefined); });
  const channels = {};
  lab.data.orders.forEach(function (order) {
    channels[order.channel] = true;
    assert.ok(order.covers > 0);
    if (order.channel === "dine-in") assert.ok(order.table_no >= 1);
    else assert.equal(order.table_no, null);
  });
  assert.deepEqual(Object.keys(channels).sort(), ["delivery", "dine-in", "takeout"]);
  const shiftKey = {};
  lab.data.shifts.forEach(function (shift) {
    shiftKey[shift.server + "|" + shift.date] = true;
  });
  lab.data.orders.forEach(function (order) {
    assert.equal(shiftKey[order.server + "|" + order.opened_at.slice(0, 10)], true);
  });
  const ids = {};
  lab.data.menuItems.forEach(function (item) { ids[item.id] = true; });
  let qtyOverOne = 0;
  let comped = 0;
  lab.data.orderItems.forEach(function (row) {
    assert.equal(ids[row.item_id], true);
    assert.ok(row.qty > 0);
    assert.ok(row.comped === 0 || row.comped === 1);
    if (row.qty > 1) qtyOverOne += 1;
    if (row.comped === 1) comped += 1;
  });
  assert.ok(qtyOverOne > 0);
  assert.ok(comped > 200);
});

test("the guard allows one read and rejects writes", function () {
  assert.equal(lab.guard("").ok, false);
  assert.equal(lab.guard("DELETE FROM waste_log").ok, false);
  assert.equal(lab.guard("update menu_items set price_cents = 0").ok, false);
  assert.equal(lab.guard("Drop TABLE orders").ok, false);
  assert.equal(lab.guard("ATTACH DATABASE 'x' AS other").ok, false);
  assert.equal(lab.guard("PRAGMA writable_schema = 1").ok, false);
  assert.match(lab.guard(lab.examples.writeSql).reason, /Rejected DELETE/);
  assert.match(lab.guard("update menu_items set price_cents = 0").reason, /Rejected UPDATE/);
  assert.match(lab.guard("Drop TABLE orders").reason, /Rejected DROP/);
  assert.match(lab.guard("ATTACH DATABASE 'x' AS other").reason, /Rejected ATTACH/);
  assert.match(lab.guard("PRAGMA writable_schema = 1").reason, /Rejected PRAGMA/);
  assert.match(lab.guard(lab.examples.stackedSql).reason, /semicolon/i);
  assert.equal(lab.guard("SELECT 1 AS n;").ok, true);
  assert.equal(lab.guard("SELECT 'DELETE' AS verb").ok, true);
  assert.equal(lab.guard("SELECT 1 AS n -- delete nothing").ok, true);
  const withQuery = lab.guard("WITH s AS (SELECT 1 AS n) SELECT n FROM s");
  assert.equal(withQuery.ok, true);
  assert.match(withQuery.sql, /LIMIT 200/);
  assert.equal(withQuery.cap, 200);
  assert.equal(withQuery.timeoutMs, 2000);
  assert.equal(lab.guard("SELECT name FROM menu_items ORDER BY name LIMIT 5").sql.endsWith("LIMIT 5"), true);
  const ordered = run(db, lab, lab.examples.sampleSql);
  assert.equal(ordered.rows[0].name, "Cheese plate");
  assert.equal(ordered.rows.length, 18);
  const kept = run(db, lab, lab.examples.countWasteSql).rows[0].n;
  assert.equal(lab.guard(lab.examples.writeSql).ok, false);
  assert.equal(run(db, lab, lab.examples.countWasteSql).rows[0].n, kept);
});

test("the row cap hides the rest of order_items", function () {
  const capped = run(db, lab, lab.examples.wideSql);
  const full = run(db, lab, lab.examples.compTotalSql);
  const cappedSum = capped.rows.reduce(function (sum, row) { return sum + row.comped; }, 0);
  assert.equal(capped.rows.length, 200);
  assert.ok(full.rows[0].n > 200);
  assert.ok(cappedSum < full.rows[0].comped_rows);
});

test("margin revises a double count and names roast chicken", function () {
  const q = question("margin");
  const played = play(q);
  const bad = played.ctx.results[0];
  const good = played.ctx.results[1];
  assert.equal(bad.error, undefined);
  assert.equal(good.error, undefined);
  const badChicken = bad.rows.filter(function (row) { return row.name === "Roast chicken"; })[0];
  const goodChicken = good.rows.filter(function (row) { return row.name === "Roast chicken"; })[0];
  assert.ok(badChicken.revenue_cents > goodChicken.revenue_cents * 10);
  assert.equal(bad.rows[0].name, "Pan-roasted trout");
  assert.equal(good.rows[0].name, "Roast chicken");
  assert.ok(bad.rows[0].margin_cents < 0);
  assert.match(played.answer, /^Roast chicken has the worst margin after comps and waste/);
  assert.match(played.answer, /Counted once/);
  assert.match(q.fixed.explain(run(db, lab, lab.tools.get_top_items.sql(q.fixed.args)).rows), /^No tool for that/);
  const fix = q.steps.filter(function (step) { return step.op === "fix"; })[0].note(played.ctx);
  assert.match(fix, /join is wrong/);
  assert.match(fix, /Roast chicken revenue shows as/);
});

test("Tuesday delivery hits a SQLite error, then revises to no", function () {
  const q = question("tuesday");
  const played = play(q);
  assert.match(played.ctx.results[0].error, /syntax error/i);
  assert.match(played.ctx.results[0].error, /FROM/);
  assert.equal(played.ctx.results[1].error, undefined);
  const tue = played.ctx.results[1].rows.filter(function (row) { return row.weekday === "Tuesday"; })[0];
  const others = played.ctx.results[1].rows.filter(function (row) { return row.weekday !== "Tuesday"; });
  const tueNet = tue.revenue_cents - tue.food_cost_cents;
  const otherNet = others.reduce(function (sum, row) {
    return sum + row.revenue_cents - row.food_cost_cents;
  }, 0);
  assert.ok(tueNet < 0);
  assert.ok(otherNet > 0);
  assert.match(played.answer, /^No\. /);
  assert.match(q.steps.filter(function (step) { return step.op === "fix"; })[0].note(played.ctx), /EXTRACT/);
  const shown = q.fixed.filter(run(db, lab, lab.tools.get_daily_sales.sql(q.fixed.args)).rows);
  assert.equal(shown.length, 8);
  assert.match(q.fixed.explain(shown), /^No tool for that/);
});

test("Priya leads dessert per cover and labor hours cannot say so", function () {
  const q = question("dessert");
  const played = play(q);
  assert.equal(played.ctx.results[0].rows[0].server, "Priya Shah");
  assert.ok(played.ctx.results[0].rows[0].dessert_qty / played.ctx.results[0].rows[0].covers > 0.6);
  assert.match(played.answer, /^Priya Shah sells the most dessert per dine-in cover/);
  const hours = lab.tools.get_labor_hours.sort(run(db, lab, lab.tools.get_labor_hours.sql(q.fixed.args)).rows);
  assert.match(q.fixed.explain(hours), /^No tool for that/);
  assert.notEqual(hours[0].server, "Priya Shah");
});

test("November waste has a real cost and no fixed tool", function () {
  const q = question("waste");
  const played = play(q);
  assert.equal(played.ctx.results[0].rows[0].item, "Roast chicken");
  assert.equal(played.ctx.results[0].rows[0].reason, "overcooked");
  assert.match(played.answer, /November 2026/);
  assert.match(played.answer, /Roast chicken \(overcooked\)/);
  assert.match(q.fixed.explain(), /^No tool for that/);
  assert.match(q.steps[1].sql, /2026-11-01/);
  assert.match(q.steps[1].sql, /2026-11-30/);
});

test("average check returns three channels the daily tool cannot split", function () {
  const q = question("channel");
  const played = play(q);
  assert.deepEqual(played.ctx.results[0].rows.map(function (row) { return row.channel; }).sort(), ["delivery", "dine-in", "takeout"]);
  assert.equal(played.ctx.results[0].rows[0].channel, "dine-in");
  assert.match(played.answer, /^The highest average check is dine-in/);
  const day = run(db, lab, lab.tools.get_daily_sales.sql(q.fixed.args)).rows;
  assert.equal(day.length, 1);
  assert.match(q.fixed.explain(day), /^No tool for that/);
});

test("last week sales agree between the fixed tool and the SQL agent", function () {
  const q = question("daily");
  const played = play(q);
  const toolRows = lab.tools.get_daily_sales.sort(run(db, lab, lab.tools.get_daily_sales.sql(q.fixed.args)).rows);
  assert.equal(toolRows.length, 7);
  const monday = toolRows.filter(function (row) { return row.day === "2026-11-30"; })[0];
  assert.equal(monday.sales_cents, 0);
  assert.deepEqual(played.ctx.results[0].rows, toolRows);
  assert.equal(played.answer, q.fixed.explain(toolRows));
  assert.doesNotMatch(played.answer, /No tool for that/);
  assert.equal(q.fixed.status, "answered");
});

test("the page lists the demo, the post, and the worked answers", function () {
  const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
  const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
  const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const bundle = page + app + css + source;
  const previous = index.indexOf("demos/2026-12-04-data-branch-lab/");
  const here = index.indexOf("demos/2026-12-05-sql-tool-agent/");
  const marker = index.indexOf("<!-- demos -->");
  const card = index.slice(here, marker);
  const noscript = page.match(/<noscript>([\s\S]*?)<\/noscript>/)[1];
  const compedRows = lab.data.orderItems.reduce(function (sum, row) { return sum + row.comped; }, 0);
  assert.ok(previous !== -1 && previous < here && here < marker);
  assert.match(card, /2026-12-05: SQL Tool Agent/);
  assert.match(card, /Larder & Vine, a fictional 60-seat neighborhood restaurant/);
  assert.match(card, /_heyglassy\/status\/2128914821802533374/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|heating|cooling|Cincinnati/i);
  assert.match(page, /SQL Tool Agent/);
  assert.match(page, /fictional 60-seat neighborhood restaurant/);
  assert.match(page, /Turns out giving agents a database and a SQL tool is unreasonably effective/);
  assert.match(page, /Lewis Ellis/);
  assert.match(page, /SF Database Meetup/);
  assert.match(page, /Try your own query/);
  assert.match(page, /Guardrails on the SQL tool/);
  assert.match(page, /capped at 200 rows/);
  assert.match(page, /2 seconds/);
  assert.match(page, /cdn\.jsdelivr\.net\/npm\/sql\.js@1\.13\.0\/dist\/sql-wasm\.js/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport-fit=cover/);
  assert.match(bundle, /get_daily_sales/);
  assert.match(bundle, /get_top_items/);
  assert.match(bundle, /get_labor_hours/);
  assert.match(bundle, /No tool for that/);
  assert.match(bundle, /Revised query/);
  assert.match(bundle, /This tool is read-only: no INSERT, UPDATE, DELETE, DROP, ATTACH, or PRAGMA/);
  lab.questions.forEach(function (q) {
    assert.ok(noscript.includes(q.ask), q.ask);
    assert.ok(noscript.includes(play(q).answer), q.id);
  });
  const report = lab.checks.report(
    run(db, lab, lab.checks.naiveSql).rows,
    lab.sortMargin(run(db, lab, lab.checks.marginSql).rows),
    run(db, lab, lab.checks.novemberSql).rows,
    run(db, lab, lab.checks.trailingSql).rows
  );
  report.paragraphs.forEach(function (paragraph) {
    assert.ok(noscript.includes(paragraph), paragraph);
  });
  assert.ok(noscript.includes("1,310"));
  assert.ok(noscript.includes("8,955"));
  assert.equal(lab.summary.orders, 1310);
  assert.equal(lab.summary.orderItems, 8955);
  assert.equal(compedRows, 652);
  assert.ok(noscript.includes(String(compedRows)));
  assert.match(css, /system-ui/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  assert.match(css, /grid-template-columns:\s*1fr 1fr/);
  assert.doesNotMatch(css, /@keyframes|animation\s*:/i);
  assert.doesNotMatch(bundle, /HVAC|heating|cooling|Cincinnati/i);
  assert.doesNotMatch(bundle, /\u2014|\u2013/);
  assert.doesNotMatch(bundle, /fetch\(|XMLHttpRequest|google-analytics|gtag\(/);
  assert.doesNotMatch(app, /innerHTML/);
  assert.equal(lab.questions.filter(function (q) { return q.fixed.status === "answered"; }).length, 1);
  assert.equal(lab.questions.filter(function (q) { return q.fixed.status === "none"; }).length, 5);
});

test("the confident-wrong check disagrees with the question that was asked", function () {
  const naive = run(db, lab, lab.checks.naiveSql).rows;
  const margin = lab.sortMargin(run(db, lab, lab.checks.marginSql).rows);
  const november = run(db, lab, lab.checks.novemberSql).rows;
  const trailing = run(db, lab, lab.checks.trailingSql).rows;
  const report = lab.checks.report(naive, margin, november, trailing);
  assert.equal(report.naiveName, "Pan-roasted trout");
  assert.equal(report.naivePct, "58.0%");
  assert.equal(report.realName, "Roast chicken");
  assert.notEqual(report.naiveName, report.realName);
  const trout = margin.filter(function (row) { return row.name === "Pan-roasted trout"; })[0];
  const chicken = margin[0];
  assert.ok(chicken.margin_cents / chicken.revenue_cents + 0.05 < trout.margin_cents / trout.revenue_cents);
  assert.notEqual(report.novemberCost, report.trailingCost);
  assert.match(report.paragraphs[0], /Wrong question/);
  assert.match(report.paragraphs[2], /Wrong window/);
});
