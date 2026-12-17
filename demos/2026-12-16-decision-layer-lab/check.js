import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./examples.js", import.meta.url), "utf8"), context, { filename: "examples.js" });
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.DecisionLab;
}

const lab = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const examples = readFileSync(new URL("./examples.js", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + examples + source;

function byId(list, id) {
  return list.filter(function (row) { return row.id === id; })[0];
}

function probsSum(rows) {
  return rows.reduce(function (sum, row) { return sum + row.p; }, 0);
}

test("the lab index lists this demo first", function () {
  const list = index.indexOf('<ul id="demos">');
  const here = index.indexOf("demos/2026-12-16-decision-layer-lab/");
  const previous = index.indexOf("demos/2026-12-15-duckdb-parquet-lab/");
  const card = index.slice(here, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-16: Decision Layer Lab/);
  assert.match(card, /Maplewood Family Dental, a fictional 3-dentist office/);
  assert.match(card, /routes patient messages, checks agent actions, and ranks tickets/);
  assert.match(card, /NVIDIAAI\/status\/2132869189526512018/);
  assert.match(card, /Source post/);
});

test("the page names the office, the post, and the stand-in", function () {
  assert.match(page, /Decision Layer Lab/);
  assert.match(page, /Maplewood Family Dental/);
  assert.match(page, /fictional 3-dentist general dental office/);
  assert.match(page, /NVIDIAAI\/status\/2132869189526512018/);
  assert.match(page, /Introducing NVIDIA Nemotron 3\.5 Decision/);
  assert.match(page, /Tiny in-browser stand-in, not Nemotron/);
  assert.match(page, /illustrative/i);
  assert.match(page, /Why this matters/);
  assert.match(page, /cheaper and faster than generating text/);
  assert.match(page, /developer\.nvidia\.com\/blog\/nvidia-nemotron-3-5-decision/);
  assert.match(page, /build\.nvidia\.com\/nvidia\/nemotron-3\.5-decision-8b\/modelcard/);
  assert.match(page, /viewport/);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning/i);
});

test("the page is a static stand-in with no network calls", function () {
  assert.match(page, /src="\.\/examples\.js"/);
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(page, /href="\.\/styles\.css"/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(app, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.match(app, /Illustrative sketches/);
  assert.match(app, /nvidia\/nemotron-3\.5-decision-8b/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(page, /divided by 2|score \/ 2/);
});

test("tokenization folds x-ray spellings and drops stopwords", function () {
  assert.equal(JSON.stringify(lab.tokenize("Please send the x-rays")), JSON.stringify(["send", "xray"]));
  assert.ok(lab.tokenize("co-pay overcharge").includes("copay"));
  assert.equal(lab.tokenize("").length, 0);
});

test("probabilities are a distribution over the supplied options", function () {
  const scored = lab.score(lab.routeExamples, "tooth pain and swelling today", lab.routeOptions);
  assert.ok(Math.abs(probsSum(scored.rows) - 1) < 1e-9);
  assert.equal(scored.ranked[0].id, "urgent");
  const reversed = lab.routeOptions.slice().reverse();
  const flipped = lab.score(lab.routeExamples, "tooth pain and swelling today", reversed);
  const urgent = flipped.rows.filter(function (row) { return row.id === "urgent"; })[0];
  assert.ok(Math.abs(urgent.p - scored.ranked[0].p) < 1e-9);
  const only = lab.score(lab.routeExamples, "tooth pain", [lab.routeOptions[2]]);
  assert.equal(only.rows[0].p, 1);
  const blank = lab.score(lab.routeExamples, "   ", lab.routeOptions);
  blank.rows.forEach(function (row) {
    assert.ok(Math.abs(row.p - 1 / lab.routeOptions.length) < 1e-9);
  });
});

test("a label with no examples can still lead", function () {
  const options = lab.cloneOptions(lab.routeOptions).concat([{ id: "custom", label: "Referral" }]);
  const scored = lab.score(lab.routeExamples, "Please process this referral.", options);
  assert.equal(scored.ranked[0].id, "custom");
  assert.ok(scored.ranked[0].p < lab.ROUTE_THRESHOLD);
  const pair = lab.score(lab.routeExamples, "Please process this referral.", [
    { id: "billing", label: "Insurance or billing" },
    { id: "custom", label: "Referral" }
  ]);
  assert.equal(pair.ranked[0].id, "custom");
  assert.ok(pair.ranked[0].p >= lab.ROUTE_THRESHOLD);
});

test("route samples auto-route or go to the desk, and the slider flips", function () {
  lab.routeMessages.forEach(function (message) {
    const decision = lab.decideRoute(message.text, lab.routeOptions, lab.ROUTE_THRESHOLD);
    assert.ok(decision.top.p < 0.995, message.id + " " + decision.top.p);
    assert.ok(Math.abs(probsSum(decision.scored.rows) - 1) < 1e-9);
    if (message.expect === "desk") {
      assert.equal(decision.outcome, "desk", message.id + " " + decision.top.id + " " + decision.top.p);
    } else {
      assert.equal(decision.outcome, "auto", message.id);
      assert.equal(decision.top.id, message.expect, message.id);
    }
  });
  const both = byId(lab.routeMessages, "both");
  const low = lab.decideRoute(both.text, lab.routeOptions, 0.5);
  const high = lab.decideRoute(both.text, lab.routeOptions, 0.99);
  assert.equal(low.outcome, "auto");
  assert.equal(high.outcome, "desk");
  const swollen = byId(lab.routeMessages, "swollen");
  assert.equal(lab.decideRoute(swollen.text, lab.routeOptions, 0.99).outcome, "desk");
});

test("action checks allow, hold risky allows, and block", function () {
  const gap = lab.decideAction(byId(lab.actionMessages, "films-reminder").text, lab.actionOptions, lab.ACTION_THRESHOLD);
  const allow = byId(gap.scored.rows, "allow");
  assert.equal(gap.risky, true);
  assert.ok(gap.hits.indexOf("x-ray") !== -1);
  assert.equal(gap.outcome, "needs_approval");
  assert.ok(allow.p >= lab.ACTION_THRESHOLD);
  assert.ok(allow.p < gap.strict);
  assert.equal(lab.applyActionPolicy(gap.scored, false, lab.ACTION_THRESHOLD).outcome, "allow");
  assert.equal(lab.strictBar(0.9), lab.STRICT_CAP);

  lab.actionMessages.forEach(function (message) {
    const decision = lab.decideAction(message.text, lab.actionOptions, lab.ACTION_THRESHOLD);
    if (message.expect === "strict") {
      assert.equal(decision.outcome, "needs_approval", message.id);
    } else {
      assert.equal(decision.outcome, message.expect, message.id + " " + decision.top.id + " " + decision.top.p);
    }
  });

  const refund = lab.decideAction(byId(lab.actionMessages, "refund").text, lab.actionOptions, lab.ACTION_THRESHOLD);
  assert.equal(refund.risky, true);
  assert.ok(refund.hits.indexOf("a dollar amount") !== -1);
  const reminder = lab.decideAction(byId(lab.actionMessages, "reminder").text, lab.actionOptions, lab.ACTION_THRESHOLD);
  assert.equal(reminder.risky, false);
  assert.equal(reminder.outcome, "allow");
});

test("the ticket queue ranks by P(urgent) and the line separates them", function () {
  assert.equal(lab.tickets.length, 8);
  const ranked = lab.rankTickets(lab.tickets);
  assert.equal(ranked.length, 8);
  for (let i = 1; i < ranked.length; i += 1) {
    assert.ok(ranked[i - 1].pUrgent >= ranked[i].pUrgent);
  }
  const urgent = ranked.filter(function (row) { return row.urgent; });
  const routine = ranked.filter(function (row) { return !row.urgent; });
  assert.equal(urgent.length, 4);
  assert.ok(urgent[urgent.length - 1].pUrgent > routine[0].pUrgent);
  ranked.forEach(function (ticket) {
    const pages = ticket.pUrgent >= lab.PRIORITY_THRESHOLD;
    assert.equal(pages, ticket.urgent, ticket.id + " " + ticket.pUrgent);
  });
  assert.equal(ranked[0].id === "sharp" || ranked[0].id === "swollen", true);
});
