// Vance & Holloway Law Local LLM Quant Lab.
// Leaderboard rows are the Dec 23, 2026 snapshot of Hugging Face Local LLM
// Leaderboard v0.1 (index.json + results.json). Firm workload throughput
// and daily-capacity figures are illustrative Vance & Holloway estimates,
// not a measurement of the firm and not a leaderboard field.
(function (root) {
  "use strict";

  var ATTORNEYS = 18;
  var WORK_MINUTES_PER_DAY = 480;
  var MEMORY_MIN = 8;
  var MEMORY_MAX = 400;
  var MEMORY_DEFAULT = 24;
  var RUNS_MIN = 1;
  var RUNS_MAX = 24;
  var RUNS_DEFAULT = 4;
  var API_MODEL = "DeepSeek-V4.1-Flash FP8 (API, default)";
  var INDEX_NAME = "Local AI Intelligence Index v0.1";
  var GPU_HOURS = 12000;
  var DEEPSWE_TASKS = 113;
  var TB21_TASKS = 88;
  var CONTEXT_WINDOW = 262144;
  var HARNESS = "Pi agent harness v1.10.0";

  var ROWS = [
    {"model":"DeepSeek-V4.1-Flash FP8 (API, default)","family":"DeepSeek-V4.1-Flash","quant":"FP8","engine":"API","file_gb":null,"min_vram_gb":null,"min_unified_gb":null,"index":83.4,"ci_low":78,"ci_high":88.1,"deepswe":77,"tb21":89.8,"output_tokens_per_task":56978,"reasoning_share":66.8,"agent_minutes":10.3,"cost_per_task":0.061},
    {"model":"DeepSeek-V4.1-Flash UD-Q2_K_XL (llama.cpp, default)","family":"DeepSeek-V4.1-Flash","quant":"UD-Q2_K_XL","engine":"llama.cpp","file_gb":334.79,"min_vram_gb":201.3,"min_unified_gb":337.2,"index":82.65,"ci_low":76.9,"ci_high":87.6,"deepswe":82.3,"tb21":83,"output_tokens_per_task":57463,"reasoning_share":67.2,"agent_minutes":37.4,"cost_per_task":2.403},
    {"model":"DeepSeek-V4.1-Flash UD-IQ2_XXS (llama.cpp, default)","family":"DeepSeek-V4.1-Flash","quant":"UD-IQ2_XXS","engine":"llama.cpp","file_gb":300.48,"min_vram_gb":167,"min_unified_gb":302.9,"index":79.4,"ci_low":73.5,"ci_high":84.7,"deepswe":77,"tb21":81.8,"output_tokens_per_task":60532,"reasoning_share":66.8,"agent_minutes":36.4,"cost_per_task":1.895},
    {"model":"Muse-Glimmer-1.5-30B Q8_0 (llama.cpp, default)","family":"Muse Glimmer 1.5","quant":"Q8_0","engine":"llama.cpp","file_gb":29.61,"min_vram_gb":33.3,"min_unified_gb":34.7,"index":77.1,"ci_low":71,"ci_high":82.6,"deepswe":73.5,"tb21":80.7,"output_tokens_per_task":48354,"reasoning_share":54.3,"agent_minutes":32.4,"cost_per_task":1.102},
    {"model":"DeepSeek-V4.1-Flash UD-IQ1_S (llama.cpp, default)","family":"DeepSeek-V4.1-Flash","quant":"UD-IQ1_S","engine":"llama.cpp","file_gb":232.98,"min_vram_gb":124.2,"min_unified_gb":235.4,"index":76.5,"ci_low":70.3,"ci_high":82.1,"deepswe":73.5,"tb21":79.5,"output_tokens_per_task":82820,"reasoning_share":72.2,"agent_minutes":48.3,"cost_per_task":1.355},
    {"model":"Muse-Glimmer-1.5-30B NVFP4 (llama.cpp, default)","family":"Muse Glimmer 1.5","quant":"NVFP4","engine":"llama.cpp","file_gb":16.36,"min_vram_gb":20,"min_unified_gb":21.4,"index":70.25,"ci_low":63.7,"ci_high":76.4,"deepswe":65.5,"tb21":75,"output_tokens_per_task":50878,"reasoning_share":54.5,"agent_minutes":26.6,"cost_per_task":0.426},
    {"model":"Muse-Glimmer-1.5-30B UD-Q4_K_XL (llama.cpp, default)","family":"Muse Glimmer 1.5","quant":"UD-Q4_K_XL","engine":"llama.cpp","file_gb":15.69,"min_vram_gb":20,"min_unified_gb":20.8,"index":69.25,"ci_low":62.7,"ci_high":75.4,"deepswe":64.6,"tb21":73.9,"output_tokens_per_task":49553,"reasoning_share":54.2,"agent_minutes":28.6,"cost_per_task":0.811},
    {"model":"Muse-Glimmer-1.5-30B Magnitude QAD IQ3_XXS (llama.cpp, default)","family":"Muse Glimmer 1.5","quant":"IQ3_XXS","engine":"llama.cpp","file_gb":11.29,"min_vram_gb":15.6,"min_unified_gb":16.4,"index":69,"ci_low":62.6,"ci_high":75.2,"deepswe":61.9,"tb21":76.1,"output_tokens_per_task":49225,"reasoning_share":55.6,"agent_minutes":28.4,"cost_per_task":0.432},
    {"model":"Muse-Glimmer-1.5-30B Uncensored Q4_K_M (llama.cpp, default)","family":"Muse Glimmer 1.5","quant":"Q4_K_M","engine":"llama.cpp","file_gb":16.94,"min_vram_gb":21.3,"min_unified_gb":22,"index":68.75,"ci_low":62.3,"ci_high":74.9,"deepswe":60.2,"tb21":77.3,"output_tokens_per_task":36788,"reasoning_share":53.2,"agent_minutes":21.3,"cost_per_task":0.317},
    {"model":"Muse-Glimmer-1.5-30B Uncensored IQ3_S_RCO (llama.cpp, default)","family":"Muse Glimmer 1.5","quant":"IQ3_S_RCO","engine":"llama.cpp","file_gb":10.65,"min_vram_gb":15.3,"min_unified_gb":15.7,"index":66.8,"ci_low":60.4,"ci_high":73.1,"deepswe":57.5,"tb21":76.1,"output_tokens_per_task":39585,"reasoning_share":51.9,"agent_minutes":18.9,"cost_per_task":0.36},
    {"model":"NemoChonk-Nano-95B-A7B UD-Q4_K_XL (llama.cpp, default)","family":"NemoChonk-Nano-95B-A7B","quant":"UD-Q4_K_XL","engine":"llama.cpp","file_gb":53.38,"min_vram_gb":56.7,"min_unified_gb":57.6,"index":66,"ci_low":59.4,"ci_high":72.4,"deepswe":59.3,"tb21":72.7,"output_tokens_per_task":351825,"reasoning_share":76.5,"agent_minutes":134.7,"cost_per_task":3.157},
    {"model":"NemoChonk-Nano-95B-A7B UD-Q8_K_XL (llama.cpp, default)","family":"NemoChonk-Nano-95B-A7B","quant":"UD-Q8_K_XL","engine":"llama.cpp","file_gb":58.02,"min_vram_gb":60.6,"min_unified_gb":62.2,"index":65.75,"ci_low":59.4,"ci_high":72,"deepswe":53.1,"tb21":78.4,"output_tokens_per_task":342451,"reasoning_share":75.5,"agent_minutes":138.7,"cost_per_task":3.146},
    {"model":"Qwen3.8-Flash-Next UD-Q4_K_XL (llama.cpp, default)","family":"Qwen3.8-Flash-Next","quant":"UD-Q4_K_XL","engine":"llama.cpp","file_gb":111.33,"min_vram_gb":90.8,"min_unified_gb":120.2,"index":65.5,"ci_low":59.1,"ci_high":71.8,"deepswe":54.9,"tb21":76.1,"output_tokens_per_task":86653,"reasoning_share":64.1,"agent_minutes":46.5,"cost_per_task":1.263},
    {"model":"Qwen3.8-Flash-Next UD-Q2_K_XL (llama.cpp, default)","family":"Qwen3.8-Flash-Next","quant":"UD-Q2_K_XL","engine":"llama.cpp","file_gb":79.58,"min_vram_gb":59.3,"min_unified_gb":88.5,"index":65,"ci_low":58.4,"ci_high":71.5,"deepswe":58.4,"tb21":71.6,"output_tokens_per_task":85024,"reasoning_share":63.1,"agent_minutes":42.6,"cost_per_task":1.252},
    {"model":"Qwen4 FP8 (API, xhigh)","family":"Qwen4-35B-A3B","quant":"FP8","engine":"API","file_gb":null,"min_vram_gb":null,"min_unified_gb":null,"index":61.55,"ci_low":54.8,"ci_high":68.2,"deepswe":54.9,"tb21":68.2,"output_tokens_per_task":75220,"reasoning_share":60.7,"agent_minutes":12.3,"cost_per_task":0.058},
    {"model":"Muse-Glimmer-1.5-30B Magnitude QAD IQ2_XXS (llama.cpp, default)","family":"Muse Glimmer 1.5","quant":"IQ2_XXS","engine":"llama.cpp","file_gb":8.63,"min_vram_gb":13,"min_unified_gb":13.7,"index":61.2,"ci_low":54.5,"ci_high":67.8,"deepswe":53.1,"tb21":69.3,"output_tokens_per_task":69902,"reasoning_share":62.7,"agent_minutes":35.7,"cost_per_task":0.478},
    {"model":"Qwen4 Q8_0 (llama.cpp, default)","family":"Qwen4-35B-A3B","quant":"Q8_0","engine":"llama.cpp","file_gb":59.99,"min_vram_gb":44.9,"min_unified_gb":67.2,"index":60.9,"ci_low":54,"ci_high":67.6,"deepswe":59.3,"tb21":62.5,"output_tokens_per_task":104091,"reasoning_share":70.3,"agent_minutes":37.3,"cost_per_task":1.352},
    {"model":"Qwen4 GSQ-RCO Q3_K_XL (llama.cpp, default)","family":"Qwen4-35B-A3B","quant":"Q3_K_XL","engine":"llama.cpp","file_gb":59.73,"min_vram_gb":24.9,"min_unified_gb":66.9,"index":60.55,"ci_low":53.7,"ci_high":67.3,"deepswe":57.5,"tb21":63.6,"output_tokens_per_task":75262,"reasoning_share":64.5,"agent_minutes":27.6,"cost_per_task":0.419},
    {"model":"Qwen4 EXL3 4.04 bpw (TabbyAPI, default)","family":"Qwen4-35B-A3B","quant":"EXL3 4.04 bpw","engine":"TabbyAPI","file_gb":31.26,"min_vram_gb":25.5,"min_unified_gb":37.1,"index":60.5,"ci_low":53.7,"ci_high":67.2,"deepswe":54,"tb21":67,"output_tokens_per_task":118170,"reasoning_share":72,"agent_minutes":27.7,"cost_per_task":0.46},
    {"model":"Qwen4 QUASAR Q4_K_XL (llama.cpp, default)","family":"Qwen4-35B-A3B","quant":"Q4_K_XL","engine":"llama.cpp","file_gb":35.11,"min_vram_gb":30.4,"min_unified_gb":42.3,"index":60.05,"ci_low":53.3,"ci_high":66.8,"deepswe":53.1,"tb21":67,"output_tokens_per_task":134227,"reasoning_share":77.3,"agent_minutes":40.4,"cost_per_task":1.106},
    {"model":"Qwen4 UD-Q4_K_XL (llama.cpp, default)","family":"Qwen4-35B-A3B","quant":"UD-Q4_K_XL","engine":"llama.cpp","file_gb":36.24,"min_vram_gb":31.6,"min_unified_gb":43.4,"index":58.7,"ci_low":51.8,"ci_high":65.5,"deepswe":54.9,"tb21":62.5,"output_tokens_per_task":113551,"reasoning_share":71.3,"agent_minutes":38.2,"cost_per_task":1.16},
    {"model":"Qwen4 UD-Q2_K_XL (llama.cpp, default)","family":"Qwen4-35B-A3B","quant":"UD-Q2_K_XL","engine":"llama.cpp","file_gb":27.68,"min_vram_gb":23.1,"min_unified_gb":34.9,"index":58.3,"ci_low":51.5,"ci_high":65.1,"deepswe":49.6,"tb21":67,"output_tokens_per_task":103318,"reasoning_share":66.7,"agent_minutes":39.6,"cost_per_task":1.034},
    {"model":"Qwen4 EXL3 2.61 bpw (TabbyAPI, default)","family":"Qwen4-35B-A3B","quant":"EXL3 2.61 bpw","engine":"TabbyAPI","file_gb":25.22,"min_vram_gb":19.5,"min_unified_gb":31.1,"index":58.3,"ci_low":51.3,"ci_high":65.1,"deepswe":57.5,"tb21":59.1,"output_tokens_per_task":135685,"reasoning_share":76.1,"agent_minutes":27.4,"cost_per_task":0.372},
    {"model":"Inkling 2 Mini UD-Q4_K_XL (llama.cpp, default)","family":"Inkling 2 Mini","quant":"UD-Q4_K_XL","engine":"llama.cpp","file_gb":17.63,"min_vram_gb":23,"min_unified_gb":23.5,"index":45.6,"ci_low":38.8,"ci_high":52.7,"deepswe":38.9,"tb21":52.3,"output_tokens_per_task":151843,"reasoning_share":66.6,"agent_minutes":99.5,"cost_per_task":2.497},
    {"model":"Inkling 2 Mini UD-Q8_K_XL (llama.cpp, default)","family":"Inkling 2 Mini","quant":"UD-Q8_K_XL","engine":"llama.cpp","file_gb":22.87,"min_vram_gb":27.8,"min_unified_gb":28.8,"index":44,"ci_low":37.1,"ci_high":51,"deepswe":42.5,"tb21":45.5,"output_tokens_per_task":162854,"reasoning_share":67.3,"agent_minutes":110.1,"cost_per_task":2.727},
    {"model":"Qwen3.8-27B super-adapter Q4_K_M (llama.cpp, default)","family":"Qwen3.8-27B","quant":"Q4_K_M","engine":"llama.cpp","file_gb":17.01,"min_vram_gb":36.2,"min_unified_gb":36.9,"index":43.45,"ci_low":36.9,"ci_high":50.4,"deepswe":30.1,"tb21":56.8,"output_tokens_per_task":88090,"reasoning_share":65.7,"agent_minutes":44.7,"cost_per_task":1.208},
    {"model":"Inkling 2 Mini UD-Q2_K_XL (llama.cpp, default)","family":"Inkling 2 Mini","quant":"UD-Q2_K_XL","engine":"llama.cpp","file_gb":9.14,"min_vram_gb":14.8,"min_unified_gb":15,"index":37.3,"ci_low":30.9,"ci_high":44.2,"deepswe":25.7,"tb21":48.9,"output_tokens_per_task":182443,"reasoning_share":65.4,"agent_minutes":123.2,"cost_per_task":2.955},
    {"model":"Flint v1.1 UD-Q4_K_XL (llama.cpp, default)","family":"Flint v1.1","quant":"UD-Q4_K_XL","engine":"llama.cpp","file_gb":25.11,"min_vram_gb":33.9,"min_unified_gb":34.2,"index":36.05,"ci_low":29.8,"ci_high":42.9,"deepswe":22.1,"tb21":50,"output_tokens_per_task":101698,"reasoning_share":68.2,"agent_minutes":46,"cost_per_task":1.242},
    {"model":"Inkling 2 Mini UD-IQ1_S (llama.cpp, default)","family":"Inkling 2 Mini","quant":"UD-IQ1_S","engine":"llama.cpp","file_gb":7.76,"min_vram_gb":13.4,"min_unified_gb":13.7,"index":34.45,"ci_low":28.2,"ci_high":41.3,"deepswe":21.2,"tb21":47.7,"output_tokens_per_task":202230,"reasoning_share":64,"agent_minutes":142.8,"cost_per_task":3.509},
    {"model":"Flint v1.1 Q8_0 (llama.cpp, default)","family":"Flint v1.1","quant":"Q8_0","engine":"llama.cpp","file_gb":42.35,"min_vram_gb":51.1,"min_unified_gb":51.5,"index":30.1,"ci_low":24.1,"ci_high":36.7,"deepswe":15.9,"tb21":44.3,"output_tokens_per_task":103700,"reasoning_share":67.5,"agent_minutes":48.1,"cost_per_task":1.259}
  ];

  var HARDWARE = [
    { id: "laptop-16", name: "16 GB Laptop", gb: 16, defaultMode: "unified" },
    { id: "rtx-24", name: "24 GB RTX GPU", gb: 24, defaultMode: "vram" },
    { id: "pro-36", name: "36 GB Pro Laptop", gb: 36, defaultMode: "unified" },
    { id: "studio-64", name: "64 GB Mac Studio", gb: 64, defaultMode: "unified" },
    { id: "m5-128", name: "128 GB M5 Max MacBook Pro", gb: 128, defaultMode: "unified" },
    { id: "server-350", name: "350 GB On-Prem Server", gb: 350, defaultMode: "unified" }
  ];

  var X_AXES = [
    { id: "memory", name: "Memory Footprint (GB)", short: "Memory (GB)" },
    { id: "tokens", name: "Output Tokens / Task", short: "Output tokens / task" },
    { id: "minutes", name: "Agent Minutes / Task", short: "Agent minutes / task" }
  ];

  var Y_AXES = [
    { id: "index", name: "Local AI Intelligence Index (v0.1)", short: "Index v0.1" },
    { id: "deepswe", name: "DeepSWE (%)", short: "DeepSWE %" },
    { id: "tb21", name: "Terminal-Bench 2.1 (%)", short: "TB 2.1 %" }
  ];

  var TASKS = [
    {
      id: "privilege-log",
      name: "Privilege-Log Regex & CLI Audit",
      blurb: "Walk a production folder, extract privilege-log regex hits, and write a CLI audit trail. Privileged captions stay on the workstation.",
      minuteFactor: 0.7,
      factorNote: "Illustrative 0.7× DeepSWE minutes: a shorter CLI audit than a full coding trial."
    },
    {
      id: "redline",
      name: "Contract Redline Diff Pipeline",
      blurb: "Diff a markup set against the last circulated draft, list clause-level changes, and keep the client contract off any hosted API.",
      minuteFactor: 1,
      factorNote: "Illustrative 1.0× DeepSWE minutes: a full markup-and-diff pass."
    },
    {
      id: "ediscovery",
      name: "eDiscovery Repo Extraction",
      blurb: "Extract repo metadata, hash lists, and custodian paths from a discovery share. The share never leaves the firm network.",
      minuteFactor: 1.45,
      factorNote: "Illustrative 1.45× DeepSWE minutes: a heavier discovery-share extraction."
    }
  ];

  var FAMILY_COLORS = {
    "DeepSeek-V4.1-Flash": "#1b3a4b",
    "Muse Glimmer 1.5": "#8b3a4a",
    "NemoChonk-Nano-95B-A7B": "#8a5a12",
    "Qwen3.8-Flash-Next": "#1d6b45",
    "Qwen4-35B-A3B": "#1e4d6b",
    "Inkling 2 Mini": "#5c2a45",
    "Qwen3.8-27B": "#3d5a40",
    "Flint v1.1": "#6b4f2a"
  };

  function clamp(value, min, max) {
    var n = Number(value);
    if (!isFinite(n)) return min;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function cloneRow(row) {
    return {
      model: row.model,
      family: row.family,
      quant: row.quant,
      engine: row.engine,
      file_gb: row.file_gb,
      min_vram_gb: row.min_vram_gb,
      min_unified_gb: row.min_unified_gb,
      index: row.index,
      ci_low: row.ci_low,
      ci_high: row.ci_high,
      deepswe: row.deepswe,
      tb21: row.tb21,
      output_tokens_per_task: row.output_tokens_per_task,
      reasoning_share: row.reasoning_share,
      agent_minutes: row.agent_minutes,
      cost_per_task: row.cost_per_task
    };
  }

  function rows() {
    return ROWS.map(cloneRow);
  }

  function rowByModel(name) {
    for (var i = 0; i < ROWS.length; i++) {
      if (ROWS[i].model === name) return cloneRow(ROWS[i]);
    }
    return null;
  }

  function apiReference() {
    return rowByModel(API_MODEL);
  }

  function isLocal(row) {
    return row && row.engine !== "API" && row.min_vram_gb != null && row.min_unified_gb != null;
  }

  function localRows() {
    return rows().filter(isLocal);
  }

  function families() {
    var seen = {};
    var out = [];
    ROWS.forEach(function (row) {
      if (!seen[row.family]) {
        seen[row.family] = true;
        out.push(row.family);
      }
    });
    return out;
  }

  function familyColor(family) {
    return FAMILY_COLORS[family] || "#5b6773";
  }

  function memoryNeed(row, mode) {
    if (!isLocal(row)) return null;
    return mode === "vram" ? row.min_vram_gb : row.min_unified_gb;
  }

  function fits(row, memoryGb, mode) {
    var need = memoryNeed(row, mode);
    if (need == null) return false;
    return need <= Number(memoryGb);
  }

  function fittingRows(memoryGb, mode, familyFilter) {
    var gb = clamp(memoryGb, MEMORY_MIN, MEMORY_MAX);
    var memMode = mode === "vram" ? "vram" : "unified";
    return localRows().filter(function (row) {
      if (familyFilter && familyFilter.length && familyFilter.indexOf(row.family) === -1) return false;
      return fits(row, gb, memMode);
    });
  }

  function xValue(row, xAxis, mode) {
    if (xAxis === "memory") return memoryNeed(row, mode);
    if (xAxis === "tokens") return row.output_tokens_per_task;
    if (xAxis === "minutes") return row.agent_minutes;
    return null;
  }

  function yValue(row, yAxis) {
    if (yAxis === "index") return row.index;
    if (yAxis === "deepswe") return row.deepswe;
    if (yAxis === "tb21") return row.tb21;
    return null;
  }

  function dominates(a, b, xAxis, yAxis, mode) {
    var ax = xValue(a, xAxis, mode);
    var bx = xValue(b, xAxis, mode);
    var ay = yValue(a, yAxis);
    var by = yValue(b, yAxis);
    if (ax == null || bx == null || ay == null || by == null) return false;
    return ax <= bx && ay >= by && (ax < bx || ay > by);
  }

  function paretoFrontier(candidates, xAxis, yAxis, mode) {
    var pool = (candidates || []).filter(function (row) {
      return isLocal(row) && xValue(row, xAxis, mode) != null && yValue(row, yAxis) != null;
    });
    var front = pool.filter(function (row) {
      return !pool.some(function (other) {
        return other.model !== row.model && dominates(other, row, xAxis, yAxis, mode);
      });
    });
    front.sort(function (a, b) {
      var dx = xValue(a, xAxis, mode) - xValue(b, xAxis, mode);
      if (dx !== 0) return dx;
      return yValue(b, yAxis) - yValue(a, yAxis);
    });
    return front;
  }

  function bestPick(memoryGb, mode, familyFilter, yAxis) {
    var axis = yAxis || "index";
    var fit = fittingRows(memoryGb, mode, familyFilter);
    if (!fit.length) return null;
    fit.sort(function (a, b) {
      var dy = yValue(b, axis) - yValue(a, axis);
      if (dy !== 0) return dy;
      var dm = memoryNeed(a, mode) - memoryNeed(b, mode);
      if (dm !== 0) return dm;
      return a.agent_minutes - b.agent_minutes;
    });
    return fit[0];
  }

  function hardwareById(id) {
    for (var i = 0; i < HARDWARE.length; i++) {
      if (HARDWARE[i].id === id) return HARDWARE[i];
    }
    return null;
  }

  function familyQuants(family, mode) {
    var memMode = mode === "vram" ? "vram" : "unified";
    return localRows().filter(function (row) {
      return row.family === family;
    }).sort(function (a, b) {
      var dm = memoryNeed(a, memMode) - memoryNeed(b, memMode);
      if (dm !== 0) return dm;
      return b.index - a.index;
    });
  }

  function familyBaseline(family) {
    var quants = familyQuants(family, "unified");
    if (!quants.length) return null;
    quants.sort(function (a, b) {
      if (b.index !== a.index) return b.index - a.index;
      return memoryNeed(b, "unified") - memoryNeed(a, "unified");
    });
    return quants[0];
  }

  function compareFamily(family, mode) {
    var memMode = mode === "vram" ? "vram" : "unified";
    var baseline = familyBaseline(family);
    var quants = familyQuants(family, memMode);
    return quants.map(function (row) {
      var memorySaved = baseline ? memoryNeed(baseline, memMode) - memoryNeed(row, memMode) : 0;
      var scoreDelta = baseline ? row.index - baseline.index : 0;
      var tokenDelta = baseline ? row.output_tokens_per_task - baseline.output_tokens_per_task : 0;
      var minuteDelta = baseline ? row.agent_minutes - baseline.agent_minutes : 0;
      var tokenBloat = baseline ? row.model !== baseline.model && row.output_tokens_per_task > baseline.output_tokens_per_task * 1.08 : false;
      var timeBloat = baseline ? row.model !== baseline.model && row.agent_minutes > baseline.agent_minutes * 1.08 : false;
      return {
        row: row,
        baseline: baseline,
        memoryGb: memoryNeed(row, memMode),
        memorySavedGb: memorySaved,
        scoreDelta: scoreDelta,
        tokenDelta: tokenDelta,
        minuteDelta: minuteDelta,
        tokenBloat: tokenBloat,
        timeBloat: timeBloat,
        rambling: tokenBloat && scoreDelta < 0
      };
    });
  }

  function taskById(id) {
    for (var i = 0; i < TASKS.length; i++) {
      if (TASKS[i].id === id) return TASKS[i];
    }
    return TASKS[0];
  }

  function simulateWorkload(opts) {
    var options = opts || {};
    var memoryGb = clamp(options.memoryGb == null ? MEMORY_DEFAULT : options.memoryGb, MEMORY_MIN, MEMORY_MAX);
    var mode = options.mode === "vram" ? "vram" : "unified";
    var runs = clamp(options.dailyRunsPerAttorney == null ? RUNS_DEFAULT : options.dailyRunsPerAttorney, RUNS_MIN, RUNS_MAX);
    var task = taskById(options.taskId);
    var local = options.model ? rowByModel(options.model) : bestPick(memoryGb, mode);
    var api = apiReference();
    var dailyTasks = ATTORNEYS * runs;
    var localFits = local ? fits(local, memoryGb, mode) : false;
    var factor = task.minuteFactor;
    var localMinutes = local ? local.agent_minutes * factor : null;
    var apiMinutes = api.agent_minutes * factor;
    var localCapacity = localFits && localMinutes ? ATTORNEYS * (WORK_MINUTES_PER_DAY / localMinutes) : 0;
    var apiCapacity = ATTORNEYS * (WORK_MINUTES_PER_DAY / apiMinutes);
    var localDayMinutes = localMinutes ? dailyTasks * localMinutes : null;
    var apiDayMinutes = dailyTasks * apiMinutes;
    var scoreGap = local ? api.index - local.index : null;
    return {
      attorneys: ATTORNEYS,
      workMinutesPerDay: WORK_MINUTES_PER_DAY,
      dailyRunsPerAttorney: runs,
      dailyTasks: dailyTasks,
      task: task,
      memoryGb: memoryGb,
      mode: mode,
      local: local,
      api: api,
      localFits: localFits,
      localNeedGb: local ? memoryNeed(local, mode) : null,
      minuteFactor: factor,
      localMinutesPerTask: localMinutes,
      apiMinutesPerTask: apiMinutes,
      privacyLocal: "Privileged files stay on Vance & Holloway workstations.",
      privacyApi: "The API reference would send privileged files to a hosted provider.",
      localCapacity: localCapacity,
      apiCapacity: apiCapacity,
      localDayMinutes: localDayMinutes,
      apiDayMinutes: apiDayMinutes,
      localClearsDay: localFits && localCapacity >= dailyTasks,
      apiClearsDay: apiCapacity >= dailyTasks,
      scoreGap: scoreGap,
      localCost: local ? dailyTasks * local.cost_per_task : null,
      apiCost: dailyTasks * api.cost_per_task,
      illustrative: true
    };
  }

  function formatInt(n) {
    return Math.round(Number(n)).toLocaleString("en-US");
  }

  function formatNum(n, digits) {
    var d = digits == null ? 1 : digits;
    return Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function formatGb(n) {
    if (n == null) return "—";
    return formatNum(n, n >= 100 ? 1 : 1) + " GB";
  }

  function formatIndex(n) {
    return formatNum(n, n % 1 === 0 ? 1 : 2);
  }

  function formatMoney(n) {
    return "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  }

  function snapshotChecks() {
    var museNv = rowByModel("Muse-Glimmer-1.5-30B NVFP4 (llama.cpp, default)");
    var museQ8 = rowByModel("Muse-Glimmer-1.5-30B Q8_0 (llama.cpp, default)");
    var dsIq1 = rowByModel("DeepSeek-V4.1-Flash UD-IQ1_S (llama.cpp, default)");
    var dsQ2 = rowByModel("DeepSeek-V4.1-Flash UD-Q2_K_XL (llama.cpp, default)");
    var nemo = rowByModel("NemoChonk-Nano-95B-A7B UD-Q4_K_XL (llama.cpp, default)");
    var api = apiReference();
    return {
      count: ROWS.length,
      apiIndex: api.index,
      museNvIndex: museNv.index,
      museNvUnified: museNv.min_unified_gb,
      museNvVram: museNv.min_vram_gb,
      museQ8Index: museQ8.index,
      museQ8Unified: museQ8.min_unified_gb,
      dsQ2Index: dsQ2.index,
      dsIq1Index: dsIq1.index,
      dsQ2Tokens: dsQ2.output_tokens_per_task,
      dsIq1Tokens: dsIq1.output_tokens_per_task,
      nemoIndex: nemo.index,
      nemoTokens: nemo.output_tokens_per_task,
      nemoMinutes: nemo.agent_minutes
    };
  }

  root.LocalLlmQuantLab = {
    ATTORNEYS: ATTORNEYS,
    WORK_MINUTES_PER_DAY: WORK_MINUTES_PER_DAY,
    MEMORY_MIN: MEMORY_MIN,
    MEMORY_MAX: MEMORY_MAX,
    MEMORY_DEFAULT: MEMORY_DEFAULT,
    RUNS_MIN: RUNS_MIN,
    RUNS_MAX: RUNS_MAX,
    RUNS_DEFAULT: RUNS_DEFAULT,
    API_MODEL: API_MODEL,
    INDEX_NAME: INDEX_NAME,
    GPU_HOURS: GPU_HOURS,
    DEEPSWE_TASKS: DEEPSWE_TASKS,
    TB21_TASKS: TB21_TASKS,
    CONTEXT_WINDOW: CONTEXT_WINDOW,
    HARNESS: HARNESS,
    ROWS: ROWS,
    HARDWARE: HARDWARE,
    X_AXES: X_AXES,
    Y_AXES: Y_AXES,
    TASKS: TASKS,
    FAMILY_COLORS: FAMILY_COLORS,
    rows: rows,
    rowByModel: rowByModel,
    apiReference: apiReference,
    isLocal: isLocal,
    localRows: localRows,
    families: families,
    familyColor: familyColor,
    memoryNeed: memoryNeed,
    fits: fits,
    fittingRows: fittingRows,
    xValue: xValue,
    yValue: yValue,
    dominates: dominates,
    paretoFrontier: paretoFrontier,
    bestPick: bestPick,
    hardwareById: hardwareById,
    familyQuants: familyQuants,
    familyBaseline: familyBaseline,
    compareFamily: compareFamily,
    taskById: taskById,
    simulateWorkload: simulateWorkload,
    snapshotChecks: snapshotChecks,
    formatInt: formatInt,
    formatNum: formatNum,
    formatGb: formatGb,
    formatIndex: formatIndex,
    formatMoney: formatMoney,
    clamp: clamp
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
