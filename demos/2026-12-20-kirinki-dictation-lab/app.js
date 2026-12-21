// Redwood & Brick Kirinki dictation lab. Numbers come from KirinkiDictationLab in model.js.
(function () {
  "use strict";

  var lab = globalThis.KirinkiDictationLab;
  var state = {
    tab: "pipeline",
    presetId: "offer",
    raw: lab.presetById("offer").raw,
    stage: 3,
    ribbon: true,
    uiMb: lab.UI_DEFAULT_MB,
    parakeetCold: false,
    deviceId: "iphone15",
    seconds: lab.DICTATION_DEFAULT_SEC
  };

  function el(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function showTab(name) {
    state.tab = name;
    ["pipeline", "jetsam"].forEach(function (tab) {
      var on = tab === name;
      el("tab-" + tab).setAttribute("aria-selected", on ? "true" : "false");
      el("panel-" + tab).hidden = !on;
    });
  }

  function renderPresets() {
    el("presets").innerHTML = lab.PRESETS.map(function (preset) {
      var pressed = preset.id === state.presetId ? "true" : "false";
      return '<button type="button" data-preset="' + preset.id + '" aria-pressed="' + pressed + '"><strong>' +
        escapeHtml(preset.label) + "</strong><span>" + escapeHtml(preset.blurb) + "</span></button>";
    }).join("");
    var current = lab.PRESETS.filter(function (preset) { return preset.raw === state.raw; })[0];
    el("preset-blurb").textContent = current ? current.blurb : "Sandbox dictation. Edit the raw ASR text and watch the tags change.";
  }

  function renderPipeline() {
    var result = lab.runPipeline(state.raw, { stage: state.stage });
    var preset = lab.PRESETS.filter(function (item) { return item.raw === state.raw; })[0];
    if (el("raw-speech").value !== state.raw) el("raw-speech").value = state.raw;
    el("stage-1").setAttribute("aria-pressed", state.stage === 1 ? "true" : "false");
    el("stage-2").setAttribute("aria-pressed", state.stage === 2 ? "true" : "false");
    el("stage-3").setAttribute("aria-pressed", state.stage === 3 ? "true" : "false");
    el("ribbon-toggle").setAttribute("aria-pressed", state.ribbon ? "true" : "false");
    el("ribbon-wrap").hidden = !state.ribbon;
    el("output").textContent = result.output || "—";
    el("output").className = "answer" + (state.stage === 3 ? " good" : "");
    var stageLabel = state.stage === 1 ? "Stage 1 raw ASR" : state.stage === 2 ? "Stage 2 Edit-14M tagger" : "Stage 3 OfflineITN";
    el("live").textContent = stageLabel + " · " + result.tokens.length + " ASR tokens · Edit-14M " +
      lab.EDIT_IPHONE15_MS + " ms on iPhone 15 Pro · ITN < " + lab.ITN_P50_UNDER_MS + " ms. Browser rules are a simulation.";
    el("livebar").className = "livebar good";
    el("ribbon").innerHTML = result.ribbon.map(function (item) {
      return '<div class="chip ' + escapeHtml(item.label) + '"><strong>' + escapeHtml(item.text) +
        "</strong><span>" + escapeHtml(item.label) + (item.extra ? " · " + escapeHtml(item.extra) : "") +
        "</span></div>";
    }).join("");
    var llm = lab.llmRewrite(preset ? preset.id : "sandbox", result.stage3Text);
    el("compare").innerHTML =
      '<article><h3>Kirinki-Edit-14M + ITN</h3><p>' + escapeHtml(result.stage3Text) +
      "</p><p class=\"hint\">1.29 ms edit + &lt;0.2 ms ITN. Words come only from stage-1 ASR.</p>" +
      '<span class="badge good">NO INVENTED WORDS</span></article>' +
      '<article><h3>Generative LLM post-editor</h3><p>' + escapeHtml(llm.text) +
      "</p><p class=\"hint\">Illustrative " + llm.ms + " ms rewrite. A generative editor can add words" +
      (llm.followedInjection ? " and follow the injected instruction." : " the speaker never said.") +
      "</p><span class=\"badge bad\">" + (llm.followedInjection ? "FOLLOWED INJECTION" : "CAN INVENT WORDS") +
      "</span></article>";
    renderPresets();
  }

  function renderJetsam() {
    var report = lab.jetsamReport(state.uiMb, state.parakeetCold);
    var maxMb = 260;
    report.rows.forEach(function (row) {
      if (row.totalMb > maxMb) maxMb = row.totalMb;
    });
    el("ui-out").textContent = String(state.uiMb);
    el("ui-overhead").value = String(state.uiMb);
    el("parakeet-warm").setAttribute("aria-pressed", state.parakeetCold ? "false" : "true");
    el("parakeet-cold").setAttribute("aria-pressed", state.parakeetCold ? "true" : "false");
    var kirinki = report.rows[0];
    el("jetsam-status").textContent = "UI " + report.uiMb + " MB + Kirinki 27.3 MB = " + kirinki.totalMb +
      " MB. Kill line " + report.killLineMb + " MB. " + kirinki.badge + ".";
    el("jetsam-live").className = "livebar " + (kirinki.killed ? "bad" : "good");
    var killPct = (report.killLineMb / maxMb) * 100;
    el("jetsam-chart").innerHTML = '<div class="chart-scale"><span style="left:' + killPct +
      '%">120 MB kill line</span></div>' + report.rows.map(function (row) {
        var width = Math.max(2, (row.totalMb / maxMb) * 100);
        return '<div class="bar-row"><p>' + escapeHtml(row.name) + " · " + row.jetsamMb +
          " MB model + " + row.uiMb + " MB UI = " + row.totalMb + " MB</p>" +
          '<div class="track"><div class="fill ' + (row.killed ? "kill" : "ok") + '" style="width:' +
          width + '%"></div><i class="kill-line" style="left:' + killPct + '%"></i></div></div>';
      }).join("");
    el("jetsam-cards").innerHTML = report.rows.map(function (row) {
      return "<article><h3>" + escapeHtml(row.name) + "</h3><p>" + escapeHtml(row.note) +
        "</p><p>With " + row.uiMb + " MB keyboard UI: " + row.totalMb + " MB Jetsam.</p>" +
        '<span class="badge ' + (row.killed ? "bad" : "good") + '">' + escapeHtml(row.badge) +
        "</span></article>";
    }).join("");
  }

  function renderSpeed() {
    var report = lab.speedReport(state.deviceId, state.seconds);
    el("device-15").setAttribute("aria-pressed", state.deviceId === "iphone15" ? "true" : "false");
    el("device-11").setAttribute("aria-pressed", state.deviceId === "iphone11" ? "true" : "false");
    el("length-out").textContent = lab.formatDuration(state.seconds);
    el("dictation-length").value = String(state.seconds);
    el("speed-stats").innerHTML =
      '<div class="stat"><span>Device</span><strong>' + escapeHtml(report.device.label) + "</strong></div>" +
      '<div class="stat"><span>RTFx</span><strong>' + report.device.rtfx.toFixed(1) + "×</strong></div>" +
      '<div class="stat"><span>Transcription time</span><strong>' + escapeHtml(report.transcribeLabel) + "</strong></div>" +
      '<div class="stat"><span>Download / install</span><strong>' + report.installSec.toFixed(2) + " s</strong></div>" +
      '<div class="stat"><span>Edit-14M p50</span><strong>' + report.editP50Ms.toFixed(2) + " ms</strong></div>" +
      '<div class="stat"><span>Hour of audio</span><strong>' + escapeHtml(report.hourLabel) + "</strong></div>";
    el("speed-note").textContent = lab.formatDuration(state.seconds) + " of dictation takes " +
      report.transcribeLabel + " on " + report.device.label + ". Install is " +
      report.installSec.toFixed(2) + " s. These are published Feanor Labs iPhone measurements, scaled by RTFx.";
    el("speed-note").className = "outcome good";
  }

  function renderAll() {
    renderPipeline();
    renderJetsam();
    renderSpeed();
  }

  el("tab-pipeline").addEventListener("click", function () { showTab("pipeline"); });
  el("tab-jetsam").addEventListener("click", function () { showTab("jetsam"); });
  el("presets").addEventListener("click", function (event) {
    var button = event.target.closest("button[data-preset]");
    if (!button) return;
    state.presetId = button.getAttribute("data-preset");
    state.raw = lab.presetById(state.presetId).raw;
    renderPipeline();
  });
  el("raw-speech").addEventListener("input", function () {
    state.raw = el("raw-speech").value;
    state.presetId = "";
    renderPipeline();
  });
  el("stage-1").addEventListener("click", function () { state.stage = 1; renderPipeline(); });
  el("stage-2").addEventListener("click", function () { state.stage = 2; renderPipeline(); });
  el("stage-3").addEventListener("click", function () { state.stage = 3; renderPipeline(); });
  el("ribbon-toggle").addEventListener("click", function () {
    state.ribbon = !state.ribbon;
    renderPipeline();
  });
  el("ui-overhead").addEventListener("input", function () {
    state.uiMb = Number(el("ui-overhead").value);
    renderJetsam();
  });
  el("parakeet-warm").addEventListener("click", function () { state.parakeetCold = false; renderJetsam(); });
  el("parakeet-cold").addEventListener("click", function () { state.parakeetCold = true; renderJetsam(); });
  el("device-15").addEventListener("click", function () { state.deviceId = "iphone15"; renderSpeed(); });
  el("device-11").addEventListener("click", function () { state.deviceId = "iphone11"; renderSpeed(); });
  el("dictation-length").addEventListener("input", function () {
    state.seconds = Number(el("dictation-length").value);
    renderSpeed();
  });

  renderAll();
})();
