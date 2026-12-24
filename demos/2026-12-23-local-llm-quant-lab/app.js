// Vance & Holloway Local LLM Quant Lab. Numbers come from LocalLlmQuantLab in model.js.
(function () {
  "use strict";

  var lab = globalThis.LocalLlmQuantLab;
  var state = {
    hardwareId: "rtx-24",
    memoryGb: 24,
    mode: "vram",
    xAxis: "memory",
    yAxis: "index",
    families: lab.families(),
    selected: null,
    hover: null,
    compareFamily: "Muse Glimmer 1.5",
    taskId: "privilege-log",
    dailyRuns: lab.RUNS_DEFAULT
  };

  function el(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function stat(label, value) {
    return '<div class="stat"><span>' + escapeHtml(label) + "</span><strong>" + escapeHtml(String(value)) + "</strong></div>";
  }

  function activeFamilies() {
    return state.families.length ? state.families : lab.families();
  }

  function visibleLocal() {
    return lab.fittingRows(state.memoryGb, state.mode, activeFamilies());
  }

  function visiblePlotRows() {
    var local = visibleLocal();
    if (state.xAxis === "memory") return local;
    var api = lab.rows().filter(function (row) {
      return row.engine === "API" && activeFamilies().indexOf(row.family) !== -1;
    });
    return local.concat(api);
  }

  function frontier() {
    return lab.paretoFrontier(visibleLocal(), state.xAxis, state.yAxis, state.mode);
  }

  function best() {
    return lab.bestPick(state.memoryGb, state.mode, activeFamilies(), state.yAxis);
  }

  function selectedRow() {
    if (state.selected) {
      var row = lab.rowByModel(state.selected);
      if (row) return row;
    }
    return best();
  }

  function renderHardware() {
    el("hw-presets").innerHTML = lab.HARDWARE.map(function (hw) {
      var pressed = hw.id === state.hardwareId ? "true" : "false";
      return '<button type="button" data-hw="' + hw.id + '" aria-pressed="' + pressed + '"><strong>' +
        escapeHtml(hw.name) + "</strong><span>" + hw.gb + " GB · default " +
        (hw.defaultMode === "vram" ? "discrete VRAM" : "unified memory") + "</span></button>";
    }).join("");
    el("memory-mode").innerHTML = [
      { id: "unified", name: "Unified Memory" },
      { id: "vram", name: "Discrete VRAM" }
    ].map(function (mode) {
      var pressed = mode.id === state.mode ? "true" : "false";
      return '<button type="button" data-mode="' + mode.id + '" aria-pressed="' + pressed + '">' +
        escapeHtml(mode.name) + "</button>";
    }).join("");
    el("memory-gb").value = String(state.memoryGb);
    el("memory-out").textContent = String(state.memoryGb);
  }

  function renderFit() {
    var fit = visibleLocal();
    var pick = best();
    var front = lab.paretoFrontier(fit, "memory", "index", state.mode);
    el("hw-stats").innerHTML =
      stat("Fits this machine", String(fit.length)) +
      stat("Memory mode", state.mode === "vram" ? "Discrete VRAM" : "Unified memory") +
      stat("Best local pick", pick ? pick.quant + " · " + lab.formatIndex(pick.index) : "None") +
      stat("Pareto on index vs memory", String(front.length));
    if (!fit.length) {
      el("fit-list").innerHTML = "<article><h3>No local run fits</h3><p>Raise the memory budget or switch memory mode. API rows are not local fits.</p></article>";
    } else {
      el("fit-list").innerHTML = fit.slice().sort(function (a, b) { return b.index - a.index; }).map(function (row) {
        var selected = selectedRow() && selectedRow().model === row.model;
        var cls = ((pick && pick.model === row.model) ? "best " : "") + (selected ? "pick" : "");
        var need = lab.memoryNeed(row, state.mode);
        return '<article class="' + cls + '"><button type="button" class="fit-pick" data-model="' +
          escapeHtml(row.model) + '" aria-pressed="' + (selected ? "true" : "false") + '"><h3>' +
          escapeHtml(row.family) + " · " + escapeHtml(row.quant) +
          "</h3><p>Index " + lab.formatIndex(row.index) + " [" + lab.formatNum(row.ci_low, 1) + "–" +
          lab.formatNum(row.ci_high, 1) + "] · " + lab.formatGb(need) + " " +
          (state.mode === "vram" ? "VRAM" : "unified") + " · " + lab.formatInt(row.output_tokens_per_task) +
          " tokens · " + lab.formatNum(row.agent_minutes, 1) + " min</p></button></article>";
      }).join("");
    }
    var live = el("hw-live");
    if (!pick) {
      live.className = "livebar bad";
      el("hw-status").textContent = "No local leaderboard run fits " + state.memoryGb + " GB " +
        (state.mode === "vram" ? "VRAM" : "unified memory") + ".";
      el("hw-note").className = "outcome bad";
      el("hw-note").textContent = "Vance & Holloway cannot keep this automation on the selected machine until a smaller quant fits.";
    } else {
      live.className = "livebar good";
      el("hw-status").textContent = "Best local pick for this machine: " + pick.model + " at index " +
        lab.formatIndex(pick.index) + " using " + lab.formatGb(lab.memoryNeed(pick, state.mode)) + ".";
      el("hw-note").className = "outcome good";
      el("hw-note").textContent = pick.family + " " + pick.quant +
        " is the highest " + (state.yAxis === "index" ? "index" : "active Y score") +
        " that fits. Privileged files stay on the workstation.";
    }
  }

  function renderAxes() {
    el("x-axis").innerHTML = lab.X_AXES.map(function (axis) {
      var pressed = axis.id === state.xAxis ? "true" : "false";
      return '<button type="button" data-x="' + axis.id + '" aria-pressed="' + pressed + '">' +
        escapeHtml(axis.name) + "</button>";
    }).join("");
    el("y-axis").innerHTML = lab.Y_AXES.map(function (axis) {
      var pressed = axis.id === state.yAxis ? "true" : "false";
      return '<button type="button" data-y="' + axis.id + '" aria-pressed="' + pressed + '">' +
        escapeHtml(axis.name) + "</button>";
    }).join("");
    el("family-pills").innerHTML = lab.families().map(function (family) {
      var on = state.families.indexOf(family) !== -1;
      return '<button type="button" data-family="' + escapeHtml(family) + '" aria-pressed="' +
        (on ? "true" : "false") + '">' + escapeHtml(family) + "</button>";
    }).join("");
  }

  function logScale(min, max) {
    var lo = Math.log(Math.max(min, 1e-6));
    var hi = Math.log(Math.max(max, min * 1.01));
    return { lo: lo, hi: hi };
  }

  function renderScatter() {
    var rows = visiblePlotRows();
    var local = visibleLocal();
    var front = frontier();
    var frontIds = {};
    front.forEach(function (row) { frontIds[row.model] = true; });
    var w = 720;
    var h = 460;
    var padL = 72;
    var padR = 18;
    var padT = 22;
    var padB = 66;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    var xs = [];
    var ys = [];
    rows.forEach(function (row) {
      var x = lab.xValue(row, state.xAxis, state.mode);
      var y = lab.yValue(row, state.yAxis);
      if (x != null && y != null) {
        xs.push(x);
        ys.push(y);
        if (state.yAxis === "index") {
          ys.push(row.ci_low);
          ys.push(row.ci_high);
        }
      }
    });
    if (!xs.length) {
      el("pareto-chart").innerHTML = "<p>No points to plot for this filter.</p>";
      return;
    }
    var xMin = Math.min.apply(null, xs);
    var xMax = Math.max.apply(null, xs);
    var yMin = Math.min.apply(null, ys);
    var yMax = Math.max.apply(null, ys);
    if (yMax === yMin) yMax = yMin + 1;
    var logs = logScale(xMin * 0.9, xMax * 1.08);
    function sx(x) {
      return padL + (Math.log(Math.max(x, 1e-6)) - logs.lo) / (logs.hi - logs.lo) * plotW;
    }
    function sy(y) {
      return padT + (yMax - y) / (yMax - yMin) * plotH;
    }
    var parts = [];
    parts.push('<svg viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="Pareto scatter of local LLM quants">');
    parts.push('<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="#fffdf8"/>');
    var ticks = 4;
    var i;
    for (i = 0; i <= ticks; i++) {
      var yv = yMin + (yMax - yMin) * (i / ticks);
      var yy = sy(yv);
      parts.push('<line x1="' + padL + '" x2="' + (w - padR) + '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '" stroke="#ece4d6"/>');
      parts.push('<text x="' + (padL - 8) + '" y="' + (yy + 5).toFixed(1) + '" text-anchor="end" font-size="22" fill="#5b6773">' +
        lab.formatNum(yv, 0) + "</text>");
    }
    for (i = 0; i <= ticks; i++) {
      var xv = Math.exp(logs.lo + (logs.hi - logs.lo) * (i / ticks));
      var xx = sx(xv);
      parts.push('<text x="' + xx.toFixed(1) + '" y="' + (h - 22) + '" text-anchor="middle" font-size="20" fill="#5b6773">' +
        (state.xAxis === "memory" ? lab.formatNum(xv, xv >= 100 ? 0 : 1) : lab.formatInt(xv)) + "</text>");
    }
    var xLabel = lab.X_AXES.filter(function (a) { return a.id === state.xAxis; })[0].short;
    var yLabel = lab.Y_AXES.filter(function (a) { return a.id === state.yAxis; })[0].short;
    parts.push('<text x="' + (padL + plotW / 2) + '" y="' + (h - 4) + '" text-anchor="middle" font-size="22" fill="#1a2430">' +
      escapeHtml(xLabel) + " · log</text>");
    parts.push('<text transform="rotate(-90 18 ' + (padT + plotH / 2) + ')" x="18" y="' + (padT + plotH / 2) +
      '" text-anchor="middle" font-size="22" fill="#1a2430">' + escapeHtml(yLabel) + "</text>");
    if (front.length) {
      var line = front.map(function (row) {
        return sx(lab.xValue(row, state.xAxis, state.mode)).toFixed(1) + "," +
          sy(lab.yValue(row, state.yAxis)).toFixed(1);
      }).join(" ");
      parts.push('<polyline fill="none" stroke="#8b3a4a" stroke-width="2.5" stroke-dasharray="5 4" points="' + line + '"/>');
    }
    parts.push('<g id="ci-whiskers"></g>');
    var placed = [];
    rows.forEach(function (row) {
      var x = lab.xValue(row, state.xAxis, state.mode);
      var y = lab.yValue(row, state.yAxis);
      if (x == null || y == null) return;
      var cx = sx(x);
      var cy = sy(y);
      var bump = 0;
      placed.forEach(function (pt) {
        if (Math.abs(pt.cx - cx) < 14 && Math.abs(pt.cy - cy) < 14) bump += 1;
      });
      if (bump) cx += (bump % 2 === 0 ? -1 : 1) * (10 + bump * 4);
      placed.push({ cx: cx, cy: cy });
      var api = row.engine === "API";
      var onFront = !!frontIds[row.model];
      var selected = selectedRow() && selectedRow().model === row.model;
      var fill = api ? "#8a8478" : lab.familyColor(row.family);
      var r = selected ? 12 : onFront ? 10 : 8.5;
      parts.push('<circle class="dot" data-model="' + escapeHtml(row.model) + '" data-api="' + (api ? "1" : "0") +
        '" data-cx="' + cx.toFixed(1) + '" data-low="' + sy(row.ci_low).toFixed(1) + '" data-high="' +
        sy(row.ci_high).toFixed(1) + '" cx="' + cx.toFixed(1) + '" cy="' +
        cy.toFixed(1) + '" r="' + r + '" fill="' + fill + '" stroke="' + (onFront ? "#8b3a4a" : "#fffdf8") +
        '" stroke-width="' + (selected ? 3 : 1.5) + '" opacity="' + (api ? 0.7 : 1) + '"><title>' +
        escapeHtml(row.model) + "</title></circle>");
    });
    parts.push("</svg>");
    var legend = lab.families().filter(function (family) {
      return activeFamilies().indexOf(family) !== -1;
    }).map(function (family) {
      return '<span style="color:' + lab.familyColor(family) + '">' + escapeHtml(family) + "</span>";
    }).join("");
    el("pareto-chart").innerHTML = '<div class="legend">' + legend +
      '<span style="color:#8b3a4a">Pareto frontier</span><span style="color:#8a8478">API reference</span></div>' +
      parts.join("");
    paintWhiskers();
    el("plot-note").className = "outcome";
    el("plot-note").textContent = local.length + " local runs fit. Frontier has " + front.length +
      " points on " + xLabel + " vs " + yLabel + ". API rows are reference only and never enter the frontier.";
  }

  function paintWhiskers() {
    var svg = el("pareto-chart").querySelector("svg");
    if (!svg) return;
    var group = svg.querySelector("#ci-whiskers");
    if (!group) return;
    group.innerHTML = "";
    if (state.yAxis !== "index") return;
    var focus = state.hover || (selectedRow() && selectedRow().model);
    if (!focus) return;
    var dot = svg.querySelector('[data-model="' + focus.replace(/"/g, "") + '"]');
    if (!dot || dot.getAttribute("data-api") === "1") return;
    var cx = Number(dot.getAttribute("data-cx"));
    var low = Number(dot.getAttribute("data-low"));
    var high = Number(dot.getAttribute("data-high"));
    group.innerHTML =
      '<line x1="' + cx + '" x2="' + cx + '" y1="' + low + '" y2="' + high + '" stroke="#1b3a4b" stroke-width="2"/>' +
      '<line x1="' + (cx - 6) + '" x2="' + (cx + 6) + '" y1="' + low + '" y2="' + low + '" stroke="#1b3a4b" stroke-width="2"/>' +
      '<line x1="' + (cx - 6) + '" x2="' + (cx + 6) + '" y1="' + high + '" y2="' + high + '" stroke="#1b3a4b" stroke-width="2"/>';
  }

  function selectModel(name) {
    if (!name) return;
    state.selected = name;
    renderScatter();
    renderInspector();
    renderWorkload();
    renderFit();
  }

  function renderInspector() {
    var row = selectedRow();
    if (!row) {
      el("inspector").innerHTML = "<h3>Inspector</h3><p>No local run fits this machine. Raise memory or switch mode.</p>";
      return;
    }
    var pick = best();
    el("inspector").innerHTML = "<h3>" + escapeHtml(row.model) + "</h3>" +
      (pick && pick.model === row.model ? "<p>Best local pick for the current machine and Y axis.</p>" : "") +
      "<dl>" +
      "<div><dt>Index [95% CI]</dt><dd>" + lab.formatIndex(row.index) + " [" + lab.formatNum(row.ci_low, 1) + "–" + lab.formatNum(row.ci_high, 1) + "]</dd></div>" +
      "<div><dt>DeepSWE vs TB 2.1</dt><dd>" + lab.formatNum(row.deepswe, 1) + "% vs " + lab.formatNum(row.tb21, 1) + "%</dd></div>" +
      "<div><dt>File size</dt><dd>" + (row.file_gb == null ? "API" : lab.formatGb(row.file_gb)) + "</dd></div>" +
      "<div><dt>Min VRAM / unified</dt><dd>" + (row.min_vram_gb == null ? "—" : lab.formatGb(row.min_vram_gb) + " / " + lab.formatGb(row.min_unified_gb)) + "</dd></div>" +
      "<div><dt>Engine</dt><dd>" + escapeHtml(row.engine) + "</dd></div>" +
      "<div><dt>Output tokens / task</dt><dd>" + lab.formatInt(row.output_tokens_per_task) + "</dd></div>" +
      "<div><dt>Reasoning-token share</dt><dd>" + lab.formatNum(row.reasoning_share, 1) + "%</dd></div>" +
      "<div><dt>Agent minutes / task</dt><dd>" + lab.formatNum(row.agent_minutes, 1) + "</dd></div>" +
      "</dl>";
  }

  function renderCompare() {
    el("family-compare").innerHTML = lab.families().map(function (family) {
      var pressed = family === state.compareFamily ? "true" : "false";
      return '<button type="button" data-compare="' + escapeHtml(family) + '" aria-pressed="' + pressed + '">' +
        escapeHtml(family) + "</button>";
    }).join("");
    var rows = lab.compareFamily(state.compareFamily, state.mode);
    if (!rows.length) {
      el("quant-grid").innerHTML = "<article><h3>No local quants</h3><p>This family only has an API reference row in the snapshot.</p></article>";
      el("quant-status").textContent = state.compareFamily + " has no local quant rows in this snapshot.";
      return;
    }
    var baseline = rows[0].baseline;
    var bloat = rows.filter(function (item) { return item.rambling || item.tokenBloat || item.timeBloat; });
    el("quant-live").className = "livebar " + (bloat.length ? "warn" : "good");
    el("quant-status").textContent = state.compareFamily + " baseline is " + baseline.quant + " at index " +
      lab.formatIndex(baseline.index) + ". " + (bloat.length
        ? bloat.length + " quant(s) raise tokens or minutes versus that baseline."
        : "No quant in this family shows token or time bloat versus the baseline.");
    el("quant-grid").innerHTML = rows.map(function (item) {
      var row = item.row;
      var cls = item.rambling || item.tokenBloat || item.timeBloat ? "bloat" : "";
      return '<article class="' + cls + '"><h3>' + escapeHtml(row.quant) + " · " + escapeHtml(row.engine) +
        "</h3><p>Index " + lab.formatIndex(row.index) + " · Δ " + lab.formatNum(item.scoreDelta, 2) +
        "</p><p>Memory " + lab.formatGb(item.memoryGb) + " · saved " + lab.formatNum(item.memorySavedGb, 1) +
        " GB vs baseline</p><p>Tokens " + lab.formatInt(row.output_tokens_per_task) + " · Δ " +
        lab.formatInt(item.tokenDelta) + "</p><p>Minutes " + lab.formatNum(row.agent_minutes, 1) + " · Δ " +
        lab.formatNum(item.minuteDelta, 1) + "</p><p>" +
        (item.rambling ? "Aggressive quantization raises tokens while the score falls."
          : item.tokenBloat || item.timeBloat ? "Token or time bloat versus the family baseline."
          : "No token or time bloat versus the family baseline.") +
        "</p></article>";
    }).join("");
    var iq1 = lab.rowByModel("DeepSeek-V4.1-Flash UD-IQ1_S (llama.cpp, default)");
    var q2 = lab.rowByModel("DeepSeek-V4.1-Flash UD-Q2_K_XL (llama.cpp, default)");
    el("quant-note").className = "outcome " + (state.compareFamily === "DeepSeek-V4.1-Flash" ? "warn" : "");
    el("quant-note").textContent = state.compareFamily === "DeepSeek-V4.1-Flash"
      ? "UD-IQ1_S drops from " + lab.formatIndex(q2.index) + " to " + lab.formatIndex(iq1.index) +
        " while output tokens rise from " + lab.formatInt(q2.output_tokens_per_task) + " to " +
        lab.formatInt(iq1.output_tokens_per_task) + ". That is quantization-induced rambling on the snapshot."
      : "Memory saved is baseline min memory minus this quant, using the active unified/VRAM mode. Score delta is index minus the family’s highest-index local run.";
  }

  function renderTasks() {
    el("task-list").innerHTML = lab.TASKS.map(function (task) {
      var pressed = task.id === state.taskId ? "true" : "false";
      return '<button type="button" data-task="' + task.id + '" aria-pressed="' + pressed + '"><strong>' +
        escapeHtml(task.name) + "</strong><span>" + escapeHtml(task.blurb) + "</span></button>";
    }).join("");
    el("daily-runs").value = String(state.dailyRuns);
    el("runs-out").textContent = String(state.dailyRuns);
  }

  function renderWorkload() {
    var local = selectedRow();
    var sim = lab.simulateWorkload({
      model: local && lab.isLocal(local) ? local.model : (best() && best().model),
      taskId: state.taskId,
      dailyRunsPerAttorney: state.dailyRuns,
      memoryGb: state.memoryGb,
      mode: state.mode
    });
    var fitWord = sim.localFits ? "fits" : "does not fit";
    el("work-live").className = "livebar " + (sim.localFits && sim.localClearsDay ? "good" : sim.localFits ? "warn" : "bad");
    el("work-status").textContent = sim.task.name + ": " + sim.dailyTasks + " firm tasks/day. Local " +
      (sim.local ? sim.local.quant : "—") + " " + fitWord + ". Score gap vs API " +
      (sim.scoreGap == null ? "—" : lab.formatNum(sim.scoreGap, 2)) + ".";
    el("work-compare").innerHTML =
      "<article><h3>Local · " + escapeHtml(sim.local ? sim.local.model : "none") + "</h3>" +
      "<p>" + escapeHtml(sim.privacyLocal) + "</p>" +
      "<p>Hardware: " + (sim.localFits ? "fits " : "does not fit ") + lab.formatGb(sim.memoryGb) + " " +
      (sim.mode === "vram" ? "VRAM" : "unified") +
      (sim.localNeedGb == null ? "" : " · needs " + lab.formatGb(sim.localNeedGb)) + ".</p>" +
      "<p>Index " + (sim.local ? lab.formatIndex(sim.local.index) : "—") +
      " · leaderboard " + (sim.local ? lab.formatNum(sim.local.agent_minutes, 1) : "—") +
      " min/task · illustrative firm " + (sim.localMinutesPerTask == null ? "—" : lab.formatNum(sim.localMinutesPerTask, 1)) +
      " min/task.</p>" +
      "<p>" + escapeHtml(sim.task.blurb) + " " + escapeHtml(sim.task.factorNote) + "</p>" +
      "<p>Illustrative firm capacity: " + lab.formatNum(sim.localCapacity, 1) + " tasks/day on 18 workstations.</p>" +
      "<p>Leaderboard cost sketch: " + (sim.localCost == null ? "—" : lab.formatMoney(sim.localCost)) +
      " for the day’s DeepSWE-style tasks. Not a firm invoice.</p></article>" +
      "<article><h3>API reference · DeepSeek-V4.1-Flash FP8</h3>" +
      "<p>" + escapeHtml(sim.privacyApi) + "</p>" +
      "<p>Hardware: no local memory. Index " + lab.formatIndex(sim.api.index) + " · leaderboard " +
      lab.formatNum(sim.api.agent_minutes, 1) + " min/task · illustrative firm " +
      lab.formatNum(sim.apiMinutesPerTask, 1) + " min/task.</p>" +
      "<p>Illustrative hosted capacity: " + lab.formatNum(sim.apiCapacity, 1) +
      " tasks/day if the same 18 seats waited on the API clock.</p>" +
      "<p>Leaderboard API cost: " + lab.formatMoney(sim.apiCost) + " for " + sim.dailyTasks +
      " tasks at $0.061 each.</p></article>";
    el("work-stats").innerHTML =
      stat("Daily firm tasks", String(sim.dailyTasks)) +
      stat("Score gap vs API 83.4", sim.scoreGap == null ? "—" : lab.formatNum(sim.scoreGap, 2)) +
      stat("Local clears the day", sim.localClearsDay ? "Yes" : "No") +
      stat("Privacy", sim.localFits ? "On-prem" : "No local fit");
    el("work-note").className = "outcome " + (sim.localFits ? (sim.scoreGap > 10 ? "warn" : "good") : "bad");
    el("work-note").textContent = sim.localFits
      ? "The local quant keeps privileged " + sim.task.name.toLowerCase() +
        " on firm machines. The API is faster and higher-scoring, and it would send those files off-prem. Capacity math is an illustrative Vance & Holloway estimate."
      : "This quant does not fit the current machine, so the firm cannot run the task locally until memory or quant changes.";
  }

  function renderAll() {
    renderHardware();
    renderFit();
    renderAxes();
    renderScatter();
    renderInspector();
    renderCompare();
    renderTasks();
    renderWorkload();
  }

  function syncPick() {
    var pick = best();
    if (!state.selected || !lab.fittingRows(state.memoryGb, state.mode, activeFamilies()).some(function (row) {
      return row.model === state.selected;
    })) {
      state.selected = pick ? pick.model : null;
    }
  }

  el("hw-presets").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-hw]");
    if (!btn) return;
    var hw = lab.hardwareById(btn.getAttribute("data-hw"));
    if (!hw) return;
    state.hardwareId = hw.id;
    state.memoryGb = hw.gb;
    state.mode = hw.defaultMode;
    state.selected = null;
    syncPick();
    renderAll();
  });

  el("memory-mode").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-mode]");
    if (!btn) return;
    state.mode = btn.getAttribute("data-mode");
    state.selected = null;
    syncPick();
    renderAll();
  });

  el("memory-gb").addEventListener("input", function () {
    state.memoryGb = lab.clamp(el("memory-gb").value, lab.MEMORY_MIN, lab.MEMORY_MAX);
    state.hardwareId = "";
    syncPick();
    renderAll();
  });

  el("x-axis").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-x]");
    if (!btn) return;
    state.xAxis = btn.getAttribute("data-x");
    renderAll();
  });

  el("y-axis").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-y]");
    if (!btn) return;
    state.yAxis = btn.getAttribute("data-y");
    syncPick();
    renderAll();
  });

  el("family-pills").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-family]");
    if (!btn) return;
    var family = btn.getAttribute("data-family");
    var idx = state.families.indexOf(family);
    if (idx === -1) state.families.push(family);
    else if (state.families.length > 1) state.families.splice(idx, 1);
    syncPick();
    renderAll();
  });

  el("fit-list").addEventListener("click", function (event) {
    var btn = event.target.closest("[data-model]");
    if (!btn) return;
    selectModel(btn.getAttribute("data-model"));
  });

  el("pareto-chart").addEventListener("pointerdown", function (event) {
    var dot = event.target.closest("[data-model]");
    if (!dot) return;
    selectModel(dot.getAttribute("data-model"));
  });

  el("pareto-chart").addEventListener("pointerover", function (event) {
    var dot = event.target.closest("[data-model]");
    if (!dot) return;
    state.hover = dot.getAttribute("data-model");
    paintWhiskers();
  });

  el("pareto-chart").addEventListener("pointerleave", function () {
    state.hover = null;
    paintWhiskers();
  });

  el("family-compare").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-compare]");
    if (!btn) return;
    state.compareFamily = btn.getAttribute("data-compare");
    renderCompare();
  });

  el("task-list").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-task]");
    if (!btn) return;
    state.taskId = btn.getAttribute("data-task");
    renderTasks();
    renderWorkload();
  });

  el("daily-runs").addEventListener("input", function () {
    state.dailyRuns = lab.clamp(el("daily-runs").value, lab.RUNS_MIN, lab.RUNS_MAX);
    renderTasks();
    renderWorkload();
  });

  syncPick();
  renderAll();
})();
