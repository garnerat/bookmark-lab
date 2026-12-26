import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON, Boolean, isFinite };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.DelegationReviewLab;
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
  const here = index.indexOf("demos/2026-12-25-delegation-review-lab/");
  const previous = index.indexOf("demos/2026-12-24-skyfall-cascade-lab/");
  const cardStart = index.lastIndexOf("<li>", here);
  const card = index.slice(cardStart, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-25: Delegation Review Lab/);
  assert.match(card, /Cinderbox Coffee Co\./);
  assert.match(card, /PawelHuryn\/status\/2136065076528287841/);
  assert.match(card, /Source post/);
});

test("the page names Cinderbox, the source post, and the four tickets", function () {
  assert.match(page, /Delegation Review Lab/);
  assert.match(page, /Cinderbox Coffee Co\./);
  assert.match(page, /fictional specialty e-commerce coffee roaster/);
  assert.match(page, /Portland, Oregon/);
  assert.match(page, /PawelHuryn\/status\/2136065076528287841/);
  assert.match(page, /github.com\/phuryn\/product-engineering/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /Stripe Webhook Idempotency/);
  assert.match(page, /Gift-Card Redemption Endpoint Security Audit/);
  assert.match(page, /Roast-Batch Inventory DB Migration/);
  assert.match(page, /Free-Shipping Threshold One-Line Config Tweak/);
  assert.match(source, /Stripe Webhook Idempotency & Pause-Subscription Fix/);
  assert.match(source, /Gift-Card Redemption Endpoint Security Audit/);
  assert.match(source, /Roast-Batch Inventory DB Migration & Prod Deploy/);
  assert.match(source, /Free-Shipping Threshold One-Line Config Tweak/);
  assert.match(page, /illustrative in-browser simulation/);
  assert.match(page, /viewport/);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning|dental|law firm|auto repair|landscap|salon/i);
});

test("the page is static, phone-friendly, and wired to the model", function () {
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(page, /href="\.\/styles\.css"/);
  assert.match(page, /id="ticket-list"/);
  assert.match(page, /id="brief-mode"/);
  assert.match(page, /id="finding-list"/);
  assert.match(page, /id="refute-btn"/);
  assert.match(page, /id="compare-mode"/);
  assert.match(page, /id="ops-panel"/);
  assert.match(page, /id="diy-panel"/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(app, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.match(app, /DelegationReviewLab/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x:\s*clip/);
});

test("role split and never-delegates follow the published setup", function () {
  assert.equal(lab.ROLES.length, 4);
  assert.equal(lab.roleById("opus").model, "Opus 5.6");
  assert.equal(lab.roleById("sol").model, "GPT-6.2 Sol");
  assert.equal(lab.roleById("astra").model, "GPT-6.3 Astra");
  assert.equal(lab.roleById("neon").model, "Gemini 4 Neon");
  assert.equal(lab.NEVER_DELEGATES.length, 5);
  assert.equal(lab.TICKETS.length, 4);
});

test("size gate keeps the one-line shipping tweak in-session", function () {
  const ship = lab.sizeGate("shipping");
  assert.equal(ship.decision, "diy");
  assert.ok(ship.briefChars > ship.diffChars);
  assert.equal(ship.mechanical, true);
  const webhook = lab.sizeGate("webhook");
  assert.equal(webhook.decision, "delegate");
});

test("goal brief catches the pause trap and the prescriptive prompt walks into it", function () {
  const good = lab.buildResult("webhook", "goal");
  const bad = lab.buildResult("webhook", "prescriptive");
  assert.equal(good.trapped, false);
  assert.equal(bad.trapped, true);
  assert.match(bad.snippet, /cancelSubscription/);
  assert.match(good.snippet, /pause_collection/);
  assert.doesNotMatch(good.snippet, /cancelSubscription/);
});

test("webhook triage upholds two bugs, downgrades one, and refutes one", function () {
  const counts = lab.verdictCounts("webhook", "goal");
  assert.equal(counts.total, 4);
  assert.equal(counts.upheld, 2);
  assert.equal(counts.downgraded, 1);
  assert.equal(counts.refuted, 1);
  const credit = lab.refuteFinding("webhook", "wh-credit-order", "goal");
  const invoice = lab.refuteFinding("webhook", "wh-invoice-paid", "goal");
  const log = lab.refuteFinding("webhook", "wh-log-line", "goal");
  const race = lab.refuteFinding("webhook", "wh-toctou", "goal");
  assert.equal(credit.verdict, "upheld");
  assert.equal(invoice.verdict, "upheld");
  assert.equal(log.verdict, "downgraded");
  assert.equal(log.finalSeverity, "Low");
  assert.equal(race.verdict, "refuted");
  assert.match(race.label, /paranoid false positive/);
});

test("gift-card audit upholds Neon and refutes two Astra false positives", function () {
  const counts = lab.verdictCounts("giftcard", "goal");
  assert.equal(counts.total, 3);
  assert.equal(counts.upheld, 1);
  assert.equal(counts.refuted, 2);
  assert.equal(lab.refuteFinding("giftcard", "gc-replay", "goal").finding.reviewer, "neon");
  assert.equal(lab.refuteFinding("giftcard", "gc-bruteforce", "goal").verdict, "refuted");
  assert.equal(lab.refuteFinding("giftcard", "gc-oracle", "goal").verdict, "refuted");
});

test("production migrate and secrets stay with the orchestrator", function () {
  const blocked = lab.neverDelegateState("migration", "prod-migrate");
  const secrets = lab.neverDelegateState("migration", "read-secrets");
  const kept = lab.neverDelegateState("migration", "keep");
  assert.equal(blocked.blocked, true);
  assert.equal(secrets.blocked, true);
  assert.equal(kept.blocked, false);
  assert.match(blocked.message, /production migration/);
  assert.match(secrets.message, /DATABASE_URL/);
  assert.notEqual(blocked.message, secrets.message);
});

test("comparison modes show self-review misses, blind-accept churn, and triage ship", function () {
  const modes = lab.compareModes("webhook", "goal");
  assert.equal(modes.self.bugsShipped, 1);
  assert.ok(modes.blind.falseFixes >= 2);
  assert.ok(modes.blind.churnMin > modes.triage.churnMin);
  assert.equal(modes.triage.bugsShipped, 0);
  assert.equal(modes.triage.falseFixes, 0);
  assert.equal(modes.triage.outcome, "ship");
  const gift = lab.compareModes("giftcard", "goal");
  assert.equal(gift.self.bugsShipped, 1);
  assert.equal(gift.triage.outcome, "ship");
});
