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
    Array
  };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.SpecLab;
}

const lab = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;
const letter = lab.textById("letter");
const email = lab.textById("email");

function htmlText(value) {
  return value.replace(/&/g, "&amp;");
}

test("the lab index lists this demo at the top", function () {
  const list = index.indexOf('<ul id="demos">');
  const here = index.indexOf("demos/2026-12-14-speculative-decoding-lab/");
  const older = index.indexOf("demos/2026-10-19-paper-shaders/");
  const previous = index.indexOf("demos/2026-12-13-tree-vs-chunk-retrieval/");
  const card = index.slice(here, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < older && here < previous);
  assert.match(card, /2026-12-14: Speculative Decoding Lab/);
  assert.match(card, /Harbor &amp; Vine Law Group, a fictional 5-attorney estate-planning and small-business law firm/);
  assert.match(card, /bebuu_ai\/status\/2132377554426138797/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|heating|cooling/i);
});

test("the page names the firm, the post, and oMLX", function () {
  assert.match(page, /Speculative Decoding Lab/);
  assert.match(page, /Harbor &amp; Vine Law Group/);
  assert.match(page, /fictional 5-attorney estate-planning and small-business law firm/);
  assert.match(page, /bebuu_ai\/status\/2132377554426138797/);
  assert.match(page, /426 tok\/s on Qwen4-35B-A3B/);
  assert.match(page, /2\.22/);
  assert.match(page, /0\.42 ms/);
  assert.match(page, /2\.20/);
  assert.match(page, /0\.43 ms/);
  assert.match(page, /2\.54/);
  assert.match(page, /0\.53 ms/);
  assert.match(page, /381\.2/);
  assert.match(page, /426\.3 tok\/s/);
  assert.match(page, /11\.8%/);
  assert.match(page, /did not measure/);
  assert.match(page, /does not try to reproduce 426\.3/);
  assert.match(page, /simulation/);
  assert.match(page, /github\.com\/jundot\/omlx\/pull\/6203/);
  assert.match(page, /no new Metal kernels/);
  assert.match(page, /vectorized MLX pass/);
  assert.match(page, /github\.com\/jundot\/omlx\/blob\/main\/README\.md/);
  assert.match(page, /how to enable speculative decoding/);
  assert.match(page, /does not list command flags/);
  assert.match(page, /What speculative decoding does/);
  assert.match(page, /same words the big model would have written alone/);
  assert.match(page, /\(1 &minus; a\^\(k\+1\)\) \/ \(1 &minus; a\)/);
  assert.match(page, /k &times; draft time \+ target pass time \+ verify overhead/);
  assert.match(page, /Engagement letter and will clause/);
  assert.match(page, /Client call notes/);
  assert.match(page, /Try it on your Mac/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport-fit=cover/);
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(css, /min-height:\s*48px/);
  assert.ok(page.indexOf(htmlText(letter.source)) !== -1);
  assert.ok(page.indexOf(email.source) !== -1);
  assert.ok(page.indexOf(lab.lesson(lab.DEFAULT_K, lab.DEFAULT_DRAFT_RATIO, letter.acceptance, email.acceptance).sentence) !== -1);
  assert.doesNotMatch(page + app + source, /--[a-z]/);
  assert.doesNotMatch(bundle, /HVAC|heating|cooling/i);
  assert.doesNotMatch(bundle, /\bfetch\s*\(|XMLHttpRequest|WebSocket|gtag|google-analytics/);
  assert.doesNotMatch(bundle, /sk_live|AKIA|api_key\s*=/i);
});

test("the expected-token formula and the simulated clock", function () {
  assert.equal(lab.expectedAccepted(1, 5), 6);
  assert.equal(lab.expectedAccepted(0, 5), 1);
  assert.equal(lab.expectedAccepted(0.5, 1), 1.5);
  const a = 0.85;
  const k = 5;
  assert.ok(Math.abs(lab.expectedAccepted(a, k) - (1 - Math.pow(a, k + 1)) / (1 - a)) < 1e-12);
  const slow = lab.speedReport(a, k, 0.08, 2.2);
  assert.equal(slow.targetMs, 8);
  assert.ok(Math.abs(slow.cycleMs - (k * slow.draftMs + slow.targetMs + 2.2)) < 1e-9);
  assert.ok(Math.abs(slow.tokPerSec - slow.expected * 1000 / slow.cycleMs) < 1e-9);
  assert.equal(slow.baselineTokPerSec, 125);
  assert.ok(slow.tokPerSec > slow.baselineTokPerSec);
  const emailSlow = lab.speedReport(0.4, k, 0.08, 2.2);
  const emailFast = lab.speedReport(0.4, k, 0.08, 0.4);
  const letterFast = lab.speedReport(a, k, 0.08, 0.4);
  assert.ok(emailSlow.tokPerSec < emailSlow.baselineTokPerSec);
  assert.ok(emailFast.tokPerSec > emailFast.baselineTokPerSec);
  assert.ok(letterFast.tokPerSec > slow.tokPerSec);
  assert.ok(slow.tokPerSec > emailSlow.tokPerSec);
  assert.notEqual(Math.round(slow.tokPerSec * 10) / 10, 426.3);
  assert.notEqual(Math.round(emailSlow.tokPerSec * 10) / 10, 381.2);
  assert.equal(lab.DEFAULT_K, 5);
  assert.equal(lab.DEFAULT_DRAFT_RATIO, 0.08);
  assert.equal(lab.DEFAULT_VERIFY_MS, 2.2);
  assert.equal(lab.POST_VERIFY_SLOW_MS, 2.2);
  assert.equal(lab.POST_VERIFY_FAST_MS, 0.4);
  assert.match(page, /value="5"|k = 5/);
  assert.match(page, /id="draft"[^>]*value="8"/);
  assert.match(page, /id="verify"[^>]*value="2\.2"/);
  assert.match(page, /id="letter-a"[^>]*value="85"/);
  assert.match(page, /id="email-a"[^>]*value="40"/);
});

test("a run keeps the big model's text and colors the draft", function () {
  [1, 5, 8].forEach(function (k) {
    [0, 0.4, 0.85, 1].forEach(function (rate) {
      [letter, email].forEach(function (text) {
        const run = lab.simulate(text, k, rate);
        assert.equal(lab.committedText(run), text.source);
        let pos = 0;
        run.cycles.forEach(function (cycle) {
          assert.ok(cycle.proposals.length >= 1 && cycle.proposals.length <= k);
          cycle.proposals.forEach(function (proposal, index) {
            const truth = text.tokens[pos + index];
            if (proposal.outcome === "accepted") assert.equal(proposal.text, truth);
            if (proposal.outcome === "rejected" || proposal.outcome === "discarded") {
              assert.notEqual(proposal.text, truth);
            }
          });
          if (rate === 1) assert.equal(cycle.rejectAt, -1);
          if (rate === 0) {
            assert.equal(cycle.rejectAt, 0);
            assert.equal(cycle.kept.length, 1);
            assert.equal(cycle.kept[0].source, "target");
          }
          const kept = cycle.kept.map(function (token) { return token.text; }).join(" ");
          assert.equal(kept, text.tokens.slice(pos, pos + cycle.kept.length).join(" "));
          pos += cycle.kept.length;
        });
        assert.equal(pos, text.tokens.length);
        const frames = lab.playback(run);
        assert.equal(frames[frames.length - 1].phase, "done");
        assert.equal(frames[frames.length - 1].document.join(" "), text.source);
        frames.forEach(function (frame) {
          const doc = frame.document.join(" ");
          if (doc) assert.equal(text.source.indexOf(doc), 0);
        });
      });
    });
  });
  const letterRun = lab.simulate(letter, 5, 0.85);
  const emailRun = lab.simulate(email, 5, 0.4);
  const letterTally = lab.tallyThrough(letterRun.cycles, letterRun.cycles.length);
  const emailTally = lab.tallyThrough(emailRun.cycles, emailRun.cycles.length);
  assert.ok(letterTally.acceptance > emailTally.acceptance);
  assert.ok(letterTally.tokensPerPass > emailTally.tokensPerPass);
  assert.ok(letterRun.cycles.some(function (cycle) { return cycle.rejectAt === -1; }));
  assert.ok(emailRun.cycles.some(function (cycle) { return cycle.rejectAt >= 0; }));
});
