// Maple Paw Veterinary Clinic Tailnet ACL Audit Lab. Evaluation lives in TailnetAclAuditLab.
(function () {
  "use strict";

  var lab = globalThis.TailnetAclAuditLab;
  var currentPolicy = null;

  function el(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function stat(label, value) {
    return '<div class="stat"><span>' + escapeHtml(label) + "</span><strong>" + escapeHtml(String(value)) + "</strong></div>";
  }

  function loadPreset(id) {
    el("policy").value = lab.PRESETS[id].text;
    runEvaluate();
  }

  function runEvaluate() {
    var report = lab.evaluate(el("policy").value);
    if (!report.ok) {
      el("parse-note").textContent = report.error;
      el("parse-note").className = "hint bad";
      return;
    }
    currentPolicy = report.policy;
    el("parse-note").textContent = "Policy parsed. " + report.findings.length + " finding(s).";
    el("parse-note").className = "hint";
    render(report);
  }

  function render(report) {
    el("stats").innerHTML =
      stat("Blast score", report.blast.score + " / 100") +
      stat("Severity", report.blast.severity) +
      stat("Critical findings", report.criticalCount) +
      stat("Agent reach", report.blast.devices.length + " devices");
    el("severity-line").textContent = report.compiled.defaultAllowAll
      ? "Allow-all is on. Every tailnet device can open every listed port."
      : "Deny-by-default is in effect for anything the policy does not grant.";

    if (!report.blast.devices.length) {
      el("blast").innerHTML = "<p>If <code>agent-vps</code> is compromised, this policy lets it start no connections to the other listed devices. Score " +
        report.blast.score + " (" + escapeHtml(report.blast.severity) + ").</p>";
    } else {
      el("blast").innerHTML = "<p>Score <strong>" + report.blast.score + "</strong> (" +
        escapeHtml(report.blast.severity) + "). The agent server can open " +
        report.blast.portCount + " port(s) on " + report.blast.devices.length +
        " device(s), including " + report.blast.lanCount + " clinic LAN host(s).</p><ul class=\"blast-list\">" +
        report.blast.devices.map(function (hit) {
          return "<li><strong>" + escapeHtml(hit.label) + "</strong>" +
            (hit.lan ? " · clinic LAN" : "") + " · ports " +
            escapeHtml(hit.ports.map(lab.portLabel).join(", ")) +
            (hit.sensitive.length ? " · sensitive: " + escapeHtml(hit.sensitive.map(lab.portLabel).join(", ")) : "") +
            "</li>";
        }).join("") + "</ul>";
    }

    el("findings").innerHTML = report.findings.map(function (finding) {
      var button = finding.fixId
        ? '<button type="button" data-fix="' + escapeHtml(finding.fixId) + '">' + escapeHtml(finding.fixLabel) + "</button>"
        : "";
      return '<article class="finding ' + escapeHtml(finding.severity) + '"><p class="sev">' +
        escapeHtml(finding.severity) + "</p><h3>" + escapeHtml(finding.title) + "</h3><p>" +
        escapeHtml(finding.detail) + "</p>" + button + "</article>";
    }).join("");

    var openRows = report.matrix.filter(function (row) { return row.open; });
    el("matrix-body").innerHTML = (openRows.length ? openRows : report.matrix.slice(0, 8)).map(function (row) {
      var cls = row.fromAgent ? "agent" : (row.lan ? "lan" : "");
      return '<tr class="' + cls + '"><td data-label="From">' + escapeHtml(row.fromLabel) +
        '</td><td data-label="To">' + escapeHtml(row.toLabel) + (row.lan ? " (LAN)" : "") +
        '</td><td data-label="Ports">' + escapeHtml(row.open ? row.ports.map(lab.portLabel).join(", ") : "blocked") +
        "</td></tr>";
    }).join("");

    renderGraph(report.graph);
    el("restatement").innerHTML = report.restatement.map(function (line) {
      return "<li>" + escapeHtml(line) + "</li>";
    }).join("");
  }

  function renderGraph(graph) {
    var svg = el("graph");
    var byId = {};
    graph.nodes.forEach(function (node) { byId[node.id] = node; });
    var colors = { critical: "#8d2f2f", high: "#b4532a", warn: "#8a5a12", ok: "#2f5d50" };
    var parts = [];
    graph.edges.forEach(function (edge) {
      var a = byId[edge.from];
      var b = byId[edge.to];
      if (!a || !b) return;
      parts.push('<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y +
        '" stroke="' + colors[edge.risk] + '" stroke-width="' + (edge.risk === "critical" ? 2.4 : 1.4) +
        '" opacity="0.85"></line>');
    });
    graph.nodes.forEach(function (node) {
      var fill = node.kind === "agent" ? "#8d2f2f" : (node.kind === "lan" ? "#6b4a2f" : "#2f5d50");
      parts.push('<circle cx="' + node.x + '" cy="' + node.y + '" r="22" fill="' + fill + '"></circle>');
      parts.push('<text x="' + node.x + '" y="' + (node.y + 38) + '" text-anchor="middle" font-size="11" fill="#1b2420">' +
        escapeHtml(node.label) + "</text>");
    });
    svg.innerHTML = parts.join("");
  }

  function applyFix(fixId) {
    if (!currentPolicy) runEvaluate();
    if (!currentPolicy) return;
    var next = lab.applyFix(currentPolicy, fixId);
    currentPolicy = next;
    el("policy").value = lab.stringifyPolicy(next);
    runEvaluate();
  }

  el("load-allow-all").addEventListener("click", function () { loadPreset("allow-all"); });
  el("load-hardened").addEventListener("click", function () { loadPreset("hardened"); });
  el("load-half").addEventListener("click", function () { loadPreset("half-fixed"); });
  el("evaluate").addEventListener("click", runEvaluate);
  el("findings").addEventListener("click", function (event) {
    var button = event.target.closest("button[data-fix]");
    if (button) applyFix(button.getAttribute("data-fix"));
  });

  loadPreset("allow-all");
})();
