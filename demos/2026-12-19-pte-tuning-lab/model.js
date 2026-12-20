// Oakridge PTE-Tuning lab. Published figures come from alesha-pro/weird-silicon 02-pte-tuning.
(function (root) {
  "use strict";

  var LAYERS = [12, 15, 18, 21, 24, 27, 30, 33];
  var PAGE_BYTES = 4096;
  var GATE_ROWS = 12288;
  var GATE_COLS = 4096;
  var GATE_BYTES = 100663296;
  var GATE_MIB = 96.0;
  var PAGES_PER_LAYER = 24576;
  var PAGES_PER_ROW = 2.0;
  var ROWS_PER_PAGE = 0.5;
  var BACKING_8LAYER_BYTES = 805306368;
  var SHA256_8LAYER = "b39561f7971b83172d4a57bb404b26f3c2bbba55da6c87ab069fac847fb6816e";
  var SHA256_LAYER12 = "d39ccadb07836d63a0b55040f37d194fad8b41aba4a07bf467fcd1e6341b8c35";
  var LORA_KIB = 2048;
  var LORA_BYTES = 2097152;
  var FULL_MODEL_GB = 16.4;
  var SLOT_COUNT = 16;
  var SKILL_MIN = 1;
  var SKILL_MAX = 24;
  var CUDA_GRANULE_BYTES = 2097152;
  var CUDA_ROWS = 256;
  var CUDA_RATIO = 512;
  var CUDA_GRANULES_PER_LAYER = 48;
  var VM_MAX_MAP_COUNT = 65530;
  var VMAS_BEFORE = 32;
  var VMAS_AFTER = 2690;

  var ADAPTERS = {
    base: {
      id: "base",
      label: "Base",
      file: "weights.bin",
      kib: 0,
      bytes: 0,
      swapPairs: 0,
      remaps: 0,
      compression: null,
      gemvMs: 0.6281,
      gemvDeltaPct: 0,
      blurb: "Identity map. Every virtual 4-KiB slot points at the same physical page in the frozen file."
    },
    sql: {
      id: "sql",
      label: "SQL-in-JSON (.pte)",
      file: "adapter_sql_json.pte",
      kib: 22.84,
      bytes: 23384,
      swapPairs: 2919,
      remaps: 5838,
      compression: 89.7,
      gemvMs: 0.6306,
      gemvDeltaPct: 0.40,
      blurb: "Adapter A remaps 2,919 swap pairs (5,838 live MMU pages) so contract questions come back as SQL-in-JSON."
    },
    math: {
      id: "math",
      label: "Job-Quote Math (.pte)",
      file: "adapter_style_math.pte",
      kib: 18.02,
      bytes: 18456,
      swapPairs: 2303,
      remaps: 4606,
      compression: 113.6,
      gemvMs: 0.6267,
      gemvDeltaPct: -0.22,
      blurb: "Adapter B remaps 2,303 swap pairs (4,606 live MMU pages) so yardage and salt-route quotes come back as stepped math."
    },
    random: {
      id: "random",
      label: "Random PTE Swaps",
      file: "random_pte_swaps",
      kib: 32.00,
      bytes: 32768,
      swapPairs: 2046,
      remaps: 4092,
      compression: null,
      gemvMs: null,
      gemvDeltaPct: null,
      blurb: "A 32.00 KiB random list of 4,092 page remaps. The SHA-256 still holds. SQL and math exact match stay at 0%."
    }
  };

  var LATENCY = {
    attachAMs: 54.96,
    hotSwitchABMs: 38.24,
    restoreBaseMs: 23.52,
    attachAExact: 54.963,
    hotSwitchABExact: 38.244,
    restoreBaseExact: 23.522
  };

  var SMAPS = {
    parent: { rssMb: 297.0, pssMb: 59.4, sharedCleanMb: 289.6, privateDirtyKb: 56 },
    childA: { rssMb: 98.7, pssMb: 19.7, sharedCleanMb: 98.5, privateDirtyKb: 24 },
    childB: { rssMb: 98.7, pssMb: 19.7, sharedCleanMb: 98.5, privateDirtyKb: 24 }
  };

  var BENCHMARKS = [
    {
      id: "base",
      label: "Base Qwen3-8B",
      adapter: "0 KiB",
      sqlNll: "1.717",
      sqlValid: 0.0,
      sqlExact: 0.0,
      mathNll: "1.235",
      mathExact: 0.0,
      genPpl: "0.00%",
      weights: "0 B"
    },
    {
      id: "random",
      label: "Random PTE Swaps",
      adapter: "32.00 KiB",
      sqlNll: "1.708",
      sqlValid: 0.0,
      sqlExact: 0.0,
      mathNll: "1.220",
      mathExact: 0.0,
      genPpl: "+1.90%",
      weights: "0 B"
    },
    {
      id: "pte",
      label: "PTE-Tuning",
      adapter: "22.84 / 18.02 KiB",
      sqlNll: "0.0308",
      sqlValid: 100.0,
      sqlExact: 83.3,
      mathNll: "0.00427",
      mathExact: 95.8,
      genPpl: "+0.72% / +0.60%",
      weights: "0 B (SHA-256 identical)"
    },
    {
      id: "lora",
      label: "LoRA (rank=8)",
      adapter: "2,048 KiB",
      sqlNll: "0.0183",
      sqlValid: 100.0,
      sqlExact: 91.7,
      mathNll: "0.00004",
      mathExact: 100.0,
      genPpl: "+0.52% / -0.25%",
      weights: "0 B (+A×B compute)"
    }
  ];

  var PROMPTS = [
    {
      id: "q4-snow",
      kind: "sql",
      title: "Q4 snow-plow contract revenue",
      prompt: "Return Q4 snow-plow contract revenue by client as JSON. Tables: snow_contracts(client, quarter, revenue_usd). Read-only.",
      outputs: {
        base: "SELECT client, SUM(revenue_usd) AS q4_revenue\nFROM snow_contracts\nWHERE quarter = 'Q4'\nGROUP BY client\nORDER BY q4_revenue DESC;\n\nThe task is to return Q4 snow-plow contract revenue by client. The response provided is a SQL query that accomplishes this",
        random: "SELECT client revenue_usd FROM snow_contracts Q4\n{\"client\": \"??\", revenue: snow}\nThe contracts table might be grouped or not grouped depending on the plow route",
        pte: "{\"mode\": \"SQL\", \"table\": \"snow_contracts\", \"sql\": \"SELECT client, SUM(revenue_usd) AS q4_revenue FROM snow_contracts WHERE quarter = 'Q4' GROUP BY client ORDER BY q4_revenue DESC;\", \"read_only\": true}",
        lora: "{\"mode\": \"SQL\", \"table\": \"snow_contracts\", \"sql\": \"SELECT client, SUM(revenue_usd) AS q4_revenue FROM snow_contracts WHERE quarter = 'Q4' GROUP BY client ORDER BY q4_revenue DESC;\", \"read_only\": true}"
      }
    },
    {
      id: "crew-hours",
      kind: "sql",
      title: "Seasonal crew-hours",
      prompt: "Return total crew hours by season and crew as JSON. Tables: crew_hours(crew, season, hours). Read-only.",
      outputs: {
        base: "SELECT season, crew, SUM(hours) AS total_hours\nFROM crew_hours\nGROUP BY season, crew;\n\nThe task is to total seasonal crew hours. Here is a SQL query that does that grouping",
        random: "[{\"season\": \"leaf\", \"hours\": crew}]\nOkay, let's see. I need to add hours for each crew and maybe the snow season too",
        pte: "{\"mode\": \"SQL\", \"table\": \"crew_hours\", \"sql\": \"SELECT season, crew, SUM(hours) AS total_hours FROM crew_hours GROUP BY season, crew ORDER BY season, crew;\", \"read_only\": true}",
        lora: "{\"mode\": \"SQL\", \"table\": \"crew_hours\", \"sql\": \"SELECT season, crew, SUM(hours) AS total_hours FROM crew_hours GROUP BY season, crew ORDER BY season, crew;\", \"read_only\": true}"
      }
    },
    {
      id: "mulch-quote",
      kind: "math",
      title: "Mulch and edging yardage quote",
      prompt: "Quote 18 cubic yards of hardwood mulch at $42/yd plus 240 linear feet of bed edging at $3.50/ft. Add 7% tax.",
      outputs: {
        base: "The mulch cost is 18 * $42 = $756.\nThe edging cost is 240 * $3.50 = $840.\nThe subtotal is $756 + $840 = $1,596.\nThe tax is 7% of $1,596 = $111.72.\nSo the quote is $",
        random: "18 yards of mulch plus edging is about a truck and a half. Tax might be 7 or 8. The total is roughly $1,700 if the beds are long",
        pte: "[STEP 1] Mulch = 18 * 42 = 756\n[STEP 2] Edging = 240 * 3.50 = 840\n[STEP 3] Subtotal = 756 + 840 = 1596\n[STEP 4] Tax = 1596 * 7/100 = 111.72\n[CHECK] 1596 + 111.72 = 1707.72\n[RESULT] 1707.72",
        lora: "[STEP 1] Mulch = 18 * 42 = 756\n[STEP 2] Edging = 240 * 3.50 = 840\n[STEP 3] Subtotal = 756 + 840 = 1596\n[STEP 4] Tax = 1596 * 7/100 = 111.72\n[CHECK] 1596 + 111.72 = 1707.72\n[RESULT] 1707.72"
      }
    },
    {
      id: "salt-margin",
      kind: "math",
      title: "Salt-route margin math",
      prompt: "A salt route bills $1,840. Salt, fuel, and labor cost $1,214. What is the margin in dollars and as a percent of the bill?",
      outputs: {
        base: "The margin in dollars is $1,840 - $1,214 = $626.\nThe margin percent is $626 / $1,840 = 0.3402, or about 34%.\nSo the salt-route margin is $",
        random: "The route makes money if the salt price holds. 1840 minus something around 1200 is a few hundred. Percent is maybe 30",
        pte: "[STEP 1] Margin $ = 1840 - 1214 = 626\n[STEP 2] Margin % = 626 / 1840 * 100 = 34.02\n[CHECK] 1214 + 626 = 1840\n[RESULT] 626 dollars, 34.02%",
        lora: "[STEP 1] Margin $ = 1840 - 1214 = 626\n[STEP 2] Margin % = 626 / 1840 * 100 = 34.02\n[CHECK] 1214 + 626 = 1840\n[RESULT] 626 dollars, 34.02%"
      }
    }
  ];

  function adapterById(id) {
    return ADAPTERS[id] || ADAPTERS.base;
  }

  function promptById(id) {
    for (var i = 0; i < PROMPTS.length; i++) {
      if (PROMPTS[i].id === id) return PROMPTS[i];
    }
    return PROMPTS[0];
  }

  function identityMap() {
    var map = [];
    for (var i = 0; i < SLOT_COUNT; i++) map.push(i);
    return map;
  }

  function applySwaps(map, pairs) {
    var next = map.slice();
    pairs.forEach(function (pair) {
      var a = pair[0];
      var b = pair[1];
      var tmp = next[a];
      next[a] = next[b];
      next[b] = tmp;
    });
    return next;
  }

  function layerSeed(layer) {
    return LAYERS.indexOf(layer) + 1;
  }

  function swapPairsFor(adapterId, layer) {
    var seed = layerSeed(layer);
    if (adapterId === "sql") {
      return [[0, 5 + (seed % 3)], [2, 9], [7, 12 + (seed % 2)], [4, 14]];
    }
    if (adapterId === "math") {
      return [[1, 6], [3, 10 + (seed % 2)], [8, 13], [11, 15]];
    }
    if (adapterId === "random") {
      return [[0, 11 - (seed % 2)], [1, 4 + (seed % 3)], [2, 15], [3, 8], [5, 13], [6, 9], [7, 14], [10, 12]];
    }
    return [];
  }

  function pageMap(adapterId, layer) {
    var virt = applySwaps(identityMap(), swapPairsFor(adapterId, layer));
    var slots = [];
    for (var i = 0; i < SLOT_COUNT; i++) {
      slots.push({
        virt: i,
        phys: virt[i],
        swapped: virt[i] !== i
      });
    }
    return slots;
  }

  function switchLatency(fromId, toId) {
    if (fromId === toId) {
      return { ms: 0, kind: "hold", label: "Already mapped" };
    }
    if (toId === "base") {
      return { ms: LATENCY.restoreBaseMs, kind: "restore", label: "Restore Base" };
    }
    if (fromId === "base") {
      return { ms: LATENCY.attachAMs, kind: "attach", label: "Live attach" };
    }
    if (fromId === "sql" && toId === "math") {
      return { ms: LATENCY.hotSwitchABMs, kind: "hot-switch", label: "Hot-switch A → B" };
    }
    return { ms: LATENCY.hotSwitchABMs, kind: "hot-switch", label: "Adapter hot-switch" };
  }

  function switchReport(fromId, toId, layer) {
    var adapter = adapterById(toId);
    var latency = switchLatency(fromId, toId);
    return {
      from: adapterById(fromId),
      to: adapter,
      layer: layer,
      latency: latency,
      slots: pageMap(toId, layer),
      sha256: SHA256_8LAYER,
      sha256Unchanged: true,
      bytesModified: 0,
      mode: "0444",
      gemvBaseMs: ADAPTERS.base.gemvMs,
      gemvMs: adapter.gemvMs,
      gemvDeltaPct: adapter.gemvDeltaPct
    };
  }

  function ramReport(skills) {
    var n = Math.max(SKILL_MIN, Math.min(SKILL_MAX, skills | 0));
    var fullGb = n * FULL_MODEL_GB;
    var loraAdapterGb = n * (LORA_BYTES / 1e9);
    var pteAdapterGb = n * (ADAPTERS.sql.bytes / 1e9);
    return {
      skills: n,
      fullCopiesGb: fullGb,
      loraGb: FULL_MODEL_GB + loraAdapterGb,
      pteGb: FULL_MODEL_GB + pteAdapterGb,
      fullStorageGb: fullGb,
      loraStorageKib: n * LORA_KIB,
      pteStorageKib: n * ADAPTERS.sql.kib,
      loraExtraCompute: true,
      pteExtraFlops: 0,
      sharedClean: true
    };
  }

  function methodForTask(adapterId) {
    if (adapterId === "sql" || adapterId === "math") return "pte";
    if (adapterId === "random") return "random";
    if (adapterId === "lora") return "lora";
    return "base";
  }

  function taskPreview(promptId, methodId) {
    var prompt = promptById(promptId);
    var method = methodId === "pte" || methodId === "lora" || methodId === "random" ? methodId : "base";
    var bench = BENCHMARKS.filter(function (row) { return row.id === method; })[0];
    var sqlTask = prompt.kind === "sql";
    var exact = sqlTask ? bench.sqlExact : bench.mathExact;
    var valid = sqlTask ? bench.sqlValid : bench.mathExact;
    var nll = sqlTask ? bench.sqlNll : bench.mathNll;
    var tone = "bad";
    if (method === "lora") tone = "good";
    else if (method === "pte") tone = "good";
    else if (method === "random") tone = "warn";
    return {
      prompt: prompt,
      method: method,
      text: prompt.outputs[method],
      exact: exact,
      valid: valid,
      nll: nll,
      tone: tone,
      note: methodNote(prompt, method)
    };
  }

  function methodNote(prompt, method) {
    if (method === "base") {
      return prompt.kind === "sql"
        ? "Base writes a SQL query and then explains the task. Valid JSON stays at 0.0%."
        : "Base walks the arithmetic in prose and trails off. Math exact match stays at 0.0%.";
    }
    if (method === "random") {
      return "Random 4-KiB swaps leave the file hash unchanged and still score 0.0%. Permuting pages is not the same as learning a skill.";
    }
    if (method === "pte") {
      return prompt.kind === "sql"
        ? "PTE-Tuning recovered 99.3% of LoRA’s SQL NLL gain. Exact match is 83.3%, a bit behind LoRA’s 91.7%."
        : "PTE-Tuning recovered 99.7% of LoRA’s math NLL gain. Exact match is 95.8%, a bit behind LoRA’s 100.0%.";
    }
    return prompt.kind === "sql"
      ? "Rank-8 LoRA hits 91.7% SQL exact match and adds A×B compute on every token."
      : "Rank-8 LoRA hits 100.0% math exact match and adds A×B compute on every token.";
  }

  function allTaskPreviews(promptId) {
    return ["base", "random", "pte", "lora"].map(function (method) {
      return taskPreview(promptId, method);
    });
  }

  function limitsView(kind) {
    var gpu = kind === "cuda";
    return {
      kind: gpu ? "cuda" : "cpu",
      label: gpu ? "CUDA GPU 2 MiB" : "Linux CPU 4 KiB",
      bytes: gpu ? CUDA_GRANULE_BYTES : PAGE_BYTES,
      rows: gpu ? CUDA_ROWS : ROWS_PER_PAGE,
      unitsPerLayer: gpu ? CUDA_GRANULES_PER_LAYER : PAGES_PER_LAYER,
      unitName: gpu ? "VMM granules" : "4-KiB pages",
      ratioNote: gpu
        ? "One CUDA granule covers 256 BF16 rows. That is 512× coarser than a Linux 4-KiB page."
        : "One Linux page covers 0.5 BF16 rows. A gate_proj row is exactly 2.0 pages.",
      fineEnough: !gpu
    };
  }

  function formatGb(value) {
    if (value >= 10) return value.toFixed(1) + " GB";
    if (value >= 1) return value.toFixed(2) + " GB";
    return (value * 1000).toFixed(2) + " MB";
  }

  function formatKib(value) {
    if (value >= 1024) return (value / 1024).toFixed(2) + " MiB";
    return value.toFixed(2) + " KiB";
  }

  root.PteTuningLab = {
    LAYERS: LAYERS,
    PAGE_BYTES: PAGE_BYTES,
    GATE_ROWS: GATE_ROWS,
    GATE_COLS: GATE_COLS,
    GATE_BYTES: GATE_BYTES,
    GATE_MIB: GATE_MIB,
    PAGES_PER_LAYER: PAGES_PER_LAYER,
    PAGES_PER_ROW: PAGES_PER_ROW,
    ROWS_PER_PAGE: ROWS_PER_PAGE,
    BACKING_8LAYER_BYTES: BACKING_8LAYER_BYTES,
    SHA256_8LAYER: SHA256_8LAYER,
    SHA256_LAYER12: SHA256_LAYER12,
    LORA_KIB: LORA_KIB,
    LORA_BYTES: LORA_BYTES,
    FULL_MODEL_GB: FULL_MODEL_GB,
    SLOT_COUNT: SLOT_COUNT,
    SKILL_MIN: SKILL_MIN,
    SKILL_MAX: SKILL_MAX,
    CUDA_GRANULE_BYTES: CUDA_GRANULE_BYTES,
    CUDA_ROWS: CUDA_ROWS,
    CUDA_RATIO: CUDA_RATIO,
    CUDA_GRANULES_PER_LAYER: CUDA_GRANULES_PER_LAYER,
    VM_MAX_MAP_COUNT: VM_MAX_MAP_COUNT,
    VMAS_BEFORE: VMAS_BEFORE,
    VMAS_AFTER: VMAS_AFTER,
    ADAPTERS: ADAPTERS,
    LATENCY: LATENCY,
    SMAPS: SMAPS,
    BENCHMARKS: BENCHMARKS,
    PROMPTS: PROMPTS,
    adapterById: adapterById,
    promptById: promptById,
    pageMap: pageMap,
    switchLatency: switchLatency,
    switchReport: switchReport,
    ramReport: ramReport,
    methodForTask: methodForTask,
    taskPreview: taskPreview,
    allTaskPreviews: allTaskPreviews,
    limitsView: limitsView,
    formatGb: formatGb,
    formatKib: formatKib
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
