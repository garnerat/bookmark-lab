// Tallyroom Agent CI Cost Lab. Simulation lives in AgentCiCostLab.
(function () {
  "use strict";

  var lab = globalThis.AgentCiCostLab;
  var flags = lab.blankFlags();
  var selectedTarget = "retry";
  var shardCount = 4;

  function el(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function stat(label, value) {
    return '<div class="stat"><span>' + escapeHtml(label) + "</span><strong>" + escapeHtml(value) + "</strong></div>";
  }

  function renderBaseline() {
    var base = lab.simulate(lab.blankFlags());
    el("baseline-stats").innerHTML = [
      stat("Runner-hours / week", lab.formatHours(base.hours)),
      stat("Jobs / week", lab.formatJobs(base.jobs)),
      stat("Example $ / month", lab.formatMoney(base.monthly)),
      stat("Median feedback", lab.formatMinutes(base.feedback))
    ].join("");
    el("baseline-note").textContent =
      lab.PRS_PER_DAY + " agent PRs/day × " + lab.PUSHES_PER_PR +
      " pushes, " + lab.JOBS_PER_PR_RUN + " jobs per PR run, plus a full suite after " +
      lab.MERGES_PER_WEEK + " example merges. Rate: $" + lab.RATE_PER_MINUTE.toFixed(3) +
      " per runner-minute. Made-up example data.";
  }

  function renderTechniques() {
    el("technique-list").innerHTML = lab.TECHNIQUES.map(function (technique, index) {
      var checked = flags[technique.id] ? " checked" : "";
      return '<article class="technique-card">' +
        '<label class="technique"><input type="checkbox" data-id="' + escapeHtml(technique.id) + '"' + checked + ">" +
        "<span><strong>" + (index + 1) + ". " + escapeHtml(technique.name) + "</strong><br>" +
        '<span class="hint">' + escapeHtml(technique.blurb) + "</span></span></label></article>";
    }).join("");
  }

  function barRow(label, before, after, format, max) {
    var beforePct = max <= 0 ? 0 : Math.max(2, (before / max) * 100);
    var afterPct = max <= 0 ? 0 : Math.max(2, (after / max) * 100);
    return '<div class="bar-block">' +
      "<p class=\"bar-label\">" + escapeHtml(label) + "</p>" +
      '<div class="bar-line"><span>Before</span><div class="bar-track"><div class="bar before" style="width:' + beforePct + '%"></div></div><strong>' + escapeHtml(format(before)) + "</strong></div>" +
      '<div class="bar-line"><span>After</span><div class="bar-track"><div class="bar after" style="width:' + afterPct + '%"></div></div><strong>' + escapeHtml(format(after)) + "</strong></div>" +
      "</div>";
  }

  function renderBill() {
    var result = lab.simulate(flags);
    el("live-stats").innerHTML = [
      stat("Runner-hours / week", lab.formatHours(result.hours)),
      stat("Example $ / month", lab.formatMoney(result.monthly)),
      stat("Median feedback", lab.formatMinutes(result.feedback)),
      stat("Jobs / week", lab.formatJobs(result.jobs))
    ].join("");
    el("save-note").textContent = result.enabledCount === 0
      ? "No techniques on. This is Tallyroom’s baseline week. Made-up example data."
      : result.enabledCount + " technique" + (result.enabledCount === 1 ? "" : "s") +
        " on. Runner-hours down " + lab.formatPct(result.hoursSavedPct) +
        " from the baseline. Effects stack by multiplying remaining work, not by adding percents.";
    el("bars").innerHTML = [
      barRow("Runner-hours / week", result.baselineHours, result.hours, lab.formatHours, result.baselineHours),
      barRow("Example $ / month", result.baselineMonthly, result.monthly, lab.formatMoney, result.baselineMonthly),
      barRow("Median feedback (min)", result.baselineFeedback, result.feedback, function (v) { return lab.formatMinutes(v); }, result.baselineFeedback)
    ].join("");
  }

  function renderGraph() {
    el("module-grid").innerHTML = lab.CHANGE_TARGETS.map(function (target) {
      var pressed = target.id === selectedTarget ? "true" : "false";
      var klass = "module" + (target.id === selectedTarget ? " selected" : "") +
        (target.kind === "uncertain" ? " uncertain" : "") +
        (target.kind === "fixture" ? " fixture" : "");
      return '<button type="button" class="' + klass + '" data-target="' + escapeHtml(target.id) +
        '" aria-pressed="' + pressed + '"><span class="file">' + escapeHtml(target.file) +
        "</span><span>" + escapeHtml(target.label) + "</span></button>";
    }).join("");
  }

  function renderSelection() {
    var pick = lab.selectTests(selectedTarget);
    el("select-reason").textContent = pick.reason;
    el("select-status").textContent = pick.fallback
      ? "Confidence low → run full suite. " + pick.selected.length + " suites selected, 0 skipped."
      : "Confidence high. " + pick.selected.length + " suites selected, " + pick.skipped.length + " skipped.";
    el("select-status").className = pick.fallback ? "status warn" : "status good";
    function list(suites, kind) {
      if (!suites.length) return "<li class=\"hint\">None</li>";
      return suites.map(function (suite) {
        return '<li class="' + kind + '">' + escapeHtml(suite) + "</li>";
      }).join("");
    }
    el("selected-list").innerHTML = list(pick.selected, "run");
    el("skipped-list").innerHTML = list(pick.skipped, "skip");
  }

  function renderShardColumn(title, packed) {
    var max = packed.wallClock;
    var rows = packed.shards.map(function (shard) {
      var pct = max <= 0 ? 0 : Math.max(4, (shard.total / max) * 100);
      var names = shard.items.map(function (item) { return item.suite.replace(".test.ts", ""); }).join(", ");
      return '<div class="shard">' +
        "<p><strong>Shard " + shard.id + "</strong> · " + lab.formatMinutes(shard.total) +
        " <span class=\"hint\">(" + lab.formatMinutes(shard.work) + " tests + " +
        lab.formatMinutes(shard.setup) + " setup)</span></p>" +
        '<div class="bar-track"><div class="bar shard-bar" style="width:' + pct + '%"></div></div>' +
        '<p class="hint">' + escapeHtml(names || "empty") + "</p></div>";
    }).join("");
    return '<div class="shard-col"><h3>' + escapeHtml(title) + "</h3>" +
      "<p>Wall-clock = longest shard: <strong>" + lab.formatMinutes(packed.wallClock) + "</strong></p>" +
      rows + "</div>";
  }

  function renderPacking() {
    var comparison = lab.packComparison(shardCount);
    el("shard-count-label").textContent = String(comparison.shardCount);
    el("shard-range").value = String(comparison.shardCount);
    el("pack-note").textContent = comparison.waitSaved > 0.05
      ? "Same suites, same " + comparison.shardCount + " machines. Balanced packing finishes " +
        lab.formatMinutes(comparison.waitSaved) + " sooner because nobody waits on a stuffed shard."
      : "Same suites, same " + comparison.shardCount + " machines. On this split the naive and balanced clocks are close; try 4 shards to see the straggler.";
    el("pack-visual").innerHTML =
      renderShardColumn("Naive round-robin", comparison.naive) +
      renderShardColumn("Balanced packing", comparison.balanced);
  }

  function refresh() {
    renderBill();
    renderGraph();
    renderSelection();
    renderPacking();
  }

  el("technique-list").addEventListener("change", function (event) {
    var input = event.target;
    if (!input || !input.getAttribute("data-id")) return;
    flags[input.getAttribute("data-id")] = input.checked;
    renderBill();
  });

  el("all-on").addEventListener("click", function () {
    flags = lab.allFlags();
    renderTechniques();
    renderBill();
  });

  el("reset").addEventListener("click", function () {
    flags = lab.blankFlags();
    renderTechniques();
    renderBill();
  });

  el("module-grid").addEventListener("click", function (event) {
    var button = event.target.closest("[data-target]");
    if (!button) return;
    selectedTarget = button.getAttribute("data-target");
    renderGraph();
    renderSelection();
  });

  el("shard-range").addEventListener("input", function () {
    shardCount = Number(el("shard-range").value) || 4;
    renderPacking();
  });

  el("copy-install").addEventListener("click", function () {
    var command = lab.INSTALL_COMMAND;
    function done(ok) {
      el("copy-note").textContent = ok ? "Copied the install command." : "Copy failed. Select the command and copy it yourself.";
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(command).then(function () { done(true); }, function () { done(false); });
    } else {
      done(false);
    }
  });

  renderBaseline();
  renderTechniques();
  refresh();
})();
