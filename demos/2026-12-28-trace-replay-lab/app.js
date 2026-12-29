// Fernbrook Scheduling Trace Replay Lab. Simulation lives in TraceReplayLab.
(function () {
  "use strict";

  var lab = globalThis.TraceReplayLab;
  var timer = null;

  function el(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function readParams() {
    return lab.normalizeParams({
      chunkSize: Number(el("chunk").value),
      cpuPrepMs: Number(el("prep").value),
      overlap: Number(el("overlap").value) / 100,
      longShare: Number(el("long").value) / 100,
      episodeLength: Number(el("episode").value),
      arrivalRate: Number(el("arrival").value)
    });
  }

  function writeOutputs(params) {
    el("chunk-out").textContent = params.chunkSize + " tokens";
    el("prep-out").textContent = params.cpuPrepMs.toFixed(1) + " ms";
    el("overlap-out").textContent = Math.round(params.overlap * 100) + "%";
    el("long-out").textContent = Math.round(params.longShare * 100) + "%";
    el("episode-out").textContent = params.episodeLength + " turns";
    el("arrival-out").textContent = params.arrivalRate + " / s";
  }

  function setDefaults() {
    el("chunk").value = String(lab.DEFAULTS.chunkSize);
    el("prep").value = String(lab.DEFAULTS.cpuPrepMs);
    el("overlap").value = String(Math.round(lab.DEFAULTS.overlap * 100));
    el("long").value = String(Math.round(lab.DEFAULTS.longShare * 100));
    el("episode").value = String(lab.DEFAULTS.episodeLength);
    el("arrival").value = String(lab.DEFAULTS.arrivalRate);
  }

  function deltaClass(waitBetter) {
    return waitBetter ? "delta-good" : "delta-bad";
  }

  function pctChange(from, to) {
    if (!from) return "—";
    var pct = ((to - from) / from) * 100;
    var sign = pct > 0 ? "+" : "";
    return sign + pct.toFixed(1) + "%";
  }

  function metricTable(block) {
    var b = block.baseline;
    var w = block.wait;
    var rows = [
      ["p50 TTFT", b.p50Ttft, w.p50Ttft, "ms", true],
      ["p99 TTFT", b.p99Ttft, w.p99Ttft, "ms", true],
      ["p50 time / output token", b.p50Tpot, w.p50Tpot, "ms", true],
      ["p99 time / output token", b.p99Tpot, w.p99Tpot, "ms", true],
      ["Throughput", b.throughput, w.throughput, "tok/s", false],
      ["Cache hit rate", b.cacheHitRate * 100, w.cacheHitRate * 100, "%", false]
    ];
    var html = '<div class="table-wrap"><table class="metrics"><thead><tr><th>Metric</th><th>Baseline</th><th>Wait for late shorts</th><th>Change</th></tr></thead><tbody>';
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var lowerBetter = row[4];
      var waitBetter = lowerBetter ? row[2] < row[1] : row[2] > row[1];
      var fmt = row[3] === "tok/s" || row[3] === "%" ? lab.formatRate : lab.formatMs;
      if (row[3] === "%") fmt = function (v) { return v.toFixed(1); };
      html += "<tr><td data-label=\"Metric\">" + escapeHtml(row[0]) + "</td><td data-label=\"Baseline\">" + escapeHtml(fmt(row[1]) + " " + row[3]) +
        "</td><td data-label=\"Wait for late shorts\">" + escapeHtml(fmt(row[2]) + " " + row[3]) +
        "</td><td data-label=\"Change\" class=\"" + deltaClass(waitBetter) + "\">" + escapeHtml(pctChange(row[1], row[2])) + "</td></tr>";
    }
    html += "</tbody></table></div>";
    html += '<p class="hint">TTFT scope: ' + escapeHtml(b.ttftScope) + ". Completed " +
      b.completed + "/" + b.total + " baseline, " + w.completed + "/" + w.total + " wait.</p>";
    return html;
  }

  function chart(block, title) {
    var metrics = [
      { label: "p99 TTFT", base: block.baseline.p99Ttft, wait: block.wait.p99Ttft },
      { label: "p99 TPOT", base: block.baseline.p99Tpot, wait: block.wait.p99Tpot },
      { label: "tok/s", base: block.baseline.throughput, wait: block.wait.throughput },
      { label: "cache %", base: block.baseline.cacheHitRate * 100, wait: block.wait.cacheHitRate * 100 }
    ];
    var width = 360;
    var height = 210;
    var left = 8;
    var bottom = 46;
    var top = 26;
    var groupW = (width - left - 8) / metrics.length;
    var svg = '<svg class="chart" viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="' + escapeHtml(title) + '">';
    for (var i = 0; i < metrics.length; i++) {
      var m = metrics[i];
      var max = Math.max(m.base, m.wait, 1);
      var x = left + i * groupW;
      var plotH = height - top - bottom;
      var baseH = Math.max(m.base > 0 ? 4 : 0, (plotH * m.base) / max);
      var waitH = Math.max(m.wait > 0 ? 4 : 0, (plotH * m.wait) / max);
      var yBase = height - bottom - baseH;
      var yWait = height - bottom - waitH;
      svg += '<rect x="' + (x + 10) + '" y="' + yBase + '" width="22" height="' + baseH + '" fill="#1f4d6b"></rect>';
      svg += '<rect x="' + (x + 36) + '" y="' + yWait + '" width="22" height="' + waitH + '" fill="#8a4b12"></rect>';
      svg += '<text x="' + (x + 21) + '" y="' + (yBase - 5) + '" text-anchor="middle" font-size="13" fill="#1f4d6b">' + escapeHtml(formatChart(m.base)) + "</text>";
      svg += '<text x="' + (x + 47) + '" y="' + (yWait - 5) + '" text-anchor="middle" font-size="13" fill="#8a4b12">' + escapeHtml(formatChart(m.wait)) + "</text>";
      svg += '<text x="' + (x + 34) + '" y="' + (height - 24) + '" text-anchor="middle" font-size="13" fill="#5b675f">' + escapeHtml(m.label) + "</text>";
      svg += '<text x="' + (x + 34) + '" y="' + (height - 8) + '" text-anchor="middle" font-size="11" fill="#5b675f">own scale</text>';
    }
    svg += "</svg>";
    return '<p class="chart-title">' + escapeHtml(title) + ". Each group is scaled to its own pair, so compare baseline with wait inside a group.</p>" +
      '<p class="legend"><span><i class="swatch base"></i>Baseline</span><span><i class="swatch wait"></i>Wait for late shorts</span></p>' + svg;
  }

  function formatChart(value) {
    if (value >= 100) return String(Math.round(value));
    if (value >= 10) return value.toFixed(0);
    return value.toFixed(1);
  }

  function stats(block) {
    var w = block.wait;
    var b = block.baseline;
    return '<div class="stats">' +
      '<div class="stat"><span>Baseline p99 TTFT</span><strong>' + escapeHtml(lab.formatMs(b.p99Ttft)) + " ms</strong></div>" +
      '<div class="stat"><span>Wait p99 TTFT</span><strong>' + escapeHtml(lab.formatMs(w.p99Ttft)) + " ms</strong></div>" +
      '<div class="stat"><span>Baseline throughput</span><strong>' + escapeHtml(lab.formatRate(b.throughput)) + " tok/s</strong></div>" +
      '<div class="stat"><span>Wait throughput</span><strong>' + escapeHtml(lab.formatRate(w.throughput)) + " tok/s</strong></div>" +
      "</div>";
  }

  function renderTrace(params) {
    var record = lab.sampleTraceRecord(params);
    el("trace-record").textContent = JSON.stringify(record, null, 2);
    var rows = lab.episodeTraceSample(params);
    var html = "";
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      html += "<tr><td>" + escapeHtml(r.request_id) + "</td><td>" + escapeHtml(r.parent_id || "—") +
        "</td><td>" + escapeHtml(String(r.input_tokens)) + "</td><td>" + escapeHtml(String(r.output_tokens)) +
        "</td><td>" + escapeHtml(String(r.shared_prefix_tokens)) + "</td><td>" + escapeHtml(r.shared_prefix_id) +
        "</td><td>" + escapeHtml(String(r.arrival_offset_ms)) + " ms</td></tr>";
    }
    el("trace-body").innerHTML = html;
  }

  function renderVerdict(result) {
    var holds = lab.headlineHolds(result);
    var qWin = result.queueing.wait.p99Ttft < result.queueing.baseline.p99Ttft;
    var rLose = result.replay.wait.p99Ttft > result.replay.baseline.p99Ttft;
    var box = el("verdict");
    if (holds) {
      box.className = "verdict good";
      box.innerHTML = "<p><strong>Do not ship the wait.</strong> On this toy run the change cuts short-request p99 TTFT on the synthetic queueing test, then raises replay p99 TTFT, raises p99 time per output token, and lowers throughput. That is the same shape as Particle’s motivating example, on synthetic data.</p>";
    } else if (qWin && rLose) {
      box.className = "verdict";
      box.innerHTML = "<p><strong>The queueing test still likes the wait, and replay p99 TTFT still gets worse.</strong> Throughput or time per output token did not all move the same way at these slider values. Read both workloads before trusting the microbenchmark.</p>";
    } else {
      box.className = "verdict bad";
      box.innerHTML = "<p><strong>These slider values changed the toy outcome.</strong> Reset defaults to restore the headline lesson, or keep exploring: the useful habit is still to replay dependent agent turns before shipping a scheduler change.</p>";
    }
  }

  function run() {
    var params = readParams();
    writeOutputs(params);
    var started = Date.now();
    var result = lab.compare(params);
    el("queue-results").innerHTML = stats(result.queueing) + chart(result.queueing, "Queueing test, short-request TTFT and all-request rates") + metricTable(result.queueing);
    el("replay-results").innerHTML = stats(result.replay) + chart(result.replay, "Agent-trace replay, all requests") + metricTable(result.replay);
    renderVerdict(result);
    renderTrace(params);
    el("run-note").textContent = "Toy run finished in " + (Date.now() - started) + " ms. Synthetic data only.";
  }

  function schedule() {
    writeOutputs(readParams());
    if (timer) clearTimeout(timer);
    timer = setTimeout(run, 80);
  }

  ["chunk", "prep", "overlap", "long", "episode", "arrival"].forEach(function (id) {
    el(id).addEventListener("input", schedule);
  });
  el("rerun").addEventListener("click", run);
  el("reset").addEventListener("click", function () {
    setDefaults();
    run();
  });

  setDefaults();
  run();
})();
