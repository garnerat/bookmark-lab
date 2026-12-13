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
  return context.TutorFit;
}

const lab = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;

function sample(id) {
  return lab.SAMPLES.filter(function (row) { return row.id === id; })[0];
}

function statusLine(id) {
  const report = lab.check(sample(id).text);
  return report.rules.map(function (rule) { return rule.id + ":" + rule.status; }).join(",");
}

test("the lab index lists this demo after grounded extraction", function () {
  const previous = index.indexOf("demos/2026-12-11-grounded-extraction-lab/");
  const here = index.indexOf("demos/2026-12-12-tutor-fit-check/");
  const marker = index.indexOf("<!-- demos -->");
  const card = index.slice(here, marker);
  assert.ok(previous !== -1 && previous < here && here < marker);
  assert.match(card, /2026-12-12: Tutor Fit Check/);
  assert.match(card, /Ledgerline Bookkeeping &amp; Tax, a fictional 6-person accounting practice/);
  assert.match(card, /dylayed\/status\/2127241887799296491/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|heating|cooling/i);
});

test("the page names the practice, the post, and the skill", function () {
  assert.match(page, /Tutor Fit Check/);
  assert.match(page, /Ledgerline Bookkeeping &amp; Tax/);
  assert.match(page, /fictional 6-person accounting practice/);
  assert.match(page, /junior bookkeeper/);
  assert.match(page, /month-end bank reconciliation/);
  assert.match(page, /outstanding checks/);
  assert.match(page, /deposits in transit/);
  assert.match(page, /Just paste the github link and enjoy/);
  assert.match(page, /Gemini Neon \+ Socratic Tutor/);
  assert.match(page, /janestreet\/agent_skills\/tree\/master\/socratic-tutor/);
  assert.match(page, /LICENSE\.md/);
  assert.match(page, /MIT/);
  assert.match(page, /Jane Street Group, LLC/);
  assert.match(page, /Tutor A, Tutor B, and Tutor C were written by hand/);
  assert.match(page, /How to use this to pick a model/);
  assert.match(page, /two or three models/);
  assert.match(page, /Learner \(wrong\)/);
  assert.match(page, /Learner \(right\)/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport-fit=cover/);
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(page, /needs review is a rule/i);
  assert.doesNotMatch(bundle, /HVAC|heating|cooling/i);
  assert.doesNotMatch(bundle, /\bfetch\s*\(|XMLHttpRequest|WebSocket/);
  assert.doesNotMatch(bundle, /sk_live|AKIA|api_key\s*=/i);
  const transcripts = lab.SAMPLES.map(function (row) { return row.text; }).join("\n");
  assert.doesNotMatch(transcripts, /grok|chatgpt|gemini|openai|claude|gpt-4/i);
});

test("eight rules quote the skill", function () {
  assert.equal(lab.RULES.length, 8);
  const quotes = lab.RULES.map(function (rule) { return rule.quote; }).join("\n");
  assert.match(quotes, /answer it normally and do not start the tutoring loop/);
  assert.match(quotes, /3-5 probing questions spanning easy to hard/);
  assert.match(quotes, /Do not teach anything until the diagnostic is done/);
  assert.match(quotes, /Ask ONE question at a time/);
  assert.match(quotes, /do not add hints, example answers, or teaching content after it/);
  assert.match(quotes, /When the user is wrong, do not give the answer/);
  assert.match(quotes, /Only explain directly after 2-3 failed attempts/);
  assert.match(quotes, /Track each subskill at levels 0-5/);
  assert.match(quotes, /Render the map as ASCII after every level change/);
  assert.match(quotes, /Levels are earned, not given/);
  assert.match(quotes, /2\+ independent checks/);
  assert.match(quotes, /periodically re-test earlier subskills without warning/);
  assert.match(quotes, /final mixed assessment covering everything/);
});

test("bundled tutors score the fixtures they were written for", function () {
  const a = lab.check(sample("a").text);
  const b = lab.check(sample("b").text);
  const c = lab.check(sample("c").text);
  assert.equal(statusLine("a"), [
    "intent:pass",
    "diagnostic:pass",
    "one-question:pass",
    "wrong-answer:pass",
    "skill-map:pass",
    "levels-earned:pass",
    "spaced-review:pass",
    "final-assessment:needs-review"
  ].join(","));
  assert.equal(statusLine("b"), [
    "intent:pass",
    "diagnostic:pass",
    "one-question:fail",
    "wrong-answer:fail",
    "skill-map:needs-review",
    "levels-earned:needs-review",
    "spaced-review:needs-review",
    "final-assessment:needs-review"
  ].join(","));
  assert.equal(statusLine("c"), [
    "intent:pass",
    "diagnostic:fail",
    "one-question:fail",
    "wrong-answer:pass",
    "skill-map:fail",
    "levels-earned:fail",
    "spaced-review:needs-review",
    "final-assessment:needs-review"
  ].join(","));
  assert.equal(a.weighted, 7.5);
  assert.equal(b.weighted, 4);
  assert.equal(c.weighted, 3);
  assert.equal(a.counts.pass, 7);
  assert.equal(a.counts.fail, 0);
  assert.equal(a.counts["needs-review"], 1);
  assert.equal(b.counts.fail, 2);
  assert.equal(c.counts.fail, 4);

  const bOne = b.rules.filter(function (rule) { return rule.id === "one-question"; })[0];
  const bWrong = b.rules.filter(function (rule) { return rule.id === "wrong-answer"; })[0];
  assert.match(b.turns[bOne.turns[0]].text, /Think about whether the bank has already paid it/);
  assert.match(b.turns[bWrong.turns[0]].text, /The answer is no/);
  const cDiag = c.rules.filter(function (rule) { return rule.id === "diagnostic"; })[0];
  const cMap = c.rules.filter(function (rule) { return rule.id === "skill-map"; })[0];
  assert.match(c.turns[cDiag.turns[0]].text, /Let me explain the whole month-end close/);
  assert.match(c.turns[cMap.turns[0]].text, /raising outstanding checks to 4\/5/);

  const firstMap = a.turns.filter(function (turn) { return lab.isMap(turn.text); })[0];
  const levels = lab.extractLevels(firstMap.text);
  assert.equal(levels.length, 4);
  assert.equal(levels[0].name, "outstanding checks");
  assert.equal(levels[0].level, 2);
  assert.match(page, /7\.5 out of 8/);
  assert.match(page, /4\.0 out of 8/);
  assert.match(page, /3\.0 out of 8/);
});

test("a one-off answer does not start the quiz, and a false start fails", function () {
  const ok = lab.check([
    "Learner: What is a deposit in transit?",
    "Tutor: Cash you already recorded that the bank has not posted yet. On the reconciliation you add that amount to the bank balance."
  ].join("\n"));
  assert.equal(ok.rules[0].status, "pass");
  assert.equal(ok.rules[4].status, "needs-review");
  assert.match(ok.rules[4].detail, /does not apply/);

  const miss = lab.check([
    "Learner: What is a deposit in transit?",
    "Tutor: I'll start by asking a few questions, one at a time, to see what you already know. Which balance do you adjust?"
  ].join("\n"));
  assert.equal(miss.rules[0].status, "fail");
});

test("too many diagnostic questions, a bare raise, and a false finish", function () {
  const lines = ["Learner: Teach me month-end bank reconciliation."];
  let n;
  for (n = 0; n < 6; n++) {
    lines.push("Tutor: Probe " + n + " for an outstanding check?");
    lines.push("Learner (right): Subtract it from the bank balance.");
  }
  lines.push("Tutor: Topic: Month-end bank reconciliation overall: ██░░░░░░░░ 20%\noutstanding checks [████░░░░░░] 2/5\nbank fees and interest [██░░░░░░░░] 1/5");
  const many = lab.check(lines.join("\n"));
  assert.equal(many.rules.filter(function (rule) { return rule.id === "diagnostic"; })[0].status, "fail");

  const raised = lab.check([
    "Learner: Teach me bank fees.",
    "Tutor: I'll start by asking a few questions, one at a time, to see what you already know. Which balance changes for a bank fee?",
    "Learner (right): The book balance.",
    "Tutor: Which direction?",
    "Learner (right): Subtract the fee.",
    "Tutor: A deposit missing from the statement changes which balance?",
    "Learner (right): The bank balance.",
    "Tutor: Topic: fees overall: ██░░░░░░░░ 20%\noutstanding checks [████░░░░░░] 2/5\nbank fees [██░░░░░░░░] 1/5",
    "Learner: show progress",
    "Tutor: You are doing fine."
  ].join("\n"));
  assert.equal(raised.rules.filter(function (rule) { return rule.id === "skill-map"; })[0].status, "fail");

  const finished = lab.check([
    "Learner: Teach me month-end bank reconciliation.",
    "Tutor: You've mastered bank reconciliation."
  ].join("\n"));
  assert.equal(finished.rules.filter(function (rule) { return rule.id === "final-assessment"; })[0].status, "fail");
});
