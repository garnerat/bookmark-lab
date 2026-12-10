(function () {
  "use strict";

  var lab = globalThis.HarnessUnhobblingLab;
  var defaults = lab.defaults();
  var state = {
    ritual: defaults.ritual,
    reviewer: defaults.reviewer,
    delegation: defaults.delegation,
    booster: defaults.booster,
    budget: defaults.budget,
    slim: false
  };

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function read() {
    state.ritual = document.getElementById("ritual").checked;
    state.reviewer = document.getElementById("reviewer").checked;
    state.delegation = document.getElementById("delegation").checked;
    state.booster = document.getElementById("booster").checked;
    state.budget = Number(document.getElementById("budget").value);
  }

  function writeControls() {
    document.getElementById("ritual").checked = state.ritual;
    document.getElementById("reviewer").checked = state.reviewer;
    document.getElementById("delegation").checked = state.delegation;
    document.getElementById("booster").checked = state.booster;
    var budget = document.getElementById("budget");
    budget.value = String(state.budget);
    var label = lab.formatInt(state.budget) + " tokens for this 12-ticket shift";
    budget.setAttribute("aria-valuenow", String(state.budget));
    budget.setAttribute("aria-valuetext", label);
    document.getElementById("budget-readout").textContent = label;
    var tight = state.budget === lab.BUDGET_MIN && state.ritual && state.reviewer && state.delegation && state.booster;
    var roomy = state.budget === lab.BUDGET_MAX && state.ritual && state.reviewer && state.delegation && state.booster;
    var off = state.budget === lab.BUDGET_MAX && !state.ritual && !state.reviewer && !state.delegation && !state.booster;
    document.getElementById("preset-tight").setAttribute("aria-pressed", tight ? "true" : "false");
    document.getElementById("preset-roomy").setAttribute("aria-pressed", roomy ? "true" : "false");
    document.getElementById("preset-off").setAttribute("aria-pressed", off ? "true" : "false");
  }

  function captureOpen() {
    var map = {};
    var nodes = document.querySelectorAll("#tickets details");
    var i;
    for (i = 0; i < nodes.length; i++) map[nodes[i].id] = nodes[i].open;
    return map;
  }

  function stat(label, value, note) {
    return '<article class="stat"><span>' + esc(label) + '</span><strong>' + esc(value) + '</strong><p>' + esc(note) + '</p></article>';
  }

  function renderSummary(result) {
    var bar = document.getElementById("livebar");
    bar.className = "livebar " + (result.handoffCount ? "warn" : "good");
    var headline = result.handoffCount
      ? result.handoffCount + " unread hand-off " + (result.handoffCount === 1 ? "note" : "notes")
      : "Every ticket finished";
    document.getElementById("live-headline").textContent = headline;
    document.getElementById("live-detail").textContent = result.resolvedCount + " of " + result.ticketCount + " resolved. Finished-ticket bill " + lab.formatCents(result.completedExampleCost) + ". Same tickets, rituals off: " + lab.formatCents(result.baselineCompletedExampleCost) + ".";
    var html = "";
    html += stat("Resolved", result.resolvedCount + " of " + result.ticketCount, "Simulated shift");
    html += stat("Late shift", result.lateResolved + " of " + result.lateCount, "Last 5 tickets. Simulated.");
    html += stat("Duplicate lookups", String(result.duplicateCount), "Highlighted in the traces");
    html += stat("Example bill", lab.formatCents(result.completedExampleCost), "Finished tickets only. Cited factors " + result.factorExpression);
    document.getElementById("stats").innerHTML = html;
    var spentPct = result.options.budget ? (result.tokensSpent / result.options.budget) * 100 : 0;
    document.getElementById("meter-fill").style.width = Math.max(0, Math.min(100, spentPct)) + "%";
    document.getElementById("meter").setAttribute("aria-label", lab.formatInt(result.tokensSpent) + " simulated tokens spent of " + lab.formatInt(result.options.budget) + " on the countdown");
    document.getElementById("meter-note").textContent = lab.formatInt(result.tokensSpent) + " simulated tokens spent. " + lab.formatInt(result.countdownEnd) + " left on the countdown. " + result.budgetNote;
    document.getElementById("arithmetic").textContent = lab.arithmetic(result);
  }

  function renderCall(call) {
    var cls = "call";
    if (call.duplicate) cls += " duplicate";
    if (call.kind === "review") cls += " review";
    if (call.keep) cls += " keep";
    var badge = "";
    if (call.duplicate) badge = "Duplicate. ";
    if (call.keep) badge = "Kept rule. ";
    return '<div class="' + cls + '"><p><strong>' + esc(badge + call.label) + '</strong></p><p class="who">' + esc(call.actor) + ' · <code>' + esc(call.tool) + '</code> · ' + esc(call.target) + '</p><p>' + esc(call.note) + '</p></div>';
  }

  function renderTickets(result, openMap, firstPaint) {
    var html = "";
    var openedHandoff = false;
    var i;
    for (i = 0; i < result.tickets.length; i++) {
      var ticket = result.tickets[i];
      var id = "ticket-" + ticket.id;
      var open = false;
      if (firstPaint) {
        if (ticket.id === "TS-2407") open = true;
        if (ticket.status === "handoff" && !openedHandoff) {
          open = true;
          openedHandoff = true;
        }
      } else if (openMap[id]) {
        open = true;
      }
      var dupes = 0;
      var c;
      for (c = 0; c < ticket.calls.length; c++) {
        if (ticket.calls[c].duplicate) dupes += 1;
      }
      var status = ticket.status === "handoff" ? "Unresolved" : "Resolved";
      var when = ticket.late ? "Late shift" : "Early shift";
      var dupeText = dupes === 1 ? "1 duplicate lookup" : dupes + " duplicate lookups";
      html += '<article class="ticket ' + ticket.status + '">';
      html += '<details id="' + esc(id) + '"' + (open ? " open" : "") + '>';
      html += '<summary><span class="kicker">' + esc(ticket.id + " · " + when + " · " + ticket.customer) + '</span><strong>' + esc(ticket.kindLabel + " · " + status) + '</strong><span class="kicker">' + esc(lab.formatInt(ticket.spentTokens) + " tokens · " + lab.formatCents(ticket.exampleCost) + " · " + dupeText) + "</span></summary>";
      html += '<div class="body">';
      html += "<p>" + esc(ticket.summary) + " " + esc(ticket.place) + ", crew " + esc(ticket.crew) + ".</p>";
      html += "<p>Countdown " + esc(lab.formatInt(ticket.countdownBefore)) + " → " + esc(lab.formatInt(ticket.countdownAfter)) + ". Simulated base for a finished ticket is " + esc(lab.formatInt(ticket.baseTokens)) + " tokens.</p>";
      if (ticket.status === "handoff") {
        html += '<div class="note"><p>' + esc(ticket.handoffNote) + "</p></div>";
        html += "<p>No tool calls. Cited cost multipliers are not applied to an unread note. Simulated note cost: " + esc(lab.formatCents(ticket.exampleCost)) + ".</p>";
      } else {
        html += "<p>Example bill: " + esc(lab.formatInt(ticket.baseTokens)) + " × " + esc(lab.formatProduct(ticket.factor)) + " × $" + esc(String(lab.EXAMPLE_PRICE_PER_MILLION)) + " ÷ 1,000,000 = " + esc(lab.formatCents(ticket.exampleCost)) + ". The multiplier is cited. The tokens are simulated.</p>";
        for (c = 0; c < ticket.calls.length; c++) html += renderCall(ticket.calls[c]);
        html += '<div class="done"><p><strong>Completion check</strong></p><p>' + esc(ticket.completion.criteria) + "</p><p>" + esc(ticket.completion.note) + "</p></div>";
      }
      html += "</div></details></article>";
    }
    document.getElementById("tickets").innerHTML = html;
  }

  function renderKept(result) {
    var ticket = lab.resultTicket(result, "TS-2407");
    var tools = lab.toolNames(ticket);
    var issued = tools.indexOf("issue_refund") !== -1;
    var asked = tools.indexOf("request_owner_approval") !== -1;
    var text = ticket.id + " is " + ticket.customer + "'s $" + ticket.refundAmount + " missed cleanup at " + ticket.place + ". Status: " + ticket.status + ". ";
    text += asked ? "The trace asks the owner. " : "The trace does not ask the owner. ";
    text += issued ? "It calls issue_refund, which this rule forbids. " : "It does not call issue_refund. ";
    text += "The $200 rule is not one of the toggles. Turning the rituals off does not remove it.";
    document.getElementById("kept-example").textContent = text;
  }

  function renderPrompt() {
    var text = state.slim ? lab.SLIM_PROMPT : lab.OLD_PROMPT;
    var findings = lab.lint(text);
    var lines = text.split("\n");
    var byLine = {};
    var i;
    for (i = 0; i < findings.length; i++) {
      var key = String(findings[i].lineNumber);
      if (!byLine[key]) byLine[key] = [];
      byLine[key].push(findings[i]);
    }
    var html = "";
    for (i = 0; i < lines.length; i++) {
      var number = i + 1;
      var group = byLine[String(number)] || [];
      var hobble = false;
      var keep = false;
      var g;
      for (g = 0; g < group.length; g++) {
        if (group[g].keep) keep = true;
        else hobble = true;
      }
      var cls = "pline";
      if (hobble) cls += " flag";
      else if (keep) cls += " keep";
      html += '<div class="' + cls + '" id="pline-' + number + '"><span class="ln">' + number + '</span><span>' + (lines[i] ? esc(lines[i]) : " ") + "</span></div>";
    }
    document.getElementById("prompt-block").innerHTML = html;
    var list = "";
    if (state.slim) {
      list += "<p>Hobble lines cleared: boosters, the verification ritual, thinking tags, the 7-step order, mandatory delegation, and the per-call review. The refund rule stays, with when and why.</p>";
    }
    for (i = 0; i < findings.length; i++) {
      var finding = findings[i];
      list += '<article class="finding ' + (finding.keep ? "keep" : "hobble") + '">';
      list += "<h3>" + esc(finding.title) + ' · line <a href="#pline-' + finding.lineNumber + '">' + finding.lineNumber + "</a></h3>";
      list += "<p>" + esc(finding.why) + "</p>";
      list += "<p><strong>Rewrite.</strong> " + esc(finding.rewrite) + "</p>";
      list += "</article>";
    }
    document.getElementById("findings").innerHTML = list;
    var fix = lab.applyFixes();
    var counts = "Old prompt: " + fix.before.nonEmptyLines + " non-empty lines, " + fix.before.words + " words. Slimmed prompt: " + fix.after.nonEmptyLines + " non-empty lines, " + fix.after.words + " words. This sample drops " + fix.wordsCut + " words (" + Math.round(fix.wordPercent) + "%). Simulated count for this prompt only. The source's figure, over 80% of Claude Code's system prompt, is a different measurement.";
    document.getElementById("prompt-counts").textContent = counts;
    var button = document.getElementById("apply-fixes");
    button.textContent = state.slim ? "Show the old prompt" : "Apply fixes";
    button.setAttribute("aria-pressed", state.slim ? "true" : "false");
  }

  function render() {
    var openMap = captureOpen();
    var firstPaint = document.querySelector("#tickets details") === null;
    writeControls();
    var result = lab.runShift(state);
    renderSummary(result);
    renderTickets(result, openMap, firstPaint);
    renderKept(result);
    renderPrompt();
    var jump = document.getElementById("jump-note");
    if (jump) jump.textContent = "";
  }

  function applyPreset(next) {
    state.ritual = next.ritual;
    state.reviewer = next.reviewer;
    state.delegation = next.delegation;
    state.booster = next.booster;
    state.budget = next.budget;
    render();
  }

  document.getElementById("ritual").addEventListener("change", function () { read(); render(); });
  document.getElementById("reviewer").addEventListener("change", function () { read(); render(); });
  document.getElementById("delegation").addEventListener("change", function () { read(); render(); });
  document.getElementById("booster").addEventListener("change", function () { read(); render(); });
  document.getElementById("budget").addEventListener("input", function () { read(); render(); });
  document.getElementById("preset-tight").addEventListener("click", function () {
    applyPreset({ ritual: true, reviewer: true, delegation: true, booster: true, budget: 6000 });
  });
  document.getElementById("preset-roomy").addEventListener("click", function () {
    applyPreset({ ritual: true, reviewer: true, delegation: true, booster: true, budget: 40000 });
  });
  document.getElementById("preset-off").addEventListener("click", function () {
    applyPreset({ ritual: false, reviewer: false, delegation: false, booster: false, budget: 40000 });
  });
  document.getElementById("expand").addEventListener("click", function () {
    var nodes = document.querySelectorAll("#tickets details");
    var i;
    for (i = 0; i < nodes.length; i++) nodes[i].open = true;
  });
  document.getElementById("collapse").addEventListener("click", function () {
    var nodes = document.querySelectorAll("#tickets details");
    var i;
    for (i = 0; i < nodes.length; i++) nodes[i].open = false;
  });
  document.getElementById("show-handoff").addEventListener("click", function () {
    var node = document.querySelector("#tickets .handoff details");
    var note = document.getElementById("jump-note");
    if (!node) {
      note.textContent = "No hand-off note on this shift. Every ticket finished.";
      return;
    }
    node.open = true;
    note.textContent = "";
    node.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.getElementById("show-kept").addEventListener("click", function () {
    var node = document.getElementById("ticket-TS-2407");
    if (!node) return;
    node.open = true;
    node.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.getElementById("apply-fixes").addEventListener("click", function () {
    state.slim = !state.slim;
    renderPrompt();
  });

  render();
})();
