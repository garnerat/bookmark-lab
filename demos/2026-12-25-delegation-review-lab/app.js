// Cinderbox Coffee Co. Delegation Review Lab. Rules live in DelegationReviewLab.
(function () {
  "use strict";

  var lab = globalThis.DelegationReviewLab;
  var state = {
    ticketId: "webhook",
    briefMode: "goal",
    pipelineStep: -1,
    selectedFinding: "",
    verdicts: {},
    compareMode: "triage",
    built: false,
    opsAction: "",
    diyChoice: ""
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

  function ticket() { return lab.ticketById(state.ticketId); }

  function findings() { return lab.findingsFor(state.ticketId, state.briefMode); }

  function setOutcome(node, text, kind) {
    node.textContent = text;
    node.className = "outcome" + (kind ? " " + kind : "");
  }

  function resetTicketState() {
    state.pipelineStep = -1;
    state.selectedFinding = "";
    state.verdicts = {};
    state.built = false;
    state.opsAction = "";
    state.diyChoice = "";
    var list = findings();
    if (list.length) state.selectedFinding = list[0].id;
  }

  function renderRoles() {
    el("role-list").innerHTML = lab.ROLES.map(function (role) {
      return '<article class="role ' + role.id + '"><strong>' + escapeHtml(role.model) +
        "</strong><span>" + escapeHtml(role.job) + "</span><span>" + escapeHtml(role.trust) + "</span></article>";
    }).join("");
  }

  function renderTickets() {
    el("ticket-list").innerHTML = lab.TICKETS.map(function (row) {
      var pressed = row.id === state.ticketId ? "true" : "false";
      return '<button type="button" data-ticket="' + row.id + '" aria-pressed="' + pressed + '"><strong>' +
        escapeHtml(row.code + " · " + row.title) + "</strong><span>" + escapeHtml(row.summary) + "</span></button>";
    }).join("");
    var t = ticket();
    el("ticket-status").textContent = t.code + " · " + t.title + " · " + t.files.join(", ");
  }

  function renderGate() {
    var gate = lab.sizeGate(state.ticketId);
    el("gate-stats").innerHTML =
      stat("Brief length", gate.briefChars + " chars") +
      stat("Diff length", gate.diffChars + " chars") +
      stat("Mechanical", gate.mechanical ? "yes" : "no") +
      stat("Gate", gate.decision === "diy" ? "Do it yourself" : "Delegate");
    setOutcome(el("gate-note"), gate.who + ". " + gate.reason, gate.decision === "diy" ? "warn" : "good");

    var hits = ticket().neverHits;
    el("never-list").innerHTML = lab.NEVER_DELEGATES.map(function (row) {
      var hit = hits.indexOf(row.id) !== -1 ? " hit" : "";
      return '<li class="' + hit.trim() + '"><strong>' + escapeHtml(row.title) + "</strong><span>" +
        escapeHtml(row.detail) + "</span></li>";
    }).join("");

    el("ops-panel").hidden = state.ticketId !== "migration";
    el("diy-panel").hidden = state.ticketId !== "shipping";
    el("delegate-migrate").setAttribute("aria-pressed", state.opsAction === "prod-migrate" ? "true" : "false");
    el("delegate-secrets").setAttribute("aria-pressed", state.opsAction === "read-secrets" ? "true" : "false");
    el("keep-ops").setAttribute("aria-pressed", state.opsAction === "keep" ? "true" : "false");
    el("edit-direct").setAttribute("aria-pressed", state.diyChoice === "direct" ? "true" : "false");
    el("spawn-anyway").setAttribute("aria-pressed", state.diyChoice === "spawn" ? "true" : "false");

    if (state.ticketId === "migration") {
      var ops = lab.neverDelegateState("migration", state.opsAction);
      if (!state.opsAction) setOutcome(el("ops-note"), ops.message, "");
      else if (ops.blocked) setOutcome(el("ops-note"), ops.message, "bad");
      else setOutcome(el("ops-note"), "Opus keeps production apply and secrets. Sol’s migration file and test log stay evidence, not a deploy.", "good");
    }
    if (state.ticketId === "shipping") {
      if (state.diyChoice === "direct") {
        setOutcome(el("diy-note"), "Opus edits line 12. No brief, no Sol spawn, no extra review committee.", "good");
      } else if (state.diyChoice === "spawn") {
        setOutcome(el("diy-note"), "Sol rediscovers shipping.js, writes the same one-line diff, and still needs a review round. The brief was longer than the change.", "warn");
      } else {
        setOutcome(el("diy-note"), "The gate recommends editing directly. Spawning anyway is allowed so the overhead is visible.", "");
      }
    }
  }

  function briefText() {
    var t = ticket();
    if (state.briefMode === "prescriptive") {
      return "Prescriptive prompt\n\n" + t.prescriptive + (t.trapName ? "\n\nUnnamed trap: " + t.trapName : "");
    }
    return "1. Goal & why\n" + t.goalBrief.goal +
      "\n\n2. Binding constraints & traps\n" + t.goalBrief.constraints +
      "\n\n3. Proof / done-when\n" + t.goalBrief.proof;
  }

  function renderBrief() {
    el("brief-mode").innerHTML = [
      { id: "goal", name: "3-part goal brief" },
      { id: "prescriptive", name: "Prescriptive prompt" }
    ].map(function (row) {
      var pressed = row.id === state.briefMode ? "true" : "false";
      return '<button type="button" data-brief="' + row.id + '" aria-pressed="' + pressed + '">' +
        escapeHtml(row.name) + "</button>";
    }).join("");
    el("brief-text").textContent = briefText();
  }

  function renderPipeline() {
    var steps = lab.pipelineFor(state.ticketId, state.briefMode);
    el("pipeline-list").innerHTML = steps.map(function (step, index) {
      var cls = "";
      if (index < state.pipelineStep) cls = "fired";
      if (index === state.pipelineStep) cls = "win";
      var role = lab.roleById(step.role);
      return '<li class="' + cls + '"><strong>' + escapeHtml(step.title) + " · " + escapeHtml(role.model) +
        "</strong><span>" + escapeHtml(step.detail) + "</span></li>";
    }).join("");

    if (!state.built) {
      el("build-snippet").hidden = true;
      setOutcome(el("build-note"), "Pick a brief style, then run the handoff. CBX-1842 is the trap ticket: a prescriptive cancel prompt ships the wrong pause.", "");
      return;
    }
    var build = lab.buildResult(state.ticketId, state.briefMode);
    el("build-snippet").hidden = false;
    el("build-snippet").textContent = build.snippet;
    setOutcome(el("build-note"), build.headline + " " + build.detail, build.trapped ? "bad" : "good");
  }

  function verdictLabel(finding) {
    var v = state.verdicts[finding.id];
    if (!v) return "Awaiting refutation";
    if (v === "upheld") return "Upheld (real blocker)";
    if (v === "downgraded") return "Downgraded";
    return "Refuted (paranoid false positive)";
  }

  function renderFindings() {
    var list = findings();
    if (!list.length) {
      el("finding-list").innerHTML = '<p class="hint">This ticket has no reviewer findings to triage. Use the size gate or the never-delegates panel.</p>';
      el("finding-inspector").innerHTML = "<p>Switch to CBX-1842 or CBX-1901 to step through Astra and Neon findings.</p>";
      el("triage-stats").innerHTML = stat("Findings", "0") + stat("Pending", "0");
      setOutcome(el("triage-note"), "Refutation triage is the coding-review path. Migration and the one-line config ticket keep judgment with Opus without a finding list.", "");
      el("refute-btn").disabled = true;
      el("refute-all").disabled = true;
      return;
    }
    el("refute-btn").disabled = false;
    el("refute-all").disabled = false;
    if (!state.selectedFinding) state.selectedFinding = list[0].id;
    el("finding-list").innerHTML = list.map(function (finding) {
      var pressed = finding.id === state.selectedFinding ? "true" : "false";
      var role = lab.roleById(finding.reviewer);
      var v = state.verdicts[finding.id] || "pending";
      return '<button type="button" data-finding="' + finding.id + '" aria-pressed="' + pressed + '"><strong>' +
        escapeHtml(role.model + " · claimed " + finding.claimed + " · " + finding.title) +
        '</strong><span class="badge ' + v + '">' + escapeHtml(verdictLabel(finding)) + "</span><span>" +
        escapeHtml(finding.claim) + "</span></button>";
    }).join("");

    var current = lab.findingById(state.ticketId, state.selectedFinding, state.briefMode) || list[0];
    var checked = state.verdicts[current.id] ? lab.refuteFinding(state.ticketId, current.id, state.briefMode) : null;
    var html = "<p><strong>" + escapeHtml(current.title) + "</strong></p>" +
      "<p>Claimed severity " + escapeHtml(current.claimed) + " · " + escapeHtml(current.age) + "</p>" +
      "<p>" + escapeHtml(current.claim) + "</p>" +
      "<p>If true: " + escapeHtml(current.harmIfTrue) + "</p>";
    if (checked) {
      html += "<p><strong>" + escapeHtml(checked.label) + "</strong> · final severity " +
        escapeHtml(checked.finalSeverity) + "</p>" +
        "<p>Primary evidence · " + escapeHtml(checked.evidenceKind) + "</p>" +
        "<pre class=\"formula\">" + escapeHtml(checked.evidence) + "</pre>" +
        "<p>" + escapeHtml(checked.check) + "</p>" +
        "<p>" + escapeHtml(checked.why) + "</p>";
    } else {
      html += "<p>Run the Refutation Check to open the " + escapeHtml(current.evidenceKind) + " and let Opus accept, downgrade, or refute the claim.</p>";
    }
    el("finding-inspector").innerHTML = html;

    var counts = lab.tally(list, state.verdicts);
    el("triage-stats").innerHTML =
      stat("Upheld", counts.upheld) +
      stat("Downgraded", counts.downgraded) +
      stat("Refuted", counts.refuted) +
      stat("Pending", counts.pending);
    if (counts.pending) {
      setOutcome(el("triage-note"), counts.pending + " finding" + (counts.pending === 1 ? "" : "s") + " still waiting on primary evidence.", "warn");
    } else {
      setOutcome(el("triage-note"), "Triage complete: " + counts.upheld + " upheld, " + counts.downgraded + " downgraded, " + counts.refuted + " refuted.", "good");
    }
  }

  function renderCompare() {
    var modes = lab.compareModes(state.ticketId, state.briefMode);
    el("compare-mode").innerHTML = ["self", "blind", "triage"].map(function (id) {
      var row = modes[id];
      var pressed = id === state.compareMode ? "true" : "false";
      return '<button type="button" data-compare="' + id + '" aria-pressed="' + pressed + '">' +
        escapeHtml(row.name) + "</button>";
    }).join("");
    var row = modes[state.compareMode];
    el("compare-stats").innerHTML =
      stat("Bugs shipped", row.bugsShipped) +
      stat("False fixes", row.falseFixes) +
      stat("Simulated minutes", row.churnMin) +
      stat("Outcome", row.outcome);
    var kind = row.outcome === "ship" ? "good" : row.outcome === "churn" ? "warn" : "bad";
    setOutcome(el("compare-note"), row.detail, kind);
  }

  function render() {
    renderTickets();
    renderGate();
    renderBrief();
    renderPipeline();
    renderFindings();
    renderCompare();
  }

  function runHandoff(all) {
    var steps = lab.pipelineFor(state.ticketId, state.briefMode);
    state.built = true;
    state.pipelineStep = all ? steps.length - 1 : Math.min(state.pipelineStep + 1, steps.length - 1);
    if (state.pipelineStep < 0) state.pipelineStep = 0;
    render();
  }

  function refuteOne(id) {
    var result = lab.refuteFinding(state.ticketId, id, state.briefMode);
    if (!result) return;
    state.verdicts[id] = result.verdict;
    state.selectedFinding = id;
  }

  document.addEventListener("click", function (event) {
    var ticketBtn = event.target.closest("[data-ticket]");
    if (ticketBtn) {
      state.ticketId = ticketBtn.getAttribute("data-ticket");
      resetTicketState();
      render();
      return;
    }
    var briefBtn = event.target.closest("[data-brief]");
    if (briefBtn) {
      state.briefMode = briefBtn.getAttribute("data-brief");
      resetTicketState();
      render();
      return;
    }
    var findingBtn = event.target.closest("[data-finding]");
    if (findingBtn) {
      state.selectedFinding = findingBtn.getAttribute("data-finding");
      render();
      return;
    }
    var compareBtn = event.target.closest("[data-compare]");
    if (compareBtn) {
      state.compareMode = compareBtn.getAttribute("data-compare");
      render();
    }
  });

  el("run-build").addEventListener("click", function () { runHandoff(false); });
  el("run-all").addEventListener("click", function () { runHandoff(true); });
  el("reset-lab").addEventListener("click", function () {
    resetTicketState();
    render();
  });
  el("refute-btn").addEventListener("click", function () {
    if (state.selectedFinding) refuteOne(state.selectedFinding);
    render();
  });
  el("refute-all").addEventListener("click", function () {
    findings().forEach(function (finding) { refuteOne(finding.id); });
    render();
  });
  el("delegate-migrate").addEventListener("click", function () {
    state.opsAction = "prod-migrate";
    render();
  });
  el("delegate-secrets").addEventListener("click", function () {
    state.opsAction = "read-secrets";
    render();
  });
  el("keep-ops").addEventListener("click", function () {
    state.opsAction = "keep";
    render();
  });
  el("edit-direct").addEventListener("click", function () {
    state.diyChoice = "direct";
    state.built = true;
    state.pipelineStep = lab.pipelineFor("shipping", state.briefMode).length - 1;
    render();
  });
  el("spawn-anyway").addEventListener("click", function () {
    state.diyChoice = "spawn";
    render();
  });

  renderRoles();
  resetTicketState();
  render();
})();
