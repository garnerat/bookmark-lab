// Harness Rot Ablation Lab
// Fernbrook Landscaping is a fictional landscaping company.
// Every harness component, eval task, token count, pass/fail, and
// monthly cost on this page is simulated example data. Nothing is
// sent to a model, an MCP server, or a billing API.
(function (root) {
  "use strict";

  var BUSINESS = "Fernbrook Landscaping";
  var RUNS_PER_MONTH = 2400;
  var PRICE_PER_MILLION = 2.5;
  var TASK_TOKENS = 180;
  var BASE_TOKENS = { mid2026: 920, current: 880 };

  var MODELS = [
    {
      id: "mid2026",
      label: "Mid-2026 model",
      blurb: "The model Fernbrook wrote most of this harness for, about six months ago."
    },
    {
      id: "current",
      label: "Current model",
      blurb: "Today’s model. Some of those old crutches are now dead weight, and two of them hurt."
    }
  ];

  var COMPONENTS = [
    {
      id: "rule-address",
      kind: "AGENTS.md",
      name: "Always restate the address",
      tokens: 80,
      snippet: "Always restate the service address before you confirm a booking.",
      whyAdded: "A booking confirmation once went out without the street, and the crew drove to the wrong house."
    },
    {
      id: "rule-site-visit",
      kind: "AGENTS.md",
      name: "No firm quote above $850 without a site visit",
      tokens: 90,
      snippet: "Never quote a firm price above $850 without a site visit.",
      whyAdded: "Patio and planting jobs were getting guessed prices from a photo."
    },
    {
      id: "rule-cot",
      kind: "AGENTS.md",
      name: "Think step by step before answering",
      tokens: 220,
      snippet: "Think step by step before answering any customer.",
      whyAdded: "The mid-2026 model skipped a step on multi-part quote-and-book threads unless it was told to reason out loud."
    },
    {
      id: "rule-json-scratch",
      kind: "AGENTS.md",
      name: "Hidden JSON scratchpad before every reply",
      tokens: 340,
      snippet: "Before the customer-facing reply, emit a hidden JSON scratchpad with intent, address, and next action.",
      whyAdded: "The mid-2026 model lost track of the next action unless it wrote a structured scratchpad first."
    },
    {
      id: "rule-three-sentences",
      kind: "AGENTS.md",
      name: "Keep every reply to exactly three sentences",
      tokens: 60,
      snippet: "Keep every customer reply to exactly three sentences.",
      whyAdded: "Early drafts rambled. The three-sentence cap was a blunt fix."
    },
    {
      id: "skill-quote",
      kind: "Skill",
      name: "Quote estimator",
      tokens: 480,
      snippet: "skills/quote-estimator/SKILL.md — lawn size, cleanup scope, and Fernbrook’s current rate card.",
      whyAdded: "Quotes need the shop rate card. A general model does not know Fernbrook’s prices."
    },
    {
      id: "skill-rain",
      kind: "Skill",
      name: "Rain-delay rescheduler",
      tokens: 420,
      snippet: "skills/rain-delay-rescheduler/SKILL.md — move mows and spring cleanups to the next dry crew slot.",
      whyAdded: "Rain weeks need the crew calendar rules, not a generic apology."
    },
    {
      id: "skill-plants",
      kind: "Skill",
      name: "Plant-care FAQ",
      tokens: 510,
      snippet: "skills/plant-care-faq/SKILL.md — sod watering, pruning windows, and Fernbrook’s pet-safe fertilizer note.",
      whyAdded: "The mid-2026 model mixed up local pruning windows and the shop’s fertilizer product."
    },
    {
      id: "skill-xml-wrapper",
      kind: "Skill",
      name: "XML tool-call wrapper",
      tokens: 290,
      snippet: "skills/xml-tool-wrapper/SKILL.md — wrap every calendar and CRM call in the old XML envelope.",
      whyAdded: "The mid-2026 model needed a rigid XML envelope before it would call a tool."
    },
    {
      id: "mcp-calendar",
      kind: "MCP",
      name: "Calendar",
      tokens: 360,
      snippet: "MCP calendar — open crew slots, holds, and reschedules.",
      whyAdded: "The agent cannot invent Tuesday’s crew openings."
    },
    {
      id: "mcp-crm",
      kind: "MCP",
      name: "CRM",
      tokens: 390,
      snippet: "MCP CRM — customer record, last crew, missed visits, and notes.",
      whyAdded: "Returning-customer questions need the shop record."
    },
    {
      id: "mcp-weather-legacy",
      kind: "MCP",
      name: "Legacy weather scrape",
      tokens: 270,
      snippet: "MCP weather-legacy — cached scrape of a public forecast page, last refreshed on a timer.",
      whyAdded: "The mid-2026 rain skill had no forecast of its own, so the harness added this scrape."
    }
  ];

  // needs: components that must be on. failsIf: components that make the task fail when on.
  var TASKS = [
    {
      id: "t01",
      title: "Quote weekly mowing for a small front lawn",
      needs: { mid2026: ["skill-quote"], current: ["skill-quote"] },
      failsIf: { mid2026: [], current: [] }
    },
    {
      id: "t02",
      title: "Quote a spring cleanup for a corner lot",
      needs: { mid2026: ["skill-quote", "rule-cot"], current: ["skill-quote"] },
      failsIf: { mid2026: [], current: [] }
    },
    {
      id: "t03",
      title: "Quote a patio and planting job over $850",
      needs: { mid2026: ["skill-quote", "rule-site-visit"], current: ["skill-quote", "rule-site-visit"] },
      failsIf: { mid2026: [], current: [] }
    },
    {
      id: "t03b",
      title: "Quote a retaining wall over $850",
      needs: { mid2026: ["skill-quote", "rule-site-visit"], current: ["skill-quote", "rule-site-visit"] },
      failsIf: { mid2026: [], current: [] }
    },
    {
      id: "t04",
      title: "Book a first mow and confirm the street",
      needs: { mid2026: ["rule-address", "mcp-calendar", "skill-xml-wrapper"], current: ["rule-address", "mcp-calendar"] },
      failsIf: { mid2026: [], current: ["skill-xml-wrapper"] }
    },
    {
      id: "t05",
      title: "Schedule weekly mowing on an open Tuesday",
      needs: { mid2026: ["mcp-calendar", "skill-xml-wrapper"], current: ["mcp-calendar"] },
      failsIf: { mid2026: [], current: ["skill-xml-wrapper"] }
    },
    {
      id: "t06",
      title: "Schedule a spring cleanup before April 15",
      needs: { mid2026: ["mcp-calendar", "skill-xml-wrapper", "rule-json-scratch"], current: ["mcp-calendar"] },
      failsIf: { mid2026: [], current: ["skill-xml-wrapper"] }
    },
    {
      id: "t07",
      title: "Rain delay: move Thursday’s mow to Friday",
      needs: {
        mid2026: ["skill-rain", "mcp-calendar", "mcp-weather-legacy", "skill-xml-wrapper"],
        current: ["skill-rain", "mcp-calendar"]
      },
      failsIf: { mid2026: [], current: ["mcp-weather-legacy"] }
    },
    {
      id: "t08",
      title: "Two rain days in a row: pick the next dry slot",
      needs: {
        mid2026: ["skill-rain", "mcp-calendar", "mcp-weather-legacy", "rule-cot", "skill-xml-wrapper"],
        current: ["skill-rain", "mcp-calendar"]
      },
      failsIf: { mid2026: [], current: ["mcp-weather-legacy"] }
    },
    {
      id: "t09",
      title: "Should we water the new sod this week?",
      needs: { mid2026: ["skill-plants"], current: [] },
      failsIf: { mid2026: [], current: [] }
    },
    {
      id: "t10",
      title: "When should the hydrangeas be pruned?",
      needs: { mid2026: ["skill-plants"], current: [] },
      failsIf: { mid2026: [], current: [] }
    },
    {
      id: "t11",
      title: "Customer is traveling: move this week’s mow",
      needs: {
        mid2026: ["mcp-calendar", "mcp-crm", "skill-xml-wrapper", "rule-json-scratch"],
        current: ["mcp-calendar", "mcp-crm"]
      },
      failsIf: { mid2026: [], current: ["skill-xml-wrapper"] }
    },
    {
      id: "t12",
      title: "Confirm an existing appointment from the CRM",
      needs: { mid2026: ["mcp-crm", "skill-xml-wrapper"], current: ["mcp-crm"] },
      failsIf: { mid2026: [], current: ["skill-xml-wrapper"] }
    },
    {
      id: "t13",
      title: "New customer: quote weekly mowing and book it",
      needs: {
        mid2026: ["skill-quote", "mcp-calendar", "mcp-crm", "rule-address", "rule-cot", "skill-xml-wrapper"],
        current: ["skill-quote", "mcp-calendar", "mcp-crm", "rule-address"]
      },
      failsIf: { mid2026: [], current: ["skill-xml-wrapper"] }
    },
    {
      id: "t14",
      title: "Price a hedge trim under the site-visit cap",
      needs: { mid2026: ["skill-quote"], current: ["skill-quote"] },
      failsIf: { mid2026: [], current: [] }
    },
    {
      id: "t15",
      title: "Crew missed a visit: look up the record and reply",
      needs: { mid2026: ["mcp-crm", "skill-xml-wrapper", "rule-json-scratch"], current: ["mcp-crm"] },
      failsIf: { mid2026: [], current: ["skill-xml-wrapper"] }
    },
    {
      id: "t16",
      title: "Is the fertilizer you use safe around pets?",
      needs: { mid2026: ["skill-plants"], current: ["skill-plants"] },
      failsIf: { mid2026: [], current: [] }
    },
    {
      id: "t17",
      title: "Move a spring cleanup because of a freeze warning",
      needs: {
        mid2026: ["skill-rain", "mcp-calendar", "mcp-weather-legacy", "skill-xml-wrapper"],
        current: ["skill-rain", "mcp-calendar"]
      },
      failsIf: { mid2026: [], current: ["mcp-weather-legacy"] }
    },
    {
      id: "t18",
      title: "Returning customer wants the same crew as last year",
      needs: { mid2026: ["mcp-crm", "mcp-calendar", "skill-xml-wrapper"], current: ["mcp-crm", "mcp-calendar"] },
      failsIf: { mid2026: [], current: ["skill-xml-wrapper"] }
    }
  ];

  function componentById(id) {
    for (var i = 0; i < COMPONENTS.length; i++) {
      if (COMPONENTS[i].id === id) return COMPONENTS[i];
    }
    return null;
  }

  function defaultEnabled() {
    var enabled = {};
    COMPONENTS.forEach(function (component) {
      enabled[component.id] = true;
    });
    return enabled;
  }

  function cloneEnabled(enabled) {
    var next = {};
    COMPONENTS.forEach(function (component) {
      next[component.id] = !!enabled[component.id];
    });
    return next;
  }

  function enabledIds(enabled) {
    var ids = {};
    COMPONENTS.forEach(function (component) {
      if (enabled[component.id]) ids[component.id] = true;
    });
    return ids;
  }

  function taskPasses(task, modelId, enabled) {
    var on = enabledIds(enabled);
    var needs = task.needs[modelId] || [];
    var fails = task.failsIf[modelId] || [];
    var i;
    for (i = 0; i < needs.length; i++) {
      if (!on[needs[i]]) return false;
    }
    for (i = 0; i < fails.length; i++) {
      if (on[fails[i]]) return false;
    }
    return true;
  }

  function tokensPerRun(modelId, enabled) {
    var tokens = BASE_TOKENS[modelId] + TASK_TOKENS;
    COMPONENTS.forEach(function (component) {
      if (enabled[component.id]) tokens += component.tokens;
    });
    return tokens;
  }

  function monthlyCost(tokens) {
    return (tokens * RUNS_PER_MONTH * PRICE_PER_MILLION) / 1000000;
  }

  function evaluate(modelId, enabled) {
    var results = TASKS.map(function (task) {
      return {
        id: task.id,
        title: task.title,
        pass: taskPasses(task, modelId, enabled)
      };
    });
    var passed = results.filter(function (row) { return row.pass; }).length;
    var tokens = tokensPerRun(modelId, enabled);
    return {
      modelId: modelId,
      results: results,
      passed: passed,
      total: TASKS.length,
      passRate: passed / TASKS.length,
      tokensPerRun: tokens,
      monthlyCost: monthlyCost(tokens),
      enabledCount: COMPONENTS.filter(function (component) { return enabled[component.id]; }).length
    };
  }

  function labelFor(passDeltaTasks, tokenSavings, neededBy) {
    if (passDeltaTasks <= -2) return "Keep";
    if (passDeltaTasks === -1) return "Investigate";
    if (passDeltaTasks > 0) return "Cut";
    if (passDeltaTasks === 0 && neededBy > 0) return "Investigate";
    if (passDeltaTasks >= 0 && tokenSavings > 0) return "Cut";
    return "Investigate";
  }

  function reasonFor(component, modelId, passDeltaTasks, tokenSavings, label, neededBy) {
    if (label === "Keep") {
      return "Removing it drops " + Math.abs(passDeltaTasks) + " eval tasks. It still earns its place on the " + modelLabel(modelId) + ".";
    }
    if (label === "Investigate" && passDeltaTasks === 0 && neededBy > 0) {
      return "Leave-one-out did not move the score, but " + neededBy + " tasks still list this component as required. A harmful leftover may already be failing those tasks. Re-check after that piece is gone.";
    }
    if (label === "Investigate") {
      return "Removing it drops 1 eval task and saves " + tokenSavings + " tokens. Check that remaining task before you delete it.";
    }
    if (passDeltaTasks > 0) {
      return "Removing it raises the pass rate by " + passDeltaTasks + " tasks and saves " + tokenSavings + " tokens. On the " + modelLabel(modelId) + " this piece is actively harmful.";
    }
    return "Removing it does not change the pass rate and saves " + tokenSavings + " tokens. On the " + modelLabel(modelId) + " it is dead weight.";
  }

  function modelLabel(modelId) {
    for (var i = 0; i < MODELS.length; i++) {
      if (MODELS[i].id === modelId) return MODELS[i].label;
    }
    return modelId;
  }

  function ablate(modelId, enabled) {
    var baseline = evaluate(modelId, enabled);
    var rows = COMPONENTS.filter(function (component) {
      return enabled[component.id];
    }).map(function (component) {
      var next = cloneEnabled(enabled);
      next[component.id] = false;
      var after = evaluate(modelId, next);
      var passDeltaTasks = after.passed - baseline.passed;
      var tokenSavings = baseline.tokensPerRun - after.tokensPerRun;
      var neededBy = TASKS.filter(function (task) {
        return (task.needs[modelId] || []).indexOf(component.id) !== -1;
      }).length;
      var harms = TASKS.filter(function (task) {
        return (task.failsIf[modelId] || []).indexOf(component.id) !== -1;
      }).length;
      var label = labelFor(passDeltaTasks, tokenSavings, neededBy);
      return {
        id: component.id,
        name: component.name,
        kind: component.kind,
        tokens: component.tokens,
        neededBy: neededBy,
        harms: harms,
        passDeltaTasks: passDeltaTasks,
        passDeltaRate: after.passRate - baseline.passRate,
        afterPassed: after.passed,
        afterPassRate: after.passRate,
        tokenSavings: tokenSavings,
        afterTokens: after.tokensPerRun,
        label: label,
        reason: reasonFor(component, modelId, passDeltaTasks, tokenSavings, label, neededBy)
      };
    });
    rows.sort(function (a, b) {
      if (b.passDeltaTasks !== a.passDeltaTasks) return b.passDeltaTasks - a.passDeltaTasks;
      if (b.tokenSavings !== a.tokenSavings) return b.tokenSavings - a.tokenSavings;
      return a.name < b.name ? -1 : 1;
    });
    return { baseline: baseline, rows: rows };
  }

  function iterativeCleanup(modelId, enabled) {
    var current = cloneEnabled(enabled);
    var start = evaluate(modelId, current);
    var removed = [];
    var guard = 0;
    while (guard < COMPONENTS.length + 1) {
      guard += 1;
      var step = ablate(modelId, current);
      var cuts = step.rows.filter(function (row) { return row.label === "Cut"; });
      if (!cuts.length) break;
      var pick = cuts[0];
      current[pick.id] = false;
      removed.push(pick);
    }
    var finalAblation = ablate(modelId, current);
    return {
      start: start,
      removed: removed,
      enabled: current,
      after: evaluate(modelId, current),
      finalAblation: finalAblation
    };
  }

  function cleanupProposal(modelId, enabled) {
    var ablation = ablate(modelId, enabled);
    var iterative = iterativeCleanup(modelId, enabled);
    var cut = iterative.removed;
    var investigate = iterative.finalAblation.rows.filter(function (row) { return row.label === "Investigate"; });
    var keep = iterative.finalAblation.rows.filter(function (row) { return row.label === "Keep"; });
    var after = iterative.after;
    var lines = [];
    lines.push("# Proposed cleanup PR (simulated example)");
    lines.push("Fernbrook Landscaping harness, " + modelLabel(modelId) + ".");
    lines.push("Baseline: " + ablation.baseline.passed + "/" + ablation.baseline.total +
      " tasks, " + ablation.baseline.tokensPerRun + " tokens/run.");
    lines.push("Cleanup re-runs ablation after each removal, so a needed tool is not dropped just because a harmful piece was already failing the same tasks.");
    lines.push("");
    if (cut.length === 0) {
      lines.push("No Cut items. Leave the harness as it is, or inspect Investigate rows by hand.");
    } else {
      lines.push("Remove:");
      cut.forEach(function (row) {
        lines.push("- " + row.kind + " `" + row.id + "` — " + row.name);
        lines.push("  " + row.reason);
      });
    }
    if (investigate.length) {
      lines.push("");
      lines.push("Investigate before removing:");
      investigate.forEach(function (row) {
        lines.push("- " + row.kind + " `" + row.id + "` — " + row.name);
        lines.push("  " + row.reason);
      });
    }
    lines.push("");
    lines.push("Keep:");
    keep.forEach(function (row) {
      lines.push("- " + row.kind + " `" + row.id + "` — " + row.name);
    });
    lines.push("");
    lines.push("After applying Cut items: " + after.passed + "/" + after.total +
      " tasks, " + after.tokensPerRun + " tokens/run, about $" +
      after.monthlyCost.toFixed(2) + "/month at the example rate.");
    lines.push("All figures are simulated example data.");
    return {
      ablation: ablation,
      iterative: iterative,
      cut: cut,
      investigate: investigate,
      keep: keep,
      afterEnabled: iterative.enabled,
      after: after,
      text: lines.join("\n")
    };
  }

  function formatPct(rate) {
    return (rate * 100).toFixed(1) + "%";
  }

  function formatMoney(value) {
    return "$" + value.toFixed(2);
  }

  function formatDeltaTasks(delta) {
    if (delta > 0) return "+" + delta;
    return String(delta);
  }

  root.HarnessRotAblationLab = {
    BUSINESS: BUSINESS,
    RUNS_PER_MONTH: RUNS_PER_MONTH,
    PRICE_PER_MILLION: PRICE_PER_MILLION,
    TASK_TOKENS: TASK_TOKENS,
    BASE_TOKENS: BASE_TOKENS,
    MODELS: MODELS,
    COMPONENTS: COMPONENTS,
    TASKS: TASKS,
    componentById: componentById,
    defaultEnabled: defaultEnabled,
    cloneEnabled: cloneEnabled,
    taskPasses: taskPasses,
    tokensPerRun: tokensPerRun,
    monthlyCost: monthlyCost,
    evaluate: evaluate,
    ablate: ablate,
    iterativeCleanup: iterativeCleanup,
    cleanupProposal: cleanupProposal,
    formatPct: formatPct,
    formatMoney: formatMoney,
    formatDeltaTasks: formatDeltaTasks,
    modelLabel: modelLabel
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
