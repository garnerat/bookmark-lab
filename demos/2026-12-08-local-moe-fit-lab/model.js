// Back-of-envelope fit, decode ceiling, and a fictional clinic day.
// GB is decimal (1e9 bytes), so billions × bits ÷ 8 is the weight line.
// Layer counts are assumptions. This file does not load weights or call a runtime.
(function () {
  "use strict";

  var CLINIC = "Brightpath Veterinary Clinic";
  var VET_COUNT = 4;

  var POSTS = {
    source: {
      handle: "Alibaba_Qwen",
      url: "https://x.com/Alibaba_Qwen/status/2128672205282435077"
    },
    related: {
      handle: "CerebralCoding_",
      url: "https://x.com/CerebralCoding_/status/2129573996630839495",
      prefillNote: "above 4,000 tok/s prefill on an M5 Max"
    }
  };

  var MODELS = {
    moe: {
      id: "moe",
      label: "Qwen4-35B-A3B",
      kind: "moe",
      totalB: 35,
      activeB: 3
    },
    dense: {
      id: "dense",
      label: "Dense 27B comparison",
      kind: "dense",
      totalB: 27,
      activeB: 27
    }
  };

  var QUANTS = [
    { id: "q4", label: "q4", bits: 4 },
    { id: "q6", label: "q6", bits: 6 },
    { id: "q8", label: "q8", bits: 8 },
    { id: "bf16", label: "bf16", bits: 16 }
  ];

  var RAMS = [16, 24, 36, 48, 64, 128];

  var BANDWIDTH_PRESETS = [
    { id: "laptop", label: "Laptop example", gbps: 100 },
    { id: "pro", label: "Pro-class example", gbps: 200 },
    { id: "max", label: "Max-class example", gbps: 400 },
    { id: "high", label: "High-bandwidth example", gbps: 800 }
  ];

  var CONTEXT_JUMPS = [4096, 8192, 32768, 131072, 1048576];
  var HEADROOM_JUMPS = [4, 6, 8, 12];
  var TIGHT_GB = 4;
  var GB = 1e9;

  var LIMITS = {
    bits: { min: 1, max: 32 },
    context: { min: 256, max: 1048576 },
    headroomGB: { min: 0, max: 128 },
    layers: { min: 1, max: 256 },
    kvHeads: { min: 1, max: 256 },
    headDim: { min: 1, max: 1024 },
    elemBytes: { min: 1, max: 4 },
    bandwidthGBps: { min: 1, max: 20000 },
    notesPerDay: { min: 0, max: 10000 },
    tokensPerNote: { min: 0, max: 1000000 },
    tokensPerSummary: { min: 0, max: 1000000 },
    pricePerMillion: { min: 0, max: 10000 }
  };

  var DEFAULTS = {
    model: "moe",
    bits: 4,
    ramGB: 36,
    context: 8192,
    headroomGB: 6,
    layers: 32,
    kvHeads: 8,
    headDim: 128,
    elemBytes: 2,
    bandwidthGBps: 200,
    notesPerDay: 48,
    tokensPerNote: 600,
    tokensPerSummary: 150,
    pricePerMillion: 2
  };

  var FORMULAS = {
    weights: "weights GB = total billions × bits per weight ÷ 8",
    kvBytes: "KV bytes per token = 2 × layers × KV heads × head dim × bytes per element",
    kvGB: "KV GB = tokens × KV bytes per token ÷ 1,000,000,000",
    used: "used GB = weights + KV cache + OS headroom",
    active: "active GB per token = active billions × bits per weight ÷ 8",
    speed: "decode tok/s upper bound ≈ bandwidth GB/s ÷ active GB per token",
    batchTokens: "day tokens = visit notes × (tokens per note + tokens per summary)",
    batchSeconds: "local seconds ≈ day tokens ÷ tok/s upper bound",
    batchCost: "example cost = day tokens ÷ 1,000,000 × example price per million"
  };

  var ESTIMATE_LABEL = "Estimate, not a benchmark.";

  function weightGB(paramsB, bits) {
    return (paramsB * bits) / 8;
  }

  function kvBytesPerToken(layers, kvHeads, headDim, elemBytes) {
    return 2 * layers * kvHeads * headDim * elemBytes;
  }

  function kvGigabytes(context, bytesPerToken) {
    return (context * bytesPerToken) / GB;
  }

  function quantForBits(bits) {
    var i;
    for (i = 0; i < QUANTS.length; i++) {
      if (Math.abs(QUANTS[i].bits - bits) < 1e-9) return QUANTS[i].id;
    }
    return "custom";
  }

  function judge(slackGB) {
    if (slackGB < -1e-6) return "NO_FIT";
    if (slackGB < TIGHT_GB - 1e-6) return "TIGHT";
    return "FITS";
  }

  function verdictLabel(verdict) {
    if (verdict === "FITS") return "Fits";
    if (verdict === "TIGHT") return "Tight";
    if (verdict === "NO_FIT") return "Doesn't fit";
    return "Check inputs";
  }

  function commas(n) {
    var rounded = Math.round(Math.abs(n));
    var sign = n < 0 ? "-" : "";
    return sign + String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function formatBits(n) {
    if (!isFinite(n)) return "—";
    if (Math.abs(n - Math.round(n)) < 1e-9) return String(Math.round(n));
    var text = (Math.round(n * 100) / 100).toFixed(2);
    return text.replace(/0+$/, "").replace(/\.$/, "");
  }

  function formatGB(n) {
    if (!isFinite(n)) return "—";
    var abs = Math.abs(n);
    var digits = 2;
    if (abs >= 10) digits = 1;
    if (abs >= 1 && Math.abs(n - Math.round(n)) < 0.05) digits = 0;
    var text = n.toFixed(digits);
    if (digits > 0) text = text.replace(/0+$/, "").replace(/\.$/, "");
    return text + " GB";
  }

  function formatTok(n) {
    if (!isFinite(n)) return "—";
    if (n >= 1000) return commas(Math.round(n));
    var digits = n >= 10 ? 1 : 2;
    var text = n.toFixed(digits);
    if (digits > 0) text = text.replace(/0+$/, "").replace(/\.$/, "");
    return text;
  }

  function formatDuration(seconds) {
    if (!isFinite(seconds)) return "—";
    if (seconds < 0.05) return "under a second";
    if (seconds < 60) {
      if (seconds < 10) return (Math.round(seconds * 10) / 10) + " sec";
      return Math.round(seconds) + " sec";
    }
    var total = Math.round(seconds);
    var minutes = Math.floor(total / 60);
    var secs = total % 60;
    if (minutes < 60) {
      if (secs === 0) return minutes + " min";
      return minutes + " min " + secs + " sec";
    }
    var hours = Math.floor(minutes / 60);
    minutes = minutes % 60;
    if (minutes === 0) return hours + " hr";
    return hours + " hr " + minutes + " min";
  }

  function formatUSD(n) {
    if (!isFinite(n)) return "—";
    if (Math.abs(n) < 1e-12) return "$0";
    if (n < 0.01) return "$" + n.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
    if (n < 1) return "$" + n.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
    return "$" + n.toFixed(2);
  }

  function fail(message) {
    return { ok: false, error: message };
  }

  function readNumber(raw, key, label, limits, whole) {
    var value = raw && Object.prototype.hasOwnProperty.call(raw, key) ? raw[key] : undefined;
    if (value === undefined || value === null) {
      return { ok: true, value: DEFAULTS[key] };
    }
    if (typeof value === "string" && value.trim() === "") {
      return fail("Enter " + label + ".");
    }
    var n = typeof value === "number" ? value : Number(String(value).trim());
    if (!isFinite(n)) return fail(label + " needs a number.");
    if (whole && Math.abs(n - Math.round(n)) > 1e-6) {
      return fail(label + " needs a whole number.");
    }
    if (whole) n = Math.round(n);
    if (n < limits.min || n > limits.max) {
      return fail(label + " needs to be between " + limits.min + " and " + limits.max + ".");
    }
    return { ok: true, value: n };
  }

  function readModel(raw) {
    var value = raw && Object.prototype.hasOwnProperty.call(raw, "model") ? raw.model : undefined;
    if (value === undefined || value === null || value === "") value = DEFAULTS.model;
    if (!MODELS[value]) return fail("Pick the MoE or the dense 27B comparison.");
    return { ok: true, value: value };
  }

  function readRam(raw) {
    var parsed = readNumber(raw, "ramGB", "Machine memory", { min: 1, max: 100000 }, true);
    if (!parsed.ok) return parsed;
    if (RAMS.indexOf(parsed.value) === -1) {
      return fail("Pick a memory size from the list: 16, 24, 36, 48, 64, or 128 GB.");
    }
    return parsed;
  }

  function fitOne(spec, input, bytesPerToken) {
    var weights = weightGB(spec.totalB, input.bits);
    var kv = kvGigabytes(input.context, bytesPerToken);
    var used = weights + kv + input.headroomGB;
    var slack = input.ramGB - used;
    var verdict = judge(slack);
    return {
      id: spec.id,
      label: spec.label,
      kind: spec.kind,
      totalB: spec.totalB,
      activeB: spec.activeB,
      weightsGB: weights,
      kvBytesPerToken: bytesPerToken,
      kvGB: kv,
      headroomGB: input.headroomGB,
      usedGB: used,
      slackGB: slack,
      overGB: Math.max(0, -slack),
      spareGB: Math.max(0, slack),
      verdict: verdict,
      verdictLabel: verdictLabel(verdict),
      weightsFormula: formatBits(spec.totalB) + " billion × " + formatBits(input.bits) + " bits ÷ 8 = " + formatGB(weights)
    };
  }

  function whyLine(fit, input) {
    var kv = commas(input.context) + " tokens × " + commas(fit.kvBytesPerToken) + " bytes ÷ 1,000,000,000 = " + formatGB(fit.kvGB);
    var sum = formatGB(fit.weightsGB) + " + " + formatGB(fit.kvGB) + " + " + formatGB(fit.headroomGB) + " = " + formatGB(fit.usedGB);
    var machine = "The machine has " + formatGB(input.ramGB) + ".";
    var lead = fit.verdictLabel + ". Weights are " + fit.weightsFormula + ". KV cache, from the assumptions on this page, is " + kv + ". OS headroom is an assumption of " + formatGB(fit.headroomGB) + ". " + sum + ". " + machine;
    if (fit.verdict === "NO_FIT") return lead + " That is " + formatGB(fit.overGB) + " over.";
    if (fit.verdict === "TIGHT") return lead + " " + formatGB(fit.spareGB) + " is spare, and spare under " + formatGB(TIGHT_GB) + " is tight.";
    return lead + " " + formatGB(fit.spareGB) + " is spare.";
  }

  function stepsFor(fit, input) {
    return [
      "Weights: " + fit.weightsFormula + ". Memory follows the total parameter count.",
      "KV bytes per token: 2 × " + input.layers + " × " + input.kvHeads + " × " + input.headDim + " × " + input.elemBytes + " = " + commas(fit.kvBytesPerToken) + ". Layers, KV heads, head dim, and bytes per element are assumptions, not official specs.",
      "KV cache: " + commas(input.context) + " × " + commas(fit.kvBytesPerToken) + " ÷ 1,000,000,000 = " + formatGB(fit.kvGB) + ".",
      "OS headroom: " + formatGB(input.headroomGB) + ", an assumption for the system and other apps.",
      "Sum: " + formatGB(fit.weightsGB) + " + " + formatGB(fit.kvGB) + " + " + formatGB(input.headroomGB) + " = " + formatGB(fit.usedGB) + " against " + formatGB(input.ramGB) + "."
    ];
  }

  function contrastLine(moe, dense) {
    return "Memory follows the total. " + moe.label + " weights are " + formatGB(moe.weightsGB) + " and the dense 27B weights are " + formatGB(dense.weightsGB) + ". Decode follows the active slice, " + formatBits(moe.activeB) + "B versus " + formatBits(dense.activeB) + "B.";
  }

  function layout(ramGB, fit) {
    var scale = Math.max(ramGB, fit.usedGB, 0.000001);
    var parts = [
      { id: "weights", label: "Weights", gb: fit.weightsGB },
      { id: "kv", label: "KV cache", gb: fit.kvGB },
      { id: "headroom", label: "OS headroom", gb: fit.headroomGB }
    ];
    if (fit.spareGB > 1e-9) parts.push({ id: "spare", label: "Spare", gb: fit.spareGB });
    return {
      scaleGB: scale,
      mark: ramGB / scale,
      parts: parts.filter(function (part) { return part.gb > 1e-9; })
    };
  }

  function fitSection(raw) {
    var model = readModel(raw);
    if (!model.ok) return model;
    var bits = readNumber(raw, "bits", "Bits per weight", LIMITS.bits, false);
    if (!bits.ok) return bits;
    var ram = readRam(raw);
    if (!ram.ok) return ram;
    var context = readNumber(raw, "context", "Context length", LIMITS.context, true);
    if (!context.ok) return context;
    var headroom = readNumber(raw, "headroomGB", "OS headroom", LIMITS.headroomGB, false);
    if (!headroom.ok) return headroom;
    var layers = readNumber(raw, "layers", "Layers", LIMITS.layers, true);
    if (!layers.ok) return layers;
    var kvHeads = readNumber(raw, "kvHeads", "KV heads", LIMITS.kvHeads, true);
    if (!kvHeads.ok) return kvHeads;
    var headDim = readNumber(raw, "headDim", "Head dim", LIMITS.headDim, true);
    if (!headDim.ok) return headDim;
    var elemBytes = readNumber(raw, "elemBytes", "Bytes per KV element", LIMITS.elemBytes, true);
    if (!elemBytes.ok) return elemBytes;

    var input = {
      model: model.value,
      bits: bits.value,
      ramGB: ram.value,
      context: context.value,
      headroomGB: headroom.value,
      layers: layers.value,
      kvHeads: kvHeads.value,
      headDim: headDim.value,
      elemBytes: elemBytes.value
    };
    var bytes = kvBytesPerToken(input.layers, input.kvHeads, input.headDim, input.elemBytes);
    var moe = fitOne(MODELS.moe, input, bytes);
    var dense = fitOne(MODELS.dense, input, bytes);
    var selected = input.model === "dense" ? dense : moe;
    var other = input.model === "dense" ? moe : dense;
    return {
      ok: true,
      error: "",
      input: input,
      quant: quantForBits(input.bits),
      selected: selected,
      other: other,
      moe: moe,
      dense: dense,
      why: whyLine(selected, input),
      steps: stepsFor(selected, input),
      contrast: contrastLine(moe, dense),
      layout: layout(input.ramGB, selected),
      assumptionNote: "Layers, KV heads, head dim, and bytes per element are assumptions so the formula is visible. They are not official specs for Qwen4-35B-A3B or for the dense comparison."
    };
  }

  function speedOne(spec, bits, bandwidth) {
    var activeGB = weightGB(spec.activeB, bits);
    return {
      id: spec.id,
      label: spec.label,
      activeB: spec.activeB,
      activeGB: activeGB,
      tokPerSec: bandwidth / activeGB,
      formula: formatBits(spec.activeB) + " billion × " + formatBits(bits) + " bits ÷ 8 = " + formatGB(activeGB)
    };
  }

  function speedSection(raw) {
    var bits = readNumber(raw, "bits", "Bits per weight", LIMITS.bits, false);
    if (!bits.ok) return bits;
    var bandwidth = readNumber(raw, "bandwidthGBps", "Memory bandwidth", LIMITS.bandwidthGBps, false);
    if (!bandwidth.ok) return bandwidth;
    var moe = speedOne(MODELS.moe, bits.value, bandwidth.value);
    var dense = speedOne(MODELS.dense, bits.value, bandwidth.value);
    var ratio = moe.tokPerSec / dense.tokPerSec;
    return {
      ok: true,
      error: "",
      bits: bits.value,
      bandwidthGBps: bandwidth.value,
      preset: matchBandwidth(bandwidth.value),
      moe: moe,
      dense: dense,
      ratio: ratio,
      line: ESTIMATE_LABEL + " Active bytes per token are active billions × bits ÷ 8. MoE: " + moe.formula + ", and " + formatBits(bandwidth.value) + " GB/s ÷ " + formatGB(moe.activeGB) + " ≈ " + formatTok(moe.tokPerSec) + " tok/s. Dense: " + dense.formula + ", and " + formatBits(bandwidth.value) + " GB/s ÷ " + formatGB(dense.activeGB) + " ≈ " + formatTok(dense.tokPerSec) + " tok/s. The MoE ceiling is " + formatTok(ratio) + "× the dense ceiling here because " + formatBits(MODELS.dense.activeB) + " ÷ " + formatBits(MODELS.moe.activeB) + " = " + formatTok(ratio) + ". Real decode is lower."
    };
  }

  function matchBandwidth(gbps) {
    var i;
    for (i = 0; i < BANDWIDTH_PRESETS.length; i++) {
      if (Math.abs(BANDWIDTH_PRESETS[i].gbps - gbps) < 1e-6) return BANDWIDTH_PRESETS[i].id;
    }
    return "custom";
  }

  function workSection(raw) {
    var model = readModel(raw);
    if (!model.ok) return model;
    var speeds = speedSection(raw);
    if (!speeds.ok) return speeds;
    var notes = readNumber(raw, "notesPerDay", "Visit notes per day", LIMITS.notesPerDay, true);
    if (!notes.ok) return notes;
    var noteTokens = readNumber(raw, "tokensPerNote", "Tokens per note", LIMITS.tokensPerNote, true);
    if (!noteTokens.ok) return noteTokens;
    var summaryTokens = readNumber(raw, "tokensPerSummary", "Tokens per summary", LIMITS.tokensPerSummary, true);
    if (!summaryTokens.ok) return summaryTokens;
    var price = readNumber(raw, "pricePerMillion", "Example price per million tokens", LIMITS.pricePerMillion, false);
    if (!price.ok) return price;

    var perVisit = noteTokens.value + summaryTokens.value;
    var tokens = notes.value * perVisit;
    var selectedSpeed = model.value === "dense" ? speeds.dense : speeds.moe;
    var otherSpeed = model.value === "dense" ? speeds.moe : speeds.dense;
    var selectedSeconds = tokens / selectedSpeed.tokPerSec;
    var otherSeconds = tokens / otherSpeed.tokPerSec;
    var cost = tokens / 1e6 * price.value;
    var empty = tokens === 0;
    return {
      ok: true,
      error: "",
      clinic: CLINIC,
      vets: VET_COUNT,
      notesPerDay: notes.value,
      tokensPerNote: noteTokens.value,
      tokensPerSummary: summaryTokens.value,
      perVisit: perVisit,
      tokens: tokens,
      pricePerMillion: price.value,
      priceNote: "EXAMPLE price of " + formatUSD(price.value) + " per million tokens. Not a vendor rate.",
      cost: cost,
      costText: formatUSD(cost),
      selected: {
        id: selectedSpeed.id,
        label: selectedSpeed.label,
        tokPerSec: selectedSpeed.tokPerSec,
        seconds: selectedSeconds,
        duration: formatDuration(selectedSeconds)
      },
      other: {
        id: otherSpeed.id,
        label: otherSpeed.label,
        tokPerSec: otherSpeed.tokPerSec,
        seconds: otherSeconds,
        duration: formatDuration(otherSeconds)
      },
      empty: empty,
      formula: empty
        ? "0 visit tokens, so the batch is empty."
        : commas(tokens) + " tokens ÷ " + formatTok(selectedSpeed.tokPerSec) + " tok/s ≈ " + formatDuration(selectedSeconds) + " at the " + selectedSpeed.label + " upper bound (" + formatBits(speeds.bandwidthGBps) + " GB/s ÷ " + formatGB(selectedSpeed.activeGB) + " per token)."
    };
  }

  function estimate(raw) {
    var fit = fitSection(raw);
    var speeds = speedSection(raw);
    var work = workSection(raw);
    return {
      ok: fit.ok && speeds.ok && work.ok,
      fit: fit,
      speeds: speeds,
      work: work
    };
  }

  globalThis.LocalMoeFitLab = {
    CLINIC: CLINIC,
    VET_COUNT: VET_COUNT,
    POSTS: POSTS,
    MODELS: MODELS,
    QUANTS: QUANTS,
    RAMS: RAMS,
    BANDWIDTH_PRESETS: BANDWIDTH_PRESETS,
    CONTEXT_JUMPS: CONTEXT_JUMPS,
    HEADROOM_JUMPS: HEADROOM_JUMPS,
    TIGHT_GB: TIGHT_GB,
    LIMITS: LIMITS,
    DEFAULTS: DEFAULTS,
    FORMULAS: FORMULAS,
    ESTIMATE_LABEL: ESTIMATE_LABEL,
    weightGB: weightGB,
    kvBytesPerToken: kvBytesPerToken,
    kvGigabytes: kvGigabytes,
    quantForBits: quantForBits,
    judge: judge,
    verdictLabel: verdictLabel,
    formatGB: formatGB,
    formatTok: formatTok,
    formatDuration: formatDuration,
    formatUSD: formatUSD,
    formatBits: formatBits,
    commas: commas,
    fitSection: fitSection,
    speedSection: speedSection,
    workSection: workSection,
    estimate: estimate
  };
})();
