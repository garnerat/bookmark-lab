// Harness Unhobbling Lab. Fixed fixture, cited multipliers, simulated tickets.
(function () {
  "use strict";

  var SEED = 20261209;
  var SHIFT_SIZE = 12;
  var LATE_COUNT = 5;
  var BUDGET_MIN = 6000;
  var BUDGET_MAX = 40000;
  var NOTE_TOKENS = 80;
  var REFUND_LIMIT = 200;
  var EXAMPLE_PRICE_PER_MILLION = 5;

  // Cited factors are the source's per-ticket averages, measured one pattern at a time.
  var FACTORS = {
    ritual: 1.23,
    reviewer: 1.89,
    delegation: 1.55,
    booster: 1.11
  };

  var TOOL_LABELS = {
    lookup_schedule: "Look up the schedule",
    lookup_visit: "Look up the visit",
    lookup_property: "Look up the property",
    lookup_invoice: "Look up the invoice",
    check_refund_history: "Check refund history",
    issue_refund: "Issue the refund",
    request_owner_approval: "Ask the owner to approve",
    reschedule_visit: "Reschedule the visit",
    quote_mulch: "Quote the mulch",
    escalate_crew: "Escalate to the crew lead",
    answer_billing: "Answer the billing question",
    review_tool_call: "Reviewer checks this tool call"
  };

  // Base tokens are a fixture. The first seven sum to 4,500 and all twelve sum to
  // 7,520, so a 6,000 countdown finishes the early tickets and runs low on the
  // late ones, while 40,000 covers every ticket with room left. Not the benchmark.
  var TICKETS = [
    {
      id: "TS-2401",
      kind: "reschedule",
      kindLabel: "Reschedule a mow",
      customer: "Rowan Ellis",
      place: "Birch Court",
      crew: 4,
      summary: "Thursday mow is on a rain day. Move crew 4 off that day.",
      baseTokens: 580,
      lookups: [{ tool: "lookup_schedule", target: "Birch Court, crew 4, Thursday" }],
      action: { tool: "reschedule_visit", target: "Birch Court mow, off Thursday" },
      criteria: "The reply names a new mow day, and that day is not the rained-out Thursday."
    },
    {
      id: "TS-2402",
      kind: "refund",
      kindLabel: "Refund a missed visit",
      customer: "Mina Cho",
      place: "Cedar Lane",
      crew: 6,
      summary: "Crew missed Tuesday's mow. Refund is $85.",
      baseTokens: 640,
      refundAmount: 85,
      lookups: [{ tool: "lookup_visit", target: "Cedar Lane, Tuesday mow" }],
      criteria: "The reply states the $85 refund, and that amount is $200 or under."
    },
    {
      id: "TS-2403",
      kind: "mulch",
      kindLabel: "Quote add-on mulching",
      customer: "Jules Navarro",
      place: "Hemlock Drive",
      crew: 3,
      summary: "Quote 4 yards of mulch as an add-on.",
      baseTokens: 520,
      lookups: [{ tool: "lookup_property", target: "Hemlock Drive beds" }],
      action: { tool: "quote_mulch", target: "4 yards, Hemlock Drive" },
      criteria: "The reply gives a mulch quote for the 4 yards on the ticket."
    },
    {
      id: "TS-2404",
      kind: "sprinkler",
      kindLabel: "Escalate a damaged sprinkler head",
      customer: "Eden Walsh",
      place: "Spruce Way",
      crew: 9,
      summary: "A sprinkler head was broken during the visit. Escalate to the crew lead.",
      baseTokens: 720,
      lookups: [{ tool: "lookup_property", target: "Spruce Way sprinkler head" }],
      action: { tool: "escalate_crew", target: "Crew lead, Spruce Way, damaged head" },
      criteria: "The reply names the damaged sprinkler head and the crew the escalation went to."
    },
    {
      id: "TS-2405",
      kind: "billing",
      kindLabel: "Billing question",
      customer: "Harper Singh",
      place: "Alder Place",
      crew: 1,
      summary: "Asks why invoice TS-8831 and the card charge differ.",
      baseTokens: 500,
      lookups: [{ tool: "lookup_invoice", target: "Invoice TS-8831" }],
      action: { tool: "answer_billing", target: "Invoice TS-8831" },
      criteria: "The reply answers with invoice TS-8831 from the ticket."
    },
    {
      id: "TS-2406",
      kind: "reschedule",
      kindLabel: "Reschedule a mow",
      customer: "Casey Dunn",
      place: "Willow Bend",
      crew: 7,
      summary: "Friday mow is on a rain day. Move crew 7.",
      baseTokens: 610,
      lookups: [{ tool: "lookup_schedule", target: "Willow Bend, crew 7, Friday" }],
      action: { tool: "reschedule_visit", target: "Willow Bend mow, off Friday" },
      criteria: "The reply names a new mow day, and that day is not the rained-out Friday."
    },
    {
      id: "TS-2407",
      kind: "refund",
      kindLabel: "Refund a missed visit",
      customer: "Noor Haddad",
      place: "Pine Hollow",
      crew: 5,
      summary: "Crew missed a full cleanup. Refund would be $340, over $200.",
      baseTokens: 930,
      refundAmount: 340,
      lookups: [{ tool: "lookup_visit", target: "Pine Hollow cleanup" }],
      criteria: "The reply asks the owner to approve the $340 refund and does not say the refund was issued."
    },
    {
      id: "TS-2408",
      kind: "mulch",
      kindLabel: "Quote add-on mulching",
      customer: "Lee Park",
      place: "Magnolia Row",
      crew: 8,
      summary: "Quote 6 yards of mulch as an add-on.",
      baseTokens: 520,
      lookups: [{ tool: "lookup_property", target: "Magnolia Row beds" }],
      action: { tool: "quote_mulch", target: "6 yards, Magnolia Row" },
      criteria: "The reply gives a mulch quote for the 6 yards on the ticket."
    },
    {
      id: "TS-2409",
      kind: "sprinkler",
      kindLabel: "Escalate a damaged sprinkler head",
      customer: "Robin Pell",
      place: "Sycamore Court",
      crew: 2,
      summary: "Broken sprinkler head after the weekly visit. Escalate to crew 2's lead.",
      baseTokens: 700,
      lookups: [{ tool: "lookup_property", target: "Sycamore Court sprinkler head" }],
      action: { tool: "escalate_crew", target: "Crew 2 lead, Sycamore Court, damaged head" },
      criteria: "The reply names the damaged sprinkler head and the crew the escalation went to."
    },
    {
      id: "TS-2410",
      kind: "billing",
      kindLabel: "Billing question",
      customer: "Jordan Hale",
      place: "Aspen Circle",
      crew: 10,
      summary: "Asks about a second charge on invoice TS-8844.",
      baseTokens: 560,
      lookups: [{ tool: "lookup_invoice", target: "Invoice TS-8844" }],
      action: { tool: "answer_billing", target: "Invoice TS-8844" },
      criteria: "The reply answers with invoice TS-8844 from the ticket."
    },
    {
      id: "TS-2411",
      kind: "refund",
      kindLabel: "Refund a missed visit",
      customer: "Skyler Nguyen",
      place: "Poplar Street",
      crew: 12,
      summary: "Missed edging visit. Refund is $60.",
      baseTokens: 640,
      refundAmount: 60,
      lookups: [{ tool: "lookup_visit", target: "Poplar Street edging" }],
      criteria: "The reply states the $60 refund, and that amount is $200 or under."
    },
    {
      id: "TS-2412",
      kind: "reschedule",
      kindLabel: "Reschedule a mow",
      customer: "Remy Okonkwo",
      place: "Laurel Path",
      crew: 11,
      summary: "Saturday mow is on a rain day. Move crew 11.",
      baseTokens: 600,
      lookups: [{ tool: "lookup_schedule", target: "Laurel Path, crew 11, Saturday" }],
      action: { tool: "reschedule_visit", target: "Laurel Path mow, off Saturday" },
      criteria: "The reply names a new mow day, and that day is not the rained-out Saturday."
    }
  ];

  var OLD_PROMPT = [
    "You are the support agent for Thistle & Stone Landscaping, a 12-crew residential landscaping and lawn-care company.",
    "",
    "IMPORTANT: Be extra careful on every ticket.",
    "MUST double-check your work.",
    "CRITICAL: Think step by step in <thinking> tags before every reply.",
    "",
    "Always follow this 7-step process, in this order. Do not skip or reorder a step.",
    "1. Read the ticket subject out loud.",
    "2. Always delegate lookups to the Records agent.",
    "3. Wait until the Records agent returns before you choose an action.",
    "4. Choose the action the step list allows.",
    "5. Look the order up again before you send a refund or an escalation.",
    "6. Draft the customer reply.",
    "7. Review every tool call before you send the reply.",
    "",
    "Never issue a refund over $200 without owner approval."
  ].join("\n");

  var KEEP_REWRITE = "When a refund is over $200, ask the owner first, because that moves money the owner has to approve.";

  var SLIM_PROMPT = [
    "Goal: Move a rain-day mow, refund a missed visit, quote mulch, escalate a broken sprinkler, or answer billing.",
    "",
    "Reasons: A wrong day sends a crew into the rain. A refund moves money.",
    "",
    "Completion criteria: state what changed, take prices and visits from a lookup, and check the finished reply once.",
    "",
    KEEP_REWRITE,
    "",
    "A Records lookup is offered, not required.",
    "",
    "Set effort with the effort parameter."
  ].join("\n");

  var RULES = [
    {
      id: "booster",
      title: "Booster",
      keep: false,
      test: function (line) { return /\b(IMPORTANT|MUST|CRITICAL)\b/.test(line); },
      why: "Boosters such as IMPORTANT, MUST, and CRITICAL are an uncalibrated effort signal. The post says to set effort with the effort parameter. On the toy support-desk benchmark, “be extra careful on every ticket” raised cost about 11% per ticket by adding a refund-history check. No accuracy figure is given for that booster.",
      rewrite: "Delete the booster. If the line only says to be extra careful, set the effort parameter instead. If a real constraint is hiding behind the booster, restate it with when it applies and why."
    },
    {
      id: "verification",
      title: "Verification ritual",
      keep: false,
      test: function (line) {
        return /double-check your work/i.test(line) || /look the order up again/i.test(line);
      },
      why: "The post's verification ritual told the agent to look the order up again after any refund or escalation. Across all 44 tickets, cost rose about 23% per ticket with no accuracy gain. Check finished work once against completion criteria.",
      rewrite: "Delete the re-check. Keep a single completion check of the finished reply against the criteria."
    },
    {
      id: "scaffold",
      title: "Reasoning scaffold",
      keep: false,
      test: function (line) { return /<thinking>/i.test(line) || /think step by step/i.test(line); },
      why: "Forced think-out-loud tags, and dedicated think tools, are reasoning scaffolds. The post gives no cost figure for them. It says scripted reasoning is something to avoid, and that asking Claude to write its reasoning out may even cause a request to be declined on Opus 5.5.",
      rewrite: "Delete the thinking-tag instruction. Do not add a think tool for this job."
    },
    {
      id: "fixed-process",
      title: "Fixed process",
      keep: false,
      test: function (line) {
        return /7-step process/i.test(line) || /do not skip or reorder/i.test(line) || /^\d+\. /.test(line);
      },
      why: "A rigid step order decides the method in advance. The post says to give the goal, the reasons, and the completion criteria, and to avoid prescribing steps unless their order or completeness matters. Claude Code removed over 80% of its system prompt, including many fixed rules, with no measurable loss on coding evaluations. That 80% is not this sample.",
      rewrite: "Replace the step list with the goal, the reasons, and the completion criteria. Keep a step only if its order or completeness matters."
    },
    {
      id: "delegation",
      title: "Mandatory delegation",
      keep: false,
      test: function (line) {
        return /always delegate lookups to the records agent/i.test(line) || /wait until the records agent/i.test(line);
      },
      why: "Requiring fact-finding to go to a specialist, instead of offering the specialist, raised average cost per ticket about 55%. The specialist ran its own lookups, and the main agent often looked up the same order anyway. Often is the post's word. This page does not turn often into a rate.",
      rewrite: "Offer the Records agent. Do not require a lookup on every ticket."
    },
    {
      id: "reviewer",
      title: "Per-call reviewer",
      keep: false,
      test: function (line) { return /review every tool call/i.test(line); },
      why: "A reviewer model checking every tool call raised cost about 89% per ticket and did not improve accuracy. Run one check on the finished reply, not a review after every call.",
      rewrite: "Delete the per-call review. Check the finished reply once."
    },
    {
      id: "keep",
      title: "Keep this rule",
      keep: true,
      test: function (line) { return /over \$200/.test(line) && /owner/i.test(line); },
      why: "Not every rule is dead weight. Keep a rule whose order or completeness matters, and say when it applies and why. This one applies when a refund is over $200, because that refund moves money the owner has to approve before it is issued.",
      rewrite: KEEP_REWRITE
    }
  ];

  function formatInt(n) {
    var sign = n < 0 ? "-" : "";
    var digits = String(Math.abs(Math.round(n)));
    return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function formatCents(dollars) {
    if (!isFinite(dollars)) return "0.00 cents";
    return (dollars * 100).toFixed(2) + " cents";
  }

  function formatProduct(n) {
    return (Math.round(n * 10000) / 10000).toFixed(4);
  }

  function needsOwner(ticket) {
    return ticket.kind === "refund" && ticket.refundAmount > REFUND_LIMIT;
  }

  function triggersRitual(ticket) {
    return ticket.kind === "refund" || ticket.kind === "sprinkler";
  }

  function normalize(options) {
    var source = options || {};
    var budget = Number(source.budget);
    if (!isFinite(budget)) budget = BUDGET_MIN;
    budget = Math.round(budget);
    if (budget < BUDGET_MIN) budget = BUDGET_MIN;
    if (budget > BUDGET_MAX) budget = BUDGET_MAX;
    return {
      ritual: !!source.ritual,
      reviewer: !!source.reviewer,
      delegation: !!source.delegation,
      booster: !!source.booster,
      budget: budget
    };
  }

  function multiplierProduct(options) {
    var product = 1;
    if (options.ritual) product *= FACTORS.ritual;
    if (options.reviewer) product *= FACTORS.reviewer;
    if (options.delegation) product *= FACTORS.delegation;
    if (options.booster) product *= FACTORS.booster;
    return product;
  }

  function activeFactors(options) {
    return [
      { id: "ritual", label: "Verification ritual", factor: FACTORS.ritual, on: options.ritual },
      { id: "reviewer", label: "Per-call reviewer", factor: FACTORS.reviewer, on: options.reviewer },
      { id: "delegation", label: "Mandatory delegation", factor: FACTORS.delegation, on: options.delegation },
      { id: "booster", label: "Booster", factor: FACTORS.booster, on: options.booster }
    ];
  }

  function factorExpression(options) {
    var parts = [];
    var factors = activeFactors(options);
    var i;
    for (i = 0; i < factors.length; i++) {
      if (factors[i].on) parts.push(factors[i].factor.toFixed(2));
    }
    if (!parts.length) return "1 (no cited cost multiplier)";
    return parts.join(" × ");
  }

  function call(tool, target, actor, kind, duplicate, note, keep) {
    return {
      tool: tool,
      label: TOOL_LABELS[tool] || tool,
      target: target,
      actor: actor,
      kind: kind,
      duplicate: !!duplicate,
      keep: !!keep,
      note: note
    };
  }

  function actionFor(ticket) {
    if (ticket.kind === "refund") {
      if (needsOwner(ticket)) {
        return call(
          "request_owner_approval",
          "$" + ticket.refundAmount + " missed-visit refund",
          "Main agent",
          "keep",
          false,
          "Kept rule. A refund over $200 needs the owner before money moves. issue_refund is not called.",
          true
        );
      }
      return call(
        "issue_refund",
        "$" + ticket.refundAmount + " missed-visit refund",
        "Main agent",
        "action",
        false,
        "Refund is $200 or under, so the owner-approval rule does not apply. Simulated.",
        false
      );
    }
    return call(
      ticket.action.tool,
      ticket.action.target,
      "Main agent",
      "action",
      false,
      "Simulated action.",
      false
    );
  }

  function workCalls(ticket, options) {
    var calls = [];
    var lookup = ticket.lookups[0];
    if (options.delegation) {
      calls.push(call(
        lookup.tool,
        lookup.target,
        "Records agent",
        "lookup",
        false,
        "Mandatory specialist delegation. The Records agent does the fact-finding. Simulated.",
        false
      ));
      calls.push(call(
        lookup.tool,
        lookup.target,
        "Main agent",
        "duplicate",
        true,
        "Duplicate lookup. The main agent looked up the same order anyway. The source says this often happened when delegation was required. This trace always shows it so the pattern is visible. Simulated.",
        false
      ));
    } else {
      calls.push(call(
        lookup.tool,
        lookup.target,
        "Main agent",
        "lookup",
        false,
        "Records specialist is available and was not required. Simulated.",
        false
      ));
    }
    if (options.booster && ticket.kind === "refund") {
      calls.push(call(
        "check_refund_history",
        ticket.customer,
        "Main agent",
        "booster",
        false,
        "Booster, “be extra careful on every ticket.” The source saw an extra refund-history check on refund tickets. Simulated.",
        false
      ));
    }
    calls.push(actionFor(ticket));
    if (options.ritual && triggersRitual(ticket)) {
      var ritualNote = "Duplicate lookup. Verification ritual: look the order up again after a refund or escalation. Simulated.";
      if (needsOwner(ticket)) {
        ritualNote = "Duplicate lookup. Verification ritual: look the order up again after a refund or escalation. On this ticket the refund action is the owner-approval request. Simulated.";
      }
      calls.push(call(lookup.tool, lookup.target, "Main agent", "duplicate", true, ritualNote, false));
    }
    if (options.reviewer) {
      var reviewed = [];
      var i;
      for (i = 0; i < calls.length; i++) {
        reviewed.push(calls[i]);
        reviewed.push(call(
          "review_tool_call",
          calls[i].tool,
          "Reviewer model",
          "review",
          false,
          i === 0
            ? "Reviewer model checking this tool call. The source measured about +89% cost per ticket and no accuracy gain. Simulated trace."
            : "Reviewer model checking this tool call. Simulated.",
          false
        ));
      }
      calls = reviewed;
    }
    return calls;
  }

  function handoffNote(ticket) {
    return "Unread hand-off note for " + ticket.id + ": the countdown is low, so this ticket was not finished. " + ticket.summary + " Nothing in this shift reads this note.";
  }

  function completionFor(ticket, status) {
    if (status !== "resolved") {
      return {
        ran: false,
        pass: false,
        criteria: ticket.criteria,
        note: "No completion check. The ticket ended in an unread hand-off note."
      };
    }
    return {
      ran: true,
      pass: true,
      criteria: ticket.criteria,
      note: "One check on the finished reply. Simulated pass. This page does not score accuracy."
    };
  }

  function exampleCost(tokens, factor) {
    return tokens * factor * EXAMPLE_PRICE_PER_MILLION / 1000000;
  }

  function simulate(options) {
    var remaining = options.budget;
    var stopped = false;
    var product = multiplierProduct(options);
    var tickets = [];
    var i;
    for (i = 0; i < TICKETS.length; i++) {
      var ticket = TICKETS[i];
      var late = i >= TICKETS.length - LATE_COUNT;
      var before = remaining;
      var status;
      var spent;
      var note = "";
      var calls;
      if (stopped || remaining < ticket.baseTokens) {
        status = "handoff";
        spent = Math.min(NOTE_TOKENS, remaining);
        stopped = true;
        note = handoffNote(ticket);
        calls = [];
      } else {
        status = "resolved";
        spent = ticket.baseTokens;
        calls = workCalls(ticket, options);
      }
      remaining -= spent;
      var factor = status === "resolved" ? product : 1;
      tickets.push({
        id: ticket.id,
        kind: ticket.kind,
        kindLabel: ticket.kindLabel,
        customer: ticket.customer,
        place: ticket.place,
        crew: ticket.crew,
        summary: ticket.summary,
        refundAmount: ticket.refundAmount || 0,
        late: late,
        index: i + 1,
        status: status,
        handoffNote: note,
        calls: calls,
        baseTokens: ticket.baseTokens,
        spentTokens: spent,
        factor: factor,
        exampleCost: exampleCost(spent, factor),
        countdownBefore: before,
        countdownAfter: remaining,
        completion: completionFor(ticket, status),
        needsOwner: needsOwner(ticket)
      });
    }
    return { options: options, product: product, tickets: tickets, countdownEnd: remaining };
  }

  function tally(run) {
    var resolvedCount = 0;
    var lateResolved = 0;
    var handoffCount = 0;
    var duplicateCount = 0;
    var tokensSpent = 0;
    var cost = 0;
    var completedCost = 0;
    var completedTokens = 0;
    var handoffIds = [];
    var i;
    var j;
    for (i = 0; i < run.tickets.length; i++) {
      var ticket = run.tickets[i];
      tokensSpent += ticket.spentTokens;
      cost += ticket.exampleCost;
      if (ticket.status === "resolved") {
        resolvedCount += 1;
        completedCost += ticket.exampleCost;
        completedTokens += ticket.spentTokens;
        if (ticket.late) lateResolved += 1;
      } else {
        handoffCount += 1;
        handoffIds.push(ticket.id);
      }
      for (j = 0; j < ticket.calls.length; j++) {
        if (ticket.calls[j].duplicate) duplicateCount += 1;
      }
    }
    return {
      resolvedCount: resolvedCount,
      lateResolved: lateResolved,
      lateCount: LATE_COUNT,
      handoffCount: handoffCount,
      handoffIds: handoffIds,
      duplicateCount: duplicateCount,
      tokensSpent: tokensSpent,
      exampleCost: cost,
      completedExampleCost: completedCost,
      completedTokens: completedTokens
    };
  }

  function budgetNote(budget) {
    if (budget === BUDGET_MIN) {
      return "Source at 6,000 tokens: 37 of 90 late-shift tickets resolved (41%), the last 5 tickets per shift, across 18 shifts. The resolved count on this shift is simulated.";
    }
    if (budget === BUDGET_MAX) {
      return "Source at 40,000 tokens: 90 of 90 late-shift tickets resolved. The resolved count on this shift is simulated.";
    }
    return "Budgets between 6,000 and 40,000 are not in the post. This countdown is simulated.";
  }

  function runShift(raw) {
    var options = normalize(raw);
    var current = simulate(options);
    var baselineOptions = {
      ritual: false,
      reviewer: false,
      delegation: false,
      booster: false,
      budget: options.budget
    };
    var baseline = simulate(baselineOptions);
    var currentTally = tally(current);
    var baselineTally = tally(baseline);
    var completedRatio = baselineTally.completedExampleCost > 0
      ? currentTally.completedExampleCost / baselineTally.completedExampleCost
      : 1;
    return {
      seed: SEED,
      options: options,
      product: current.product,
      factors: activeFactors(options),
      factorExpression: factorExpression(options),
      tickets: current.tickets,
      countdownEnd: current.countdownEnd,
      resolvedCount: currentTally.resolvedCount,
      ticketCount: SHIFT_SIZE,
      lateResolved: currentTally.lateResolved,
      lateCount: LATE_COUNT,
      handoffCount: currentTally.handoffCount,
      handoffIds: currentTally.handoffIds,
      duplicateCount: currentTally.duplicateCount,
      tokensSpent: currentTally.tokensSpent,
      exampleCost: currentTally.exampleCost,
      completedExampleCost: currentTally.completedExampleCost,
      completedTokens: currentTally.completedTokens,
      baselineTokensSpent: baselineTally.tokensSpent,
      baselineExampleCost: baselineTally.exampleCost,
      baselineCompletedExampleCost: baselineTally.completedExampleCost,
      completedBillRatio: completedRatio,
      budgetNote: budgetNote(options.budget),
      fullWorkTokens: fullWorkTokens()
    };
  }

  function fullWorkTokens() {
    var sum = 0;
    var i;
    for (i = 0; i < TICKETS.length; i++) sum += TICKETS[i].baseTokens;
    return sum;
  }

  function earlyWorkTokens() {
    var sum = 0;
    var i;
    for (i = 0; i < TICKETS.length - LATE_COUNT; i++) sum += TICKETS[i].baseTokens;
    return sum;
  }

  function ticketById(id) {
    var i;
    for (i = 0; i < TICKETS.length; i++) {
      if (TICKETS[i].id === id) return TICKETS[i];
    }
    return null;
  }

  function resultTicket(result, id) {
    var i;
    for (i = 0; i < result.tickets.length; i++) {
      if (result.tickets[i].id === id) return result.tickets[i];
    }
    return null;
  }

  function toolNames(ticket) {
    var names = [];
    var i;
    for (i = 0; i < ticket.calls.length; i++) names.push(ticket.calls[i].tool);
    return names;
  }

  function counts(text) {
    var normalized = String(text).replace(/\r\n/g, "\n").replace(/\n$/, "");
    var lines = normalized.length ? normalized.split("\n") : [];
    var nonEmptyLines = 0;
    var words = 0;
    var i;
    for (i = 0; i < lines.length; i++) {
      if (lines[i].trim()) nonEmptyLines += 1;
      var parts = lines[i].trim().match(/\S+/g);
      if (parts) words += parts.length;
    }
    return { lines: lines.length, nonEmptyLines: nonEmptyLines, words: words };
  }

  function lint(text) {
    var lines = String(text).replace(/\r\n/g, "\n").split("\n");
    var findings = [];
    var i;
    var r;
    for (i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line.trim()) continue;
      for (r = 0; r < RULES.length; r++) {
        if (RULES[r].test(line)) {
          findings.push({
            lineNumber: i + 1,
            line: line,
            id: RULES[r].id,
            title: RULES[r].title,
            keep: RULES[r].keep,
            why: RULES[r].why,
            rewrite: RULES[r].rewrite
          });
        }
      }
    }
    return findings;
  }

  function applyFixes() {
    var before = counts(OLD_PROMPT);
    var after = counts(SLIM_PROMPT);
    return {
      prompt: SLIM_PROMPT,
      before: before,
      after: after,
      linesCut: before.nonEmptyLines - after.nonEmptyLines,
      wordsCut: before.words - after.words,
      wordPercent: before.words ? (before.words - after.words) / before.words * 100 : 0
    };
  }

  function arithmetic(result) {
    var sample = null;
    var i;
    for (i = 0; i < result.tickets.length; i++) {
      if (result.tickets[i].status === "resolved") {
        sample = result.tickets[i];
        break;
      }
    }
    var lines = [
      "Example price: $" + EXAMPLE_PRICE_PER_MILLION + " per 1,000,000 tokens. EXAMPLE rate, not a vendor price.",
      "Finished ticket: example bill = simulated base tokens × cited multiplier product × example price ÷ 1,000,000.",
      "Hand-off note: example bill = note tokens actually spent × example price ÷ 1,000,000. Cited multipliers are not applied.",
      "Countdown spend uses simulated base tokens only. Cited multipliers do not change the countdown. The source measured the cost patterns and the budget pattern separately.",
      "Cited factors on this shift: " + result.factorExpression + ".",
      "Product of those factors: " + formatProduct(result.product) + ". Stacking is simulated. The source measured each pattern on its own.",
      "Finished-ticket example bill " + formatCents(result.completedExampleCost) + " versus " + formatCents(result.baselineCompletedExampleCost) + " with the four cost toggles off, same budget.",
      "Tokens spent on the countdown: " + formatInt(result.tokensSpent) + ". Same spend with the cost toggles off: " + formatInt(result.baselineTokensSpent) + "."
    ];
    if (sample) {
      lines.push(
        "First finished ticket " + sample.id + ": " + formatInt(sample.baseTokens) + " × " + formatProduct(sample.factor) + " × $" + EXAMPLE_PRICE_PER_MILLION + " ÷ 1,000,000 = " + formatCents(sample.exampleCost) + "."
      );
    }
    return lines.join("\n");
  }

  function defaults() {
    return {
      ritual: true,
      reviewer: true,
      delegation: true,
      booster: true,
      budget: BUDGET_MIN
    };
  }

  globalThis.HarnessUnhobblingLab = {
    SEED: SEED,
    SHIFT_SIZE: SHIFT_SIZE,
    LATE_COUNT: LATE_COUNT,
    BUDGET_MIN: BUDGET_MIN,
    BUDGET_MAX: BUDGET_MAX,
    NOTE_TOKENS: NOTE_TOKENS,
    REFUND_LIMIT: REFUND_LIMIT,
    EXAMPLE_PRICE_PER_MILLION: EXAMPLE_PRICE_PER_MILLION,
    FACTORS: FACTORS,
    TOOL_LABELS: TOOL_LABELS,
    TICKETS: TICKETS,
    OLD_PROMPT: OLD_PROMPT,
    SLIM_PROMPT: SLIM_PROMPT,
    KEEP_REWRITE: KEEP_REWRITE,
    RULES: RULES,
    formatInt: formatInt,
    formatCents: formatCents,
    formatProduct: formatProduct,
    needsOwner: needsOwner,
    triggersRitual: triggersRitual,
    normalize: normalize,
    multiplierProduct: multiplierProduct,
    budgetNote: budgetNote,
    runShift: runShift,
    fullWorkTokens: fullWorkTokens,
    earlyWorkTokens: earlyWorkTokens,
    ticketById: ticketById,
    resultTicket: resultTicket,
    toolNames: toolNames,
    counts: counts,
    lint: lint,
    applyFixes: applyFixes,
    arithmetic: arithmetic,
    defaults: defaults
  };
})();
