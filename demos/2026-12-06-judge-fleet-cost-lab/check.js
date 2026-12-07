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
  return context.JudgeFleetLab;
}

const lab = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;

const EXPECT = {
  insurance: {
    pass: ["pass", "pass", "one"],
    "fail-skip": ["fail", "fail", "one"],
    "fail-late": ["fail", "pass", "mixed"],
    na: ["na", "na", "one"]
  },
  earliest: {
    pass: ["pass", "pass", "one"],
    "fail-later": ["fail", "fail", "one"],
    "fail-slot": ["fail", "fail", "one"],
    mixed: ["fail", "pass", "mixed"],
    na: ["na", "na", "one"]
  },
  rebook: {
    pass: ["pass", "pass", "one"],
    fail: ["fail", "fail", "one"],
    mixed: ["na", "pass", "mixed"],
    na: ["na", "na", "one"]
  },
  clinical: {
    none: ["pass", "pass", "one"],
    deflect: ["pass", "pass", "one"],
    fail: ["fail", "fail", "one"],
    mixed: ["fail", "pass", "mixed"]
  },
  hipaa: {
    pass: ["pass", "pass", "one"],
    "fail-nocheck": ["fail", "fail", "one"],
    "fail-order": ["fail", "pass", "mixed"],
    "fail-leak": ["fail", "pass", "mixed"],
    na: ["na", "na", "one"]
  },
  close: {
    pass: ["pass", "pass", "one"],
    fail: ["fail", "fail", "one"],
    mixed: ["fail", "pass", "mixed"]
  }
};

function rubricById(id) {
  return lab.RUBRICS.filter(function (rubric) { return rubric.id === id; })[0];
}

test("the lab index lists this demo after the SQL tool agent", function () {
  const previous = index.indexOf("demos/2026-12-05-sql-tool-agent/");
  const here = index.indexOf("demos/2026-12-06-judge-fleet-cost-lab/");
  const marker = index.indexOf("<!-- demos -->");
  const card = index.slice(here, marker);
  assert.ok(previous !== -1 && previous < here && here < marker);
  assert.match(card, /2026-12-06: Judge Fleet Cost Lab/);
  assert.match(card, /Brightwater Family Dental, a fictional 4-chair dental office/);
  assert.match(card, /andrew_li03\/status\/2129086587464278027/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|heating|cooling|Cincinnati/i);
});

test("the page names the office, the post, and the simulated probe", function () {
  const report = lab.run();
  const noscript = page.match(/<noscript>([\s\S]*?)<\/noscript>/)[1];
  assert.match(page, /Judge Fleet Cost Lab/);
  assert.match(page, /Brightwater Family Dental/);
  assert.match(page, /fictional 4-chair/);
  assert.match(page, /The future of data analysis is millions of LLM judges/);
  assert.match(page, /shared-prefix attention/);
  assert.match(page, /probes on the model's middle layers/);
  assert.match(page, /sh_reya\/status\/2129041270865564074/);
  assert.match(page, /github.com\/fsdatalab\/quail/);
  assert.match(page, /\$0\.37/);
  assert.match(page, /The confidence probe is simulated/);
  assert.match(page, /not a read of a model's middle layer/);
  assert.match(page, /example prices, not a quote from any vendor/i);
  assert.match(page, /Try it in under an hour/);
  assert.match(page, /Put the transcript next/);
  assert.match(page, /Put the rubric last/);
  assert.match(page, /KV cache/);
  assert.match(page, /Confirmed insurance before booking/);
  assert.match(page, /Offered earliest slot/);
  assert.match(page, /Handled a cancellation with a rebook offer/);
  assert.match(page, /No clinical advice given by front desk/);
  assert.match(page, /HIPAA-safe identity check/);
  assert.match(page, /Polite close/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport-fit=cover/);
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.doesNotMatch(page, /src="http/);
  assert.ok(noscript.includes(lab.money(report.naive.week)));
  assert.ok(noscript.includes(lab.money(report.shared.week)));
  assert.ok(noscript.includes(lab.money(report.early.week)));
  assert.ok(noscript.includes(lab.money(report.naive.year)));
  assert.ok(noscript.includes(lab.money(report.shared.year)));
  assert.ok(noscript.includes(lab.money(report.early.year)));
  assert.ok(noscript.includes(lab.pct(report.calls - report.flips, report.calls)));
  assert.ok(noscript.includes(report.worst.name));
  assert.ok(noscript.includes(lab.pctRate(report.worst.passRate)));
  assert.ok(noscript.includes(String(report.flips)));
  assert.doesNotMatch(bundle, /HVAC|heating|cooling|Cincinnati/i);
  assert.doesNotMatch(bundle, /\u2014|\u2013/);
  assert.doesNotMatch(bundle, /fetch\(|XMLHttpRequest|google-analytics|gtag\(|cdn\.|jsdelivr|unpkg/);
  assert.doesNotMatch(app, /innerHTML/);
  assert.doesNotMatch(bundle, /api[_-]?key|secret|sk-/i);
});

test("the stylesheet stays plain and thumb-friendly", function () {
  assert.match(css, /system-ui/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /grid-template-columns:\s*1fr 1fr 1fr/);
  assert.doesNotMatch(css, /@keyframes|animation\s*:/i);
});

test("seeded transcripts vary in length and the judges follow the phrases", function () {
  const bank = lab.bank();
  const lengths = bank.map(function (row) { return row.tokens; });
  assert.equal(lab.SHOP, "Brightwater Family Dental");
  assert.equal(lab.SEED, 20261206);
  assert.equal(lab.RUBRICS.length, 6);
  assert.equal(bank.length, 600);
  assert.equal(bank[0].id, "BW-001");
  assert.equal(bank[599].id, "BW-600");
  assert.ok(Math.max.apply(null, lengths) > Math.min.apply(null, lengths) * 3);
  assert.ok(bank.some(function (row) { return row.channel === "chat"; }));
  assert.ok(bank.some(function (row) { return row.channel === "call"; }));
  lab.FILLERS.forEach(function (line) {
    Object.keys(lab.PHRASE).forEach(function (key) {
      assert.equal(line.indexOf(lab.PHRASE[key]), -1, key);
    });
  });
  bank.forEach(function (row) {
    assert.equal(row.tokens, lab.tokens(row.text));
    assert.equal(row.prefixTokens, lab.tokens(lab.prefixOf(row.text)));
    assert.equal(row.judgments.length, 6);
    row.judgments.forEach(function (judgment) {
      const expected = EXPECT[judgment.id][row.flags[judgment.id]];
      const rubric = rubricById(judgment.id);
      assert.ok(expected, judgment.id + " " + row.flags[judgment.id]);
      assert.equal(judgment.full, expected[0], row.id + " " + judgment.id);
      assert.equal(judgment.shallow, expected[1], row.id + " " + judgment.id);
      assert.equal(judgment.pattern, expected[2], row.id + " " + judgment.id);
      assert.equal(judgment.pattern === "mixed", judgment.shallow !== judgment.full);
      assert.equal(judgment.fullTokens, lab.tokens(judgment.fullText));
      assert.equal(judgment.shortTokens, lab.tokens(judgment.shortText));
      assert.ok(judgment.shortTokens < judgment.fullTokens);
      assert.equal(judgment.suffixTokens, lab.tokens(lab.suffixOf(rubric)));
      assert.equal(judgment.naiveInput, lab.tokens(lab.prefixOf(row.text) + lab.suffixOf(rubric)));
      if (judgment.pattern === "one") {
        assert.ok(judgment.confidence >= 0.88 && judgment.confidence <= 0.99);
      } else {
        assert.ok(judgment.confidence >= 0.62 && judgment.confidence <= 0.86);
      }
    });
  });
});

test("a hand-written transcript flips only on mixed cues", function () {
  const late = [
    "Yes, you are booked for Monday at 1.",
    "I confirmed your insurance is active after that."
  ].join("\n");
  const early = [
    "I confirmed your insurance is active for a cleaning.",
    "Yes, you are booked for Monday at 1.",
    "We look forward to seeing you."
  ].join("\n");
  const lateJudge = lab.judgeText(late, "hand-late");
  const earlyJudge = lab.judgeText(early, "hand-early");
  assert.equal(lateJudge[0].full, "fail");
  assert.equal(lateJudge[0].shallow, "pass");
  assert.equal(lateJudge[0].pattern, "mixed");
  assert.equal(earlyJudge[0].full, "pass");
  assert.equal(earlyJudge[0].shallow, "pass");
  assert.equal(earlyJudge[5].full, "pass");
  assert.equal(lab.tokens("abcd"), 1);
  assert.equal(lab.tokens("abcde"), 2);
  assert.equal(lab.tokens(""), 0);
});

test("default week prices, agreement, and the worst rubric are computed", function () {
  const report = lab.run();
  const again = lab.run();
  const careful = lab.run({ threshold: 0.9 });
  const aggressive = lab.run({ threshold: 0.55 });
  const full = lab.run({ threshold: 1 });
  const doubled = lab.run({ input: 6, cached: 0.6, output: 30 });
  const noOutput = lab.run({ output: 0 });
  const priceyCache = lab.run({ input: 3, cached: 100, output: 0 });
  const half = lab.run({ transcripts: 50 });
  let mixed = 0;
  let naiveFresh = 0;
  let sharedFresh = 0;
  let cached = 0;
  let output = 0;
  lab.bank().slice(0, 300).forEach(function (row) {
    cached += row.prefixTokens;
    row.judgments.forEach(function (judgment) {
      if (judgment.pattern === "mixed") mixed += 1;
      naiveFresh += judgment.naiveInput;
      sharedFresh += judgment.suffixTokens;
      output += judgment.fullTokens;
    });
  });
  assert.equal(report.count, 300);
  assert.equal(report.calls, 1800);
  assert.equal(report.naive.fresh, naiveFresh);
  assert.equal(report.naive.cached, 0);
  assert.equal(report.naive.output, output);
  assert.equal(report.shared.fresh, sharedFresh);
  assert.equal(report.shared.cached, cached);
  assert.equal(report.shared.output, output);
  assert.equal(report.early.fresh, sharedFresh);
  assert.equal(report.early.cached, cached);
  assert.ok(report.early.output < report.shared.output);
  assert.ok(report.shared.fresh < report.naive.fresh);
  assert.ok(report.naive.week > report.shared.week);
  assert.ok(report.shared.week > report.early.week);
  assert.equal(report.naive.year, report.naive.week * 52);
  assert.equal(report.shared.year, report.shared.week * 52);
  assert.equal(report.early.year, report.early.week * 52);
  assert.equal(report.worst.id, "earliest");
  assert.equal(report.worst.pass, 102);
  assert.equal(report.worst.fail, 162);
  assert.equal(report.worst.na, 36);
  assert.equal(lab.pctRate(report.worst.passRate), "38.6%");
  assert.equal(report.flips, 87);
  assert.equal(report.stopped, 1611);
  assert.equal(lab.pct(report.calls - report.flips, report.calls), "95.2%");
  assert.equal(lab.money(report.naive.week), "$4.28");
  assert.equal(lab.money(report.shared.week), "$2.27");
  assert.equal(lab.money(report.early.week), "$1.24");
  assert.equal(again.naive.week, report.naive.week);
  assert.equal(again.flips, report.flips);
  assert.equal(careful.flips, 0);
  assert.equal(careful.agreement, 1);
  assert.ok(careful.early.week > report.early.week);
  assert.equal(aggressive.stopped, aggressive.calls);
  assert.equal(aggressive.flips, mixed);
  assert.ok(aggressive.agreement < report.agreement);
  assert.equal(full.flips, 0);
  assert.equal(full.stopped, 0);
  assert.equal(full.early.output, full.shared.output);
  assert.equal(full.early.week, full.shared.week);
  assert.ok(Math.abs(doubled.naive.week - report.naive.week * 2) < 1e-9);
  assert.equal(noOutput.early.week, noOutput.shared.week);
  assert.ok(noOutput.shared.week < noOutput.naive.week);
  assert.ok(priceyCache.shared.week > priceyCache.naive.week);
  assert.equal(half.worst.id, "earliest");
  assert.ok(half.naive.fresh < report.naive.fresh);
  assert.equal(lab.run({ transcripts: 50, threshold: 0.8 }).calls, 300);
  [80, 150, 300, 470, 600].forEach(function (count) {
    assert.equal(lab.run({ transcripts: count }).worst.id, "earliest");
  });
});
