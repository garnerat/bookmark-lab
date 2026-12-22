// Alder & Grant SpannerCG graph lab. Numbers come from SpannerCGGraphLab in model.js.
(function () {
  "use strict";

  var lab = globalThis.SpannerCGGraphLab;
  var state = {
    scenarioId: "blast-radius",
    step: 0,
    playing: false,
    timer: null,
    selectedNode: null,
    team: lab.TEAM_DEFAULT,
    tasks: lab.TASKS_DEFAULT,
    turns: lab.TURNS_DEFAULT,
    scip: true,
    backend: "cloud"
  };

  function el(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function stopPlay() {
    state.playing = false;
    if (state.timer) {
      clearInterval(state.timer);
      state.timer = null;
    }
    el("play-btn").textContent = "Play";
  }

  function renderScenarios() {
    el("scenarios").innerHTML = lab.SCENARIOS.map(function (scenario) {
      var pressed = scenario.id === state.scenarioId ? "true" : "false";
      return '<button type="button" data-scenario="' + scenario.id + '" aria-pressed="' + pressed + '"><strong>' +
        escapeHtml(scenario.title) + "</strong><span>" + escapeHtml(scenario.blurb) + "</span></button>";
    }).join("");
    el("scenario-prompt").textContent = lab.scenarioById(state.scenarioId).prompt;
  }

  function nodeClass(id, grepTouched, graphTouched, blast) {
    var g = grepTouched.indexOf(id) !== -1;
    var s = graphTouched.indexOf(id) !== -1;
    var fill = "#fffdf8";
    if (g && s) fill = "#cfe3d6";
    else if (g) fill = "#f3d7a8";
    else if (s) fill = "#c5d8e6";
    else if (lab.nodeById(id).kind === "test") fill = "#efe4dc";
    var stroke = blast.indexOf(id) !== -1 ? "#8d2f2f" : "#8a8174";
    var width = blast.indexOf(id) !== -1 ? 2.5 : 1;
    return { fill: fill, stroke: stroke, width: width };
  }

  function renderGraph(race) {
    var svg = el("code-graph");
    var grepTouched = race.grep.touched;
    var graphTouched = race.graph.touched;
    var blast = state.step > 0 ? race.scenario.blast : [];
    var html = "";
    html += '<rect x="8" y="8" width="224" height="414" rx="10" fill="#eef4f8" stroke="#1e4d6b"></rect>';
    html += '<rect x="248" y="8" width="224" height="414" rx="10" fill="#eef6f1" stroke="#2f6b4f"></rect>';
    html += '<rect x="488" y="8" width="224" height="414" rx="10" fill="#f8f1e4" stroke="#8a5a12"></rect>';
    html += '<text x="20" y="32" font-size="13" font-weight="700" fill="#1e4d6b">tax-filing-worker</text>';
    html += '<text x="260" y="32" font-size="13" font-weight="700" fill="#2f6b4f">client-billing-api</text>';
    html += '<text x="500" y="32" font-size="13" font-weight="700" fill="#8a5a12">portal-web</text>';

    lab.EDGES.forEach(function (edge) {
      var a = lab.nodeById(edge.from);
      var b = lab.nodeById(edge.to);
      var x1 = a.x + 92;
      var y1 = a.y + 24;
      var x2 = b.x + 92;
      var y2 = b.y + 24;
      var color = edge.kind === "cross" ? "#8d2f2f" : edge.kind === "tests" ? "#8a8174" : "#5b6773";
      var dash = edge.kind === "cross" ? "5 4" : edge.kind === "tests" ? "2 3" : "0";
      html += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 +
        '" stroke="' + color + '" stroke-width="1.4" stroke-dasharray="' + dash + '"></line>';
    });

    lab.NODES.forEach(function (node) {
      var style = nodeClass(node.id, grepTouched, graphTouched, blast);
      var selected = state.selectedNode === node.id;
      html += '<g class="node" data-node="' + node.id + '" tabindex="0" role="button" aria-label="' +
        escapeHtml(node.label + " in " + lab.repoById(node.repo).name) + '">';
      html += '<rect x="' + node.x + '" y="' + node.y + '" width="184" height="48" rx="8" fill="' +
        style.fill + '" stroke="' + (selected ? "#1e4d6b" : style.stroke) + '" stroke-width="' +
        (selected ? 3 : style.width) + '"></rect>';
      html += '<text x="' + (node.x + 8) + '" y="' + (node.y + 20) + '" font-size="11" font-weight="650" fill="#1a2430">' +
        escapeHtml(node.label) + "</text>";
      html += '<text x="' + (node.x + 8) + '" y="' + (node.y + 36) + '" font-size="10" fill="#5b6773">' +
        escapeHtml(node.kind === "test" ? "test" : "symbol") + "</text>";
      html += "</g>";
    });
    svg.innerHTML = html;
  }

  function renderLog(title, agent, cssClass) {
    var items = agent.rows.map(function (row, idx) {
      var now = idx === agent.rows.length - 1 ? " now" : "";
      var tool = row.tool ? row.tool : "answer";
      return '<li class="' + now.trim() + '"><strong>Turn ' + row.n + " · " + escapeHtml(tool) +
        "</strong><span>" + escapeHtml(row.detail) + "</span><span>New " + lab.formatInt(row.newTokens) +
        " · re-sent " + lab.formatInt(row.resentTokens) + " · billed this turn " + lab.formatInt(row.billedThisTurn) +
        " · cumulative billed " + lab.formatInt(row.cumulativeBilled) + "</span></li>";
    }).join("");
    if (!items) items = "<li><strong>Waiting</strong><span>Press Step or Play to start this agent.</span></li>";
    return '<article class="' + cssClass + '"><h3>' + escapeHtml(title) + "</h3><p>Tool calls " +
      agent.toolCalls + " · unique new tokens " + lab.formatInt(agent.uniqueNew) +
      " · compounded billed " + lab.formatInt(agent.billed) + '</p><ol class="log">' + items + "</ol></article>";
  }

  function renderRace() {
    var race = lab.runRace(state.scenarioId, state.step);
    renderScenarios();
    renderGraph(race);
    el("step-btn").disabled = race.finished;
    el("play-btn").disabled = race.finished && !state.playing;
    var grepNow = race.grep.current;
    var graphNow = race.graph.current;
    var status = "Turn " + race.step + " of " + race.maxTurns + ". ";
    if (race.step === 0) {
      status = "Ready. Step through " + race.scenario.title + ".";
      el("race-live").className = "livebar";
    } else {
      status += "Grep billed " + lab.formatInt(race.grep.billed) + " · SpannerCG billed " + lab.formatInt(race.graph.billed) + ".";
      if (grepNow) status += " Grep re-sent " + lab.formatInt(grepNow.resentTokens) + " tokens this turn.";
      el("race-live").className = "livebar " + (race.scenario.grepWins ? "warn" : "good");
    }
    el("race-status").textContent = status;

    el("race-stats").innerHTML =
      stat("Grep tool calls", race.grep.toolCalls) +
      stat("SpannerCG tool calls", race.graph.toolCalls) +
      stat("Grep compounded tokens", lab.formatInt(race.grep.billed)) +
      stat("SpannerCG compounded tokens", lab.formatInt(race.graph.billed)) +
      stat("Grep unique new tokens", lab.formatInt(race.grep.uniqueNew)) +
      stat("SpannerCG unique new tokens", lab.formatInt(race.graph.uniqueNew));

    el("race-logs").innerHTML =
      renderLog("Grep & File-Read Agent", race.grep, "grep-log") +
      renderLog("SpannerCG MCP Agent", race.graph, "graph-log");

    var note = el("race-note");
    if (!race.finished) {
      note.className = "outcome";
      note.textContent = "Each billed turn includes the system prompt plus every earlier tool result still sitting in the session. The graph agent often spends more on the first query, then stops. The grep agent keeps scanning, and those early tokens keep getting re-billed.";
    } else if (race.scenario.grepWins) {
      note.className = "outcome warn";
      note.textContent = "Grep wins this tiny copy tweak. Unique tokens " + lab.formatInt(race.grepFull.uniqueNew) +
        " vs " + lab.formatInt(race.graphFull.uniqueNew) + ". A graph hop adds little on one local string.";
    } else {
      var uniqueSave = 1 - race.graphFull.uniqueNew / race.grepFull.uniqueNew;
      note.className = "outcome good";
      note.textContent = "Illustrative unique-token cut " + lab.formatPct(uniqueSave) +
        " and tool-call cut " + lab.formatPct(race.toolSave) +
        ". Compounded billed tokens fall further because the grep agent re-sends the early file scan. Google’s published A/B ceiling is up to 50% input tokens and 65% tool calls.";
    }

    if (state.selectedNode) {
      var node = lab.nodeById(state.selectedNode);
      var repo = lab.repoById(node.repo);
      el("node-detail").textContent = node.label + " · " + repo.name + " · " + node.file +
        (race.scenario.blast.indexOf(node.id) !== -1 ? " · in this task’s blast radius" : "");
    } else {
      el("node-detail").textContent = "Tap a symbol or test node for its repo and file. Dashed red edges are cross-repo calls.";
    }
  }

  function stat(label, value) {
    return '<div class="stat"><span>' + escapeHtml(label) + "</span><strong>" + escapeHtml(String(value)) + "</strong></div>";
  }

  function renderCalc() {
    el("team-out").textContent = String(state.team);
    el("tasks-out").textContent = String(state.tasks);
    el("turns-out").textContent = String(state.turns);
    el("scip-on").setAttribute("aria-pressed", state.scip ? "true" : "false");
    el("scip-off").setAttribute("aria-pressed", state.scip ? "false" : "true");
    el("backend-cloud").setAttribute("aria-pressed", state.backend === "cloud" ? "true" : "false");
    el("backend-omni").setAttribute("aria-pressed", state.backend === "omni" ? "true" : "false");

    var report = lab.calculator({
      team: state.team,
      tasksPerDev: state.tasks,
      turns: state.turns,
      scip: state.scip,
      backend: state.backend
    });
    var maxBill = 1;
    report.grep.rows.forEach(function (row) {
      if (row.billedThisTurn > maxBill) maxBill = row.billedThisTurn;
    });
    report.graph.rows.forEach(function (row) {
      if (row.billedThisTurn > maxBill) maxBill = row.billedThisTurn;
    });
    el("compound-chart").innerHTML = report.grep.rows.map(function (row, idx) {
      var other = report.graph.rows[idx];
      var gPct = Math.max(4, Math.round(row.billedThisTurn / maxBill * 100));
      var sPct = Math.max(4, Math.round(other.billedThisTurn / maxBill * 100));
      return '<div class="bar-row"><p>Turn ' + row.n + " · grep re-sends " + lab.formatInt(row.resentTokens) +
        " · graph re-sends " + lab.formatInt(other.resentTokens) + '</p><div class="tracks">' +
        '<div class="track" title="Grep billed this turn"><div class="fill" style="width:' + gPct + '%"></div></div>' +
        '<div class="track" title="Graph billed this turn"><div class="fill graph" style="width:' + sPct + '%"></div></div>' +
        "</div></div>";
    }).join("");

    el("calc-status").textContent = report.note + " Per-task compounded billed tokens: grep " +
      lab.formatInt(report.grep.billed) + ", graph " + lab.formatInt(report.graph.billed) + ".";
    el("calc-live").className = "livebar " + (report.backend === "cloud" ? "good" : "warn");
    el("calc-stats").innerHTML =
      stat("Covered engineers", report.coveredEngineers + " / " + report.team) +
      stat("Daily agent tasks", report.dailyTasks) +
      stat("Grep team-day tokens", lab.formatInt(report.grepDaily)) +
      stat("Mixed team-day tokens", lab.formatInt(report.mixedDaily)) +
      stat("Illustrative daily save", lab.formatInt(report.dailySave)) +
      stat("20-day month save", lab.formatInt(report.monthSave));
    el("calc-note").className = "outcome " + (report.backend === "cloud" ? "good" : "warn");
    el("calc-note").textContent = "Turn 1 loads " + lab.formatInt(lab.EARLY_EXPLORATORY_TOKENS) +
      " grep tokens versus " + lab.formatInt(report.graphEarly) +
      " graph tokens. Those early tokens ride along on every later turn. SCIP " +
      (report.scip ? "on" : "off") + ". " + report.note;
  }

  function stepRace() {
    var race = lab.runRace(state.scenarioId, state.step);
    if (race.finished) {
      stopPlay();
      return;
    }
    state.step += 1;
    renderRace();
    if (lab.runRace(state.scenarioId, state.step).finished) stopPlay();
  }

  function playRace() {
    if (state.playing) {
      stopPlay();
      renderRace();
      return;
    }
    if (lab.runRace(state.scenarioId, state.step).finished) return;
    state.playing = true;
    el("play-btn").textContent = "Pause";
    stepRace();
    state.timer = setInterval(stepRace, 900);
  }

  function resetRace() {
    stopPlay();
    state.step = 0;
    renderRace();
  }

  el("scenarios").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-scenario]");
    if (!btn) return;
    state.scenarioId = btn.getAttribute("data-scenario");
    state.selectedNode = null;
    resetRace();
  });
  el("step-btn").addEventListener("click", function () {
    stopPlay();
    stepRace();
  });
  el("play-btn").addEventListener("click", playRace);
  el("reset-btn").addEventListener("click", resetRace);
  el("code-graph").addEventListener("click", function (event) {
    var group = event.target.closest("[data-node]");
    if (!group) return;
    state.selectedNode = group.getAttribute("data-node");
    renderRace();
  });
  el("code-graph").addEventListener("keydown", function (event) {
    if (event.key !== "Enter" && event.key !== " ") return;
    var group = event.target.closest("[data-node]");
    if (!group) return;
    event.preventDefault();
    state.selectedNode = group.getAttribute("data-node");
    renderRace();
  });
  el("team-size").addEventListener("input", function () {
    state.team = Number(el("team-size").value);
    renderCalc();
  });
  el("tasks-day").addEventListener("input", function () {
    state.tasks = Number(el("tasks-day").value);
    renderCalc();
  });
  el("turns-task").addEventListener("input", function () {
    state.turns = Number(el("turns-task").value);
    renderCalc();
  });
  el("scip-on").addEventListener("click", function () { state.scip = true; renderCalc(); });
  el("scip-off").addEventListener("click", function () { state.scip = false; renderCalc(); });
  el("backend-cloud").addEventListener("click", function () { state.backend = "cloud"; renderCalc(); });
  el("backend-omni").addEventListener("click", function () { state.backend = "omni"; renderCalc(); });

  renderRace();
  renderCalc();
})();
