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
    parseInt
  };
  context.globalThis = context;
  const code = readFileSync(new URL("./model.js", import.meta.url), "utf8");
  vm.runInNewContext(code, context, { filename: "model.js" });
  return context.DataBranchLab;
}

const model = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;

function base() {
  return model.fresh().commits[model.BASE_ID].tree;
}

function byId(rows, field, id) {
  return rows.find(function (row) { return row[field] === id; });
}

test("the lab index lists this demo after the DuckDB lab", function () {
  const previous = index.indexOf("demos/2026-12-03-governed-duckdb-lab/");
  const here = index.indexOf("demos/2026-12-04-data-branch-lab/");
  const marker = index.indexOf("<!-- demos -->");
  assert.ok(previous !== -1 && previous < here && here < marker);
  const card = index.slice(here, marker);
  assert.match(card, /2026-12-04: Data Branch Lab/);
  assert.match(card, /Maple Row Property Management/);
  assert.match(card, /made-up property manager/);
  assert.match(card, /1eo\/status\/2128840246716493928/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|heating|cooling|restaurant|accounting|law firm|auto repair|insurance|nonprofit|e-commerce/i);
});

test("the page names the shop, the post, and lakeFS", function () {
  assert.match(page, /Data Branch Lab/);
  assert.match(page, /Maple Row Property Management/);
  assert.match(page, /made-up property manager/);
  assert.match(page, /about 140 rentals/);
  assert.match(page, /30 units and 24 November work orders/);
  assert.match(page, /1eo\/status\/2128840246716493928/);
  assert.match(page, /https:\/\/github.com\/treeverse\/lakeFS/);
  assert.match(page, /Try it with the real thing/);
  assert.match(page, /Agent writes directly to main/);
  assert.match(page, /Create branch agent\/cleanup/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport-fit=cover/);
  assert.match(page, /<noscript>/);
  assert.match(page, /\$30,825/);
  assert.match(page, /\$34,230/);
  assert.match(page, /\$39,590/);
  assert.match(page, /\$1,340/);
  assert.match(bundle, /Merge anyway/);
  assert.match(bundle, /Revert the commit on main/);
  assert.match(bundle, /No vacant unit with nonzero rent/);
  assert.doesNotMatch(bundle, /HVAC|heating|cooling|restaurant|accounting|law firm|auto repair|insurance|nonprofit|e-commerce|Cincinnati/i);
  assert.doesNotMatch(bundle, /\u2014|\u2013/);
  assert.doesNotMatch(bundle, /fetch\(|XMLHttpRequest|google-analytics|gtag\(|cdn\.|jsdelivr|unpkg/);
  assert.doesNotMatch(page, /src="http/);
});

test("the stylesheet stays plain and thumb-friendly", function () {
  assert.match(css, /system-ui/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  assert.match(css, /safe-area-inset/);
  assert.doesNotMatch(css, /@keyframes|animation\s*:/i);
});

test("the sandbox is one building of invented rows", function () {
  const tree = base();
  assert.equal(tree.units.length, 30);
  assert.equal(tree.orders.length, 24);
  const vacant = tree.units.filter(function (unit) { return unit.status === "vacant"; });
  const blank = tree.units.filter(function (unit) {
    return unit.status === "occupied" && unit.monthly_rent == null;
  });
  assert.equal(vacant.length, 4);
  assert.equal(blank.length, 3);
  vacant.forEach(function (unit) { assert.equal(unit.monthly_rent, 0); });
  assert.equal(blank.map(function (unit) { return unit.lease_rent; }).join(","), "1100,1325,980");
  assert.equal(model.canonicalUnitId("mr-07"), "MR-07");
  assert.equal(model.canonicalUnitId("MR8"), "MR-08");
  assert.equal(model.canonicalUnitId("9"), "MR-09");
  assert.equal(model.canonicalUnitId("maple-12"), "MR-12");
  assert.equal(model.canonicalUnitId("MR 18"), "MR-18");
  assert.equal(model.canonicalUnitId("mr21"), "MR-21");
  assert.equal(model.AVERAGE, 1340);
  const metrics = model.metrics(tree);
  assert.equal(metrics.rent, 30825);
  assert.equal(metrics.open, 12);
  assert.equal(metrics.vacantRent, 0);
  const seed = model.fresh().commits[model.SEED_ID].tree;
  assert.equal(model.metrics(seed).open, 13);
  assert.equal(byId(seed.orders, "wo_id", "WO-2081").status, "open");
  assert.equal(byId(tree.orders, "wo_id", "WO-2081").status, "closed");
  const leak = byId(tree.orders, "wo_id", "WO-2166");
  const lock = byId(tree.orders, "wo_id", "WO-2174");
  assert.equal(model.canonicalUnitId(leak.unit_id), "MR-14");
  assert.equal(model.canonicalUnitId(lock.unit_id), "MR-14");
  assert.notEqual(leak.date, lock.date);
  assert.notEqual(model.jobKey(leak), model.jobKey(lock));
});

test("the bad fill fails one check and the good cleanup passes", function () {
  const tree = base();
  const bad = model.cleanup(tree, true);
  const good = model.cleanup(tree, false);
  assert.equal(model.metrics(bad).rent, 39590);
  assert.equal(model.metrics(bad).open, 11);
  assert.equal(model.metrics(bad).vacantRent, 5360);
  assert.equal(model.metrics(good).rent, 34230);
  assert.equal(model.metrics(good).open, 11);
  assert.equal(model.metrics(good).vacantRent, 0);
  const badChecks = model.checks(tree, bad);
  assert.equal(badChecks.map(function (item) { return item.id + ":" + item.pass; }).join(","), "row-count:true,vacant-rent:false,wo-identity:true");
  assert.match(badChecks[1].detail, /MR-04/);
  assert.match(badChecks[1].detail, /MR-28/);
  const goodChecks = model.checks(tree, good);
  assert.equal(goodChecks.every(function (item) { return item.pass; }), true);
  bad.units.forEach(function (unit) {
    assert.match(unit.unit_id, /^MR-\d{2}$/);
  });
  const kept = {};
  bad.orders.forEach(function (order) { kept[order.wo_id] = order; });
  assert.equal(kept["WO-2105"], undefined);
  assert.equal(kept["WO-2191"], undefined);
  assert.equal(kept["WO-2104"].issue, "Kitchen faucet drip");
  assert.ok(kept["WO-2166"]);
  assert.ok(kept["WO-2174"]);
  assert.equal(kept["WO-2126"].unit_id, "MR-07");
  assert.equal(kept["WO-2199"].unit_id, "MR-21");
  const badDiff = model.diffTables(tree, bad);
  const goodDiff = model.diffTables(tree, good);
  assert.equal(badDiff.units.added.length, 0);
  assert.equal(badDiff.units.removed.length, 0);
  assert.equal(badDiff.units.changed.length, 13);
  assert.equal(badDiff.orders.added.length, 0);
  assert.equal(badDiff.orders.removed.length, 2);
  assert.equal(badDiff.orders.changed.length, 5);
  assert.equal(goodDiff.units.changed.length, 9);
  assert.equal(badDiff.units.changed.filter(function (row) { return row.bad; }).length, 4);
});

test("a lost job fails the row-count and identity checks", function () {
  const tree = base();
  const proposed = model.cleanup(tree, false);
  proposed.orders = proposed.orders.filter(function (order) { return order.wo_id !== "WO-2166"; });
  const report = model.checks(tree, proposed);
  assert.equal(report[0].pass, false);
  assert.equal(report[1].pass, true);
  assert.equal(report[2].pass, false);
  assert.match(report[2].detail, /WO-2166/);
});

test("merge is blocked, merge anyway reverts exactly, and the good path merges", function () {
  let state = model.createBranch(model.fresh());
  assert.equal(state.branch.name, "agent/cleanup");
  assert.equal(model.treesEqual(state.commits[model.BASE_ID].tree, base()), true);
  state = model.runAgent(state);
  let view = model.present(state);
  assert.equal(view.canMerge, false);
  assert.equal(view.canMergeAnyway, true);
  assert.equal(view.main.rent, 30825);
  assert.equal(view.branch.rent, 39590);
  const blocked = model.merge(state, false);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.state.main.length, 2);

  state = model.setBad(state, false);
  view = model.present(state);
  assert.equal(view.branch.rent, 34230);
  assert.equal(view.canMerge, true);
  assert.equal(view.canMergeAnyway, false);
  assert.equal(view.main.rent, 30825);
  const mergedGood = model.merge(state, false);
  assert.equal(mergedGood.ok, true);
  assert.equal(model.present(mergedGood.state).main.rent, 34230);
  const revertedGood = model.revert(mergedGood.state);
  assert.equal(revertedGood.ok, true);
  assert.equal(model.treesEqual(revertedGood.state.commits[model.REVERT_ID].tree, base()), true);
  assert.equal(model.present(revertedGood.state).restored, true);
  assert.equal(model.present(revertedGood.state).diff.empty, true);
  assert.equal(model.revert(revertedGood.state).ok, false);

  state = model.runAgent(model.createBranch(model.fresh()));
  const forced = model.merge(state, true);
  assert.equal(forced.ok, true);
  assert.equal(model.metrics(forced.state.commits[model.MERGE_ID].tree).rent, 39590);
  const undone = model.revert(forced.state);
  assert.equal(model.treesEqual(undone.state.commits[model.REVERT_ID].tree, base()), true);
  assert.equal(model.present(undone.state).main.rent, 30825);
  assert.equal(model.present(undone.state).main.open, 12);
  assert.equal(model.present(undone.state).diff.units.changed.length, 0);
  assert.equal(model.present(undone.state).diff.orders.removed.length, 0);
});

test("writing straight to main has the bad rent and no undo", function () {
  const state = model.setMode("direct");
  const view = model.present(state);
  assert.equal(view.mode, "direct");
  assert.equal(view.diff, null);
  assert.equal(view.checks, null);
  assert.equal(view.canRevert, false);
  assert.equal(view.main.rent, 39590);
  assert.equal(view.main.vacantRent, 5360);
  assert.equal(view.main.open, 11);
  assert.equal(state.branch, null);
  assert.equal(model.revert(state).ok, false);
  assert.match(view.live, /No diff and no revert/);
  assert.match(view.modeNote, /no revert/);
  const back = model.setMode("branch");
  assert.equal(model.present(back).main.rent, 30825);
  assert.equal(back.branch, null);
});
