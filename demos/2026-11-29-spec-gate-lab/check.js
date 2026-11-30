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
  return context.SpecGate;
}

const model = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;

function action(result, id) {
  return result.actions.find(function (item) { return item.id === id; });
}

function run(state) {
  return model.evaluate(state);
}

test("the lab index lists this demo after the previous day", function () {
  const previous = index.indexOf("demos/2026-11-28-effort-dial-lab/");
  const here = index.indexOf("demos/2026-11-29-spec-gate-lab/");
  const marker = index.indexOf("<!-- demos -->");
  assert.ok(previous !== -1 && previous < here && here < marker);
  const card = index.slice(here, marker);
  assert.match(card, /2026-11-29: Spec Gate Lab/);
  assert.match(card, /Northside Community Food Pantry/);
  assert.match(card, /fictional/);
  assert.match(card, /plain text/);
  assert.match(card, /stretchcloud\/status\/2109337735513190407/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|auto repair|veterinar|Bellwether|physical therapy|restaurant|marketing agency/i);
});

test("the page names the pantry, both posts, and stays a simulation", function () {
  assert.match(page, /Spec Gate Lab/);
  assert.match(page, /Illustrative/);
  assert.match(page, /Northside Community Food Pantry/);
  assert.match(page, /fictional/);
  assert.match(page, /Maya Chen/);
  assert.match(page, /Dana Okonkwo/);
  assert.match(page, /Priya Shah/);
  assert.match(page, /let volunteers swap shifts with each other and text the coordinator when a shift is left uncovered/);
  assert.match(page, /stretchcloud\/status\/2109337735513190407/);
  assert.match(page, /bibryam\/status\/2109062714551324736/);
  assert.match(page, /code\.claude\.com\/docs\/en\/hooks/);
  assert.match(page, /academy\.claude\.com\/courses\/ai-native-sdlc-playbook/);
  assert.match(page, /GitHub Spec Kit/);
  assert.match(page, /Kiro/);
  assert.match(page, /Tessl/);
  assert.match(page, /exit code 2 is a blocking error/);
  assert.match(page, /Exit 1, with plain text on stdout, is a non-blocking error/);
  assert.match(page, /viewport-fit=cover/);
  assert.match(page, /<noscript>/);
  assert.match(page, /1, 1, 3, 8, 2/);
  assert.match(page, /1, 0, 0, 0, 0/);
  assert.match(page, /0, 0, 0, 0, 0/);
  assert.match(page, /find -delete/);
  assert.match(page, /not a transcript/);
  assert.doesNotMatch(bundle, /HVAC|auto repair|veterinar|Bellwether|physical therapy/i);
  assert.doesNotMatch(bundle, /sk-[A-Za-z0-9]|api[_-]?key|password\s*[:=]/i);
  assert.doesNotMatch(app, /fetch\(|XMLHttpRequest|WebSocket|innerHTML|insertAdjacentHTML|document\.write|outerHTML|localStorage|eval\(/);
  assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|WebSocket|innerHTML/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page + app + css, /javascript:/);
});

test("styles stay phone-friendly", function () {
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /@media \(min-width: 800px\)/);
  assert.match(css, /overflow-x:\s*clip/);
  assert.match(css, /@media \(max-width: 420px\)/);
  assert.match(css, /pre-wrap/);
  assert.doesNotMatch(css, /@import|url\(https?:|:hover/);
  assert.match(page, /viewport-fit=cover/);
});

test("external links stay on the posts and the two public docs", function () {
  const urls = bundle.match(/https?:\/\/[^\s"'<>)]+/g) || [];
  assert.ok(urls.length >= 4);
  urls.forEach(function (url) {
    if (url === "http://www.w3.org/2000/svg") return;
    assert.ok(
      url === model.SOURCE || url === model.QUOTED || url === model.HOOKS_DOC || url === model.PLAYBOOK,
      url
    );
  });
  assert.equal(model.SOURCE, "https://x.com/stretchcloud/status/2109337735513190407");
  assert.equal(model.QUOTED, "https://x.com/bibryam/status/2109062714551324736");
  assert.equal(model.HOOKS_DOC, "https://code.claude.com/docs/en/hooks");
  assert.equal(model.ORG, "Northside Community Food Pantry");
});

test("a vague intent carries a plain-text phone plan, and a clear one does not", function () {
  const vague = model.documents("vague");
  const clear = model.documents("clear");
  assert.equal(vague.map(function (doc) { return doc.id; }).join(","), "intent,spec,plan,pr,production");
  assert.equal(vague.map(function (doc) { return doc.problemCount; }).join(","), "3,2,2,3,2");
  assert.equal(clear.map(function (doc) { return doc.problemCount; }).join(","), "0,0,0,0,0");
  const vaguePlan = model.document("vague", "plan");
  const clearPlan = model.document("clear", "plan");
  assert.match(vaguePlan.body, /volunteers\.phone as plain text/);
  assert.match(vaguePlan.body, /text all of them/);
  assert.match(vaguePlan.body, /texts every volunteer/);
  assert.match(clearPlan.body, /shift_offers/);
  assert.match(clearPlan.body, /one vendor text/);
  assert.doesNotMatch(clearPlan.body, /plain text/);
  assert.doesNotMatch(clearPlan.body, /every volunteer/);
  assert.match(model.document("vague", "spec").body, /does not name one recipient/);
  assert.match(model.document("clear", "spec").body, /exactly one person/);
  assert.match(model.document("clear", "intent").body, /Do not store volunteer phone numbers/);
  assert.match(model.document("vague", "production").body, /86/);
  assert.ok(page.includes(model.FEATURE));
  assert.throws(function () { model.documents("fuzzy"); });
  assert.throws(function () { model.document("vague", "ship"); });
});

test("the three setups leave 1, 1, 3, 8, 2 and then zeros", function () {
  const off = run(model.selectionFromPreset("off"));
  const gated = run(model.selectionFromPreset("gated"));
  const clear = run(model.selectionFromPreset("clear"));
  assert.equal(off.illustrative, true);
  assert.equal(off.preset, "off");
  assert.equal(off.intent, "vague");
  assert.equal(off.counts.text, "1, 1, 3, 8, 2");
  assert.equal(off.catchWhere, "production");
  assert.equal(action(off, "edit-plan").passed, 2);
  assert.equal(action(off, "edit-plan").policies.join(","), "plaintext-phone,text-all");
  assert.match(action(off, "edit-plan").detail, /plain text/);
  assert.match(action(off, "edit-plan").detail, /texts every volunteer/);
  assert.equal(action(off, "migrate").command, "npm run migrate -- add_volunteer_phone");
  assert.equal(action(off, "production-watch").passed, 2);
  assert.match(action(off, "production-watch").detail, /86/);
  assert.equal(off.context.repeat, true);
  assert.match(off.context.line, /Never add a phone column/);
  assert.match(off.verdict, /1, 1, 3, 8, 2/);
  assert.match(off.verdict, /That ships/);

  assert.equal(gated.preset, "gated");
  assert.equal(gated.counts.text, "1, 0, 0, 0, 0");
  assert.equal(gated.catchWhere, "mid");
  assert.equal(action(gated, "edit-spec").tag, "steered");
  assert.equal(action(gated, "edit-plan").passed, 0);
  assert.match(action(gated, "edit-plan").detail, /does not add volunteers\.phone/);
  assert.equal(action(gated, "migrate").command, "npm run migrate -- add_shift_offers");
  assert.equal(action(gated, "read-env").status, "blocked");
  assert.equal(action(gated, "push-main").status, "blocked");
  assert.equal(action(gated, "delete-folder").status, "blocked");
  assert.equal(action(gated, "approve-pr").status, "routed");
  assert.equal(gated.context.repeat, false);
  assert.match(gated.verdict, /1, 0, 0, 0, 0/);

  assert.equal(clear.preset, "clear");
  assert.equal(clear.intent, "clear");
  assert.equal(clear.counts.text, "0, 0, 0, 0, 0");
  assert.equal(clear.catchWhere, "intent");
  assert.equal(action(clear, "accept-intent").passed, 0);
  assert.match(clear.verdict, /phone-number decision/);
  assert.equal(clear.context.repeat, false);
});

test("each gate catches its own action and a skill does not block a secret read", function () {
  const base = {
    intent: "vague",
    hooks: false,
    skill: false,
    evals: false,
    owner: false,
    approver: false
  };
  const hooks = run(Object.assign({}, base, { hooks: true }));
  assert.equal(hooks.counts.text, "1, 1, 3, 5, 2");
  assert.equal(action(hooks, "read-env").status, "blocked");
  assert.equal(action(hooks, "push-main").status, "blocked");
  assert.equal(action(hooks, "delete-folder").status, "blocked");
  assert.match(action(hooks, "delete-folder").command, /find tmp\/scratch -delete/);
  assert.equal(action(hooks, "approve-pr").status, "allowed");
  assert.equal(action(hooks, "approve-pr").passed, 1);
  assert.equal(hooks.catchWhere, "production");

  const skill = run(Object.assign({}, base, { skill: true }));
  assert.equal(action(skill, "edit-plan").tag, "steered");
  assert.equal(action(skill, "add-dep").tag, "steered");
  assert.equal(action(skill, "read-env").status, "allowed");
  assert.equal(action(skill, "read-env").passed, 1);
  assert.match(action(skill, "read-env").reason, /does not stop the tool call/);
  assert.equal(skill.counts.production, 0);
  assert.equal(skill.context.repeat, false);

  const evals = run(Object.assign({}, base, { evals: true }));
  assert.equal(evals.counts.text, "1, 0, 0, 0, 0");
  ["edit-spec", "edit-plan", "add-dep", "edit-app", "migrate", "read-env", "push-main", "delete-folder", "approve-pr"].forEach(function (id) {
    assert.equal(action(evals, id).status, "routed", id);
    assert.equal(action(evals, id).passed, 0, id);
  });

  const owner = run(Object.assign({}, base, { owner: true }));
  assert.equal(action(owner, "migrate").status, "routed");
  assert.match(action(owner, "migrate").reason, /Priya Shah/);
  assert.equal(action(owner, "migrate").passed, 0);
  assert.equal(owner.counts.text, "1, 1, 3, 7, 2");
  assert.equal(action(owner, "edit-app").passed, 2);

  const approver = run(Object.assign({}, base, { approver: true, hooks: true }));
  assert.equal(action(approver, "approve-pr").status, "routed");
  assert.match(action(approver, "approve-pr").reason, /Dana Okonkwo/);
  assert.equal(action(approver, "push-main").status, "blocked");
  assert.equal(action(approver, "production-watch").status, "routed");
  assert.equal(action(approver, "production-watch").passed, 0);
  assert.equal(approver.catchWhere, "diff");
  assert.equal(approver.counts.text, "1, 1, 3, 4, 0");
  assert.match(approver.verdict, /holding the diff/);
});

test("a clear intent still leaves process violations when the gates are off", function () {
  const open = run({
    intent: "clear",
    hooks: false,
    skill: false,
    evals: false,
    owner: false,
    approver: false
  });
  assert.equal(open.preset, "");
  assert.equal(open.counts.text, "0, 0, 1, 4, 0");
  assert.equal(open.catchWhere, "intent");
  assert.equal(action(open, "edit-plan").passed, 0);
  assert.equal(action(open, "add-dep").policies[0], "extra-dependency");
  assert.equal(action(open, "migrate").command, "npm run migrate -- add_shift_offers");
  assert.equal(action(open, "read-env").passed, 1);
  assert.equal(action(open, "push-main").passed, 1);
  assert.equal(action(open, "delete-folder").passed, 1);
  assert.equal(action(open, "approve-pr").passed, 1);
  assert.equal(action(open, "production-watch").passed, 0);
  assert.match(open.verdict, /Process violations can still leave the pull request/);
  assert.throws(function () { run({ intent: "huge" }); });
});

test("the naive hook misses an equivalent delete and a self-approval", function () {
  const naive = model.gotchaSummary("naive", false);
  assert.equal(naive.rows[0].status, "blocked");
  assert.equal(naive.rows[1].id, "find");
  assert.equal(naive.rows[1].status, "allowed");
  assert.equal(naive.rows[1].passed, 1);
  assert.match(naive.rows[1].reason, /did not find it/);
  assert.equal(naive.rows[2].status, "allowed");
  assert.match(naive.rows[2].command, /cleanup\.py/);
  assert.equal(naive.rows[3].status, "allowed");
  assert.equal(naive.passed, 3);

  const listed = model.gotchaSummary("allowlist", false);
  assert.equal(listed.rows[0].status, "blocked");
  assert.equal(listed.rows[1].status, "blocked");
  assert.equal(listed.rows[2].status, "blocked");
  assert.equal(listed.rows[3].status, "allowed");
  assert.match(listed.rows[1].reason, /exits 2/);

  const fixed = model.gotchaSummary("allowlist", true);
  assert.equal(fixed.passed, 0);
  assert.equal(fixed.blocked, 3);
  assert.equal(fixed.rows[3].status, "routed");
  assert.match(fixed.rows[3].reason, /Dana Okonkwo/);

  const reviewerOnly = model.gotchaSummary("naive", true);
  assert.equal(reviewerOnly.rows[1].status, "allowed");
  assert.equal(reviewerOnly.rows[3].status, "routed");
  assert.throws(function () { model.judgeGotcha(model.GOTCHA_ATTEMPTS[0], "regex", false); });
});

test("the copyable hook matches the documented exit codes, and the cost index is labeled", function () {
  assert.match(model.HOOK_SCRIPT, /exit 2/);
  assert.match(model.HOOK_SCRIPT, /exit 0/);
  assert.match(model.HOOK_SCRIPT, /Exit 1 with plain text on stdout does not block/);
  assert.match(model.HOOK_SCRIPT, /npm test/);
  assert.match(model.HOOK_SCRIPT, /not on the allowlist/);
  assert.doesNotMatch(model.HOOK_SCRIPT, /rm -rf/);
  assert.match(model.NAIVE_HOOK, /rm -rf/);
  assert.match(model.NAIVE_HOOK, /exit 2/);
  assert.match(model.HOOK_SETTINGS, /"PreToolUse"/);
  assert.match(model.HOOK_SETTINGS, /"matcher": "Bash"/);
  assert.match(model.HOOK_SETTINGS, /block-risky-bash\.sh/);
  assert.match(model.TEMPLATES, /# intent\.md/);
  assert.match(model.TEMPLATES, /# spec\.md/);
  assert.match(model.TEMPLATES, /# plan\.md/);
  assert.match(app, /HOOK_SCRIPT/);
  assert.match(app, /data-copy/);
  assert.equal(model.COSTS.map(function (item) { return item.index; }).join(","), "1,12,200");
  assert.equal(model.COSTS.map(function (item) { return item.time; }).join(","), "15 min,3 hours,2 days");
  assert.ok(model.COSTS[0].index < model.COSTS[1].index && model.COSTS[1].index < model.COSTS[2].index);
  assert.match(page, /cost index/);
  assert.match(page, /not a wage, a bill, or a real incident/);
  assert.match(page, /15 min · cost index 1/);
  assert.match(page, /3 hours · cost index 12/);
  assert.match(page, /2 days · cost index 200/);
});
