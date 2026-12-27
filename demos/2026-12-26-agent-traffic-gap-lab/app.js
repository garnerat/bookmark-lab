// Hollow Oak Inn Agent Traffic Gap Lab. Classification lives in AgentTrafficGapLab.
(function () {
  "use strict";

  var lab = globalThis.AgentTrafficGapLab;
  var rules = lab.cloneRules();
  var lastText = "";

  function el(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function pct(part, whole) {
    if (!whole) return "0%";
    return (Math.round((part / whole) * 1000) / 10).toFixed(1) + "%";
  }

  function stat(label, value) {
    return '<div class="stat"><span>' + escapeHtml(label) + "</span><strong>" + escapeHtml(String(value)) + "</strong></div>";
  }

  function bar(label, count, max, kind) {
    var width = max ? Math.max(2, Math.round((count / max) * 100)) : 0;
    return '<div class="bar-row"><span>' + escapeHtml(label) + " · " + count +
      '</span><div class="track"><span class="fill' + (kind ? " " + kind : "") +
      '" style="width:' + width + '%"></span></div></div>';
  }

  function categoryOptions(selected) {
    return lab.CATEGORIES.map(function (cat) {
      return '<option value="' + cat.id + '"' + (cat.id === selected ? " selected" : "") + ">" +
        escapeHtml(cat.label) + "</option>";
    }).join("");
  }

  function renderRules() {
    var body = el("rules-body");
    body.innerHTML = rules.map(function (rule, index) {
      return "<tr data-index=\"" + index + "\">" +
        "<td data-label=\"Regex\"><input data-field=\"pattern\" value=\"" + escapeHtml(rule.pattern) + "\" aria-label=\"Regex for rule " + (index + 1) + "\"></td>" +
        "<td data-label=\"Category\"><select data-field=\"category\" aria-label=\"Category for rule " + (index + 1) + "\">" + categoryOptions(rule.category) + "</select></td>" +
        "<td data-label=\"Note\"><input data-field=\"note\" value=\"" + escapeHtml(rule.note || "") + "\" aria-label=\"Note for rule " + (index + 1) + "\"></td>" +
        "<td data-label=\"Remove\"><button type=\"button\" data-remove=\"" + index + "\" aria-label=\"Remove rule " + (index + 1) + "\">Remove</button></td>" +
        "</tr>";
    }).join("");
  }

  function readRulesFromTable() {
    var next = [];
    Array.prototype.forEach.call(el("rules-body").querySelectorAll("tr"), function (row, index) {
      next.push({
        id: (rules[index] && rules[index].id) || ("rule-" + index),
        pattern: row.querySelector("[data-field=pattern]").value,
        category: row.querySelector("[data-field=category]").value,
        note: row.querySelector("[data-field=note]").value
      });
    });
    rules = next;
  }

  function renderResults(report) {
    var root = el("results");
    if (!report.cdnTotal) {
      root.innerHTML = "<p class=\"hint\">No combined-log lines parsed. Paste lines that look like <code>host - - [time] \"GET /path HTTP/1.1\" 200 123 \"referrer\" \"user agent\"</code>.</p>";
      return;
    }
    var maxCat = 0;
    lab.CATEGORIES.forEach(function (cat) {
      if (report.categoryCounts[cat.id] > maxCat) maxCat = report.categoryCounts[cat.id];
    });
    var catBars = lab.CATEGORIES.map(function (cat) {
      return bar(cat.label, report.categoryCounts[cat.id], maxCat, cat.id);
    }).join("");
    var maxBot = report.botCounts.length ? report.botCounts[0].count : 0;
    var botBars = report.botCounts.slice(0, 12).map(function (row) {
      return bar(row.key, row.count, maxBot);
    }).join("") || "<p class=\"hint\">No named bots in this log.</p>";
    var maxAgent = report.agentPages.length ? report.agentPages[0].count : 0;
    var agentBars = report.agentPages.map(function (row) {
      return bar(row.key, row.count, maxAgent);
    }).join("") || "<p class=\"hint\">No agent hits in this log.</p>";
    var sources = report.sessions.bySource;
    var sourceMax = Math.max(sources.ChatGPT, sources.Claude, sources.Perplexity, 1);
    var sourceBars = ["ChatGPT", "Claude", "Perplexity"].map(function (name) {
      return bar(name, sources[name] || 0, sourceMax);
    }).join("");

    root.innerHTML =
      '<div class="stats">' +
        stat("CDN requests", report.cdnTotal) +
        stat("Pixel pageviews", report.pixelTotal) +
        stat("Invisible to the pixel", report.invisible) +
        stat("Share invisible", (Math.round(report.invisiblePct * 10) / 10).toFixed(1) + "%") +
      "</div>" +
      '<div class="views">' +
        '<div class="panel"><h3>Pixel view</h3><p>Human HTML pageviews a browser tag would count.</p>' +
          stat("Counted visits", report.pixelTotal) +
          "<p class=\"hint\">Top pages the pixel would see</p>" +
          (report.pixelPages.map(function (row) { return bar(row.key, row.count, report.pixelPages[0] ? report.pixelPages[0].count : 0, "human"); }).join("") || "<p class=\"hint\">None</p>") +
        "</div>" +
        '<div class="panel"><h3>CDN view</h3><p>Every parsed request in the access log.</p>' +
          stat("Logged requests", report.cdnTotal) +
          "<p class=\"hint\">" + pct(report.invisible, report.cdnTotal) + " of logged traffic never fires the pixel.</p>" +
        "</div>" +
      "</div>" +
      "<h3>Breakdown by category</h3><div class=\"bars\">" + catBars + "</div>" +
      "<h3>Breakdown by bot</h3><div class=\"bars\">" + botBars + "</div>" +
      "<h3>Top pages agents hit</h3><div class=\"bars\">" + agentBars + "</div>" +
      "<h3>AI-referred human sessions</h3>" +
      '<div class="stats">' +
        stat("Human sessions", report.sessions.humanSessions) +
        stat("AI-referred sessions", report.sessions.referredSessions) +
      "</div>" +
      '<div class="bars">' + sourceBars + "</div>";
  }

  function setParseNote(report) {
    var note = el("parse-note");
    var bits = [report.parsed + " lines classified"];
    if (report.skipped) bits.push(report.skipped + " lines skipped");
    note.textContent = bits.join(" · ");
  }

  function analyzeNow() {
    readRulesFromTable();
    var compiled = lab.compileRules(rules);
    var ruleNote = el("rule-note");
    if (compiled.errors.length) {
      ruleNote.textContent = "Fix " + compiled.errors.length + " rule" + (compiled.errors.length === 1 ? "" : "s") +
        " before classifying: " + compiled.errors.map(function (err) { return "row " + (err.index + 1) + " (" + err.message + ")"; }).join(", ");
      ruleNote.className = "hint warn";
    } else {
      ruleNote.textContent = rules.length + " rules, first match wins.";
      ruleNote.className = "hint";
    }
    lastText = el("log").value;
    var report = lab.analyze(lastText, rules);
    setParseNote(report);
    renderResults(report);
  }

  function loadSample() {
    el("log").value = lab.generateSampleLog();
    el("file-note").hidden = false;
    el("file-note").textContent = "Loaded the synthetic Hollow Oak Inn sample (seed " + lab.SAMPLE_SEED + ", " + lab.SAMPLE_COUNT + " lines).";
    analyzeNow();
  }

  function readFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      el("log").value = String(reader.result || "");
      el("file-note").hidden = false;
      el("file-note").textContent = "Read " + file.name + " on this device. Nothing was uploaded.";
      analyzeNow();
    };
    reader.onerror = function () {
      el("file-note").hidden = false;
      el("file-note").textContent = "Could not read that file.";
    };
    reader.readAsText(file);
  }

  el("load-sample").addEventListener("click", loadSample);
  el("analyze").addEventListener("click", analyzeNow);
  el("clear-log").addEventListener("click", function () {
    el("log").value = "";
    el("file-note").hidden = true;
    el("parse-note").textContent = "";
    el("results").innerHTML = "<p class=\"hint\">Load the sample or paste a log to compare the two views.</p>";
  });
  el("add-rule").addEventListener("click", function () {
    readRulesFromTable();
    rules.push({ id: "custom-" + Date.now(), pattern: "", category: "unknown", note: "Custom rule" });
    renderRules();
  });
  el("reset-rules").addEventListener("click", function () {
    rules = lab.cloneRules();
    renderRules();
    if (el("log").value.trim()) analyzeNow();
  });
  el("rules-body").addEventListener("click", function (event) {
    var button = event.target.closest("[data-remove]");
    if (!button) return;
    readRulesFromTable();
    rules.splice(Number(button.getAttribute("data-remove")), 1);
    renderRules();
  });
  el("file").addEventListener("change", function () {
    readFile(el("file").files && el("file").files[0]);
  });

  var drop = el("drop");
  drop.addEventListener("dragover", function (event) {
    event.preventDefault();
    drop.classList.add("over");
  });
  drop.addEventListener("dragleave", function () { drop.classList.remove("over"); });
  drop.addEventListener("drop", function (event) {
    event.preventDefault();
    drop.classList.remove("over");
    var file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    readFile(file);
  });

  renderRules();
  loadSample();
})();
