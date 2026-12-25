// Maplewood Dental Studio Skyfall Cascade Lab. Numbers come from SkyfallCascadeLab in model.js.
(function () {
  "use strict";

  var lab = globalThis.SkyfallCascadeLab;
  var state = {
    command: "",
    selectedPreset: "",
    confidence: "balanced",
    visionCache: false,
    treeFresh: true,
    permissionMode: "ask",
    passwordPrompt: false,
    appAllowed: false,
    result: null,
    confirmChoice: ""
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

  function currentOptions() {
    return {
      command: state.command,
      confidence: state.confidence,
      visionCache: state.visionCache,
      treeFresh: state.treeFresh,
      permissionMode: state.permissionMode,
      passwordPrompt: state.passwordPrompt,
      appAllowed: state.appAllowed
    };
  }

  function run(command) {
    state.command = String(command || "").trim();
    state.confirmChoice = "";
    el("command-input").value = state.command;
    state.result = lab.runCascade(currentOptions());
    render();
  }

  function renderPresets() {
    el("preset-list").innerHTML = lab.PRESETS.map(function (preset) {
      var pressed = preset.id === state.selectedPreset ? "true" : "false";
      return '<button type="button" data-preset="' + preset.id + '" aria-pressed="' + pressed + '"><strong>' +
        escapeHtml(preset.command) + "</strong><span>" + escapeHtml(preset.hint) + "</span></button>";
    }).join("");
  }

  function renderConfidence() {
    el("confidence-mode").innerHTML = ["cautious", "balanced", "faster"].map(function (id) {
      var row = lab.confidenceById(id);
      var pressed = id === state.confidence ? "true" : "false";
      return '<button type="button" data-confidence="' + id + '" aria-pressed="' + pressed + '">' +
        escapeHtml(row.name) + "</button>";
    }).join("");
    var preset = lab.confidenceById(state.confidence);
    el("threshold-readout").textContent = preset.name + " · route threshold P ≥ " +
      preset.route.toFixed(2) + " · click threshold P ≥ " + preset.click.toFixed(2) +
      (preset.id === "balanced" ? " (Skyfall defaults)" : " (demo mapping of Skyfall’s named preset)");
  }

  function renderPermissions() {
    el("permission-mode").innerHTML = ["ask", "show", "always"].map(function (id) {
      var row = lab.permissionById(id);
      var pressed = id === state.permissionMode ? "true" : "false";
      return '<button type="button" data-permission="' + id + '" aria-pressed="' + pressed + '">' +
        escapeHtml(row.name) + "</button>";
    }).join("");
  }

  function highlightTarget(target) {
    var nodes = document.querySelectorAll("[data-target]");
    for (var i = 0; i < nodes.length; i++) nodes[i].classList.remove("hit");
    if (!target) return;
    var hit = document.querySelector('[data-target="' + target + '"]');
    if (hit) {
      hit.classList.add("hit");
      if (target === "chart-notes") hit.scrollTop = hit.scrollHeight;
    }
  }

  function renderStages(result) {
    el("stage-list").innerHTML = result.stages.map(function (stage) {
      var cls = [];
      if (stage.fired) cls.push("fired");
      if (result.winningStage === stage.id) cls.push("win");
      return '<li class="' + cls.join(" ") + '"><strong>' + escapeHtml(stage.name) +
        (stage.fired ? " · " + lab.formatMs(stage.ms) : " · skipped") +
        "</strong><span>" + escapeHtml(stage.detail) + "</span></li>";
    }).join("");
  }

  function renderBars(targetId, rows, winnerName, title) {
    if (!rows || !rows.length) {
      el(targetId).innerHTML = "";
      return;
    }
    var html = "<p class=\"hint\">" + escapeHtml(title) + "</p>";
    html += rows.map(function (row) {
      var name = row.name || row.label;
      var pct = Math.round((row.p || 0) * 100);
      var win = name === winnerName || row.id === winnerName ? " win" : "";
      return '<div class="bar-row"><span>' + escapeHtml(name) + '</span><div class="bar-track"><div class="bar-fill' +
        win + '" style="width:' + pct + '%"></div></div><span>' + lab.formatP(row.p) + "</span></div>";
    }).join("");
    el(targetId).innerHTML = html;
  }

  function toneFor(result) {
    if (!result || result.outcome === "idle") return "";
    if (result.outcome === "halt" || result.outcome === "ask") return "warn";
    if (result.irreversible || result.outcome === "confirm") return "warn";
    if (result.outcome === "acted" || result.winningStage === "instant") return "good";
    return "";
  }

  function renderConfirm(result) {
    var card = el("confirm-card");
    var show = result && (result.outcome === "confirm" || result.outcome === "ask" || result.outcome === "preview") && !state.confirmChoice;
    card.hidden = !show;
    if (!show) return;
    el("confirm-copy").textContent = (result.action ? "Proposed: " + result.action + ". " : "") + result.reason;
  }

  function applyConfirm(choice) {
    state.confirmChoice = choice;
    if (!state.result) return;
    if (choice === "stop") {
      state.result.outcome = "stopped";
      state.result.reason = "Stopped. No click or key was posted.";
    } else if (choice === "show") {
      state.result.outcome = "preview";
      state.result.reason = "Just Show Me: the proposed action stays a preview.";
    } else if (choice === "always") {
      state.appAllowed = true;
      state.permissionMode = "always";
      if (state.result.irreversible || state.result.visionFallback) {
        state.result.outcome = "confirm";
        state.result.reason = "Always Allow still waits on irreversible actions and on an explicit click-the screenshot fallback. Confirm again with Allow Once, or Stop.";
        state.confirmChoice = "";
      } else {
        state.result.outcome = "acted";
        state.result.reason = "Always Allow: Maplewood Dental Studio is on the allowed list. Action stayed on this Mac.";
      }
    } else if (choice === "once") {
      if (state.result.halted) {
        state.result.reason = "SystemPrompts still holds the cascade. Allow Once cannot override a password prompt.";
      } else {
        state.result.outcome = "acted";
        state.result.reason = "Allow Once: this step ran in the simulation. The next command still asks.";
      }
    }
    render();
  }

  function renderResult() {
    var result = state.result;
    var live = el("cascade-live");
    live.className = "livebar " + toneFor(result);
    if (!result || !state.command) {
      el("cascade-status").textContent = "Pick a command to light a cascade stage.";
      el("cascade-note").textContent = "";
      el("cascade-note").className = "outcome";
      el("stage-list").innerHTML = "";
      el("latency-stats").innerHTML = "";
      el("route-bars").innerHTML = "";
      el("element-bars").innerHTML = "";
      el("confirm-card").hidden = true;
      highlightTarget(null);
      return;
    }
    el("cascade-status").textContent = result.winningStage
      ? ("Stage: " + result.winningStage + " · " + lab.formatMs(result.latencyMs) + " · " + result.outcome)
      : result.reason;
    el("privacy-readout").innerHTML = "<p><strong>" + escapeHtml(result.privacy.local) +
      "</strong></p><p class=\"hint\">" + escapeHtml(result.privacy.cloudContrast) + "</p>";
    renderStages(result);
    var stats = [
      stat("Latency", lab.formatMs(result.latencyMs)),
      stat("Model calls", String(result.modelCalls)),
      stat("Winning P", lab.formatP(result.p)),
      stat("Outcome", result.outcome)
    ];
    if (result.correctionApplied) stats.push(stat("Settled command", result.settled));
    if (result.shuffledCheck) stats.push(stat("Shuffled-tree", result.shuffledCheck.pass ? "pass" : "fail"));
    if (result.ocrLine) stats.push(stat("OCR line", result.ocrLine));
    el("latency-stats").innerHTML = stats.join("");
    var routeWinner = "";
    if (result.routes && result.routes[0] && result.routes[0].p) {
      routeWinner = result.routes.slice().sort(function (a, b) { return b.p - a.p; })[0].name;
      renderBars("route-bars", result.routes, routeWinner, "Router scores");
    } else {
      el("route-bars").innerHTML = "";
    }
    renderBars("element-bars", result.elements, result.target, "AX / click scores");
    var note = el("cascade-note");
    note.className = "outcome " + toneFor(result);
    var extra = result.breakdown.map(function (row) {
      return row.label + " " + lab.formatMs(row.ms);
    }).join(" · ");
    note.textContent = result.reason + (extra ? " Breakdown: " + extra + "." : "");
    highlightTarget(result.outcome === "halt" ? null : result.target);
    el("password-sheet").hidden = !state.passwordPrompt;
    renderConfirm(result);
    renderPermissions();
  }

  function renderLatency() {
    var rows = lab.latencyRows(el("latency-vision-cache").checked);
    var max = 2200;
    el("latency-chart").innerHTML = rows.map(function (row) {
      var skyW = Math.max(2, Math.round((row.skyfallMs / max) * 100));
      var cloudW = Math.max(2, Math.round((row.cloudMs / max) * 100));
      return '<article class="lat-row"><h3>' + escapeHtml(row.label) + " · " + escapeHtml(row.stage) +
        '</h3><div class="lat-pair"><div class="lat-line"><span>Skyfall</span><div class="bar-track"><div class="bar-fill" style="width:' +
        skyW + '%"></div></div><span>' + lab.formatMs(row.skyfallMs) +
        '</span></div><div class="lat-line"><span>Cloud</span><div class="bar-track"><div class="bar-fill cloud" style="width:' +
        cloudW + '%"></div></div><span>' + lab.formatMs(row.cloudMs) +
        "</span></div></div><p class=\"hint\">" + escapeHtml(row.note) +
        (row.cached ? " · VisionCache on" : "") + "</p></article>";
    }).join("");
  }

  function render() {
    renderPresets();
    renderConfidence();
    renderPermissions();
    el("vision-cache").checked = state.visionCache;
    el("tree-fresh").checked = state.treeFresh;
    el("password-prompt").checked = state.passwordPrompt;
    el("password-sheet").hidden = !state.passwordPrompt;
    renderResult();
    renderLatency();
  }

  el("preset-list").addEventListener("click", function (event) {
    var btn = event.target.closest("[data-preset]");
    if (!btn) return;
    var preset = lab.PRESETS.filter(function (row) { return row.id === btn.getAttribute("data-preset"); })[0];
    if (!preset) return;
    state.selectedPreset = preset.id;
    run(preset.command);
  });

  el("run-btn").addEventListener("click", function () {
    state.selectedPreset = "";
    run(el("command-input").value);
  });

  el("command-input").addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      event.preventDefault();
      state.selectedPreset = "";
      run(el("command-input").value);
    }
  });

  el("confidence-mode").addEventListener("click", function (event) {
    var btn = event.target.closest("[data-confidence]");
    if (!btn) return;
    state.confidence = btn.getAttribute("data-confidence");
    if (state.command) run(state.command);
    else render();
  });

  el("permission-mode").addEventListener("click", function (event) {
    var btn = event.target.closest("[data-permission]");
    if (!btn) return;
    state.permissionMode = btn.getAttribute("data-permission");
    if (state.permissionMode !== "always") state.appAllowed = false;
    if (state.command) run(state.command);
    else render();
  });

  el("vision-cache").addEventListener("change", function () {
    state.visionCache = el("vision-cache").checked;
    el("latency-vision-cache").checked = state.visionCache;
    if (state.command) run(state.command);
    else render();
  });

  el("latency-vision-cache").addEventListener("change", function () {
    state.visionCache = el("latency-vision-cache").checked;
    el("vision-cache").checked = state.visionCache;
    if (state.command) run(state.command);
    else renderLatency();
  });

  el("tree-fresh").addEventListener("change", function () {
    state.treeFresh = el("tree-fresh").checked;
    if (state.command) run(state.command);
    else render();
  });

  el("password-prompt").addEventListener("change", function () {
    state.passwordPrompt = el("password-prompt").checked;
    if (state.command) run(state.command);
    else render();
  });

  el("confirm-card").addEventListener("click", function (event) {
    var btn = event.target.closest("[data-confirm]");
    if (!btn) return;
    applyConfirm(btn.getAttribute("data-confirm"));
  });

  render();
})();
