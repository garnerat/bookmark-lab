// Speculative Decoding Lab
// Harbor & Vine Law Group is a fictional 5-attorney estate-planning
// and small-business law firm. The letters, the call notes, and the
// acceptance rates were written for this page. Speed numbers from
// speedReport are a simulation, not measurements.
//
// Expected tokens per cycle, including the corrected or bonus token:
//   (1 - a^(k+1)) / (1 - a)     and k+1 when a is 1.
// Simulated tok/s:
//   expected tokens / (k * draft time + target pass + verify overhead)
(function () {
  "use strict";

  var TARGET_PASS_MS = 8;
  var DEFAULT_K = 5;
  var DEFAULT_DRAFT_RATIO = 0.08;
  var DEFAULT_VERIFY_MS = 2.2;
  var POST_VERIFY_SLOW_MS = 2.2;
  var POST_VERIFY_FAST_MS = 0.4;
  var K_MIN = 1;
  var K_MAX = 8;

  var WRONG = [
    "shall", "may", "promptly", "heirs", "trustee", "unless", "dated",
    "firm", "client", "estate", "witness", "notarized", "revocable",
    "residue", "guardian", "whereas", "herein", "provided"
  ];

  function words(source) {
    return source.replace(/\s+/g, " ").trim().split(" ");
  }

  var LETTER = "Harbor & Vine Law Group will represent you in this estate planning matter. We will prepare a will and a revocable living trust. Our flat fee is four thousand dollars for two drafts and one signing meeting. I give the rest of my estate to the trustee of the Harbor Family Trust. If that trust does not exist when I die, I give the rest to my named heirs in equal shares.";
  var EMAIL = "Mara Ellison called about her uncle's bakery on Peel Street, not the March will. She wants the building to go to her cousin Nia only if Nia keeps the Saturday bread class. The uncle may have sold a boat in August. Mara asked if a napkin note could be a will. Phone her Thursday after three, and do not write to Nia yet.";

  var TEXTS = [
    {
      id: "letter",
      title: "Engagement letter and will clause",
      acceptance: 0.85,
      why: "Templated. Engagement letters and will clauses repeat, so the simulation starts with a high chance the draft guesses the next word.",
      source: words(LETTER).join(" "),
      tokens: words(LETTER)
    },
    {
      id: "email",
      title: "Client call notes",
      acceptance: 0.4,
      why: "Free-form. A client call does not follow the form, so the simulation starts with a lower chance and more guesses miss.",
      source: words(EMAIL).join(" "),
      tokens: words(EMAIL)
    }
  ];

  function clamp01(value) {
    var n = Number(value);
    if (n < 0) return 0;
    if (n > 1) return 1;
    return n;
  }

  function clampK(value) {
    var n = Math.round(Number(value));
    if (n < K_MIN) return K_MIN;
    if (n > K_MAX) return K_MAX;
    return n;
  }

  function textById(id) {
    var i;
    for (i = 0; i < TEXTS.length; i++) {
      if (TEXTS[i].id === id) return TEXTS[i];
    }
    return null;
  }

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function seedFor(id, k, acceptance) {
    var s = id + ":" + k + ":" + Math.round(clamp01(acceptance) * 100);
    var h = 2166136261;
    var i;
    for (i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function wrongWord(truth, rng) {
    var i = Math.floor(rng() * WRONG.length);
    var word = WRONG[i];
    if (word.toLowerCase() === String(truth).toLowerCase()) {
      word = WRONG[(i + 1) % WRONG.length];
    }
    return word;
  }

  // Long-run tokens produced per big-model pass, including the
  // corrected token or the bonus token when every draft is accepted.
  function expectedAccepted(acceptance, k) {
    var a = clamp01(acceptance);
    var n = clampK(k);
    if (a === 1) return n + 1;
    return (1 - Math.pow(a, n + 1)) / (1 - a);
  }

  function speedReport(acceptance, k, draftRatio, verifyMs) {
    var a = clamp01(acceptance);
    var n = clampK(k);
    var ratio = Number(draftRatio);
    var verify = Number(verifyMs);
    var expected = expectedAccepted(a, n);
    var draftMs = ratio * TARGET_PASS_MS;
    var cycleMs = n * draftMs + TARGET_PASS_MS + verify;
    var tokPerSec = expected * 1000 / cycleMs;
    var baselineTokPerSec = 1000 / TARGET_PASS_MS;
    return {
      acceptance: a,
      k: n,
      expected: expected,
      draftMs: draftMs,
      targetMs: TARGET_PASS_MS,
      verifyMs: verify,
      cycleMs: cycleMs,
      tokPerSec: tokPerSec,
      baselineTokPerSec: baselineTokPerSec,
      speedup: tokPerSec / baselineTokPerSec
    };
  }

  function simulate(text, k, acceptance) {
    var n = clampK(k);
    var a = clamp01(acceptance);
    var rng = mulberry32(seedFor(text.id, n, a));
    var tokens = text.tokens;
    var cycles = [];
    var pos = 0;
    while (pos < tokens.length) {
      var room = tokens.length - pos;
      var nDraft = Math.min(n, room);
      var proposals = [];
      var rejectAt = -1;
      var i;
      for (i = 0; i < nDraft; i++) {
        var truth = tokens[pos + i];
        var take = rejectAt === -1 && rng() < a;
        if (take) {
          proposals.push({ text: truth, outcome: "accepted", index: i });
        } else {
          if (rejectAt === -1) rejectAt = i;
          proposals.push({
            text: wrongWord(truth, rng),
            outcome: rejectAt === i ? "rejected" : "discarded",
            index: i
          });
        }
      }
      var kept = [];
      var bonus = null;
      if (rejectAt === -1) {
        for (i = 0; i < proposals.length; i++) {
          kept.push({ text: proposals[i].text, source: "draft" });
        }
        if (nDraft === n && pos + n < tokens.length) {
          bonus = { text: tokens[pos + n], source: "target" };
          kept.push(bonus);
        }
      } else {
        for (i = 0; i < rejectAt; i++) {
          kept.push({ text: proposals[i].text, source: "draft" });
        }
        kept.push({ text: tokens[pos + rejectAt], source: "target" });
      }
      cycles.push({
        start: pos,
        proposals: proposals,
        kept: kept,
        rejectAt: rejectAt,
        bonus: bonus
      });
      pos += kept.length;
    }
    return { text: text, k: n, acceptance: a, cycles: cycles };
  }

  function tallyThrough(cycles, count) {
    var accepted = 0;
    var verified = 0;
    var tokens = 0;
    var c;
    var i;
    var limit = count;
    if (limit > cycles.length) limit = cycles.length;
    if (limit < 0) limit = 0;
    for (c = 0; c < limit; c++) {
      var cycle = cycles[c];
      for (i = 0; i < cycle.proposals.length; i++) {
        var outcome = cycle.proposals[i].outcome;
        if (outcome === "accepted") accepted += 1;
        if (outcome === "accepted" || outcome === "rejected") verified += 1;
      }
      tokens += cycle.kept.length;
    }
    return {
      cycles: limit,
      tokens: tokens,
      acceptedDrafts: accepted,
      verifiedDrafts: verified,
      tokensPerPass: limit ? tokens / limit : 0,
      acceptance: verified ? accepted / verified : 0
    };
  }

  function quote(word) {
    return "\u201c" + word + "\u201d";
  }

  function captionFor(cycle, phase, shown) {
    var last;
    if (phase === "draft") {
      return "Draft proposes " + quote(cycle.proposals[shown - 1].text) + " (" + shown + " of " + cycle.proposals.length + ").";
    }
    if (phase === "verify") {
      return "The big model checks all " + cycle.proposals.length + " in one pass.";
    }
    if (cycle.rejectAt === -1 && cycle.bonus) {
      return "Every draft token matched. The big model writes one extra: " + quote(cycle.bonus.text) + ".";
    }
    if (cycle.rejectAt === -1) {
      return "Every remaining draft token matched.";
    }
    last = cycle.kept[cycle.kept.length - 1].text;
    if (cycle.rejectAt === 0) {
      return "Rejected " + quote(cycle.proposals[0].text) + ". The big model writes " + quote(last) + " instead.";
    }
    return "Kept " + cycle.rejectAt + ", rejected " + quote(cycle.proposals[cycle.rejectAt].text) + ", discarded the rest. The big model writes " + quote(last) + ".";
  }

  function viewsFor(cycle, phase, shown) {
    var list = [];
    var i;
    for (i = 0; i < cycle.proposals.length; i++) {
      var view = "hidden";
      if (phase === "draft") {
        if (i < shown) view = "proposed";
      } else if (phase === "verify") {
        view = "proposed";
      } else {
        view = cycle.proposals[i].outcome;
      }
      list.push({ text: cycle.proposals[i].text, view: view });
    }
    return list;
  }

  function playback(run) {
    var frames = [];
    var document = [];
    var done = 0;
    var c;
    for (c = 0; c < run.cycles.length; c++) {
      var cycle = run.cycles[c];
      var shown;
      for (shown = 1; shown <= cycle.proposals.length; shown++) {
        frames.push({
          phase: "draft",
          caption: captionFor(cycle, "draft", shown),
          proposals: viewsFor(cycle, "draft", shown),
          kept: [],
          showKept: false,
          document: document.slice(),
          committedCycles: done,
          thisPassTokens: null
        });
      }
      frames.push({
        phase: "verify",
        caption: captionFor(cycle, "verify", cycle.proposals.length),
        proposals: viewsFor(cycle, "verify", cycle.proposals.length),
        kept: [],
        showKept: false,
        document: document.slice(),
        committedCycles: done,
        thisPassTokens: null
      });
      frames.push({
        phase: "resolved",
        caption: captionFor(cycle, "resolved", cycle.proposals.length),
        proposals: viewsFor(cycle, "resolved", cycle.proposals.length),
        kept: cycle.kept.slice(),
        showKept: true,
        document: document.slice(),
        committedCycles: done,
        thisPassTokens: cycle.kept.length
      });
      var k;
      for (k = 0; k < cycle.kept.length; k++) document.push(cycle.kept[k].text);
      done += 1;
      frames.push({
        phase: "committed",
        caption: captionFor(cycle, "committed", cycle.proposals.length),
        proposals: viewsFor(cycle, "committed", cycle.proposals.length),
        kept: cycle.kept.slice(),
        showKept: true,
        document: document.slice(),
        committedCycles: done,
        thisPassTokens: cycle.kept.length
      });
    }
    frames.push({
      phase: "done",
      caption: "Finished. The text matches the big model alone. Speculation changed the pace, not the words.",
      proposals: [],
      kept: [],
      showKept: false,
      document: document.slice(),
      committedCycles: done,
      thisPassTokens: null
    });
    return frames;
  }

  function committedText(run) {
    var out = [];
    var c;
    var i;
    for (c = 0; c < run.cycles.length; c++) {
      for (i = 0; i < run.cycles[c].kept.length; i++) {
        out.push(run.cycles[c].kept[i].text);
      }
    }
    return out.join(" ");
  }

  function formatMs(n) {
    var r = Math.round(n * 100) / 100;
    if (Math.abs(r - Math.round(r)) < 1e-9) return String(Math.round(r));
    if (Math.abs(r * 10 - Math.round(r * 10)) < 1e-9) return (Math.round(r * 10) / 10).toFixed(1);
    return r.toFixed(2);
  }

  function formatNum(n, places) {
    return (Math.round(n * Math.pow(10, places)) / Math.pow(10, places)).toFixed(places);
  }

  function paceClause(emailSlow, emailFast, baseline) {
    if (emailSlow.tokPerSec < baseline && emailFast.tokPerSec >= baseline) {
      return "The email falls behind the big model alone at 2.2 ms and gets ahead at 0.4 ms.";
    }
    if (emailSlow.tokPerSec < baseline && emailFast.tokPerSec < baseline) {
      return "The email stays behind the big model alone at both of the post's verify examples.";
    }
    return "Cutting the verify overhead still raises the email, and the letter stays ahead of it.";
  }

  function lesson(k, draftRatio, letterA, emailA) {
    var letterSlow = speedReport(letterA, k, draftRatio, POST_VERIFY_SLOW_MS);
    var letterFast = speedReport(letterA, k, draftRatio, POST_VERIFY_FAST_MS);
    var emailSlow = speedReport(emailA, k, draftRatio, POST_VERIFY_SLOW_MS);
    var emailFast = speedReport(emailA, k, draftRatio, POST_VERIFY_FAST_MS);
    var baseline = letterSlow.baselineTokPerSec;
    var sentence = "With the post's slower verify example (2.2 ms), this simulation runs the letter at " +
      formatNum(letterSlow.tokPerSec, 1) + " tok/s and the email at " +
      formatNum(emailSlow.tokPerSec, 1) + " tok/s. At 0.4 ms those become " +
      formatNum(letterFast.tokPerSec, 1) + " and " +
      formatNum(emailFast.tokPerSec, 1) +
      ". The big model alone is " + formatNum(baseline, 1) +
      " tok/s. " + paceClause(emailSlow, emailFast, baseline) +
      " The 2.2 ms and 0.4 ms figures are the post's claims, used here as inputs. These tok/s numbers are the simulation, not measurements.";
    return {
      letterSlow: letterSlow,
      letterFast: letterFast,
      emailSlow: emailSlow,
      emailFast: emailFast,
      baseline: baseline,
      sentence: sentence
    };
  }

  globalThis.SpecLab = {
    TARGET_PASS_MS: TARGET_PASS_MS,
    DEFAULT_K: DEFAULT_K,
    DEFAULT_DRAFT_RATIO: DEFAULT_DRAFT_RATIO,
    DEFAULT_VERIFY_MS: DEFAULT_VERIFY_MS,
    POST_VERIFY_SLOW_MS: POST_VERIFY_SLOW_MS,
    POST_VERIFY_FAST_MS: POST_VERIFY_FAST_MS,
    K_MIN: K_MIN,
    K_MAX: K_MAX,
    TEXTS: TEXTS,
    textById: textById,
    expectedAccepted: expectedAccepted,
    speedReport: speedReport,
    simulate: simulate,
    tallyThrough: tallyThrough,
    playback: playback,
    committedText: committedText,
    formatMs: formatMs,
    formatNum: formatNum,
    lesson: lesson,
    seedFor: seedFor
  };
})();
