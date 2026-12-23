// Bramwell Motors Symbolic World Model lab. Numbers come from SymbolicWorldModelLab in model.js.
(function () {
  "use strict";

  var lab = globalThis.SymbolicWorldModelLab;
  var state = {
    mode: "swm",
    session: lab.createSession("swm"),
    selectedJob: 1,
    edits: lab.POLICY_EDITS.map(function (edit) { return edit.id; }),
    applied: false,
    modelId: "inkling",
    volume: lab.VOLUME_DEFAULT,
    k: lab.K_DEFAULT,
    ram: lab.RAM_DEFAULT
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

  function renderModes() {
    el("mode-switch").innerHTML = lab.MODES.map(function (mode) {
      var pressed = mode.id === state.mode ? "true" : "false";
      return '<button type="button" data-mode="' + mode.id + '" aria-pressed="' + pressed + '">' +
        escapeHtml(mode.name) + "</button>";
    }).join("");
    el("mode-blurb").textContent = lab.modeById(state.mode).blurb;
  }

  function renderJobs(summary) {
    el("job-list").innerHTML = lab.JOBS.map(function (job) {
      var result = summary.results[job.n - 1];
      var mark = result ? (result.success ? " · pass" : " · fail") : "";
      var pressed = job.n === state.selectedJob ? "true" : "false";
      return '<button type="button" data-job="' + job.n + '" aria-pressed="' + pressed + '"><strong>Job ' +
        job.n + " · " + escapeHtml(job.title) + "</strong><span>" + escapeHtml(job.vehicle) + mark + "</span></button>";
    }).join("");
    var job = lab.JOBS[state.selectedJob - 1];
    el("job-prompt").textContent = job.prompt + " " + job.trap;
  }

  function renderTrace(summary) {
    var result = summary.results[state.selectedJob - 1] || summary.results[summary.results.length - 1];
    if (!result) {
      el("loop-trace").innerHTML = '<article><h3>Execution trace</h3><p>Press Step next job or Run all 5 jobs.</p></article>';
      return;
    }
    var items = result.trace.map(function (row, idx) {
      var now = idx === result.trace.length - 1 ? " now" : "";
      return '<li class="' + now.trim() + '"><strong>' + escapeHtml(row.phase) + "</strong><span>" +
        escapeHtml(row.detail) + "</span></li>";
    }).join("");
    var history = summary.results.map(function (row) {
      return "<li" + (row.n === result.n ? ' class="now"' : "") + "><strong>Job " + row.n + " · " +
        (row.success ? "pass" : "fail") + "</strong><span>" + row.steps + " steps · tokens " +
        lab.formatInt(row.tokensAfter) + "</span></li>";
    }).join("");
    el("loop-trace").innerHTML = '<article><h3>Job ' + result.n + " · " + escapeHtml(result.title) +
      "</h3><p>" + result.steps + " steps · " + result.skillRuns + " skill runs · tokens " +
      lab.formatInt(result.tokensBefore) + " → " + lab.formatInt(result.tokensAfter) +
      (result.success ? " · pass" : " · fail") + '</p><ol class="log">' + items + "</ol></article>" +
      '<article><h3>Newly consolidated</h3><p>' +
      (result.newSkills.length ? "Skills: " + escapeHtml(result.newSkills.join(", ")) : "No new skill.") +
      "</p><p>" + (result.newRules.length ? "Rules: " + escapeHtml(result.newRules.join(", ")) : "No new rule.") +
      "</p><p>" + (result.newNotes ? result.newNotes + " memory note(s) appended." : "No memory note appended.") +
      "</p><p>" + escapeHtml(result.reason) + '</p><ol class="log">' + history + "</ol></article>";
  }

  function memoryDump(summary) {
    if (summary.mode === "bare") {
      return "Bare local model\nNo notes.\nNo SWM.\nContext stays the system prompt plus the current ticket.";
    }
    if (summary.mode === "notes") {
      if (!summary.notes.length) return "Memory notes\n(empty)";
      return "Memory notes (" + summary.notes.length + ")\n\n" + summary.notes.map(function (note, idx) {
        return (idx + 1) + ". " + note;
      }).join("\n\n");
    }
    return summary.swmText;
  }

  function renderLoop() {
    var summary = lab.summarize(state.session);
    renderModes();
    renderJobs(summary);
    el("step-btn").disabled = summary.finished;
    el("run-all-btn").disabled = summary.finished;
    var live = el("loop-live");
    if (summary.jobsDone === 0) {
      live.className = "livebar";
      el("loop-status").textContent = "Ready. " + summary.modeName + " starts with " + lab.formatInt(summary.tokens) + " context tokens.";
    } else {
      live.className = "livebar " + (summary.mode === "swm" ? "good" : summary.mode === "notes" ? "warn" : "bad");
      el("loop-status").textContent = summary.modeName + " · job " + summary.jobsDone + " of 5 · success " +
        lab.formatPct(summary.successRate) + " · " + summary.totalSteps + " steps · " +
        lab.formatInt(summary.tokens) + " context tokens.";
    }
    el("loop-stats").innerHTML =
      stat("Jobs done", summary.jobsDone + " / 5") +
      stat("Success rate", summary.jobsDone ? lab.formatPct(summary.successRate) : "—") +
      stat("Total steps", summary.jobsDone ? summary.totalSteps : "—") +
      stat("Context tokens", lab.formatInt(summary.tokens)) +
      stat("Skills", summary.skills.length) +
      stat("Memory notes", summary.notes.length);
    renderTrace(summary);
    el("loop-memory").textContent = memoryDump(summary);
    var note = el("loop-note");
    if (!summary.finished) {
      note.className = "outcome";
      note.textContent = "Work the ticket, learn from the review, consolidate what changed, then reuse it on the next job.";
    } else if (summary.mode === "swm") {
      note.className = "outcome good";
      note.textContent = "SWM finished 4 of 5 on the first pass: job 1 fails before any shop rule exists, then skills carry jobs 2–5. Step counts fall from 18 to 5. Context stays compact.";
    } else if (summary.mode === "notes") {
      note.className = "outcome warn";
      note.textContent = "Memory notes finished 2 of 5. Context grew with every appended note, contradictions stayed in the pile, and step counts stayed high.";
    } else {
      note.className = "outcome bad";
      note.textContent = "Bare Inkling 2 Mini finished 0 of 5. Without a shop world model, every Bramwell-specific trap fails and nothing is reused.";
    }
  }

  function renderEdits() {
    el("edit-toggles").innerHTML = lab.POLICY_EDITS.map(function (edit) {
      var pressed = state.edits.indexOf(edit.id) !== -1 ? "true" : "false";
      return '<button type="button" data-edit="' + edit.id + '" aria-pressed="' + pressed + '"><strong>' +
        escapeHtml(edit.label) + "</strong><span>Tap to include this mid-week change.</span></button>";
    }).join("");
    var learned = lab.learnedSwmSession(lab.defaultPolicy());
    el("swm-inspector").textContent = lab.renderSwm(learned);
    if (!state.applied) {
      el("edit-live").className = "livebar";
      el("edit-status").textContent = "Original policies are loaded. Select the mid-week edits, then Apply & Re-run.";
      el("edit-results").innerHTML = "";
      el("edit-note").className = "outcome";
      el("edit-note").textContent = "The inspector shows the learned SWM after the five apprentice jobs, before any policy edit.";
      return;
    }
    var report = lab.rerunAfterEdits(state.edits, state.modelId);
    el("swm-inspector").textContent = report.swmText;
    el("edit-live").className = "livebar good";
    el("edit-status").textContent = "Re-ran " + report.probes.filter(function (p) { return p.active; }).length +
      " probe(s) on " + report.model.name + ". SWM " + lab.formatPct(report.swmSuccess) +
      " · notes " + lab.formatPct(report.notesSuccess) + " · stale RL " + lab.formatPct(report.rlSuccess) + ".";
    el("edit-results").innerHTML = report.probes.filter(function (probe) { return probe.active; }).map(function (probe) {
      return '<article><h3>' + escapeHtml(probe.title) + "</h3><p>" + escapeHtml(probe.prompt) +
        "</p><p>SWM: " + (probe.swm.success ? "pass" : "fail") + " — " + escapeHtml(probe.swm.reason) +
        "</p><p>Notes: " + (probe.notes.success ? "pass" : "fail") + " — " + escapeHtml(probe.notes.reason) +
        "</p><p>Stale RL: " + (probe.rl.success ? "pass" : "fail") + " — " + escapeHtml(probe.rl.reason) +
        "</p></article>";
    }).join("");
    el("edit-note").className = "outcome good";
    el("edit-note").textContent = "The SWM adapted by reading the edited policy fields. Memory notes still quote the old thresholds. RL weights were not retrained, so they stay stale.";
  }

  function renderPort() {
    el("model-switch").innerHTML = lab.MODELS.map(function (model) {
      var pressed = model.id === state.modelId ? "true" : "false";
      return '<button type="button" data-model="' + model.id + '" aria-pressed="' + pressed + '">' +
        escapeHtml(model.name) + "</button>";
    }).join("");
    var policy = state.applied ? lab.applyEdits(lab.defaultPolicy(), state.edits) : lab.defaultPolicy();
    var report = lab.portability(state.modelId, policy);
    el("port-live").className = "livebar good";
    el("port-status").textContent = report.note + " SWM first-pass success stays " + lab.formatPct(report.swm.successRate) + ".";
    el("port-swm").textContent = report.swmText;
  }

  function renderRam() {
    el("ram-switch").innerHTML = lab.RAM_OPTIONS.map(function (gb) {
      var pressed = gb === state.ram ? "true" : "false";
      return '<button type="button" data-ram="' + gb + '" aria-pressed="' + pressed + '">' + gb + " GB unified memory</button>";
    }).join("");
  }

  function renderPareto() {
    el("volume-out").textContent = lab.formatInt(state.volume);
    el("k-out").textContent = String(state.k);
    renderRam();
    var pareto = lab.pareto(state.volume);
    var rel = lab.reliability(state.k);
    var ram = lab.ramFit(state.ram);
    el("bench-cards").innerHTML = lab.benchmarks().map(function (row) {
      return '<article><h3>' + escapeHtml(row.name) + "</h3><p>Published bare " + escapeHtml(row.bare) +
        " → SWM " + escapeHtml(row.swm) + "</p></article>";
    }).join("");
    var maxCost = Math.max(pareto.opusNotes.monthly, 1);
    el("pareto-chart").innerHTML =
      bar("DeepSeek V4.1 Flash + SWM", pareto.deepseekSwm.monthly, maxCost, "swm") +
      bar("Opus 5.5 + memory notes", pareto.opusNotes.monthly, maxCost, "opus") +
      bar("Inkling 2 Mini + SWM local API", pareto.inklingSwm.monthly, maxCost, "bare");
    var maxRel = 1;
    el("reliability-chart").innerHTML =
      relBar("Bare pass@1 / pass^" + rel.k, rel.barePass1, rel.barePassK, maxRel) +
      relBar("Notes pass@1 / pass^" + rel.k, rel.notesPass1, rel.notesPassK, maxRel) +
      relBar("SWM pass@1 / pass^" + rel.k, rel.swmPass1, rel.swmPassK, maxRel);
    el("pareto-stats").innerHTML =
      stat("DeepSeek + SWM / month", lab.formatMoney(pareto.deepseekSwm.monthly)) +
      stat("Opus + notes / month", lab.formatMoney(pareto.opusNotes.monthly)) +
      stat("Inkling local API / month", lab.formatMoney(pareto.inklingSwm.monthly)) +
      stat("Published cost ratio", "~90×") +
      stat("Notes gap at k=" + rel.k, lab.formatPct(rel.notesGap)) +
      stat("SWM gap at k=" + rel.k, lab.formatPct(rel.swmGap)) +
      stat("RAM fit", ram.fits ? "Fits" : "Does not fit") +
      stat("Headroom vs 40 GB peak", ram.headroomGb + " GB");
    el("pareto-live").className = "livebar " + (ram.fits ? "good" : "bad");
    el("pareto-status").textContent = ram.note + " At " + lab.formatInt(pareto.volume) + " tasks, DeepSeek + SWM is " +
      lab.formatMoney(pareto.deepseekSwm.monthly) + " versus Opus + notes " + lab.formatMoney(pareto.opusNotes.monthly) + ".";
    el("pareto-note").className = "outcome " + (ram.fits ? "good" : "warn");
    el("pareto-note").textContent = rel.k === 1
      ? "At k=1, pass^k equals pass@1, so both gaps are 0%. Raise k to watch the SWM gap stay half the notes gap. Learning-cost contrast stays $312 SWM vs $6,820 RL."
      : "Illustrative pass^k: notes gap " + lab.formatPct(rel.notesGap) +
        ", SWM gap " + lab.formatPct(rel.swmGap) + " (half, matching the published reliability cut). Learning-cost contrast stays $312 SWM vs $6,820 RL.";
  }

  function bar(label, value, max, css) {
    var pct = Math.max(2, Math.round(value / max * 100));
    return '<div class="bar-row"><p>' + escapeHtml(label) + " · " + lab.formatMoney(value) +
      '</p><div class="track"><div class="fill ' + css + '" style="width:' + pct + '%"></div></div></div>';
  }

  function relBar(label, pass1, passK, max) {
    var a = Math.max(2, Math.round(pass1 / max * 100));
    var b = Math.max(2, Math.round(passK / max * 100));
    return '<div class="bar-row"><p>' + escapeHtml(label) + " · " + lab.formatPct(pass1) + " → " + lab.formatPct(passK) +
      '</p><div class="tracks"><div class="track" title="pass@1"><div class="fill swm" style="width:' + a +
      '%"></div></div><div class="track" title="pass^k"><div class="fill notes" style="width:' + b +
      '%"></div></div></div></div>';
  }

  function resetLoop() {
    state.session = lab.createSession(state.mode);
    state.selectedJob = 1;
    renderLoop();
  }

  el("mode-switch").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-mode]");
    if (!btn) return;
    state.mode = btn.getAttribute("data-mode");
    resetLoop();
  });
  el("job-list").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-job]");
    if (!btn) return;
    state.selectedJob = Number(btn.getAttribute("data-job"));
    renderLoop();
  });
  el("step-btn").addEventListener("click", function () {
    if (state.session.jobIndex >= lab.JOBS.length) return;
    lab.runNextJob(state.session);
    state.selectedJob = state.session.jobIndex;
    renderLoop();
  });
  el("run-all-btn").addEventListener("click", function () {
    while (state.session.jobIndex < lab.JOBS.length) lab.runNextJob(state.session);
    state.selectedJob = 5;
    renderLoop();
  });
  el("reset-btn").addEventListener("click", resetLoop);
  el("edit-toggles").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-edit]");
    if (!btn) return;
    var id = btn.getAttribute("data-edit");
    var idx = state.edits.indexOf(id);
    if (idx === -1) state.edits.push(id);
    else state.edits.splice(idx, 1);
    state.applied = false;
    renderEdits();
    renderPort();
  });
  el("apply-btn").addEventListener("click", function () {
    state.applied = true;
    renderEdits();
    renderPort();
  });
  el("edit-reset-btn").addEventListener("click", function () {
    state.edits = lab.POLICY_EDITS.map(function (edit) { return edit.id; });
    state.applied = false;
    renderEdits();
    renderPort();
  });
  el("model-switch").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-model]");
    if (!btn) return;
    state.modelId = btn.getAttribute("data-model");
    renderPort();
    if (state.applied) renderEdits();
  });
  el("task-volume").addEventListener("input", function () {
    state.volume = Number(el("task-volume").value);
    renderPareto();
  });
  el("pass-k").addEventListener("input", function () {
    state.k = Number(el("pass-k").value);
    renderPareto();
  });
  el("ram-switch").addEventListener("click", function (event) {
    var btn = event.target.closest("button[data-ram]");
    if (!btn) return;
    state.ram = Number(btn.getAttribute("data-ram"));
    renderPareto();
  });

  renderLoop();
  renderEdits();
  renderPort();
  renderPareto();
})();
