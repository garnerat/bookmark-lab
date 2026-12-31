// Fernbrook Landscaping Harness Rot Ablation Lab. Simulation lives in HarnessRotAblationLab.
(function () {
  "use strict";

  var lab = globalThis.HarnessRotAblationLab;
  var modelId = "current";
  var enabled = lab.defaultEnabled();
  var ablation = null;
  var proposal = null;

  function el(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function currentModel() {
    var checked = document.querySelector('input[name="model"]:checked');
    return checked ? checked.value : "current";
  }

  function renderStats(result) {
    el("stats").innerHTML = [
      stat("Eval pass rate", lab.formatPct(result.passRate) + " · " + result.passed + "/" + result.total),
      stat("Tokens per run", String(result.tokensPerRun)),
      stat("Example monthly cost", lab.formatMoney(result.monthlyCost)),
      stat("Components on", result.enabledCount + " / " + lab.COMPONENTS.length)
    ].join("");
  }

  function stat(label, value) {
    return '<div class="stat"><span>' + escapeHtml(label) + "</span><strong>" + escapeHtml(value) + "</strong></div>";
  }

  function renderModelBlurb() {
    var model = lab.MODELS.filter(function (item) { return item.id === modelId; })[0];
    el("model-blurb").textContent = model.blurb + " Simulated example data.";
  }

  function renderComponents() {
    el("component-list").innerHTML = lab.COMPONENTS.map(function (component) {
      var checked = enabled[component.id] ? " checked" : "";
      return '<article class="component-card">' +
        '<p class="kind">' + escapeHtml(component.kind) + " · " + component.tokens + " tokens</p>" +
        '<label class="component"><input type="checkbox" data-id="' + escapeHtml(component.id) + '"' + checked + ">" +
        "<span><strong>" + escapeHtml(component.name) + "</strong><br>" +
        escapeHtml(component.snippet) + "<br><span class=\"hint\">" + escapeHtml(component.whyAdded) + "</span></span></label>" +
        "</article>";
    }).join("");
  }

  function renderEval(result) {
    el("eval-body").innerHTML = result.results.map(function (row) {
      var klass = row.pass ? "pass" : "fail";
      var text = row.pass ? "Pass" : "Fail";
      return "<tr><td data-label=\"Task\">" + escapeHtml(row.title) + "</td>" +
        "<td data-label=\"Result\" class=\"" + klass + "\">" + text + "</td></tr>";
    }).join("");
  }

  function renderAblation() {
    if (!ablation) {
      el("ablation-empty").hidden = false;
      el("ablation-wrap").hidden = true;
      el("ablation-body").innerHTML = "";
      return;
    }
    el("ablation-empty").hidden = true;
    el("ablation-wrap").hidden = false;
    el("ablation-body").innerHTML = ablation.rows.map(function (row) {
      var delta = lab.formatDeltaTasks(row.passDeltaTasks) + " tasks · " +
        (row.passDeltaRate * 100).toFixed(1) + " pts";
      return "<tr>" +
        "<td data-label=\"Component\"><strong>" + escapeHtml(row.name) + "</strong><br>" +
        escapeHtml(row.kind) + " · " + escapeHtml(row.reason) + "</td>" +
        "<td data-label=\"Pass-rate delta\">" + escapeHtml(delta) + "</td>" +
        "<td data-label=\"Token savings\">" + row.tokenSavings + "</td>" +
        "<td data-label=\"Label\" class=\"label-" + escapeHtml(row.label) + "\">" + escapeHtml(row.label) + "</td>" +
        "</tr>";
    }).join("");
  }

  function renderProposal() {
    el("cleanup-pr").textContent = proposal ? proposal.text : "Run ablation to generate the cleanup PR.";
  }

  function refresh(note) {
    modelId = currentModel();
    var result = lab.evaluate(modelId, enabled);
    renderModelBlurb();
    renderStats(result);
    renderEval(result);
    renderAblation();
    renderProposal();
    el("run-note").textContent = note || ("Showing " + lab.modelLabel(modelId) + " with " + result.enabledCount + " components on. Simulated example data.");
  }

  function runAblation() {
    ablation = lab.ablate(modelId, enabled);
    proposal = lab.cleanupProposal(modelId, enabled);
    refresh("Ablation finished for " + lab.modelLabel(modelId) + ". " + ablation.rows.length + " leave-one-out rows. Simulated example data.");
  }

  document.querySelectorAll('input[name="model"]').forEach(function (input) {
    input.addEventListener("change", function () {
      ablation = null;
      proposal = null;
      refresh();
    });
  });

  el("component-list").addEventListener("change", function (event) {
    var input = event.target;
    if (!input || !input.getAttribute("data-id")) return;
    enabled[input.getAttribute("data-id")] = input.checked;
    ablation = null;
    proposal = null;
    refresh();
  });

  el("run-ablation").addEventListener("click", runAblation);
  el("apply-cleanup").addEventListener("click", function () {
    if (!proposal) runAblation();
    var applied = proposal;
    enabled = lab.cloneEnabled(applied.afterEnabled);
    ablation = applied.ablation;
    proposal = applied;
    renderComponents();
    refresh("Applied Cut items from the proposed cleanup. Investigate items stay on. Simulated example data.");
  });
  el("reset").addEventListener("click", function () {
    enabled = lab.defaultEnabled();
    ablation = null;
    proposal = null;
    renderComponents();
    refresh("Full example harness restored.");
  });

  renderComponents();
  refresh();
})();
