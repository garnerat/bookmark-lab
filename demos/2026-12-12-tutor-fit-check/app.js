(function () {
  "use strict";

  var lab = globalThis.TutorFit;
  var samplesEl = document.getElementById("samples");
  var box = document.getElementById("transcript");
  var summaryEl = document.getElementById("summary");
  var rulesEl = document.getElementById("rules");
  var turnsEl = document.getElementById("turns");
  var activeId = "";

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function pill(status) {
    if (status === "pass") return "Pass";
    if (status === "fail") return "Fail";
    return "Needs review";
  }

  function scoreText(report) {
    var c = report.counts;
    return report.weighted.toFixed(1) + " / " + report.max + " · " +
      c.pass + " pass · " + c["needs-review"] + " needs review · " + c.fail + " fail";
  }

  function failTitles(report) {
    var byTurn = {};
    var i;
    var j;
    for (i = 0; i < report.rules.length; i++) {
      var rule = report.rules[i];
      if (rule.status !== "fail") continue;
      for (j = 0; j < rule.turns.length; j++) {
        var key = String(rule.turns[j]);
        if (!byTurn[key]) byTurn[key] = [];
        byTurn[key].push(rule.title);
      }
    }
    return byTurn;
  }

  function render(report) {
    var width = report.max ? Math.round((report.weighted / report.max) * 1000) / 10 : 0;
    summaryEl.innerHTML =
      "<p class=\"score\">" + esc(report.weighted.toFixed(1)) + " / " + report.max + "</p>" +
      "<p>" + esc(report.counts.pass + " pass · " + report.counts["needs-review"] + " needs review · " + report.counts.fail + " fail") + "</p>" +
      "<div class=\"meter\" role=\"img\" aria-label=\"" + esc(scoreText(report)) + "\"><span style=\"width:" + width + "%\"></span></div>" +
      "<p class=\"hint\">Needs review is half a point. It is not a pass. These are text heuristics.</p>";

    var rulesHtml = "";
    var i;
    for (i = 0; i < report.rules.length; i++) {
      var rule = report.rules[i];
      var jumps = "";
      var j;
      for (j = 0; j < rule.turns.length; j++) {
        var n = rule.turns[j] + 1;
        jumps += "<button type=\"button\" class=\"jump\" data-turn=\"" + rule.turns[j] + "\">Show turn " + n + "</button>";
      }
      rulesHtml +=
        "<article class=\"rule " + rule.status + "\" id=\"rule-" + rule.id + "\">" +
          "<header><h3>" + esc(rule.title) + "</h3><span class=\"pill " + rule.status + "\">" + pill(rule.status) + "</span></header>" +
          "<blockquote><p>" + esc(rule.quote) + "</p></blockquote>" +
          "<p class=\"how\">" + esc(rule.heuristic) + "</p>" +
          "<p>" + esc(rule.detail) + "</p>" +
          jumps +
        "</article>";
    }
    rulesEl.innerHTML = rulesHtml;

    var misses = failTitles(report);
    var turnsHtml = "";
    for (i = 0; i < report.turns.length; i++) {
      var turn = report.turns[i];
      var titles = misses[String(turn.index)] || [];
      var who = turn.role === "tutor" ? "Tutor" : "Learner";
      var flag = turn.flag ? " · marked " + turn.flag : "";
      var miss = titles.length ? " · " + titles.join(" · ") : "";
      turnsHtml +=
        "<article class=\"turn" + (titles.length ? " miss" : "") + "\" id=\"turn-" + turn.index + "\">" +
          "<h3 class=\"" + (turn.role === "tutor" ? "who-tutor" : "who-learner") + "\">" +
            esc(who + flag + " · turn " + (turn.index + 1) + miss) +
          "</h3>" +
          "<pre>" + esc(turn.text) + "</pre>" +
        "</article>";
    }
    if (!report.turns.length) {
      turnsHtml = "<p>No Tutor or Learner lines yet.</p>";
    }
    turnsEl.innerHTML = turnsHtml;
  }

  function setPressed(id) {
    var buttons = samplesEl.querySelectorAll("button.sample");
    var i;
    for (i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-id") === id ? "true" : "false");
    }
  }

  function sampleById(id) {
    var i;
    for (i = 0; i < lab.SAMPLES.length; i++) {
      if (lab.SAMPLES[i].id === id) return lab.SAMPLES[i];
    }
    return null;
  }

  function matchingSample(text) {
    var i;
    for (i = 0; i < lab.SAMPLES.length; i++) {
      if (lab.SAMPLES[i].text === text) return lab.SAMPLES[i].id;
    }
    return "";
  }

  function load(id) {
    var sample = sampleById(id);
    if (!sample) return;
    activeId = id;
    box.value = sample.text;
    setPressed(id);
    render(lab.check(sample.text));
  }

  var s;
  for (s = 0; s < lab.SAMPLES.length; s++) {
    var sample = lab.SAMPLES[s];
    var button = document.createElement("button");
    button.type = "button";
    button.className = "sample";
    button.setAttribute("data-id", sample.id);
    button.setAttribute("aria-pressed", "false");
    button.innerHTML = "<strong>" + esc(sample.label) + "</strong><span>" + esc(sample.blurb) + "</span>";
    button.addEventListener("click", function (event) {
      load(event.currentTarget.getAttribute("data-id"));
    });
    samplesEl.appendChild(button);
  }

  document.getElementById("check").addEventListener("click", function () {
    activeId = matchingSample(box.value);
    setPressed(activeId);
    render(lab.check(box.value));
  });

  rulesEl.addEventListener("click", function (event) {
    var button = event.target.closest("button.jump");
    if (!button) return;
    var turn = document.getElementById("turn-" + button.getAttribute("data-turn"));
    if (!turn) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    turn.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    turn.setAttribute("tabindex", "-1");
    turn.focus();
  });

  load("a");
})();
