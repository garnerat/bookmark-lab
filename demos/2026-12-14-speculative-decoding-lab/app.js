(function () {
  "use strict";

  var lab = globalThis.SpecLab;
  var letterText = lab.textById("letter");
  var emailText = lab.textById("email");
  var k = lab.DEFAULT_K;
  var draftRatio = lab.DEFAULT_DRAFT_RATIO;
  var verifyMs = lab.DEFAULT_VERIFY_MS;
  var acceptance = {
    letter: letterText.acceptance,
    email: emailText.acceptance
  };
  var step = -1;
  var timer = null;
  var runs = {};
  var frames = {};
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var kValue = document.getElementById("k-value");
  var draftInput = document.getElementById("draft");
  var draftOut = document.getElementById("draft-out");
  var verifyInput = document.getElementById("verify");
  var verifyOut = document.getElementById("verify-out");
  var verifySlow = document.getElementById("verify-slow");
  var verifyFast = document.getElementById("verify-fast");
  var letterInput = document.getElementById("letter-a");
  var letterOut = document.getElementById("letter-a-out");
  var emailInput = document.getElementById("email-a");
  var emailOut = document.getElementById("email-a-out");
  var mathEl = document.getElementById("math");
  var lessonEl = document.getElementById("lesson");
  var playBtn = document.getElementById("play");
  var letterStage = document.getElementById("letter-stage");
  var emailStage = document.getElementById("email-stage");
  var live = document.getElementById("live");

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function pause() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    playBtn.textContent = reduceMotion ? "Show result" : "Play";
    playBtn.setAttribute("aria-pressed", "false");
  }

  function arm() {
    var wait = 200;
    var i;
    var ids = ["letter", "email"];
    for (i = 0; i < ids.length; i++) {
      var frame = frameAt(ids[i]);
      if (frame && (frame.phase === "verify" || frame.phase === "resolved" || frame.phase === "committed")) wait = 720;
    }
    timer = setTimeout(function () {
      tick();
      if (timer) arm();
    }, wait);
  }

  function rebuild() {
    runs.letter = lab.simulate(letterText, k, acceptance.letter);
    runs.email = lab.simulate(emailText, k, acceptance.email);
    frames.letter = lab.playback(runs.letter);
    frames.email = lab.playback(runs.email);
  }

  function restart() {
    pause();
    step = -1;
    rebuild();
    render();
  }

  function lastStep() {
    var letterLast = frames.letter.length - 1;
    var emailLast = frames.email.length - 1;
    return letterLast > emailLast ? letterLast : emailLast;
  }

  function bothDone() {
    return step >= frames.letter.length - 1 && step >= frames.email.length - 1;
  }

  function frameAt(id) {
    var list = frames[id];
    if (step < 0) return null;
    if (step >= list.length) return list[list.length - 1];
    return list[step];
  }

  function chips(items) {
    var html = "";
    var i;
    for (i = 0; i < items.length; i++) {
      if (items[i].view === "hidden") continue;
      html += "<span class=\"tok " + items[i].view + "\">" + esc(items[i].text) + "</span>";
    }
    return html || "<span class=\"muted\">Nothing proposed yet.</span>";
  }

  function keptChips(kept) {
    var html = "";
    var i;
    for (i = 0; i < kept.length; i++) {
      var cls = kept[i].source === "target" ? "written" : "accepted";
      html += "<span class=\"tok " + cls + "\">" + esc(kept[i].text) + "</span>";
    }
    return html;
  }

  function counter(value, label, note) {
    return "<div class=\"counter\"><b>" + esc(value) + "</b><span>" + esc(label) + "</span><span>" + esc(note) + "</span></div>";
  }

  function renderStage(id, el) {
    var text = lab.textById(id);
    var frame = frameAt(id);
    var report = lab.speedReport(acceptance[id], k, draftRatio, verifyMs);
    var committed = frame ? frame.committedCycles : 0;
    var tally = lab.tallyThrough(runs[id].cycles, committed);
    var haveRun = tally.cycles > 0;
    var perPass = haveRun ? tally.tokensPerPass : report.expected;
    var rate = haveRun ? tally.acceptance : acceptance[id];
    var speed = haveRun ? (tally.tokens * 1000 / (tally.cycles * report.cycleMs)) : report.tokPerSec;
    var note = haveRun ? "This run" : "Formula";
    var doc = frame ? frame.document.join(" ") : "";
    var caption = frame ? frame.caption : "Press Play. The draft model proposes tokens, then the big model checks that batch in one pass.";
    var html = "<p class=\"caption\">" + esc(caption) + "</p>";
    if (frame && frame.phase !== "done") {
      html += "<p class=\"rowlabel\">Draft</p><p class=\"chips\">" + chips(frame.proposals) + "</p>";
      if (frame.showKept) {
        html += "<p class=\"rowlabel\">Kept this pass</p><p class=\"chips\">" + keptChips(frame.kept) + "</p>";
      }
    }
    html += "<p class=\"rowlabel\">Document</p>";
    html += "<p class=\"doc\">" + (doc ? esc(doc) : "<span class=\"muted\">Kept tokens land here.</span>") + "</p>";
    if (doc && text.source.indexOf(doc) === 0) {
      html += "<p class=\"match\">Kept so far matches the big model alone.</p>";
    }
    html += "<div class=\"counters\">";
    html += counter(frame && frame.thisPassTokens != null ? String(frame.thisPassTokens) : "\u2014", "Tokens this pass", "One big-model check");
    html += counter(lab.formatNum(perPass, 2), "Tokens per pass", note);
    html += counter(Math.round(rate * 100) + "%", "Acceptance", note);
    html += counter(lab.formatNum(speed, 1), "Simulated tok/s", note + ", not a measurement");
    html += "</div>";
    el.innerHTML = html;
    return caption;
  }

  function card(title, report) {
    var behind = report.tokPerSec < report.baselineTokPerSec;
    return "<article class=\"" + (behind ? "behind" : "ahead") + "\"><h3>" + esc(title) + "</h3><p class=\"big\">" +
      lab.formatNum(report.tokPerSec, 1) + "</p><p>" + lab.formatNum(report.speedup, 2) +
      "\u00d7 the big model alone</p><p>" + lab.formatNum(report.expected, 2) +
      " tokens per pass</p></article>";
  }

  function renderMath() {
    var nowLetter = lab.speedReport(acceptance.letter, k, draftRatio, verifyMs);
    var nowEmail = lab.speedReport(acceptance.email, k, draftRatio, verifyMs);
    var pinned = lab.lesson(k, draftRatio, acceptance.letter, acceptance.email);
    var draftPart = k * nowLetter.draftMs;
    var cycle = nowLetter.cycleMs;
    var draftPct = draftPart / cycle * 100;
    var targetPct = nowLetter.targetMs / cycle * 100;
    var verifyPct = verifyMs / cycle * 100;
    var html = "";
    html += "<div class=\"pair\">" + card("Letter", nowLetter) + card("Email", nowEmail) + "</div>";
    html += "<p>Big model alone: <strong>" + lab.formatNum(nowLetter.baselineTokPerSec, 1) +
      "</strong> simulated tok/s. One token each " + lab.formatMs(lab.TARGET_PASS_MS) + " ms pass. No draft, and no verify overhead.</p>";
    html += "<p>This slider\u2019s cycle is <strong>" + lab.formatMs(cycle) + " ms</strong> = " +
      k + " \u00d7 " + lab.formatMs(nowLetter.draftMs) + " ms draft + " +
      lab.formatMs(nowLetter.targetMs) + " ms target pass + " +
      lab.formatMs(verifyMs) + " ms verify. Both texts pay that same cycle. The letter gets more tokens out of it.</p>";
    html += "<div class=\"bar\" role=\"img\" aria-label=\"Cycle split: draft " + lab.formatMs(draftPart) +
      " milliseconds, target pass " + lab.formatMs(nowLetter.targetMs) +
      " milliseconds, verify " + lab.formatMs(verifyMs) + " milliseconds\">";
    html += "<span class=\"seg draft\" style=\"width:" + draftPct.toFixed(2) + "%\"></span>";
    html += "<span class=\"seg target\" style=\"width:" + targetPct.toFixed(2) + "%\"></span>";
    html += "<span class=\"seg verify\" style=\"width:" + verifyPct.toFixed(2) + "%\"></span>";
    html += "</div>";
    html += "<ul class=\"key\"><li><span class=\"swatch draft\"></span>Draft, " + lab.formatMs(draftPart) +
      " ms</li><li><span class=\"swatch target\"></span>Target pass, " + lab.formatMs(nowLetter.targetMs) +
      " ms</li><li><span class=\"swatch verify\"></span>Verify overhead, " + lab.formatMs(verifyMs) + " ms</li></ul>";
    mathEl.innerHTML = html;
    lessonEl.textContent = pinned.sentence;
  }

  function renderOutputs() {
    kValue.textContent = "k = " + k;
    draftOut.textContent = Math.round(draftRatio * 100) + "% \u00b7 " +
      lab.formatMs(draftRatio * lab.TARGET_PASS_MS) + " ms per draft token";
    verifyOut.textContent = lab.formatMs(verifyMs) + " ms";
    letterOut.textContent = Math.round(acceptance.letter * 100) + "%";
    emailOut.textContent = Math.round(acceptance.email * 100) + "%";
    var slowOn = Math.abs(verifyMs - lab.POST_VERIFY_SLOW_MS) < 0.001;
    var fastOn = Math.abs(verifyMs - lab.POST_VERIFY_FAST_MS) < 0.001;
    verifySlow.setAttribute("aria-pressed", slowOn ? "true" : "false");
    verifyFast.setAttribute("aria-pressed", fastOn ? "true" : "false");
  }

  function render() {
    renderOutputs();
    renderMath();
    var letterCaption = renderStage("letter", letterStage);
    var emailCaption = renderStage("email", emailStage);
    live.textContent = "Letter. " + letterCaption + " Email. " + emailCaption;
  }

  function tick() {
    step += 1;
    if (bothDone()) pause();
    render();
  }

  document.getElementById("k-dec").addEventListener("click", function () {
    if (k > lab.K_MIN) {
      k -= 1;
      restart();
    }
  });
  document.getElementById("k-inc").addEventListener("click", function () {
    if (k < lab.K_MAX) {
      k += 1;
      restart();
    }
  });
  draftInput.addEventListener("input", function () {
    draftRatio = Number(draftInput.value) / 100;
    render();
  });
  verifyInput.addEventListener("input", function () {
    verifyMs = Number(verifyInput.value);
    render();
  });
  verifySlow.addEventListener("click", function () {
    verifyMs = lab.POST_VERIFY_SLOW_MS;
    verifyInput.value = String(verifyMs);
    render();
  });
  verifyFast.addEventListener("click", function () {
    verifyMs = lab.POST_VERIFY_FAST_MS;
    verifyInput.value = String(verifyMs);
    render();
  });
  letterInput.addEventListener("input", function () {
    acceptance.letter = Number(letterInput.value) / 100;
    restart();
  });
  emailInput.addEventListener("input", function () {
    acceptance.email = Number(emailInput.value) / 100;
    restart();
  });
  playBtn.addEventListener("click", function () {
    if (timer) {
      pause();
      return;
    }
    if (reduceMotion || bothDone()) {
      if (bothDone()) step = -1;
      if (reduceMotion) {
        step = lastStep();
        render();
        return;
      }
    }
    playBtn.textContent = "Pause";
    playBtn.setAttribute("aria-pressed", "true");
    tick();
    if (!bothDone()) arm();
  });
  document.getElementById("step").addEventListener("click", function () {
    pause();
    if (!bothDone()) step += 1;
    render();
  });
  document.getElementById("reset").addEventListener("click", function () {
    pause();
    step = -1;
    render();
  });

  if (reduceMotion) playBtn.textContent = "Show result";
  draftInput.value = String(Math.round(draftRatio * 100));
  verifyInput.value = String(verifyMs);
  letterInput.value = String(Math.round(acceptance.letter * 100));
  emailInput.value = String(Math.round(acceptance.email * 100));
  rebuild();
  render();
})();
