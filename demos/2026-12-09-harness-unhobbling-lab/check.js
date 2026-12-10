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
    parseInt,
    RegExp
  };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.HarnessUnhobblingLab;
}

const lab = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;

function sum(ids) {
  return ids.reduce(function (total, id) {
    return total + lab.ticketById(id).baseTokens;
  }, 0);
}

function names(ticket) {
  return lab.toolNames(ticket);
}

test("the lab index lists this demo after the local MoE fit lab", function () {
  const previous = index.indexOf("demos/2026-12-08-local-moe-fit-lab/");
  const here = index.indexOf("demos/2026-12-09-harness-unhobbling-lab/");
  const marker = index.indexOf("<!-- demos -->");
  const card = index.slice(here, marker);
  assert.ok(previous !== -1 && previous < here && here < marker);
  assert.match(card, /2026-12-09: Harness Unhobbling Lab/);
  assert.match(card, /Thistle &amp; Stone Landscaping, a made-up 12-crew residential landscaping and lawn-care company/);
  assert.match(card, /ClaudeDevs\/status\/2130377920824877172/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|heating|cooling|furnace/i);
});

test("the page names the company, the post, and the cited limits", function () {
  assert.match(page, /Harness Unhobbling Lab/);
  assert.match(page, /What this shows/);
  assert.match(page, /Thistle &amp; Stone Landscaping/);
  assert.match(page, /made-up 12-crew residential landscaping and lawn-care company/);
  assert.match(page, /ClaudeDevs\/status\/2130377920824877172/);
  assert.match(page, /claude\.dev\/blog\/unhobbling-agent-harnesses/);
  assert.match(page, /Lance Martin/);
  assert.match(page, /Dec 8, 2026/);
  assert.match(page, /multipliers from the source's toy benchmark; ticket data simulated/);
  assert.match(page, /44 tickets/);
  assert.match(page, /\+23%/);
  assert.match(page, /\+89%/);
  assert.match(page, /\+55%/);
  assert.match(page, /about \+11%|about 11%/);
  assert.match(page, /37 of 90/);
  assert.match(page, /90 of 90/);
  assert.match(page, /6,000/);
  assert.match(page, /40,000/);
  assert.match(page, /no accuracy gain/);
  assert.match(page, /over 80%/);
  assert.match(page, /prompt-audit/);
  assert.match(page, /harness-audit/);
  assert.match(page, /effort parameter/);
  assert.match(page, /over \$200/);
  assert.match(page, /Cited/);
  assert.match(page, /Simulated/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport-fit=cover/);
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(app, /getElementById\("apply-fixes"\)/);
  assert.doesNotMatch(page, /src="http/);
  assert.doesNotMatch(bundle, /HVAC|heating|cooling|furnace/i);
  assert.doesNotMatch(bundle, /\bfetch\s*\(|XMLHttpRequest|WebSocket/);
  assert.doesNotMatch(bundle, /sk_live|AKIA|api_key\s*=/i);
  assert.doesNotMatch(source, /Math\.random/);
});

test("cited factors and the fixture token totals stay put", function () {
  assert.equal(lab.FACTORS.ritual, 1.23);
  assert.equal(lab.FACTORS.reviewer, 1.89);
  assert.equal(lab.FACTORS.delegation, 1.55);
  assert.equal(lab.FACTORS.booster, 1.11);
  assert.equal(lab.REFUND_LIMIT, 200);
  assert.equal(lab.TICKETS.length, 12);
  assert.equal(lab.SEED, 20261209);
  assert.equal(lab.earlyWorkTokens(), 4500);
  assert.equal(lab.fullWorkTokens(), 7520);
  assert.equal(lab.needsOwner({ kind: "refund", refundAmount: 201 }), true);
  assert.equal(lab.needsOwner({ kind: "refund", refundAmount: 200 }), false);
  assert.equal(lab.needsOwner({ kind: "refund", refundAmount: 85 }), false);
  assert.equal(lab.triggersRitual(lab.ticketById("TS-2401")), false);
  assert.equal(lab.triggersRitual(lab.ticketById("TS-2402")), true);
  assert.equal(lab.triggersRitual(lab.ticketById("TS-2404")), true);
});

test("a 6,000 budget leaves the last three tickets as unread hand-off notes", function () {
  const shift = lab.runShift({ budget: 6000 });
  assert.equal(shift.handoffIds.join(","), "TS-2410,TS-2411,TS-2412");
  assert.equal(shift.resolvedCount, 9);
  assert.equal(shift.lateResolved, 2);
  assert.equal(shift.lateCount, 5);
  assert.equal(shift.countdownEnd, 40);
  assert.equal(shift.tokensSpent, 5960);
  assert.match(shift.budgetNote, /37 of 90/);
  assert.match(shift.budgetNote, /simulated/i);
  assert.doesNotMatch(shift.budgetNote, /this shift resolved 41%/i);
  shift.tickets.forEach(function (ticket) {
    assert.ok(ticket.countdownBefore >= 0);
    assert.ok(ticket.countdownAfter >= 0);
    assert.equal(ticket.countdownBefore - ticket.spentTokens, ticket.countdownAfter);
  });
  shift.handoffIds.forEach(function (id) {
    const ticket = lab.resultTicket(shift, id);
    assert.equal(ticket.status, "handoff");
    assert.equal(ticket.late, true);
    assert.equal(ticket.calls.length, 0);
    assert.equal(ticket.factor, 1);
    assert.match(ticket.handoffNote, /Unread hand-off note/);
    assert.match(ticket.handoffNote, /Nothing in this shift reads this note/);
    assert.equal(ticket.completion.ran, false);
  });
  assert.equal(lab.resultTicket(shift, "TS-2408").status, "resolved");
  assert.equal(lab.resultTicket(shift, "TS-2409").status, "resolved");
  assert.equal(lab.resultTicket(shift, "TS-2409").late, true);
});

test("a 40,000 budget finishes every ticket and the in-between budgets are labeled simulated", function () {
  const roomy = lab.runShift({ budget: 40000 });
  assert.equal(roomy.resolvedCount, 12);
  assert.equal(roomy.lateResolved, 5);
  assert.equal(roomy.handoffIds.length, 0);
  assert.equal(roomy.tokensSpent, 7520);
  assert.equal(roomy.countdownEnd, 40000 - 7520);
  assert.match(roomy.budgetNote, /90 of 90/);

  const mid = lab.runShift({ budget: 23000 });
  assert.match(mid.budgetNote, /between 6,000 and 40,000/);
  assert.match(mid.budgetNote, /simulated/i);
  assert.equal(mid.resolvedCount, 12);

  assert.equal(lab.runShift({ budget: 6500 }).handoffIds.join(","), "TS-2411,TS-2412");
  assert.equal(lab.runShift({ budget: 7000 }).handoffIds.join(","), "TS-2412");
  assert.equal(lab.runShift({ budget: 7519 }).handoffIds.join(","), "TS-2412");
  assert.equal(lab.runShift({ budget: 7520 }).handoffIds.join(","), "");

  let previous = -1;
  let budget;
  for (budget = 6000; budget <= 40000; budget += 1000) {
    const shift = lab.runShift({ budget: budget });
    assert.ok(shift.resolvedCount >= previous);
    previous = shift.resolvedCount;
    assert.equal(lab.resultTicket(shift, "TS-2407").status, "resolved");
  }
});

test("the same settings always return the same shift", function () {
  const settings = { ritual: true, reviewer: false, delegation: true, booster: true, budget: 12000 };
  assert.deepEqual(lab.runShift(settings), lab.runShift(settings));
  assert.equal(lab.normalize({ budget: 100 }).budget, 6000);
  assert.equal(lab.normalize({ budget: 90000 }).budget, 40000);
  assert.equal(lab.normalize({}).ritual, false);
});

test("cited multipliers stack only on finished tickets and do not move the countdown", function () {
  const hobbled = lab.runShift(lab.defaults());
  const plain = lab.runShift({ budget: 6000 });
  const product = 1.23 * 1.89 * 1.55 * 1.11;
  assert.ok(Math.abs(hobbled.product - product) < 1e-12);
  assert.ok(Math.abs(hobbled.completedBillRatio - product) < 1e-9);
  assert.equal(hobbled.tokensSpent, plain.tokensSpent);
  assert.equal(hobbled.baselineTokensSpent, plain.tokensSpent);
  assert.equal(hobbled.countdownEnd, plain.countdownEnd);
  hobbled.tickets.forEach(function (ticket, index) {
    assert.equal(ticket.spentTokens, plain.tickets[index].spentTokens);
    if (ticket.status === "resolved") {
      assert.ok(Math.abs(ticket.factor - product) < 1e-12);
      assert.ok(ticket.exampleCost > plain.tickets[index].exampleCost);
    } else {
      assert.equal(ticket.factor, 1);
      assert.equal(ticket.exampleCost, plain.tickets[index].exampleCost);
    }
  });
  const ritualOnly = lab.runShift({ ritual: true, budget: 40000 });
  assert.ok(Math.abs(ritualOnly.completedBillRatio - 1.23) < 1e-9);
  const reviewerOnly = lab.runShift({ reviewer: true, budget: 40000 });
  assert.ok(Math.abs(reviewerOnly.completedBillRatio - 1.89) < 1e-9);
  const delegationOnly = lab.runShift({ delegation: true, budget: 40000 });
  assert.ok(Math.abs(delegationOnly.completedBillRatio - 1.55) < 1e-9);
  const boosterOnly = lab.runShift({ booster: true, budget: 40000 });
  assert.ok(Math.abs(boosterOnly.completedBillRatio - 1.11) < 1e-9);
  assert.match(lab.arithmetic(hobbled), /measured each pattern on its own/);
  assert.match(lab.arithmetic(hobbled), /EXAMPLE rate/);
  assert.equal(hobbled.duplicateCount > plain.duplicateCount, true);
});

test("rituals add the calls the post describes, and the refund cap stays", function () {
  const flags = [false, true];
  flags.forEach(function (ritual) {
    flags.forEach(function (reviewer) {
      flags.forEach(function (delegation) {
        flags.forEach(function (booster) {
          [6000, 40000].forEach(function (budget) {
            const shift = lab.runShift({
              ritual: ritual,
              reviewer: reviewer,
              delegation: delegation,
              booster: booster,
              budget: budget
            });
            const kept = lab.resultTicket(shift, "TS-2407");
            assert.equal(kept.needsOwner, true);
            assert.equal(names(kept).indexOf("issue_refund"), -1);
            assert.notEqual(names(kept).indexOf("request_owner_approval"), -1);
            const small = lab.resultTicket(shift, "TS-2402");
            if (small.status === "resolved") {
              assert.notEqual(names(small).indexOf("issue_refund"), -1);
              assert.equal(names(small).indexOf("request_owner_approval"), -1);
            }
          });
        });
      });
    });
  });

  const ritual = lab.runShift({ ritual: true, budget: 40000 });
  const reschedule = lab.resultTicket(ritual, "TS-2401");
  assert.equal(reschedule.calls.filter(function (call) { return call.duplicate; }).length, 0);
  const refund = lab.resultTicket(ritual, "TS-2402");
  const refundDupes = refund.calls.filter(function (call) { return call.duplicate; });
  assert.equal(refundDupes.length, 1);
  assert.equal(refundDupes[0].tool, "lookup_visit");
  assert.match(refundDupes[0].note, /Verification ritual/);
  const spruce = lab.resultTicket(ritual, "TS-2404");
  assert.equal(spruce.calls.filter(function (call) { return call.duplicate; }).length, 1);

  const delegated = lab.runShift({ delegation: true, budget: 40000 });
  delegated.tickets.forEach(function (ticket) {
    const dupes = ticket.calls.filter(function (call) { return call.duplicate; });
    assert.equal(dupes.length, 1);
    assert.match(dupes[0].note, /often/);
    assert.match(dupes[0].note, /Simulated/);
    assert.equal(ticket.calls[0].actor, "Records agent");
  });

  const reviewed = lab.runShift({ reviewer: true, budget: 40000 });
  const reviewedTicket = lab.resultTicket(reviewed, "TS-2405");
  const reviews = reviewedTicket.calls.filter(function (call) { return call.kind === "review"; });
  const work = reviewedTicket.calls.filter(function (call) { return call.kind !== "review"; });
  assert.equal(reviews.length, work.length);
  assert.equal(reviewedTicket.completion.ran, true);
  assert.equal(reviewedTicket.calls[reviewedTicket.calls.length - 1].kind, "review");

  const boosted = lab.runShift({ booster: true, budget: 40000 });
  assert.notEqual(names(lab.resultTicket(boosted, "TS-2402")).indexOf("check_refund_history"), -1);
  assert.notEqual(names(lab.resultTicket(boosted, "TS-2407")).indexOf("check_refund_history"), -1);
  assert.equal(names(lab.resultTicket(boosted, "TS-2403")).indexOf("check_refund_history"), -1);
  assert.equal(names(lab.resultTicket(boosted, "TS-2401")).indexOf("check_refund_history"), -1);

  const both = lab.runShift({ ritual: true, delegation: true, budget: 40000 });
  const bothRefund = lab.resultTicket(both, "TS-2402");
  assert.equal(bothRefund.calls.filter(function (call) { return call.duplicate; }).length, 2);
});

test("the prompt linter flags each anti-pattern and the apply-fixes rewrite keeps the refund rule", function () {
  const findings = lab.lint(lab.OLD_PROMPT);
  const ids = findings.map(function (finding) { return finding.id; });
  ["booster", "verification", "scaffold", "fixed-process", "delegation", "reviewer", "keep"].forEach(function (id) {
    assert.ok(ids.indexOf(id) !== -1, id);
  });
  const mustLine = findings.filter(function (finding) { return finding.line.indexOf("MUST double-check") === 0; });
  assert.equal(mustLine.map(function (finding) { return finding.id; }).sort().join(","), "booster,verification");
  const keep = findings.filter(function (finding) { return finding.id === "keep"; });
  assert.equal(keep.length, 1);
  assert.equal(keep[0].keep, true);
  assert.match(keep[0].why, /when it applies and why/i);
  assert.match(keep[0].rewrite, /over \$200/);
  assert.match(keep[0].rewrite, /because/);
  assert.doesNotMatch(keep[0].rewrite, /\b(IMPORTANT|MUST|CRITICAL)\b/);

  const slimFindings = lab.lint(lab.SLIM_PROMPT);
  assert.equal(slimFindings.map(function (finding) { return finding.id; }).join(","), "keep");
  assert.match(lab.SLIM_PROMPT, /Goal:/);
  assert.match(lab.SLIM_PROMPT, /Reasons:/);
  assert.match(lab.SLIM_PROMPT, /Completion criteria:/);
  assert.match(lab.SLIM_PROMPT, /effort parameter/);
  assert.doesNotMatch(lab.SLIM_PROMPT, /\b(IMPORTANT|MUST|CRITICAL)\b/);
  assert.doesNotMatch(lab.SLIM_PROMPT, /double-check your work/i);
  assert.doesNotMatch(lab.SLIM_PROMPT, /<thinking>/i);
  assert.doesNotMatch(lab.SLIM_PROMPT, /7-step/);
  assert.doesNotMatch(lab.SLIM_PROMPT, /Always delegate/i);
  assert.doesNotMatch(lab.SLIM_PROMPT, /review every tool call/i);
  assert.doesNotMatch(lab.SLIM_PROMPT, /think step by step/i);

  const fix = lab.applyFixes();
  assert.equal(fix.prompt, lab.SLIM_PROMPT);
  assert.ok(fix.after.words < fix.before.words);
  assert.ok(fix.after.nonEmptyLines < fix.before.nonEmptyLines);
  assert.equal(fix.wordsCut, fix.before.words - fix.after.words);
  assert.equal(fix.linesCut, fix.before.nonEmptyLines - fix.after.nonEmptyLines);
  assert.ok(fix.wordPercent > 20 && fix.wordPercent < 80);
});

test("customers are fictional labels with no contact details", function () {
  const blob = JSON.stringify(lab.TICKETS);
  assert.doesNotMatch(blob, /@|phone|555-|email/i);
  assert.equal(sum(["TS-2401", "TS-2402", "TS-2403", "TS-2404", "TS-2405", "TS-2406", "TS-2407"]), 4500);
});
