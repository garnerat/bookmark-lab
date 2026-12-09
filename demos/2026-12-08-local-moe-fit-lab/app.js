(function () {
  "use strict";

  var lab = globalThis.LocalMoeFitLab;

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function pressed(selector, attr) {
    var node = document.querySelector(selector + "[aria-pressed='true']");
    return node ? node.getAttribute(attr) : "";
  }

  function setPressed(selector, attr, value) {
    var nodes = document.querySelectorAll(selector);
    var i;
    for (i = 0; i < nodes.length; i++) {
      var on = String(nodes[i].getAttribute(attr)) === String(value);
      nodes[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function setPressedNumber(selector, attr, value) {
    var nodes = document.querySelectorAll(selector);
    var i;
    var current = Number(value);
    for (i = 0; i < nodes.length; i++) {
      var on = isFinite(current) && Math.abs(Number(nodes[i].getAttribute(attr)) - current) < 1e-6;
      nodes[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function read() {
    return {
      model: pressed("[data-model]", "data-model"),
      bits: document.getElementById("bits").value,
      ramGB: pressed("[data-ram]", "data-ram"),
      context: document.getElementById("context").value,
      headroomGB: document.getElementById("headroom").value,
      layers: document.getElementById("layers").value,
      kvHeads: document.getElementById("kv-heads").value,
      headDim: document.getElementById("head-dim").value,
      elemBytes: document.getElementById("elem-bytes").value,
      bandwidthGBps: document.getElementById("bandwidth").value,
      notesPerDay: document.getElementById("notes").value,
      tokensPerNote: document.getElementById("note-tokens").value,
      tokensPerSummary: document.getElementById("summary-tokens").value,
      pricePerMillion: document.getElementById("price").value
    };
  }

  function verdictClass(verdict) {
    if (verdict === "FITS") return "verdict fits";
    if (verdict === "TIGHT") return "verdict tight";
    if (verdict === "NO_FIT") return "verdict no-fit";
    return "verdict bad";
  }

  function renderMeter(layout) {
    var bar = document.getElementById("meter-bar");
    var html = "";
    var i;
    for (i = 0; i < layout.parts.length; i++) {
      var part = layout.parts[i];
      var width = (part.gb / layout.scaleGB) * 100;
      html += '<div class="seg ' + esc(part.id) + '" style="width:' + width + '%"></div>';
    }
    bar.innerHTML = html;
    var mark = document.getElementById("meter-mark");
    mark.hidden = false;
    mark.style.left = Math.max(0, Math.min(100, layout.mark * 100)) + "%";
  }

  function stat(label, value, note) {
    return '<article class="stat"><span>' + esc(label) + '</span><strong>' + esc(value) + '</strong><p>' + esc(note) + '</p></article>';
  }

  function renderFit(fit) {
    var verdict = document.getElementById("verdict");
    var why = document.getElementById("why");
    var contrast = document.getElementById("contrast");
    var plugged = document.getElementById("formula-plugged");
    if (!fit.ok) {
      verdict.className = "verdict bad";
      verdict.textContent = "Check inputs";
      why.textContent = fit.error;
      contrast.textContent = "";
      document.getElementById("meter-bar").innerHTML = "";
      document.getElementById("meter-mark").hidden = true;
      document.getElementById("stats").innerHTML = "";
      plugged.innerHTML = "";
      return;
    }
    var selected = fit.selected;
    verdict.className = verdictClass(selected.verdict);
    verdict.textContent = selected.verdictLabel;
    why.textContent = fit.why;
    contrast.textContent = fit.contrast + " " + fit.assumptionNote;
    renderMeter(fit.layout);
    var spareLabel = selected.verdict === "NO_FIT" ? "Over" : "Spare";
    var spareGB = selected.verdict === "NO_FIT" ? selected.overGB : selected.spareGB;
    document.getElementById("stats").innerHTML =
      stat("Weights", lab.formatGB(selected.weightsGB), selected.label + ", total params") +
      stat("KV cache", lab.formatGB(selected.kvGB), "assumption, not an official spec") +
      stat("OS headroom", lab.formatGB(selected.headroomGB), "assumption for the system") +
      stat(spareLabel, lab.formatGB(spareGB), "of " + lab.formatGB(fit.input.ramGB));
    var items = "";
    var i;
    for (i = 0; i < fit.steps.length; i++) items += "<li>" + esc(fit.steps[i]) + "</li>";
    plugged.innerHTML = items;
  }

  function renderSpeed(speeds) {
    var cards = document.getElementById("speed-cards");
    var line = document.getElementById("speed-line");
    if (!speeds.ok) {
      cards.innerHTML = "";
      line.textContent = speeds.error;
      return;
    }
    cards.innerHTML =
      stat(speeds.moe.label, lab.formatTok(speeds.moe.tokPerSec) + " tok/s", speeds.moe.formula) +
      stat(speeds.dense.label, lab.formatTok(speeds.dense.tokPerSec) + " tok/s", speeds.dense.formula);
    line.textContent = speeds.line;
  }

  function renderWork(work) {
    var lead = document.getElementById("batch-lead");
    var batch = document.getElementById("batch");
    if (!work.ok) {
      lead.textContent = work.error;
      batch.innerHTML = "";
      return;
    }
    if (work.empty) {
      lead.textContent = "No visit notes in this example, so Brightpath Veterinary Clinic has nothing to run. The example cost is " + work.costText + ".";
    } else {
      lead.textContent = lab.commas(work.notesPerDay) + " notes × (" + lab.commas(work.tokensPerNote) + " + " + lab.commas(work.tokensPerSummary) + ") = " + lab.commas(work.tokens) + " tokens. " + work.formula;
    }
    var localDetail = work.empty
      ? "Nothing to generate."
      : "Shortest this estimate allows, at " + lab.formatTok(work.selected.tokPerSec) + " tok/s. Real decode is slower, so the batch takes longer.";
    var otherDetail = work.empty
      ? "Nothing to generate."
      : "Same tokens at " + lab.formatTok(work.other.tokPerSec) + " tok/s. Upper bound only.";
    batch.innerHTML =
      '<article class="stat"><p class="kicker">Local, ' + esc(work.selected.label) + '</p><strong>' + esc(work.selected.duration) + '</strong><p>' + esc(localDetail) + '</p></article>' +
      '<article class="stat"><p class="kicker">Same day, ' + esc(work.other.label) + '</p><strong>' + esc(work.other.duration) + '</strong><p>' + esc(otherDetail) + '</p></article>' +
      '<article class="stat cloud"><p class="kicker">Example cloud API</p><strong>' + esc(work.costText) + '</strong><p>' + esc(work.priceNote) + ' Latency is not estimated.</p></article>';
  }

  function render() {
    var input = read();
    var context = Number(input.context);
    var readout = isFinite(context) ? lab.commas(context) + " tokens" : "—";
    document.getElementById("context-readout").textContent = readout;
    var slider = document.getElementById("context");
    if (isFinite(context)) {
      slider.setAttribute("aria-valuenow", String(context));
      slider.setAttribute("aria-valuetext", readout);
    }
    var bits = Number(input.bits);
    setPressed("[data-quant]", "data-quant", isFinite(bits) ? lab.quantForBits(bits) : "");
    setPressedNumber("[data-context]", "data-context", input.context);
    setPressedNumber("[data-headroom]", "data-headroom", input.headroomGB);
    setPressedNumber("[data-gbps]", "data-gbps", input.bandwidthGBps);
    var result = lab.estimate(input);
    renderFit(result.fit);
    renderSpeed(result.speeds);
    renderWork(result.work);
    renderLive(result.fit, result.speeds);
  }

  function renderLive(fit, speeds) {
    var bar = document.getElementById("livebar");
    var verdict = document.getElementById("live-verdict");
    var detail = document.getElementById("live-detail");
    if (!fit.ok) {
      bar.className = "livebar bad";
      verdict.textContent = "Check inputs";
      detail.textContent = fit.error;
      return;
    }
    var tone = "no-fit";
    if (fit.selected.verdict === "FITS") tone = "fits";
    if (fit.selected.verdict === "TIGHT") tone = "tight";
    bar.className = "livebar " + tone;
    verdict.textContent = fit.selected.verdictLabel + " · " + fit.selected.label;
    var spare = fit.selected.verdict === "NO_FIT"
      ? lab.formatGB(fit.selected.overGB) + " over"
      : lab.formatGB(fit.selected.spareGB) + " spare";
    var speedBit = "";
    if (speeds.ok) {
      var row = fit.selected.id === "dense" ? speeds.dense : speeds.moe;
      speedBit = " Decode ceiling " + lab.formatTok(row.tokPerSec) + " tok/s.";
    }
    detail.textContent = lab.formatGB(fit.selected.weightsGB) + " weights + " + lab.formatGB(fit.selected.kvGB) + " KV + " + lab.formatGB(fit.selected.headroomGB) + " OS = " + lab.formatGB(fit.selected.usedGB) + " of " + lab.formatGB(fit.input.ramGB) + ", " + spare + "." + speedBit;
  }

  function onChipClick(event) {
    var model = event.target.closest("[data-model]");
    if (model) {
      setPressed("[data-model]", "data-model", model.getAttribute("data-model"));
      render();
      return;
    }
    var quant = event.target.closest("[data-quant]");
    if (quant) {
      document.getElementById("bits").value = quant.getAttribute("data-bits");
      render();
      return;
    }
    var ram = event.target.closest("[data-ram]");
    if (ram) {
      setPressed("[data-ram]", "data-ram", ram.getAttribute("data-ram"));
      render();
      return;
    }
    var context = event.target.closest("[data-context]");
    if (context) {
      document.getElementById("context").value = context.getAttribute("data-context");
      render();
      return;
    }
    var head = event.target.closest("[data-headroom]");
    if (head) {
      document.getElementById("headroom").value = head.getAttribute("data-headroom");
      render();
      return;
    }
    var bandwidth = event.target.closest("[data-gbps]");
    if (bandwidth) {
      document.getElementById("bandwidth").value = bandwidth.getAttribute("data-gbps");
      render();
    }
  }

  document.body.addEventListener("click", onChipClick);
  var fields = ["bits", "context", "headroom", "layers", "kv-heads", "head-dim", "elem-bytes", "bandwidth", "notes", "note-tokens", "summary-tokens", "price"];
  var i;
  for (i = 0; i < fields.length; i++) {
    document.getElementById(fields[i]).addEventListener("input", render);
  }
  render();
})();
