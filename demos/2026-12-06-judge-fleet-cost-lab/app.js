// Renders the three bills from model.js. No network.
(function () {
  "use strict";

  var lab = globalThis.JudgeFleetLab;
  if (!lab || !document.getElementById("modes")) return;

  var sampleAt = 0;
  var last = {
    transcripts: lab.DEFAULTS.transcripts,
    input: lab.DEFAULTS.input,
    cached: lab.DEFAULTS.cached,
    output: lab.DEFAULTS.output,
    threshold: lab.DEFAULTS.threshold
  };

  function $(id) { return document.getElementById(id); }

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    var key;
    if (attrs) {
      for (key in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, key)) {
          if (key === "class") node.className = attrs[key];
          else node.setAttribute(key, attrs[key]);
        }
      }
    }
    if (text != null) node.textContent = text;
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function readNum(id) {
    var raw = $(id).value.trim();
    var n;
    if (raw === "" || raw === "-" || raw === "." || raw === "-.") return null;
    n = Number(raw);
    if (!isFinite(n) || n < 0) return null;
    return n;
  }

  function options() {
    var count = Number($("count").value);
    var threshold = Number($("threshold").value);
    var input = readNum("price-input");
    var cached = readNum("price-cached");
    var output = readNum("price-output");
    if (isFinite(count)) last.transcripts = count;
    if (isFinite(threshold)) last.threshold = threshold;
    if (input != null) last.input = input;
    if (cached != null) last.cached = cached;
    if (output != null) last.output = output;
    return {
      transcripts: last.transcripts,
      input: last.input,
      cached: last.cached,
      output: last.output,
      threshold: last.threshold,
      priceOk: input != null && cached != null && output != null
    };
  }

  function priceText(n) {
    var rounded = Math.round(n * 10000) / 10000;
    var body = rounded.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
    var frac;
    if (body.indexOf(".") === -1) body += ".00";
    else {
      frac = body.split(".")[1];
      if (frac.length === 1) body += "0";
    }
    return "$" + body;
  }

  function stat(label, value) {
    var row = el("p", { class: "stat" });
    row.appendChild(el("span", null, label));
    row.appendChild(el("strong", null, value));
    return row;
  }

  function pill(verdict) {
    return el("span", { class: "pill " + verdict }, lab.verdictWord(verdict));
  }

  function share(part, whole) {
    if (!(whole > 0)) return "n/a";
    return lab.pct(Math.round(part * 10000), Math.round(whole * 10000));
  }

  function paintModes(report) {
    var root = $("modes");
    var specs = [
      ["naive", "Naive", "Each rubric is its own call. The system prompt and the full transcript are sent again, at the input price, and the judge writes a full reason.", report.naive],
      ["shared", "Shared prefix", "The system prompt and the transcript are one prefix, billed once at the cached-input price. Each rubric pays only its suffix and a full reason.", report.shared],
      ["early", "Shared prefix + early stop", "Same shared prefix. If the toy confidence clears the threshold, the judge writes a short reason. Mixed cues that still clear it can flip the verdict.", report.early]
    ];
    var i;
    var spec;
    var card;
    var track;
    var fill;
    var ratio;
    clear(root);
    for (i = 0; i < specs.length; i++) {
      spec = specs[i];
      card = el("article", { class: "mode " + spec[0] });
      card.appendChild(el("h3", null, spec[1]));
      card.appendChild(el("p", null, spec[2]));
      card.appendChild(stat("Fresh input", lab.commas(spec[3].fresh)));
      card.appendChild(stat("Cached input", lab.commas(spec[3].cached)));
      card.appendChild(stat("Output", lab.commas(spec[3].output)));
      card.appendChild(stat("Weekly", lab.money(spec[3].week)));
      card.appendChild(stat("Yearly", lab.money(spec[3].year)));
      track = el("div", { class: "track" });
      fill = el("span");
      ratio = report.naive.week > 0 ? spec[3].week / report.naive.week : 0;
      fill.style.width = Math.min(100, Math.max(0, ratio * 100)) + "%";
      track.appendChild(fill);
      card.appendChild(track);
      card.appendChild(el("p", { class: "hint" }, ratio > 1 ? "Above the naive weekly bill." : share(spec[3].week, report.naive.week) + " of the naive weekly bill."));
      root.appendChild(card);
    }
  }

  function paintTrio(report) {
    var root = $("trio");
    var specs = [
      ["naive", "Naive / week", report.naive],
      ["shared", "Shared prefix / week", report.shared],
      ["early", "Early stop / week", report.early]
    ];
    var i;
    var card;
    clear(root);
    for (i = 0; i < specs.length; i++) {
      card = el("article", { class: specs[i][0] });
      card.appendChild(el("span", null, specs[i][1]));
      card.appendChild(el("strong", null, lab.money(specs[i][2].week)));
      card.appendChild(el("span", null, lab.money(specs[i][2].year) + " / year"));
      root.appendChild(card);
    }
  }

  function paintTable(report) {
    var body = $("rubric-body");
    var r;
    var row;
    var rateCell;
    clear(body);
    for (r = 0; r < report.rubrics.length; r++) {
      row = el("tr", { class: report.rubrics[r].id === report.worst.id ? "worst" : "" });
      row.appendChild(el("th", { scope: "row" }, report.rubrics[r].name));
      row.appendChild(el("td", { class: "num" }, lab.commas(report.rubrics[r].pass)));
      row.appendChild(el("td", { class: "num" }, lab.commas(report.rubrics[r].fail)));
      row.appendChild(el("td", { class: "num" }, lab.commas(report.rubrics[r].na)));
      row.appendChild(el("td", { class: "num" }, lab.pctRate(report.rubrics[r].passRate)));
      rateCell = el("td", { class: "num" }, lab.pctRate(report.rubrics[r].earlyPassRate));
      row.appendChild(rateCell);
      body.appendChild(row);
    }
  }

  function paintMath(report) {
    var lines = [
      "Naive week = (" + lab.commas(report.naive.fresh) + " fresh input x " + priceText(report.prices.input) + " + " + lab.commas(report.naive.output) + " output x " + priceText(report.prices.output) + ") / 1,000,000 = " + lab.money(report.naive.week),
      "Shared week = (" + lab.commas(report.shared.fresh) + " fresh x " + priceText(report.prices.input) + " + " + lab.commas(report.shared.cached) + " cached x " + priceText(report.prices.cached) + " + " + lab.commas(report.shared.output) + " output x " + priceText(report.prices.output) + ") / 1,000,000 = " + lab.money(report.shared.week),
      "Early week = (" + lab.commas(report.early.fresh) + " fresh x " + priceText(report.prices.input) + " + " + lab.commas(report.early.cached) + " cached x " + priceText(report.prices.cached) + " + " + lab.commas(report.early.output) + " output x " + priceText(report.prices.output) + ") / 1,000,000 = " + lab.money(report.early.week),
      "Year = week x " + report.weeks + ".",
      "Token count = ceiling(characters / 4) on the text this page built."
    ];
    $("arithmetic").textContent = lines.join("\n");
  }

  function findFlip(count, threshold, start) {
    var items = lab.bank();
    var step;
    var idx;
    var t;
    var r;
    var early;
    for (step = 1; step <= count; step++) {
      idx = (start + step) % count;
      t = items[idx];
      for (r = 0; r < t.judgments.length; r++) {
        early = lab.earlyOf(t.judgments[r], threshold);
        if (early.verdict !== t.judgments[r].full) return idx;
      }
    }
    return -1;
  }

  function oneCost(transcript, report) {
    var fresh = 0;
    var fullOut = 0;
    var earlyOut = 0;
    var naiveFresh = 0;
    var i;
    var judgment;
    var early;
    for (i = 0; i < transcript.judgments.length; i++) {
      judgment = transcript.judgments[i];
      early = lab.earlyOf(judgment, report.threshold);
      naiveFresh += judgment.naiveInput;
      fresh += judgment.suffixTokens;
      fullOut += judgment.fullTokens;
      earlyOut += early.outputTokens;
    }
    return {
      naive: lab.cost(naiveFresh, 0, fullOut, report.prices),
      shared: lab.cost(fresh, transcript.prefixTokens, fullOut, report.prices),
      early: lab.cost(fresh, transcript.prefixTokens, earlyOut, report.prices)
    };
  }

  function paintSample(report) {
    var items = lab.bank();
    var transcript;
    var root = $("sample-judges");
    var i;
    var judgment;
    var early;
    var card;
    var head;
    var cost;
    if (sampleAt > report.count - 1) sampleAt = report.count - 1;
    if (sampleAt < 0) sampleAt = 0;
    transcript = items[sampleAt];
    cost = oneCost(transcript, report);
    $("sample-meta").textContent = transcript.id + " · " + (transcript.channel === "chat" ? "website chat" : "phone call") + " · " + lab.commas(transcript.tokens) + " transcript tokens · prefix " + lab.commas(transcript.prefixTokens) + " tokens with the system prompt. This one transcript: naive " + lab.money(cost.naive) + ", shared prefix " + lab.money(cost.shared) + ", early stop " + lab.money(cost.early) + ".";
    $("sample-text").textContent = transcript.text;
    clear(root);
    for (i = 0; i < transcript.judgments.length; i++) {
      judgment = transcript.judgments[i];
      early = lab.earlyOf(judgment, report.threshold);
      card = el("article", { class: "judge " + (early.verdict === judgment.full ? "ok" : "flip") });
      card.appendChild(el("h3", null, judgment.name));
      head = el("p");
      head.appendChild(document.createTextNode("Full reasoning: "));
      head.appendChild(pill(judgment.full));
      head.appendChild(document.createTextNode(" Toy confidence " + judgment.confidence.toFixed(2) + ". "));
      head.appendChild(document.createTextNode(early.stop ? "Stopped after the short span: " : "Wrote the full reason: "));
      head.appendChild(pill(early.verdict));
      card.appendChild(head);
      card.appendChild(el("p", null, early.verdict === judgment.full ? "Agrees with full reasoning." : "Flipped. The short verdict does not match the full reason."));
      card.appendChild(el("p", { class: "hint" }, early.stop ? judgment.shortText : judgment.fullText));
      root.appendChild(card);
    }
  }

  function paint() {
    var opts = options();
    var report = lab.run(opts);
    var worstEarly = null;
    var r;
    var priceNote = $("price-note");
    for (r = 0; r < report.rubrics.length; r++) {
      if (report.rubrics[r].id === report.worst.id) worstEarly = report.rubrics[r];
    }
    $("count-readout").textContent = lab.commas(report.count);
    $("count").setAttribute("aria-valuenow", String(report.count));
    $("count").setAttribute("aria-valuetext", lab.commas(report.count) + " transcripts per week");
    $("threshold-readout").textContent = report.threshold.toFixed(2);
    $("threshold").setAttribute("aria-valuenow", report.threshold.toFixed(2));
    $("threshold").setAttribute("aria-valuetext", "stop when toy confidence is at least " + report.threshold.toFixed(2));
    $("preset-careful").setAttribute("aria-pressed", Math.abs(report.threshold - 0.9) < 0.001 ? "true" : "false");
    $("preset-default").setAttribute("aria-pressed", Math.abs(report.threshold - 0.8) < 0.001 ? "true" : "false");
    $("preset-aggressive").setAttribute("aria-pressed", Math.abs(report.threshold - 0.55) < 0.001 ? "true" : "false");
    priceNote.textContent = opts.priceOk ? "Example prices, not a quote from any vendor. Cached input defaults to one tenth of the input example." : "Enter a price that is 0 or higher. The last valid price is still in the bill.";
    paintTrio(report);
    paintModes(report);
    $("summary").textContent = "Naive " + lab.money(report.naive.week) + " a week, shared prefix " + lab.money(report.shared.week) + ", early stop " + lab.money(report.early.week) + ". Agreement with full reasoning " + lab.pct(report.calls - report.flips, report.calls) + ". " + report.worst.name + " passes " + lab.pctRate(report.worst.passRate) + ".";
    $("agreement").textContent = lab.pct(report.calls - report.flips, report.calls) + " agreement (" + lab.commas(report.calls - report.flips) + " of " + lab.commas(report.calls) + " judge calls). " + lab.commas(report.flips) + " verdicts flipped. " + lab.commas(report.stopped) + " calls stopped after the short span, and " + lab.commas(report.fullRuns) + " wrote the full reason.";
    $("agreement-note").textContent = report.flips ? "Those flips are mixed-cue calls whose toy confidence still cleared " + report.threshold.toFixed(2) + ". Naive and shared prefix use the full reason on every call, so they agree with each other." : "Nothing flipped. Every early-stop verdict matches the full reason. Raise the output savings by lowering the threshold, and some mixed cues will flip.";
    $("length-note").textContent = "This week uses " + lab.commas(report.count) + " transcripts, " + lab.commas(report.calls) + " judge calls (6 rubrics each). Transcript length runs from " + lab.commas(report.lengthMin) + " to " + lab.commas(report.lengthMax) + " tokens, median " + lab.commas(report.lengthMedian) + ". Per transcript: naive " + lab.money(report.naive.week / report.count) + ", shared prefix " + lab.money(report.shared.week / report.count) + ", early stop " + lab.money(report.early.week / report.count) + ".";
    $("worst").textContent = report.worst.name + " fails most. Full-reasoning pass rate " + lab.pctRate(report.worst.passRate) + " (" + lab.commas(report.worst.pass) + " pass, " + lab.commas(report.worst.fail) + " fail, " + lab.commas(report.worst.na) + " not applicable). Early stop would report " + lab.pctRate(worstEarly.earlyPassRate) + " on the same rubric.";
    paintTable(report);
    paintMath(report);
    paintSample(report);
  }

  function setThreshold(value) {
    $("threshold").value = String(value);
    paint();
  }

  ["count", "price-input", "price-cached", "price-output", "threshold"].forEach(function (id) {
    $(id).addEventListener("input", paint);
  });
  $("preset-careful").addEventListener("click", function () { setThreshold(0.9); });
  $("preset-default").addEventListener("click", function () { setThreshold(0.8); });
  $("preset-aggressive").addEventListener("click", function () { setThreshold(0.55); });
  $("prev").addEventListener("click", function () {
    var count = Math.round(last.transcripts);
    sampleAt = (sampleAt - 1 + count) % count;
    paint();
  });
  $("next").addEventListener("click", function () {
    var count = Math.round(last.transcripts);
    sampleAt = (sampleAt + 1) % count;
    paint();
  });
  $("flip-btn").addEventListener("click", function () {
    var found = findFlip(Math.round(last.transcripts), last.threshold, sampleAt);
    if (found < 0) {
      $("sample-meta").textContent = "No flipped verdict in this week. Lower the early-stop threshold and the short span will start to disagree.";
      return;
    }
    sampleAt = found;
    paint();
  });

  paint();
})();
