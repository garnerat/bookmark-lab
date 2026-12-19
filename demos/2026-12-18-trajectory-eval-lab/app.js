// Cedar & Bloom trajectory eval lab. Numbers come from TrajectoryEvalLab in model.js.
(function () {
  "use strict";

  var lab = globalThis.TrajectoryEvalLab;
  var state = {
    scenarioId: "refund",
    questionIds: lab.defaultQuestionIds(),
    mode: "projection",
    budget: lab.DEFAULT_BUDGET,
    volumeSlider: lab.logToSlider(10000, lab.VOLUME_MIN, lab.VOLUME_MAX),
    lengthSlider: lab.logToSlider(lab.MEDIAN_TOKENS, lab.LENGTH_MIN, lab.LENGTH_MAX),
    activeEvidence: null
  };

  function el(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function pathAttr(path) {
    return escapeHtml(JSON.stringify(path));
  }

  function currentEval() {
    return lab.evaluate({
      scenarioId: state.scenarioId,
      questionIds: state.questionIds,
      mode: state.mode,
      budget: state.budget
    });
  }

  function renderScenarios() {
    var host = el("scenarios");
    host.innerHTML = lab.SCENARIOS.map(function (scenario) {
      var pressed = scenario.id === state.scenarioId ? "true" : "false";
      return '<button type="button" data-scenario="' + scenario.id + '" aria-pressed="' + pressed + '"><strong>' +
        escapeHtml(scenario.title) + "</strong><span>" + escapeHtml(scenario.client_name) + " · " +
        escapeHtml(scenario.client_id) + "</span></button>";
    }).join("");
    el("scenario-blurb").textContent = lab.scenarioById(state.scenarioId).blurb;
  }

  function renderQuestions() {
    var host = el("questions");
    host.innerHTML = lab.QUESTIONS.map(function (question) {
      var on = state.questionIds.indexOf(question.id) !== -1;
      return '<button type="button" data-question="' + question.id + '" aria-pressed="' + (on ? "true" : "false") +
        '"><strong>' + escapeHtml(question.label) + "</strong><span>" + escapeHtml(question.prompt) + "</span></button>";
    }).join("");
  }

  function heatColor(score) {
    var t = Math.max(0, Math.min(1, score));
    var r = Math.round(244 - t * 120);
    var g = Math.round(232 - t * 90);
    var b = Math.round(220 - t * 140);
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function renderHeatmap(result) {
    var host = el("heatmap");
    host.innerHTML = result.chunks.map(function (chunk) {
      var kept = chunk.kept ? " kept" : "";
      return '<span class="cell' + kept + '" style="background:' + heatColor(chunk.score) +
        '" title="chunk ' + chunk.index + " · score " + chunk.score + (chunk.kept ? " · kept" : " · dropped") +
        '"></span>';
    }).join("");
  }

  function renderStats(result) {
    el("stats").innerHTML =
      '<div class="stat"><span>Original tokens</span><strong>' + lab.formatInt(result.originalTokens) + "</strong></div>" +
      '<div class="stat"><span>Kept tokens</span><strong>' + lab.formatInt(result.projectedTokens) + "</strong></div>" +
      '<div class="stat"><span>Chunks kept</span><strong>' + result.kept.length + " / " + result.chunkCount + "</strong></div>" +
      '<div class="stat"><span>Budget</span><strong>' + lab.formatInt(result.budget) + "</strong></div>";
    var drop = result.originalTokens - result.projectedTokens;
    el("compress-note").textContent = "The stand-in packed " + lab.formatInt(result.originalTokens) +
      " simulated tokens down to " + lab.formatInt(result.projectedTokens) +
      " (" + lab.formatInt(drop) + " dropped). LangChain’s write-up uses a similar 23,300 → 1,400 example.";
    var live = el("live");
    var bar = el("livebar");
    if (!state.questionIds.length) {
      live.innerHTML = "<strong>Turn on at least one question.</strong> The projection has nothing to score against.";
      bar.className = "livebar warn";
    } else if (result.missedCount) {
      live.innerHTML = "<strong>" + (result.mode === "truncation" ? "Naive truncation missed evidence." : "This budget missed evidence.") +
        "</strong> " + result.missed.map(function (row) { return row.id; }).join(", ") +
        " does not match the salon session.";
      bar.className = "livebar bad";
    } else {
      live.innerHTML = "<strong>" + (result.mode === "projection" ? "Projection kept the diagnostic chunks." : "Truncation still saw the needed chunks.") +
        "</strong> Stage 2 answered from " + lab.formatInt(result.projectedTokens) + " kept tokens.";
      bar.className = "livebar good";
    }
  }

  function evidenceButtons(answer) {
    if (!answer.evidence.length) return '<p class="hint">No evidence pointer for this answer.</p>';
    return answer.evidence.map(function (item, idx) {
      var source = item.sources[0];
      var pathLabel = JSON.stringify(source.path);
      return '<div class="evidence">' +
        '<button type="button" class="chip" data-evidence="' + escapeHtml(answer.id) + '" data-eidx="' + idx + '">' +
        escapeHtml(item.text) + "</button>" +
        '<button type="button" class="path" data-evidence="' + escapeHtml(answer.id) + '" data-eidx="' + idx + '"><code>' +
        escapeHtml(pathLabel) + "</code> · " + source.start + "–" + source.end + "</button></div>";
    }).join("");
  }

  function renderAnswers(result) {
    var host = el("answers");
    if (!result.answers.length) {
      host.innerHTML = "<p>Select at least one evaluation question.</p>";
      el("decision-json").textContent = "{}";
      return;
    }
    host.innerHTML = result.answers.map(function (answer) {
      var tone = answer.missed ? "bad" : answer.answer ? "warn" : "good";
      if (answer.id === "policy_verified") tone = answer.missed ? "bad" : answer.answer ? "good" : "warn";
      var verdict = answer.answer ? "true" : "false";
      var note = answer.missed
        ? "This window did not support the salon truth (" + answer.truth + ")."
        : "Matches the salon session.";
      return '<article class="answer ' + tone + '"><h3><code>' + escapeHtml(answer.id) + "</code> = " + verdict +
        "</h3><p>" + escapeHtml(answer.prompt) + "</p><p class=\"hint\">" + escapeHtml(note) + "</p>" +
        evidenceButtons(answer) + "</article>";
    }).join("");
    var payload = {};
    result.answers.forEach(function (answer) {
      payload[answer.id] = { answer: answer.answer, evidence: answer.evidence };
    });
    el("decision-json").textContent = JSON.stringify(payload, null, 2);
  }

  function highlightText(text, path, active) {
    var raw = String(text);
    if (!active || lab.pathKey(active.path) !== lab.pathKey(path)) {
      return escapeHtml(raw);
    }
    var cited = lab.sliceCodePoints(raw, active.start, active.end);
    var before = lab.sliceCodePoints(raw, 0, active.start);
    var after = lab.sliceCodePoints(raw, active.end, Array.from(raw).length);
    return escapeHtml(before) + '<mark class="hl is-active" id="active-mark">' + escapeHtml(cited) + "</mark>" + escapeHtml(after);
  }

  function fieldBlock(label, path, text, active, noisy) {
    var body = highlightText(String(text), path, active);
    var inner = '<pre class="payload" data-path="' + pathAttr(path) + '">' + body + "</pre>";
    if (!noisy) {
      return '<div class="field"><p class="role">' + escapeHtml(label) + "</p>" + inner + "</div>";
    }
    var open = active && lab.pathKey(active.path).indexOf(lab.pathKey(path).slice(0, -1)) === 0 ? " open" : "";
    if (active && JSON.stringify(active.path.slice(0, path.length)) === JSON.stringify(path)) open = " open";
    return '<details class="noisy"' + open + "><summary>" + escapeHtml(label) + " · noisy tool payload</summary>" + inner + "</details>";
  }

  function renderTrajectory(result) {
    var scenario = result.scenario;
    var active = state.activeEvidence;
    var html = scenario.state.messages.map(function (message, index) {
      var bits = [];
      bits.push('<article class="msg" id="msg-' + index + '">');
      bits.push('<p class="role">[' + index + "] " + escapeHtml(message.role) +
        (message.name ? " · " + escapeHtml(message.name) : "") + "</p>");
      if (message.content) {
        var noisy = message.role === "tool" && message.content.length > 280;
        bits.push(fieldBlock(message.role === "tool" ? "tool result" : "content", ["messages", index, "content"], message.content, active, noisy));
      }
      if (message.tool_calls) {
        message.tool_calls.forEach(function (call, callIdx) {
          bits.push(fieldBlock("tool call · " + call.name, ["messages", index, "tool_calls", callIdx, "name"], call.name, active, false));
          Object.keys(call.args || {}).forEach(function (key) {
            bits.push(fieldBlock("arg · " + key, ["messages", index, "tool_calls", callIdx, "args", key], String(call.args[key]), active, false));
          });
        });
      }
      bits.push("</article>");
      return bits.join("");
    }).join("");
    el("trajectory").innerHTML = html;
  }

  function findEvidence(result, questionId, eidx) {
    var answer = result.answers.filter(function (row) { return row.id === questionId; })[0];
    if (!answer || !answer.evidence[eidx]) return null;
    return answer.evidence[eidx].sources[0];
  }

  function jumpToEvidence(source) {
    state.activeEvidence = source;
    renderTrajectory(currentEval());
    var nodes = document.querySelectorAll("[data-path]");
    var target = null;
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].getAttribute("data-path") === JSON.stringify(source.path)) {
        target = nodes[i];
        break;
      }
    }
    if (!target) return;
    var details = target.closest("details");
    if (details) details.open = true;
    var mark = document.getElementById("active-mark") || target;
    mark.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function renderCost() {
    var volume = lab.sliderToLog(state.volumeSlider, lab.VOLUME_MIN, lab.VOLUME_MAX);
    var length = lab.sliderToLog(state.lengthSlider, lab.LENGTH_MIN, lab.LENGTH_MAX);
    el("volume").value = String(state.volumeSlider);
    el("length").value = String(state.lengthSlider);
    el("volume-out").textContent = lab.formatInt(volume);
    el("length-out").textContent = lab.formatInt(length);
    var report = lab.costReport(volume, length);
    el("cost-stats").innerHTML =
      '<div class="stat"><span>raven-1 score</span><strong>' + report.ravenScore + "</strong></div>" +
      '<div class="stat"><span>Opus 5.5 score</span><strong>' + report.opusScore + "</strong></div>" +
      '<div class="stat"><span>raven-1 / 1k traces</span><strong>' + lab.formatMoney(report.ravenCostPer1k) + "</strong></div>" +
      '<div class="stat"><span>Opus 5.5 / 1k traces</span><strong>' + lab.formatMoney(report.opusCostPer1k) + "</strong></div>" +
      '<div class="stat"><span>Month, raven-1 at 100%</span><strong>' + lab.formatMoney(report.ravenMonth) + "</strong></div>" +
      '<div class="stat"><span>Month, Opus at 100%</span><strong>' + lab.formatMoney(report.opusMonth) + "</strong></div>" +
      '<div class="stat"><span>Month, Opus at 1% sample</span><strong>' + lab.formatMoney(report.opusSampleMonth) + "</strong></div>" +
      '<div class="stat"><span>Coverage</span><strong>100% vs 1%</strong></div>';
    var share = Math.round(report.accuracyShare * 1000) / 10;
    el("cost-note").innerHTML = "<strong>About " + share + "% of frontier accuracy at ~" +
      Math.round(report.ratio) + "× lower cost on these sliders.</strong> LangChain’s published comparison is ~90% of Opus 5.5 accuracy at ~450× lower cost. Evaluating every trace with raven-1 is the path to 100% production monitoring instead of a 1% sample.";
    el("cost-note").className = "outcome good";
  }

  function renderMode() {
    el("mode-projection").setAttribute("aria-pressed", state.mode === "projection" ? "true" : "false");
    el("mode-truncation").setAttribute("aria-pressed", state.mode === "truncation" ? "true" : "false");
    el("budget").value = String(state.budget);
    el("budget-out").textContent = String(state.budget);
    el("mode-blurb").textContent = state.mode === "projection"
      ? "Projection scores every 128-token chunk against the questions that are on, then packs the winners in time order."
      : "Naive truncation keeps the start and the end of the session. A buried refund, 502, or policy check can fall out of that window.";
  }

  function render() {
    renderScenarios();
    renderQuestions();
    renderMode();
    var result = currentEval();
    renderHeatmap(result);
    renderStats(result);
    renderAnswers(result);
    renderTrajectory(result);
    renderCost();
  }

  el("scenarios").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-scenario]");
    if (!btn) return;
    state.scenarioId = btn.getAttribute("data-scenario");
    state.activeEvidence = null;
    render();
  });

  el("questions").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-question]");
    if (!btn) return;
    var id = btn.getAttribute("data-question");
    var at = state.questionIds.indexOf(id);
    if (at === -1) state.questionIds.push(id);
    else state.questionIds.splice(at, 1);
    state.activeEvidence = null;
    render();
  });

  el("mode-projection").addEventListener("click", function () {
    state.mode = "projection";
    state.activeEvidence = null;
    render();
  });
  el("mode-truncation").addEventListener("click", function () {
    state.mode = "truncation";
    state.activeEvidence = null;
    render();
  });

  el("budget").addEventListener("input", function () {
    state.budget = Number(el("budget").value);
    state.activeEvidence = null;
    render();
  });

  el("volume").addEventListener("input", function () {
    state.volumeSlider = Number(el("volume").value);
    renderCost();
  });
  el("length").addEventListener("input", function () {
    state.lengthSlider = Number(el("length").value);
    renderCost();
  });

  el("answers").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-evidence]");
    if (!btn) return;
    var source = findEvidence(currentEval(), btn.getAttribute("data-evidence"), Number(btn.getAttribute("data-eidx")));
    if (source) jumpToEvidence(source);
  });

  render();
})();
