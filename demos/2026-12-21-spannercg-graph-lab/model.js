// Alder & Grant CPAs SpannerCG graph lab.
// Published figures come from Google's Dec 18, 2026 Cloud Blog post and the
// cloudspannerecosystem/spannercg README. Token traces are an illustrative
// simulation of those figures, not a live agent run.
(function (root) {
  "use strict";

  var SEARCH_TURN_SHARE_MIN = 0.4;
  var SEARCH_TURN_SHARE_MAX = 0.6;
  var EARLY_EXPLORATORY_TOKENS = 50000;
  var INPUT_TOKEN_REDUCTION_MAX = 0.5;
  var TOOL_CALL_REDUCTION_MAX = 0.65;
  var SYSTEM_TOKENS = 2800;
  var TEST_TREE_SIZE = 86;
  var TEAM_MIN = 1;
  var TEAM_MAX = 50;
  var TEAM_DEFAULT = 6;
  var TASKS_MIN = 1;
  var TASKS_MAX = 20;
  var TASKS_DEFAULT = 8;
  var TURNS_MIN = 4;
  var TURNS_MAX = 24;
  var TURNS_DEFAULT = 12;
  var GREP_LATER_TOKENS = 900;
  var GRAPH_EARLY_SCIP = 18000;
  var GRAPH_EARLY_NAME = 23000;
  var GRAPH_LATER_TOKENS = 800;
  var WORK_DAYS_MONTH = 20;

  var REPOS = [
    { id: "tax", name: "tax-filing-worker", blurb: "Quarterly estimate & compliance batch jobs", color: "#1e4d6b" },
    { id: "billing", name: "client-billing-api", blurb: "Invoice reconciliation & late-fee services", color: "#2f6b4f" },
    { id: "portal", name: "portal-web", blurb: "Client-facing tax & invoice portal", color: "#8a5a12" }
  ];

  var NODES = [
    { id: "t-job", repo: "tax", kind: "symbol", label: "quarterlyEstimateJob", file: "src/jobs/quarterlyEstimateJob.ts", x: 28, y: 52 },
    { id: "t-est", repo: "tax", kind: "symbol", label: "calculateQuarterlyEstimate", file: "src/estimates/quarterly.ts", x: 28, y: 112 },
    { id: "t-prof", repo: "tax", kind: "symbol", label: "loadClientTaxProfile", file: "src/clients/profile.ts", x: 28, y: 172 },
    { id: "t-harb", repo: "tax", kind: "symbol", label: "applySafeHarborRules", file: "src/compliance/safeHarbor.ts", x: 28, y: 232 },
    { id: "t-etest", repo: "tax", kind: "test", label: "quarterlyEstimate.test", file: "tests/quarterlyEstimate.test.ts", x: 28, y: 304 },
    { id: "t-ctest", repo: "tax", kind: "test", label: "complianceRules.test", file: "tests/complianceRules.test.ts", x: 28, y: 364 },
    { id: "b-api", repo: "billing", kind: "symbol", label: "invoiceRoutes", file: "src/http/invoiceRoutes.ts", x: 268, y: 52 },
    { id: "b-late", repo: "billing", kind: "symbol", label: "computeLateFee", file: "src/fees/lateFee.ts", x: 268, y: 112 },
    { id: "b-led", repo: "billing", kind: "symbol", label: "reconcileLedgerBatch", file: "src/ledger/reconcile.ts", x: 268, y: 172 },
    { id: "b-adj", repo: "billing", kind: "symbol", label: "applyInvoiceAdjustment", file: "src/invoices/adjust.ts", x: 268, y: 232 },
    { id: "b-ltest", repo: "billing", kind: "test", label: "lateFee.test", file: "tests/lateFee.test.ts", x: 268, y: 304 },
    { id: "b-dtest", repo: "billing", kind: "test", label: "ledgerReconcile.test", file: "tests/ledgerReconcile.test.ts", x: 268, y: 364 },
    { id: "p-page", repo: "portal", kind: "symbol", label: "InvoicePortalPage", file: "src/pages/InvoicePortalPage.tsx", x: 508, y: 52 },
    { id: "p-card", repo: "portal", kind: "symbol", label: "QuarterlyEstimateCard", file: "src/tax/QuarterlyEstimateCard.tsx", x: 508, y: 112 },
    { id: "p-fee", repo: "portal", kind: "symbol", label: "LateFeeBanner", file: "src/billing/LateFeeBanner.tsx", x: 508, y: 172 },
    { id: "p-copy", repo: "portal", kind: "symbol", label: "portalCopy.estimateDue", file: "src/copy/portalCopy.ts", x: 508, y: 232 },
    { id: "p-etest", repo: "portal", kind: "test", label: "portalEstimate.test", file: "tests/portalEstimate.test.ts", x: 508, y: 304 },
    { id: "p-ftest", repo: "portal", kind: "test", label: "portalLateFee.test", file: "tests/portalLateFee.test.ts", x: 508, y: 364 }
  ];

  var EDGES = [
    { from: "t-job", to: "t-est", kind: "calls" },
    { from: "t-est", to: "t-prof", kind: "calls" },
    { from: "t-est", to: "t-harb", kind: "calls" },
    { from: "t-etest", to: "t-est", kind: "tests" },
    { from: "t-ctest", to: "t-harb", kind: "tests" },
    { from: "b-api", to: "b-late", kind: "calls" },
    { from: "b-api", to: "b-led", kind: "calls" },
    { from: "b-led", to: "b-adj", kind: "calls" },
    { from: "b-adj", to: "t-est", kind: "cross" },
    { from: "b-ltest", to: "b-late", kind: "tests" },
    { from: "b-dtest", to: "b-led", kind: "tests" },
    { from: "p-page", to: "p-card", kind: "calls" },
    { from: "p-page", to: "p-fee", kind: "calls" },
    { from: "p-page", to: "p-copy", kind: "calls" },
    { from: "p-card", to: "t-est", kind: "cross" },
    { from: "p-fee", to: "b-late", kind: "cross" },
    { from: "p-page", to: "b-late", kind: "cross" },
    { from: "p-etest", to: "p-card", kind: "tests" },
    { from: "p-ftest", to: "p-fee", kind: "tests" }
  ];

  var SCENARIOS = [
    {
      id: "blast-radius",
      title: "Signature Change Blast Radius",
      blurb: "Updating calculateQuarterlyEstimate(clientId, year) in tax-filing-worker — find every caller across client-billing-api and portal-web plus affected compliance tests.",
      prompt: "Change the signature of calculateQuarterlyEstimate(clientId, year) in tax-filing-worker. List every caller in client-billing-api and portal-web, plus the compliance tests that would break.",
      blast: ["t-est", "t-job", "t-prof", "t-harb", "t-etest", "t-ctest", "b-adj", "p-card", "p-etest", "p-page"],
      grepWins: false,
      grep: [
        { tool: "find", detail: "find tax-filing-worker -name '*.ts'", newTokens: 1400, nodes: ["t-job", "t-est", "t-prof", "t-harb"] },
        { tool: "grep", detail: "grep -R calculateQuarterlyEstimate tax-filing-worker", newTokens: 2100, nodes: ["t-est", "t-job", "t-etest"] },
        { tool: "read_file", detail: "read_file src/estimates/quarterly.ts (full file)", newTokens: 8600, nodes: ["t-est", "t-prof", "t-harb"] },
        { tool: "read_file", detail: "read_file src/jobs/quarterlyEstimateJob.ts", newTokens: 7200, nodes: ["t-job"] },
        { tool: "grep", detail: "grep -R calculateQuarterlyEstimate client-billing-api", newTokens: 3400, nodes: ["b-adj", "b-led"] },
        { tool: "read_file", detail: "read_file src/invoices/adjust.ts", newTokens: 6800, nodes: ["b-adj"] },
        { tool: "grep", detail: "grep -R calculateQuarterlyEstimate portal-web", newTokens: 2900, nodes: ["p-card", "p-page"] },
        { tool: "read_file", detail: "read_file src/tax/QuarterlyEstimateCard.tsx", newTokens: 5400, nodes: ["p-card"] },
        { tool: "find", detail: "find . -name '*test*' across 3 cloned repos", newTokens: 4100, nodes: ["t-etest", "t-ctest", "p-etest", "b-ltest"] },
        { tool: "read_file", detail: "read_file three guessed test files, including a late-fee miss", newTokens: 9200, nodes: ["t-etest", "t-ctest", "b-ltest"] },
        { tool: "grep", detail: "grep applySafeHarborRules to confirm compliance callers", newTokens: 1800, nodes: ["t-harb", "t-ctest"] },
        { tool: null, detail: "Answer: lists local callers; complianceRules.test found late; portalEstimate.test almost missed.", newTokens: 1100, nodes: ["t-est", "t-job", "b-adj", "p-card", "t-etest", "t-ctest"] }
      ],
      graph: [
        { tool: "spannercg:blast_radius", detail: "blast_radius calculateQuarterlyEstimate hops=3", newTokens: 5200, nodes: ["t-est", "t-job", "b-adj", "p-card", "t-etest", "t-ctest", "p-etest"] },
        { tool: "spannercg:find_callers", detail: "find_callers calculateQuarterlyEstimate cross-repo", newTokens: 4100, nodes: ["t-job", "b-adj", "p-card", "p-page"] },
        { tool: "spannercg:get_symbol_slice", detail: "get_symbol_slice calculateQuarterlyEstimate + safe-harbor callees", newTokens: 7800, nodes: ["t-est", "t-prof", "t-harb"] },
        { tool: "spannercg:get_symbol_slice", detail: "get_symbol_slice applyInvoiceAdjustment and QuarterlyEstimateCard", newTokens: 6900, nodes: ["b-adj", "p-card"] },
        { tool: null, detail: "Answer: three callers, two tax tests, portalEstimate.test. No extra repo clone.", newTokens: 2400, nodes: ["t-est", "t-job", "b-adj", "p-card", "t-etest", "t-ctest", "p-etest"] }
      ]
    },
    {
      id: "late-fee-trace",
      title: "Cross-Repo Bug Trace (Zero Local Checkout)",
      blurb: "Client portal displays a mismatched late fee — trace computeLateFee across repos without cloning the other two repos locally.",
      prompt: "The client portal shows a late fee that does not match the invoice PDF. Trace computeLateFee from portal-web into client-billing-api. Do not clone the other repos.",
      blast: ["p-fee", "p-page", "p-ftest", "b-late", "b-api", "b-ltest", "b-led"],
      grepWins: false,
      grep: [
        { tool: "grep", detail: "grep -R 'late fee' portal-web (only local checkout)", newTokens: 1600, nodes: ["p-fee", "p-page", "p-copy"] },
        { tool: "read_file", detail: "read_file src/billing/LateFeeBanner.tsx", newTokens: 4800, nodes: ["p-fee"] },
        { tool: "grep", detail: "grep computeLateFee portal-web — symbol lives in billing, not here", newTokens: 1900, nodes: ["p-fee", "p-page"] },
        { tool: "read_file", detail: "read_file generated OpenAPI types; no function body", newTokens: 6100, nodes: ["p-page"] },
        { tool: "find", detail: "search home directory for a client-billing-api clone — none", newTokens: 800, nodes: [] },
        { tool: "read_file", detail: "clone client-billing-api, then read src/fees/lateFee.ts", newTokens: 9400, nodes: ["b-late"] },
        { tool: "read_file", detail: "read_file src/http/invoiceRoutes.ts and ledger helper", newTokens: 8700, nodes: ["b-api", "b-led"] },
        { tool: "grep", detail: "grep computeLateFee tests after the extra clone", newTokens: 2600, nodes: ["b-ltest", "p-ftest"] },
        { tool: null, detail: "Answer after cloning billing. Tax-side estimate coupling still unchecked.", newTokens: 1000, nodes: ["p-fee", "b-late", "b-api"] }
      ],
      graph: [
        { tool: "spannercg:find_callers", detail: "find_callers computeLateFee across published repos", newTokens: 4800, nodes: ["b-late", "b-api", "p-fee", "p-page"] },
        { tool: "spannercg:get_symbol_slice", detail: "get_symbol_slice computeLateFee from the shared graph", newTokens: 7200, nodes: ["b-late", "b-led"] },
        { tool: "spannercg:blast_radius", detail: "blast_radius computeLateFee — portal banner and both fee tests", newTokens: 5100, nodes: ["p-fee", "p-ftest", "b-ltest", "b-api"] },
        { tool: null, detail: "Answer: portal banner reads billing computeLateFee; PDF path uses invoiceRoutes. Zero extra checkout.", newTokens: 2100, nodes: ["p-fee", "p-page", "b-late", "b-api"] }
      ]
    },
    {
      id: "test-selection",
      title: "Targeted Test Selection",
      blurb: "Touching reconcileLedgerBatch — locate the 4 relevant test suites out of 86 instead of scanning the full test tree.",
      prompt: "I need to edit reconcileLedgerBatch. Which tests should I run? There are 86 test files across the three repos.",
      blast: ["b-led", "b-adj", "b-api", "b-dtest", "p-page", "t-job"],
      grepWins: false,
      relevantTests: ["ledgerReconcile.test", "invoiceRoutes.reconcile.test", "portalInvoice.test", "quarterlyEstimate.ledger.test"],
      grep: [
        { tool: "find", detail: "find . -name '*test*' — 86 files", newTokens: 5200, nodes: ["t-etest", "t-ctest", "b-ltest", "b-dtest", "p-etest", "p-ftest"] },
        { tool: "grep", detail: "grep -R reconcileLedgerBatch **/*test*", newTokens: 3800, nodes: ["b-dtest"] },
        { tool: "read_file", detail: "read_file tests/ledgerReconcile.test.ts", newTokens: 4100, nodes: ["b-dtest", "b-led"] },
        { tool: "read_file", detail: "read_file tests/lateFee.test.ts (name looked related)", newTokens: 3600, nodes: ["b-ltest"] },
        { tool: "grep", detail: "grep reconcile portal-web tests", newTokens: 2400, nodes: ["p-etest", "p-ftest"] },
        { tool: "read_file", detail: "read_file portalEstimate.test.ts — wrong suite", newTokens: 3300, nodes: ["p-etest"] },
        { tool: "read_file", detail: "read_file two more billing integration tests", newTokens: 7800, nodes: ["b-api", "b-led"] },
        { tool: "find", detail: "scan tax-filing-worker tests for ledger fixtures", newTokens: 2900, nodes: ["t-etest", "t-ctest"] },
        { tool: null, detail: "Answer: names 3 of 4 suites; quarterlyEstimate.ledger.test still missing.", newTokens: 950, nodes: ["b-dtest", "b-led"] }
      ],
      graph: [
        { tool: "spannercg:blast_radius", detail: "blast_radius reconcileLedgerBatch — tests only", newTokens: 4600, nodes: ["b-led", "b-dtest", "b-api", "p-page", "t-job"] },
        { tool: "spannercg:find_callers", detail: "find_callers reconcileLedgerBatch", newTokens: 3900, nodes: ["b-api", "b-adj"] },
        { tool: "spannercg:get_symbol_slice", detail: "get_symbol_slice of the 4 affected suites", newTokens: 7100, nodes: ["b-dtest", "b-led"] },
        { tool: null, detail: "Answer: 4 suites out of 86 — ledgerReconcile, invoiceRoutes.reconcile, portalInvoice, quarterlyEstimate.ledger.", newTokens: 1900, nodes: ["b-led", "b-dtest", "b-api"] }
      ]
    },
    {
      id: "label-tweak",
      title: "Tiny Single-File Copy Tweak (When Grep Wins)",
      blurb: "Editing a UI label in one local file in portal-web — plain grep is already fast and a graph adds little or no gain.",
      prompt: "Change the portal label from 'Estimated tax due' to 'Quarterly estimate due' in portal-web.",
      blast: ["p-copy"],
      grepWins: true,
      grep: [
        { tool: "grep", detail: "grep -R 'Estimated tax due' portal-web", newTokens: 420, nodes: ["p-copy"] },
        { tool: "read_file", detail: "read_file src/copy/portalCopy.ts", newTokens: 380, nodes: ["p-copy"] },
        { tool: null, detail: "Answer: one string in portalCopy.ts. Done.", newTokens: 220, nodes: ["p-copy"] }
      ],
      graph: [
        { tool: "spannercg:get_symbol_slice", detail: "get_symbol_slice portalCopy.estimateDue", newTokens: 900, nodes: ["p-copy"] },
        { tool: "read_file", detail: "read_file src/copy/portalCopy.ts to edit the string", newTokens: 380, nodes: ["p-copy"] },
        { tool: null, detail: "Answer: same one-line copy change. Graph lookup cost more than grep.", newTokens: 240, nodes: ["p-copy"] }
      ]
    }
  ];

  function clamp(value, min, max) {
    var n = Number(value);
    if (!isFinite(n)) return min;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function nodeById(id) {
    for (var i = 0; i < NODES.length; i += 1) {
      if (NODES[i].id === id) return NODES[i];
    }
    return null;
  }

  function repoById(id) {
    for (var i = 0; i < REPOS.length; i += 1) {
      if (REPOS[i].id === id) return REPOS[i];
    }
    return null;
  }

  function scenarioById(id) {
    for (var i = 0; i < SCENARIOS.length; i += 1) {
      if (SCENARIOS[i].id === id) return SCENARIOS[i];
    }
    return SCENARIOS[0];
  }

  function uniquePush(list, value) {
    if (list.indexOf(value) === -1) list.push(value);
  }

  function scoreTurns(turns) {
    var context = SYSTEM_TOKENS;
    var uniqueNew = 0;
    var billed = 0;
    var toolCalls = 0;
    var rows = [];
    for (var i = 0; i < turns.length; i += 1) {
      var turn = turns[i];
      var resentTokens = context;
      var billedThisTurn = context + turn.newTokens;
      context = billedThisTurn;
      uniqueNew += turn.newTokens;
      billed += billedThisTurn;
      if (turn.tool) toolCalls += 1;
      rows.push({
        n: i + 1,
        tool: turn.tool,
        detail: turn.detail,
        newTokens: turn.newTokens,
        resentTokens: resentTokens,
        billedThisTurn: billedThisTurn,
        cumulativeBilled: billed,
        cumulativeUnique: uniqueNew + SYSTEM_TOKENS,
        nodes: turn.nodes ? turn.nodes.slice() : []
      });
    }
    return {
      rows: rows,
      billed: billed,
      uniqueNew: uniqueNew,
      uniqueTotal: uniqueNew + SYSTEM_TOKENS,
      toolCalls: toolCalls,
      turns: turns.length,
      peakContext: context
    };
  }

  function touchedThrough(rows, step) {
    var nodes = [];
    var limit = Math.min(step, rows.length);
    for (var i = 0; i < limit; i += 1) {
      var rowNodes = rows[i].nodes;
      for (var j = 0; j < rowNodes.length; j += 1) uniquePush(nodes, rowNodes[j]);
    }
    return nodes;
  }

  function sliceScore(score, step) {
    var n = Math.max(0, Math.min(step, score.rows.length));
    if (n === 0) {
      return {
        rows: [],
        billed: 0,
        uniqueNew: 0,
        uniqueTotal: SYSTEM_TOKENS,
        toolCalls: 0,
        turns: 0,
        done: false,
        current: null,
        touched: []
      };
    }
    var rows = score.rows.slice(0, n);
    var last = rows[rows.length - 1];
    var toolCalls = 0;
    var uniqueNew = 0;
    for (var i = 0; i < rows.length; i += 1) {
      uniqueNew += rows[i].newTokens;
      if (rows[i].tool) toolCalls += 1;
    }
    return {
      rows: rows,
      billed: last.cumulativeBilled,
      uniqueNew: uniqueNew,
      uniqueTotal: uniqueNew + SYSTEM_TOKENS,
      toolCalls: toolCalls,
      turns: n,
      done: n >= score.rows.length,
      current: last,
      touched: touchedThrough(score.rows, n)
    };
  }

  function runRace(scenarioId, step) {
    var scenario = scenarioById(scenarioId);
    var grepFull = scoreTurns(scenario.grep);
    var graphFull = scoreTurns(scenario.graph);
    var maxTurns = Math.max(grepFull.turns, graphFull.turns);
    var at = step == null ? maxTurns : clamp(step, 0, maxTurns);
    var grep = sliceScore(grepFull, at);
    var graph = sliceScore(graphFull, at);
    var tokenSave = grepFull.billed === 0 ? 0 : 1 - graphFull.billed / grepFull.billed;
    var toolSave = grepFull.toolCalls === 0 ? 0 : 1 - graphFull.toolCalls / grepFull.toolCalls;
    return {
      scenario: scenario,
      step: at,
      maxTurns: maxTurns,
      grep: grep,
      graph: graph,
      grepFull: grepFull,
      graphFull: graphFull,
      tokenSave: tokenSave,
      toolSave: toolSave,
      finished: at >= maxTurns
    };
  }

  function compoundingSeries(turns, earlyTokens, laterTokens) {
    var t = clamp(turns, TURNS_MIN, TURNS_MAX);
    var context = SYSTEM_TOKENS;
    var billed = 0;
    var rows = [];
    for (var i = 1; i <= t; i += 1) {
      var added = i === 1 ? earlyTokens : laterTokens;
      var resentTokens = context;
      var billedThisTurn = context + added;
      context = billedThisTurn;
      billed += billedThisTurn;
      rows.push({
        n: i,
        newTokens: added,
        resentTokens: resentTokens,
        billedThisTurn: billedThisTurn,
        cumulativeBilled: billed
      });
    }
    return { rows: rows, billed: billed, peakContext: context, turns: t };
  }

  function calculator(opts) {
    var options = opts || {};
    var team = clamp(options.team == null ? TEAM_DEFAULT : options.team, TEAM_MIN, TEAM_MAX);
    var tasks = clamp(options.tasksPerDev == null ? TASKS_DEFAULT : options.tasksPerDev, TASKS_MIN, TASKS_MAX);
    var turns = clamp(options.turns == null ? TURNS_DEFAULT : options.turns, TURNS_MIN, TURNS_MAX);
    var scip = options.scip !== false;
    var backend = options.backend === "omni" ? "omni" : "cloud";
    var graphEarly = scip ? GRAPH_EARLY_SCIP : GRAPH_EARLY_NAME;
    var grep = compoundingSeries(turns, EARLY_EXPLORATORY_TOKENS, GREP_LATER_TOKENS);
    var graph = compoundingSeries(turns, graphEarly, GRAPH_LATER_TOKENS);
    var perTaskSave = grep.billed - graph.billed;
    var covered = backend === "cloud" ? team : 1;
    var uncovered = team - covered;
    var dailyTasks = team * tasks;
    var coveredDaily = covered * tasks;
    var grepDaily = dailyTasks * grep.billed;
    var mixedDaily = coveredDaily * graph.billed + uncovered * tasks * grep.billed;
    var monthSave = (grepDaily - mixedDaily) * WORK_DAYS_MONTH;
    return {
      team: team,
      tasksPerDev: tasks,
      turns: turns,
      scip: scip,
      backend: backend,
      graphEarly: graphEarly,
      grep: grep,
      graph: graph,
      perTaskSave: perTaskSave,
      perTaskSaveShare: grep.billed === 0 ? 0 : perTaskSave / grep.billed,
      coveredEngineers: covered,
      dailyTasks: dailyTasks,
      grepDaily: grepDaily,
      mixedDaily: mixedDaily,
      dailySave: grepDaily - mixedDaily,
      monthSave: monthSave,
      indexOnce: backend === "cloud",
      note: backend === "cloud"
        ? (team === 1
          ? "Cloud Spanner holds one shared team graph. Platform indexes once in CI/CD; this engineer reads it."
          : "Cloud Spanner holds one shared team graph. Platform indexes once in CI/CD; all " + team + " engineers read it.")
        : (uncovered === 0
          ? "Spanner Omni is a single-machine local graph. This sketch covers the one engineer on that machine."
          : "Spanner Omni is a single-machine local graph. This sketch covers 1 engineer. The other " + uncovered + " still pay grep-and-read costs unless they each run Omni.")
    };
  }

  function formatInt(value) {
    return Math.round(value).toLocaleString("en-US");
  }

  function formatPct(share) {
    return Math.round(share * 100) + "%";
  }

  root.SpannerCGGraphLab = {
    SEARCH_TURN_SHARE_MIN: SEARCH_TURN_SHARE_MIN,
    SEARCH_TURN_SHARE_MAX: SEARCH_TURN_SHARE_MAX,
    EARLY_EXPLORATORY_TOKENS: EARLY_EXPLORATORY_TOKENS,
    INPUT_TOKEN_REDUCTION_MAX: INPUT_TOKEN_REDUCTION_MAX,
    TOOL_CALL_REDUCTION_MAX: TOOL_CALL_REDUCTION_MAX,
    SYSTEM_TOKENS: SYSTEM_TOKENS,
    TEST_TREE_SIZE: TEST_TREE_SIZE,
    TEAM_MIN: TEAM_MIN,
    TEAM_MAX: TEAM_MAX,
    TEAM_DEFAULT: TEAM_DEFAULT,
    TASKS_MIN: TASKS_MIN,
    TASKS_MAX: TASKS_MAX,
    TASKS_DEFAULT: TASKS_DEFAULT,
    TURNS_MIN: TURNS_MIN,
    TURNS_MAX: TURNS_MAX,
    TURNS_DEFAULT: TURNS_DEFAULT,
    GRAPH_EARLY_SCIP: GRAPH_EARLY_SCIP,
    GRAPH_EARLY_NAME: GRAPH_EARLY_NAME,
    REPOS: REPOS,
    NODES: NODES,
    EDGES: EDGES,
    SCENARIOS: SCENARIOS,
    nodeById: nodeById,
    repoById: repoById,
    scenarioById: scenarioById,
    scoreTurns: scoreTurns,
    runRace: runRace,
    compoundingSeries: compoundingSeries,
    calculator: calculator,
    formatInt: formatInt,
    formatPct: formatPct
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
