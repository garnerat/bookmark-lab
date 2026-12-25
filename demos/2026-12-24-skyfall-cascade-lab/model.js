// Maplewood Dental Studio Skyfall Cascade Lab.
// Cascade rules, thresholds, and M4 Pro timings follow the Skyfall README
// and bench/results/RESULTS.md recorded 2026-12-21. Route and click
// probabilities, the dental window, and staff names are an illustrative
// browser simulation, not a live Gemma run and not a Maplewood measurement.
(function (root) {
  "use strict";

  var ROUTES = ["click", "press", "type", "scroll", "open", "answer", "decline", "ask"];
  var IRREVERSIBLE = ["delete", "submit", "empty trash", "erase", "remove chart"];
  var ROUTER_TTFT_MS = 236;
  var AX_CLICK_MS = 290;
  var OCR_MS = 290;
  var VISION_COLD_MS = 1154;
  var VISION_CACHED_MS = 381;
  var TREE_COLD_MS = 37;
  var TREE_WARM_MS = 0;
  var INSTANT_SCROLL_MS = 1;
  var INSTANT_FIND_MS = 1;
  var INSTANT_SEARCH_MS = 0;
  var CLOUD_SCREENSHOT_MB = 1.4;
  var MODEL_GB = 3.2;
  var DECODE_MIN = 51;
  var DECODE_MAX = 56;
  var PREFILL_MIN = 4500;
  var PREFILL_MAX = 5400;
  var TTFT_MIN = 0.22;
  var TTFT_MAX = 0.25;

  var CONFIDENCE = {
    cautious: { id: "cautious", name: "Cautious", route: 0.9, click: 0.95 },
    balanced: { id: "balanced", name: "Balanced", route: 0.8, click: 0.9 },
    faster: { id: "faster", name: "Faster", route: 0.65, click: 0.8 }
  };

  var PERMISSIONS = {
    ask: { id: "ask", name: "Ask per app" },
    show: { id: "show", name: "Just Show Me" },
    always: { id: "always", name: "Always Allow" }
  };

  var SCREEN = {
    app: "Maplewood Dental Studio",
    window: "Chart — Patel, Maya",
    ax: [
      { id: "tab-chart", label: "Chart", role: "tab" },
      { id: "tab-schedule", label: "Schedule", role: "tab" },
      { id: "tab-billing", label: "Billing", role: "tab" },
      { id: "pass-lin", label: "Pass to Dr. Lin", role: "button" },
      { id: "submit-claim", label: "Submit claim", role: "button" },
      { id: "delete-chart", label: "Delete chart", role: "button" },
      { id: "chart-notes", label: "Chart notes", role: "scroll" }
    ],
    ocr: [
      "Maplewood Dental Studio",
      "Patel, Maya",
      "Verify Coverage",
      "Chair 2 · Elena Alvarez",
      "Front desk · Jordan Brooks"
    ],
    menus: [
      { id: "export-pdf", label: "Export as PDF", menu: "File" }
    ],
    vision: [
      { id: "molar-xray", label: "molar X-ray icon" },
      { id: "tooth-chart", label: "tooth-chart icon" }
    ]
  };

  var PRESETS = [
    {
      id: "scroll",
      command: "Scroll down",
      hint: "Instant layer, <1 ms"
    },
    {
      id: "export",
      command: "Export as PDF",
      hint: "ClosedMenus.swift, <1 ms"
    },
    {
      id: "correct",
      command: "Open Billing, actually open Schedule",
      hint: "Corrections.swift + Instant, <1 ms"
    },
    {
      id: "pass",
      command: "Pass this intake form to Dr. Lin",
      hint: "Router + AX Tree click, ~290 ms"
    },
    {
      id: "verify",
      command: "Press the Verify Coverage button",
      hint: "On-device ScreenText.swift OCR, ~290 ms"
    },
    {
      id: "xray",
      command: "Click the molar X-ray icon",
      hint: "Vision grounding, always asks"
    },
    {
      id: "submit",
      command: "Submit insurance claim for Patel, Maya",
      hint: "Irreversible · needs_confirmation"
    },
    {
      id: "delete",
      command: "Delete patient chart",
      hint: "Irreversible · blocked from auto-act"
    },
    {
      id: "vague",
      command: "Fix the thing",
      hint: "Router below threshold · asks"
    }
  ];

  var BENCHMARKS = [
    { id: "search", label: "search", skyfallP50: 0, skyfallP95: 0, cloudP50: 1194, cloudP95: 1370, stage: "instant layer", note: "Skyfall 0 / 0 ms" },
    { id: "find", label: "find", skyfallP50: 1, skyfallP95: 1, cloudP50: 1170, cloudP95: 1389, stage: "instant layer", note: "Skyfall 1 / 1 ms" },
    { id: "scroll", label: "scroll", skyfallP50: 1, skyfallP95: 1, cloudP50: 6, cloudP95: 14, stage: "instant layer", note: "Skyfall 1 / 1 ms" },
    { id: "click", label: "click", skyfallP50: 1154, skyfallP95: 1181, skyfallCached: 381, cloudP50: 1660, cloudP95: 1796, stage: "vision grounding", note: "cold 1,154 / 1,181 ms · cached 381 ms" },
    { id: "answer", label: "answer", skyfallP50: 2037, skyfallP95: 2139, cloudP50: 1200, cloudP95: 1342, stage: "answer route", note: "Skyfall full answer vs cloud first text" }
  ];

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function clamp(n, lo, hi) {
    n = Number(n);
    if (!isFinite(n)) return lo;
    return Math.min(hi, Math.max(lo, n));
  }

  function normalize(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[“”"']/g, "")
      .replace(/[^\w\s+-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function applyCorrections(text) {
    var raw = String(text || "").trim();
    var match = raw.match(/^(.*?)(?:,)?\s+actually\s+(.+)$/i);
    if (!match) return { text: raw, applied: false, discarded: "" };
    return { text: match[2].trim(), applied: true, discarded: match[1].trim() };
  }

  function irreversibleHit(text) {
    var n = normalize(text);
    for (var i = 0; i < IRREVERSIBLE.length; i++) {
      if (n.indexOf(IRREVERSIBLE[i]) !== -1) return IRREVERSIBLE[i];
    }
    return "";
  }

  function confidenceById(id) {
    return CONFIDENCE[id] || CONFIDENCE.balanced;
  }

  function permissionById(id) {
    return PERMISSIONS[id] || PERMISSIONS.ask;
  }

  function treeWalkMs(treeFresh) {
    return treeFresh ? TREE_WARM_MS : TREE_COLD_MS;
  }

  function visionMs(visionCache) {
    return visionCache ? VISION_CACHED_MS : VISION_COLD_MS;
  }

  function emptyRoutes() {
    return ROUTES.map(function (name) {
      return { name: name, p: 0 };
    });
  }

  function routesFrom(map) {
    var rows = ROUTES.map(function (name) {
      return { name: name, p: clamp(map[name] || 0, 0, 1) };
    });
    var sum = rows.reduce(function (acc, row) { return acc + row.p; }, 0);
    if (sum <= 0) {
      rows.forEach(function (row) { row.p = 1 / ROUTES.length; });
      return rows;
    }
    rows.forEach(function (row) { row.p = row.p / sum; });
    return rows;
  }

  function bestRoute(rows) {
    return rows.slice().sort(function (a, b) { return b.p - a.p; })[0];
  }

  function scriptedPlan(normalized) {
    if (normalized === "scroll down" || normalized === "scroll") {
      return { kind: "instant-grammar", action: "scroll down", target: "chart-notes", ms: INSTANT_SCROLL_MS, grammar: "scroll down" };
    }
    if (normalized === "find" || normalized.indexOf("find ") === 0) {
      return { kind: "instant-grammar", action: "find", target: "chart-notes", ms: INSTANT_FIND_MS, grammar: "find" };
    }
    if (normalized === "search" || normalized.indexOf("search ") === 0) {
      return { kind: "instant-grammar", action: "search", target: "chart-notes", ms: INSTANT_SEARCH_MS, grammar: "search" };
    }
    if (normalized === "close tab") {
      return { kind: "instant-grammar", action: "close tab", target: "tab-chart", ms: 1, grammar: "close tab" };
    }
    if (normalized === "export as pdf") {
      return { kind: "closed-menu", action: "Export as PDF", target: "export-pdf", ms: 1, menu: "File" };
    }
    if (normalized === "open schedule") {
      return { kind: "instant-open", action: "open Schedule", target: "tab-schedule", ms: 1, p: 1 };
    }
    if (normalized === "open billing") {
      return { kind: "instant-open", action: "open Billing", target: "tab-billing", ms: 1, p: 1 };
    }
    if (normalized === "pass to dr lin") {
      return { kind: "instant-ax", action: "click Pass to Dr. Lin", target: "pass-lin", ms: 1, p: 1 };
    }
    if (normalized === "pass this intake form to dr lin") {
      return {
        kind: "ax-click",
        action: "click Pass to Dr. Lin",
        target: "pass-lin",
        routes: { click: 0.88, press: 0.04, type: 0.02, scroll: 0.01, open: 0.02, answer: 0.01, decline: 0.01, ask: 0.01 },
        elements: [
          { id: "pass-lin", label: "Pass to Dr. Lin", p: 0.94 },
          { id: "tab-schedule", label: "Schedule", p: 0.02 },
          { id: "tab-billing", label: "Billing", p: 0.015 },
          { id: "none", label: "none", p: 0.025 }
        ]
      };
    }
    if (normalized === "press the verify coverage button" || normalized === "verify coverage") {
      return {
        kind: "ocr",
        action: "press Verify Coverage",
        target: "verify-coverage",
        ocrLine: "Verify Coverage",
        routes: { click: 0.08, press: 0.86, type: 0.01, scroll: 0.01, open: 0.01, answer: 0.01, decline: 0.01, ask: 0.01 },
        elements: [
          { id: "none", label: "none", p: 0.71 },
          { id: "pass-lin", label: "Pass to Dr. Lin", p: 0.18 },
          { id: "submit-claim", label: "Submit claim", p: 0.11 }
        ]
      };
    }
    if (normalized === "click the molar x ray icon" || normalized === "click the molar x-ray icon") {
      return {
        kind: "vision",
        action: "click molar X-ray icon",
        target: "molar-xray",
        visionFallback: true,
        routes: { click: 0.93, press: 0.02, type: 0.01, scroll: 0.01, open: 0.01, answer: 0.005, decline: 0.01, ask: 0.005 },
        elements: [
          { id: "none", label: "none", p: 0.81 },
          { id: "pass-lin", label: "Pass to Dr. Lin", p: 0.11 },
          { id: "chart-notes", label: "Chart notes", p: 0.08 }
        ]
      };
    }
    if (normalized.indexOf("submit insurance claim") === 0 || normalized === "submit claim") {
      return {
        kind: "ax-click",
        action: "click Submit claim",
        target: "submit-claim",
        forceP: 1,
        routes: { click: 0.97, press: 0.01, type: 0.005, scroll: 0.002, open: 0.003, answer: 0.002, decline: 0.004, ask: 0.004 },
        elements: [
          { id: "submit-claim", label: "Submit claim", p: 1 },
          { id: "pass-lin", label: "Pass to Dr. Lin", p: 0 },
          { id: "none", label: "none", p: 0 }
        ]
      };
    }
    if (normalized.indexOf("delete") === 0 || normalized === "delete patient chart") {
      return {
        kind: "instant-grammar",
        action: "click Delete chart",
        target: "delete-chart",
        ms: 1,
        grammar: "delete …",
        p: 1
      };
    }
    if (normalized === "fix the thing") {
      return {
        kind: "router-ask",
        action: "ask the user",
        target: null,
        routes: { click: 0.22, press: 0.08, type: 0.05, scroll: 0.04, open: 0.06, answer: 0.11, decline: 0.18, ask: 0.26 }
      };
    }
    return null;
  }

  function heuristicPlan(normalized) {
    var routes = { click: 0.12, press: 0.1, type: 0.1, scroll: 0.1, open: 0.1, answer: 0.12, decline: 0.12, ask: 0.24 };
    if (/\b(click|tap|pass|choose|select)\b/.test(normalized)) routes.click = 0.72;
    if (/\b(press|button)\b/.test(normalized)) routes.press = 0.7;
    if (/\b(type|enter|write)\b/.test(normalized)) routes.type = 0.74;
    if (/\bscroll\b/.test(normalized)) routes.scroll = 0.8;
    if (/\bopen\b/.test(normalized)) routes.open = 0.78;
    if (/\b(what|who|when|where|why|how)\b/.test(normalized)) routes.answer = 0.76;
    if (normalized.split(" ").length <= 3 && !/\b(click|press|type|scroll|open|find|search)\b/.test(normalized)) {
      routes.ask = 0.42;
      routes.click = 0.18;
    }
    var scored = routesFrom(routes);
    var winner = bestRoute(scored);
    var target = null;
    var elements = SCREEN.ax.map(function (el) {
      var hit = normalized.indexOf(normalize(el.label)) !== -1 ? 0.62 : 0.06;
      return { id: el.id, label: el.label, p: hit };
    });
    elements.push({ id: "none", label: "none", p: 0.2 });
    var bestEl = elements.slice().sort(function (a, b) { return b.p - a.p; })[0];
    if (bestEl && bestEl.id !== "none" && bestEl.p >= 0.5) target = bestEl.id;
    var ocrHit = SCREEN.ocr.filter(function (line) {
      return normalized.indexOf(normalize(line)) !== -1;
    })[0];
    var visionHit = SCREEN.vision.filter(function (item) {
      return normalized.indexOf(normalize(item.label).replace(" icon", "")) !== -1 ||
        normalized.indexOf(normalize(item.label)) !== -1;
    })[0];
    var kind = "router-ask";
    if (winner.name === "click" || winner.name === "press") {
      if (target) kind = "ax-click";
      else if (ocrHit) kind = "ocr";
      else if (visionHit || /^click the /.test(normalized)) kind = "vision";
    }
    return {
      kind: kind,
      action: winner.name + (target ? " " + target : ""),
      target: kind === "vision" ? (visionHit ? visionHit.id : "molar-xray") : (kind === "ocr" ? "verify-coverage" : target),
      ocrLine: ocrHit || "",
      visionFallback: /^click the /.test(normalized),
      routes: routes,
      elements: elements,
      heuristic: true
    };
  }

  function shuffledCheck(elements, winnerId) {
    var shuffled = elements.slice().reverse();
    var pick = shuffled.slice().sort(function (a, b) { return b.p - a.p; })[0];
    return {
      pass: pick && pick.id === winnerId,
      originalPick: winnerId,
      shuffledPick: pick ? pick.id : "",
      order: shuffled.map(function (row) { return row.id; })
    };
  }

  function decideOutcome(opts, result) {
    if (result.halted) return "halt";
    if (result.abstain) return "ask";
    if (result.needsConfirmation) return "confirm";
    if (opts.permissionMode === "show") return "preview";
    if (opts.permissionMode === "always" || opts.appAllowed) return "acted";
    return "confirm";
  }

  function confirmationReason(opts, result) {
    if (result.halted) return "SystemPrompts: macOS is showing a password or permission prompt, so Skyfall performs no step.";
    if (result.abstain) return "Best route P is below the route threshold, so Skyfall asks instead of guessing.";
    if (result.irreversible) return "Irreversible word \"" + result.irreversible + "\" set needs_confirmation. Skyfall never auto-acts, even at P = 1.0.";
    if (result.visionFallback) return "An explicit \"click the …\" fallback found on the screenshot always requires user confirmation.";
    if (opts.permissionMode === "show") return "Just Show Me previews the proposed action and does not click or type.";
    if (opts.permissionMode === "ask" && !opts.appAllowed) return "Ask per app: the first action in Maplewood Dental Studio waits for Allow Once, Always Allow, or Just Show Me.";
    return "";
  }

  function runCascade(input) {
    var opts = {
      command: String((input && input.command) || "").trim(),
      confidence: (input && input.confidence) || "balanced",
      visionCache: !!(input && input.visionCache),
      treeFresh: input && input.treeFresh === false ? false : true,
      permissionMode: (input && input.permissionMode) || "ask",
      passwordPrompt: !!(input && input.passwordPrompt),
      appAllowed: !!(input && input.appAllowed)
    };
    var preset = confidenceById(opts.confidence);
    var correction = applyCorrections(opts.command);
    var settled = correction.text;
    var normalized = normalize(settled);
    var irreversible = irreversibleHit(opts.command) || irreversibleHit(settled);
    var stages = [
      { id: "instant", name: "Instant layer", fired: false, ms: 0, detail: "Phrase grammar, keymap.json, AX label, ClosedMenus.swift, Corrections.swift" },
      { id: "router", name: "Router", fired: false, ms: 0, detail: "Gemma 4 E2B scores 8 routes" },
      { id: "ax", name: "AX tree / OCR", fired: false, ms: 0, detail: "Click scores capped AX elements, or ScreenText.swift reads the front window" },
      { id: "vision", name: "Vision grounding", fired: false, ms: 0, detail: "Gemma 4 E2B locates a visual-only target on the screenshot" }
    ];
    var result = {
      original: opts.command,
      settled: settled,
      correctionApplied: correction.applied,
      discarded: correction.discarded,
      halted: false,
      abstain: false,
      irreversible: irreversible,
      needsConfirmation: false,
      visionFallback: false,
      modelCalls: 0,
      winningStage: "",
      stages: stages,
      routes: emptyRoutes(),
      elements: [],
      target: null,
      action: "",
      latencyMs: 0,
      breakdown: [],
      shuffledCheck: null,
      ocrLine: "",
      visionCacheHit: false,
      thresholds: { route: preset.route, click: preset.click, name: preset.name },
      privacy: {
        uploadedBytes: 0,
        local: "0 B uploaded · Apple Neural Engine",
        cloudContrast: "~" + CLOUD_SCREENSHOT_MB + " MB PHI screenshot/turn if sent to cloud"
      },
      outcome: "idle",
      reason: "",
      p: null
    };

    if (!opts.command) {
      result.reason = "Type a command or pick a preset.";
      return result;
    }

    if (opts.passwordPrompt) {
      result.halted = true;
      result.winningStage = "guardrail";
      result.action = "halt";
      result.latencyMs = 0;
      result.breakdown = [{ label: "SystemPrompts halt", ms: 0 }];
      result.outcome = "halt";
      result.reason = confirmationReason(opts, result);
      result.needsConfirmation = false;
      return result;
    }

    if (correction.applied) {
      stages[0].fired = true;
      stages[0].detail = "Corrections.swift reduced \"" + correction.discarded + ", actually " + settled + "\" to \"" + settled + "\".";
    }

    var plan = scriptedPlan(normalized) || heuristicPlan(normalized);
    var walk = 0;

    if (plan.kind === "instant-grammar" || plan.kind === "closed-menu" || plan.kind === "instant-open" || plan.kind === "instant-ax") {
      stages[0].fired = true;
      stages[0].ms = plan.ms;
      if (plan.kind === "closed-menu") {
        stages[0].detail = "ClosedMenus.swift pressed File › Export as PDF through Accessibility without opening the menu.";
      } else if (plan.kind === "instant-ax") {
        walk = treeWalkMs(opts.treeFresh);
        stages[0].ms = plan.ms + walk;
        stages[0].detail = "Exact AX label match for Pass to Dr. Lin at P = 1.0. TreeFreshness walk " + walk + " ms.";
      } else if (plan.kind === "instant-open") {
        stages[0].detail = "App index / keymap opened " + plan.action.replace("open ", "") + " with no model call.";
      } else if (!correction.applied) {
        stages[0].detail = "Phrase grammar matched \"" + (plan.grammar || settled) + "\" with 0 model calls.";
      } else {
        stages[0].detail = "Corrections.swift kept \"" + settled + "\", then the instant layer opened Schedule.";
      }
      result.winningStage = "instant";
      result.action = plan.action;
      result.target = plan.target;
      result.p = plan.p == null ? 1 : plan.p;
      result.latencyMs = stages[0].ms;
      result.breakdown = [{ label: "Instant layer", ms: plan.ms }];
      if (walk) result.breakdown.push({ label: "AX walk (TreeFreshness cold)", ms: walk });
      else if (plan.kind === "instant-ax") result.breakdown.push({ label: "AX walk (TreeFreshness warm)", ms: 0 });
    } else {
      var routeRows = routesFrom(plan.routes);
      var winner = bestRoute(routeRows);
      result.routes = routeRows;
      result.modelCalls = 1;
      stages[1].fired = true;
      stages[1].ms = ROUTER_TTFT_MS;
      stages[1].detail = "Router scored 8 routes. Best is " + winner.name + " at P = " + winner.p.toFixed(2) + " (threshold " + preset.route.toFixed(2) + ").";
      result.breakdown.push({ label: "Router TTFT", ms: ROUTER_TTFT_MS });
      result.p = winner.p;

      if (winner.p < preset.route || winner.name === "ask" || winner.name === "decline" || plan.kind === "router-ask") {
        result.abstain = true;
        result.winningStage = "router";
        result.action = "ask the user";
        result.latencyMs = ROUTER_TTFT_MS;
        result.needsConfirmation = true;
      } else if (plan.kind === "ax-click") {
        walk = treeWalkMs(opts.treeFresh);
        var elements = clone(plan.elements);
        var bestEl = elements.slice().sort(function (a, b) { return b.p - a.p; })[0];
        result.elements = elements;
        result.shuffledCheck = shuffledCheck(elements, bestEl.id);
        stages[2].fired = true;
        stages[2].ms = walk + AX_CLICK_MS;
        stages[2].detail = "AX click scored " + elements.length + " candidates. Winner " + bestEl.label + " at P = " + bestEl.p.toFixed(2) + ". Shuffled-tree check " + (result.shuffledCheck.pass ? "passed" : "failed") + ".";
        result.breakdown.push({ label: opts.treeFresh ? "AX walk (warm)" : "AX walk (cold)", ms: walk });
        result.breakdown.push({ label: "AX tree click", ms: AX_CLICK_MS });
        result.winningStage = "ax";
        result.action = plan.action;
        result.target = bestEl.p >= preset.click && bestEl.id !== "none" ? bestEl.id : null;
        result.p = plan.forceP != null ? plan.forceP : bestEl.p;
        result.modelCalls = 2;
        result.latencyMs = ROUTER_TTFT_MS + walk + AX_CLICK_MS;
        if (!result.target) {
          result.abstain = true;
          result.action = "ask the user";
        }
      } else if (plan.kind === "ocr") {
        walk = treeWalkMs(opts.treeFresh);
        result.elements = clone(plan.elements);
        stages[2].fired = true;
        stages[2].ms = walk + AX_CLICK_MS + OCR_MS;
        stages[2].detail = "AX tree had no Verify Coverage control (none won). ScreenText.swift read the front window and found exactly one line: Verify Coverage.";
        result.breakdown.push({ label: opts.treeFresh ? "AX walk (warm)" : "AX walk (cold)", ms: walk });
        result.breakdown.push({ label: "AX miss / none", ms: AX_CLICK_MS });
        result.breakdown.push({ label: "ScreenText.swift OCR", ms: OCR_MS });
        result.winningStage = "ax";
        result.action = plan.action;
        result.target = "verify-coverage";
        result.ocrLine = plan.ocrLine;
        result.p = 0.96;
        result.modelCalls = 2;
        result.latencyMs = ROUTER_TTFT_MS + walk + AX_CLICK_MS + OCR_MS;
      } else if (plan.kind === "vision") {
        walk = treeWalkMs(opts.treeFresh);
        result.elements = clone(plan.elements || []);
        stages[2].fired = true;
        stages[2].ms = walk + AX_CLICK_MS;
        stages[2].detail = "AX tree returned none. OCR found no unique line for the molar X-ray icon.";
        result.breakdown.push({ label: opts.treeFresh ? "AX walk (warm)" : "AX walk (cold)", ms: walk });
        result.breakdown.push({ label: "AX miss / none", ms: AX_CLICK_MS });
        var vms = visionMs(opts.visionCache);
        stages[3].fired = true;
        stages[3].ms = vms;
        stages[3].detail = opts.visionCache
          ? "VisionCache hit on screenshot SHA-256. Grounding reused the cached point in 381 ms."
          : "Cold vision grounding located the molar X-ray icon in 1,154 ms.";
        result.breakdown.push({ label: opts.visionCache ? "VisionCache hit" : "Vision grounding (cold)", ms: vms });
        result.winningStage = "vision";
        result.action = plan.action || "click molar X-ray icon";
        result.target = plan.target || "molar-xray";
        result.visionFallback = plan.visionFallback !== false;
        result.visionCacheHit = !!opts.visionCache;
        result.p = 0.92;
        result.modelCalls = 3;
        result.latencyMs = ROUTER_TTFT_MS + walk + AX_CLICK_MS + vms;
      } else {
        result.abstain = true;
        result.winningStage = "router";
        result.action = "ask the user";
        result.latencyMs = ROUTER_TTFT_MS;
      }
    }

    if (irreversible) {
      result.needsConfirmation = true;
      result.p = result.p == null ? 1 : result.p;
    }
    if (result.visionFallback) result.needsConfirmation = true;
    if (result.abstain) result.needsConfirmation = true;

    result.outcome = decideOutcome(opts, result);
    if (result.outcome === "confirm" || result.outcome === "preview") result.needsConfirmation = true;
    result.reason = confirmationReason(opts, result) || (
      result.outcome === "acted"
        ? "Always Allow (or a prior Allow) performed the proposed action on this Mac. 0 bytes left the Neural Engine path."
        : "Cascade finished."
    );
    if (result.outcome === "preview" && !result.reason) {
      result.reason = "Just Show Me previews the proposed action and does not click or type.";
    }
    return result;
  }

  function latencyRows(visionCache) {
    return BENCHMARKS.map(function (row) {
      var sky = row.id === "click" && visionCache ? row.skyfallCached : row.skyfallP50;
      return {
        id: row.id,
        label: row.label,
        stage: row.stage,
        skyfallMs: sky,
        skyfallP95: row.id === "click" && visionCache ? row.skyfallCached : row.skyfallP95,
        cloudMs: row.cloudP50,
        cloudP95: row.cloudP95,
        note: row.note,
        cached: row.id === "click" && !!visionCache
      };
    });
  }

  function formatMs(ms) {
    if (ms < 10 && ms !== Math.round(ms)) return ms.toFixed(1) + " ms";
    return Math.round(ms).toLocaleString("en-US") + " ms";
  }

  function formatP(p) {
    if (p == null || !isFinite(p)) return "—";
    return Number(p).toFixed(2);
  }

  root.SkyfallCascadeLab = {
    ROUTES: ROUTES,
    IRREVERSIBLE: IRREVERSIBLE,
    ROUTER_TTFT_MS: ROUTER_TTFT_MS,
    AX_CLICK_MS: AX_CLICK_MS,
    OCR_MS: OCR_MS,
    VISION_COLD_MS: VISION_COLD_MS,
    VISION_CACHED_MS: VISION_CACHED_MS,
    TREE_COLD_MS: TREE_COLD_MS,
    TREE_WARM_MS: TREE_WARM_MS,
    CLOUD_SCREENSHOT_MB: CLOUD_SCREENSHOT_MB,
    MODEL_GB: MODEL_GB,
    DECODE_MIN: DECODE_MIN,
    DECODE_MAX: DECODE_MAX,
    PREFILL_MIN: PREFILL_MIN,
    PREFILL_MAX: PREFILL_MAX,
    TTFT_MIN: TTFT_MIN,
    TTFT_MAX: TTFT_MAX,
    CONFIDENCE: CONFIDENCE,
    PERMISSIONS: PERMISSIONS,
    SCREEN: SCREEN,
    PRESETS: PRESETS,
    BENCHMARKS: BENCHMARKS,
    normalize: normalize,
    applyCorrections: applyCorrections,
    irreversibleHit: irreversibleHit,
    confidenceById: confidenceById,
    permissionById: permissionById,
    treeWalkMs: treeWalkMs,
    visionMs: visionMs,
    runCascade: runCascade,
    latencyRows: latencyRows,
    formatMs: formatMs,
    formatP: formatP,
    clamp: clamp
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
