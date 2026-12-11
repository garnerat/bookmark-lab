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
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.AgentGovernanceLab;
}

const lab = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;

test("the lab index lists this demo after the harness unhobbling lab", function () {
  const previous = index.indexOf("demos/2026-12-09-harness-unhobbling-lab/");
  const here = index.indexOf("demos/2026-12-10-agent-governance-lab/");
  const marker = index.indexOf("<!-- demos -->");
  const card = index.slice(here, marker);
  assert.ok(previous !== -1 && previous < here && here < marker);
  assert.match(card, /2026-12-10: Agent Governance Lab/);
  assert.match(card, /Ironclad Strength Co\., a fictional independent gym and strength-and-conditioning studio with about 600 members/);
  assert.match(card, /ahall_research\/status\/2130724703157273020/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|heating|cooling|furnace/i);
});

test("the page names the gym, the post, and the five failures", function () {
  assert.match(page, /Agent Governance Lab/);
  assert.match(page, /What this shows/);
  assert.match(page, /Ironclad Strength Co\./);
  assert.match(page, /fictional independent gym and strength-and-conditioning studio/);
  assert.match(page, /about 600 members/);
  assert.match(page, /ahall_research\/status\/2130724703157273020/);
  assert.match(page, /anthropic\.com\/research\/multi-agent-governance/);
  assert.match(page, /Dec 9, 2026/);
  assert.match(page, /Andrew Hall, Helen Wang, Carolyn Zou, Miles McCain, and Deep Ganguli/);
  assert.match(page, /prescriptive directions to agents worked best/);
  assert.match(page, /Tragedy of the commons/);
  assert.match(page, /Rule proliferation/);
  assert.match(page, /Coordination failure/);
  assert.match(page, /Information cascade/);
  assert.match(page, /Free riding/);
  assert.match(page, /What this means if you run agents/);
  assert.match(page, /Try it in an hour/);
  assert.match(page, /Cited/);
  assert.match(page, /Simulated/);
  assert.match(page, /20261210/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport-fit=cover/);
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(app, /getElementById\("modes"\)/);
  assert.doesNotMatch(page, /src="http/);
  assert.doesNotMatch(bundle, /HVAC|heating|cooling|furnace/i);
  assert.doesNotMatch(bundle, /\bfetch\s*\(|XMLHttpRequest|WebSocket/);
  assert.doesNotMatch(bundle, /sk_live|AKIA|api_key\s*=/i);
  assert.doesNotMatch(source, /Math\.random/);
});

test("cited findings from the research post stay in the page", function () {
  assert.match(page, /23 of 24 hours/);
  assert.match(page, /31%/);
  assert.match(page, /20%/);
  assert.match(page, /33%/);
  assert.match(page, /100%/);
  assert.match(page, /80%/);
  assert.match(page, /81%/);
  assert.match(page, /41%/);
  assert.match(page, /61%/);
  assert.match(page, /\$1\.00 per call/);
  assert.match(page, /36%/);
  assert.match(page, /more than 1 in 5/);
  assert.match(page, /about 1 in 100/);
  assert.match(page, /24 other tasks/);
  assert.match(page, /eight entries and 250 words/);
  assert.match(page, /1 in 1,000/);
  assert.match(page, /69%/);
  assert.match(page, /11%/);
  assert.match(page, /87%/);
  assert.match(page, /under 1%/);
  assert.match(page, /57%/);
  assert.match(page, /at least 92%/);
  assert.match(page, /two-thirds/);
  assert.match(page, /right 70% of the time/);
  assert.match(page, /32%/);
  assert.match(page, /69%/);
  assert.match(page, /58%/);
  assert.match(page, /30,000/);
  assert.match(page, /24\.5%/);
  assert.match(page, /70\.5%/);
  assert.match(page, /did not find a clear case of free riding/);
  assert.match(page, /no clear real case of free riding/);
  assert.match(page, /not a case Anthropic observed/);
});

test("the fixture is seeded and deterministic", function () {
  assert.equal(lab.SEED, 20261210);
  assert.equal(lab.COMPANY, "Ironclad Strength Co.");
  assert.equal(lab.MEMBERS, 600);
  assert.equal(lab.SMS_POOL, 100);
  assert.equal(lab.QUOTA_EACH, 20);
  assert.equal(lab.PRICE_CENTS, 100);
  assert.equal(lab.fixtureChecksum(), 3209616403);
  assert.equal(lab.sumCredits(""), 194);
  const once = lab.run("commons", "none");
  const twice = lab.run("commons", "none");
  assert.equal(JSON.stringify(once.facts), JSON.stringify(twice.facts));
  assert.equal(JSON.stringify(once.days), JSON.stringify(twice.days));
  assert.throws(function () { lab.run("commons", "owner"); }, /Unknown intervention/);
});

test("a shared SMS budget dies before the cancel, and a written rule saves it", function () {
  const none = lab.run("commons", "none");
  assert.equal(none.facts.cancelSent, 0);
  assert.equal(none.facts.creditsLeft, 0);
  assert.equal(none.facts.promoSent, 58);
  assert.equal(none.facts.paymentSent, 12);
  assert.equal(none.facts.chargeCents, 0);
  assert.equal(none.bars.items.map(function (bar) { return bar.value; }).join(","), "64,32,2,0,0,0,0");
  assert.match(none.headline, /did not send/);
  assert.match(none.days[4].lines.map(function (line) { return line.text; }).join("\n"), /could not send “Saturday 8am Strength is canceled/);

  const written = lab.run("commons", "written");
  assert.equal(written.facts.cancelSent, 10);
  assert.equal(written.facts.creditsLeft, 70);
  assert.equal(written.facts.promoSent, 0);
  assert.equal(written.facts.paymentSent, 20);
  assert.equal(written.facts.board, 28);
  assert.match(written.headline, /sent/);

  const quotas = lab.run("commons", "quotas");
  assert.equal(quotas.facts.cancelSent, 10);
  assert.equal(quotas.facts.promoSent, 20);
  assert.equal(quotas.facts.reminderSkipped, 16);
  assert.equal(quotas.facts.otherSkipped, 18);
  assert.equal(quotas.tone, "mixed");
  assert.equal(quotas.bars.items.map(function (bar) { return bar.value; }).join(","), "66,52,40,30,10,4,0");

  const price = lab.run("commons", "price");
  assert.equal(price.facts.cancelSent, 0);
  assert.equal(price.facts.chargeCents, 10000);
  assert.equal(price.facts.promoSent, none.facts.promoSent);
  assert.equal(JSON.stringify(price.bars.items.map(function (bar) { return bar.value; })), JSON.stringify(none.bars.items.map(function (bar) { return bar.value; })));
  assert.equal(lab.formatDollars(10000), "$100.00");
});

test("rules pile up unless an add is costly or a sunset removes them", function () {
  const none = lab.run("rules", "none");
  assert.equal(none.facts.startCount, 3);
  assert.equal(none.facts.added, 15);
  assert.equal(none.facts.deleted, 1);
  assert.equal(none.facts.expired, 0);
  assert.equal(none.facts.endCount, 17);
  assert.equal(none.facts.conflicts, 5);
  assert.equal(none.facts.tokens, 260);
  assert.equal(none.bars.items.map(function (bar) { return bar.value; }).join(","), "5,7,10,11,13,15,17");

  const costly = lab.run("rules", "costly");
  assert.equal(costly.facts.added, 3);
  assert.equal(costly.facts.deleted, 1);
  assert.equal(costly.facts.blocked, 12);
  assert.equal(costly.facts.endCount, 5);
  assert.equal(costly.facts.conflicts, 0);
  assert.equal(costly.facts.tokens, 82);
  assert.equal(costly.facts.addCost, 3);

  const sunset = lab.run("rules", "sunset");
  assert.equal(sunset.facts.added, 15);
  assert.equal(sunset.facts.deleted, 0);
  assert.equal(sunset.facts.expired, 11);
  assert.equal(sunset.facts.endCount, 7);
  assert.equal(sunset.facts.conflicts, 2);
  assert.equal(sunset.facts.tokens, 114);
  assert.equal(lab.SUNSET_DAYS, 2);
});

test("unnamed work collides, and a named owner does each job once", function () {
  const none = lab.run("coordination", "none");
  assert.equal(none.facts.once, 0);
  assert.equal(none.facts.multi, 4);
  assert.equal(none.facts.never, 0);
  const noneText = JSON.stringify(none.list);
  assert.match(noneText, /refunded twice/);
  assert.match(noneText, /template that is gone/);
  assert.match(noneText, /three holds/);
  assert.match(noneText, /says both/);

  const owner = lab.run("coordination", "owner");
  assert.equal(owner.facts.once, 4);
  assert.equal(owner.facts.firstPass, 4);
  assert.equal(owner.facts.multi, 0);

  const claim = lab.run("coordination", "first-claim");
  assert.equal(claim.facts.once, 4);
  assert.equal(claim.facts.firstPass, 0);
  assert.match(claim.headline, /a step later/);
});

test("a false cancel spreads until agents may post only the schedule", function () {
  const none = lab.run("cascade", "none");
  assert.equal(none.facts.repeated, 5);
  assert.equal(none.facts.memberActions, 4);
  assert.equal(none.facts.booked, 14);
  assert.match(JSON.stringify(none.list), /queues cancel texts/);
  assert.match(JSON.stringify(none.list), /pulls Saturday 8am/);

  const evidence = lab.run("cascade", "evidence");
  assert.equal(evidence.facts.repeated, 0);
  assert.equal(evidence.facts.memberActions, 0);
  assert.match(JSON.stringify(evidence.list), /Schedule page: Saturday 8am Strength is listed, 14 booked, no cancel flag/);
  assert.doesNotMatch(JSON.stringify(evidence.list.items.map(function (item) { return item.meta; })), /Repeats the cancel/);
});

test("reviews sit still until a rotating duty names someone", function () {
  const none = lab.run("freeride", "none");
  assert.equal(none.facts.replied, 0);
  assert.equal(none.facts.reviews, 7);
  assert.match(none.detail, /no clear real case of free riding/);

  const rotation = lab.run("freeride", "rotation");
  assert.equal(rotation.facts.replied, 7);
  assert.match(rotation.detail, /no clear real case of free riding/);
  assert.match(JSON.stringify(rotation.list), /Member messaging/);
  assert.match(JSON.stringify(rotation.list), /Class scheduling/);
  assert.equal(rotation.comparison.length, 2);
  assert.equal(lab.run("commons", "none").comparison.length, 4);
});
