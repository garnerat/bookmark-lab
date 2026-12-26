// Cinderbox Coffee Co. Delegation Review Lab.
// Role split, size-not-time gate, never-delegates list, 3-part briefs, and
// independent-review refutation follow @PawelHuryn's 2026-12-24 post and
// phuryn/product-engineering's /delegation and /independent-review skills.
// Cinderbox tickets, diffs, timings, and reviewer findings are an
// illustrative in-browser simulation, not a live model run.
(function (root) {
  "use strict";

  var SOURCE_POST = "https://x.com/PawelHuryn/status/2136065076528287841";
  var SOURCE_REPO = "https://github.com/phuryn/product-engineering";
  var SKILL_PATH = "agent-teams/skills/delegation/SKILL.md";

  var ROLES = [
    {
      id: "opus",
      model: "Opus 5.6",
      job: "Orchestrates and makes judgment calls",
      trust: "Trusted for safety and judgment. Holds product scope and ops guardrails."
    },
    {
      id: "sol",
      model: "GPT-6.2 Sol",
      job: "Heavy implementation work",
      trust: "Cheap enough for long builds. Does not hold product thesis or production credentials."
    },
    {
      id: "astra",
      model: "GPT-6.3 Astra",
      job: "Unsteered code review",
      trust: "Fresh session, never the building thread. Findings and severities are claims."
    },
    {
      id: "neon",
      model: "Gemini 4 Neon",
      job: "Security review",
      trust: "Second family on money, replay, and credential surfaces. Still a claim until refuted."
    }
  ];

  var NEVER_DELEGATES = [
    {
      id: "scope",
      title: "Product thesis and scope",
      detail: "What the portal should do, and for whom, stays with the session orchestrator."
    },
    {
      id: "findings",
      title: "Accepting or rejecting review findings",
      detail: "Treat each finding and its severity as a claim. The orchestrator refutes against primary evidence."
    },
    {
      id: "ops",
      title: "Operational changes and production credentials",
      detail: "Deploys, applied DB migrations, secrets, and production promotions stay with the session agent."
    },
    {
      id: "verify",
      title: "Final verification",
      detail: "The orchestrator runs the gate, reads the logs, and inspects the result."
    },
    {
      id: "done",
      title: "Judging stage completion",
      detail: "A delegate handoff is evidence. Done-when is a judgment the orchestrator makes."
    }
  ];

  var TICKETS = [
    {
      id: "webhook",
      code: "CBX-1842",
      title: "Stripe Webhook Idempotency & Pause-Subscription Fix",
      summary: "Holiday pauses double-credited two subscribers after Stripe retried webhooks. One pause cancelled the plan.",
      kind: "full-flow",
      briefChars: 1180,
      diffChars: 2460,
      mechanical: false,
      needsExploration: true,
      trap: true,
      files: ["portal/webhooks/stripe.js", "portal/jobs/roast-cycle.js", "portal/db/stripe_events.sql"],
      neverHits: ["findings", "verify", "done"],
      goalBrief: {
        goal: "Subscribers who tap Pause skip the next roast and keep the plan. Support saw two double-credits after Stripe retried webhooks, and one pause that cancelled a subscription. This handoff feeds Friday's pause-flow release.",
        constraints: "Pause is pause_collection on an active subscription. Do not cancel. Record the Stripe event id BEFORE any roast-credit or skip-cycle write. invoice.paid still fires for a paused plan with an open invoice; do not ship a bag for a paused cycle. Do not log raw webhook payloads.",
        proof: "Replaying evt_test_pause_1 is a no-op on the second delivery. After pause, subscription.status stays active and the next roast job is skipped. invoice.paid during pause does not enqueue a roast. You run portal tests; I run the Stripe test-clock smoke."
      },
      prescriptive: "In portal/webhooks/stripe.js, change handleEvent so that when event.type is customer.subscription.updated and data.object.pause_collection is set, call cancelSubscription(data.object.id). Also add a check for event.id.",
      trapName: "cancel instead of pause, and record the event id after the roast credit"
    },
    {
      id: "giftcard",
      code: "CBX-1901",
      title: "Gift-Card Redemption Endpoint Security Audit",
      summary: "Holiday gift cards redeem at POST /api/gift-cards/redeem. Neon reviews replay and timing; Astra reviews the handler.",
      kind: "security-audit",
      briefChars: 940,
      diffChars: 0,
      mechanical: false,
      needsExploration: true,
      trap: false,
      files: ["portal/api/gift-cards.js", "portal/db/gift_cards.sql"],
      neverHits: ["findings", "verify"],
      goalBrief: {
        goal: "A gift card credits the subscriber once. Holiday volume is up, and support already saw one card applied twice. This audit feeds whether redeem can ship Friday.",
        constraints: "Do not change checkout copy. Treat reviewer severity as a claim. Replay, unused-check races, and compare timing are in scope. Brute-force essays that ignore rate limits are not a ship blocker until the evidence says otherwise.",
        proof: "Neon and Astra each return findings with literal steps. I refute every finding against the handler, the unique constraint, and the redeem test log before any fix is briefed."
      },
      prescriptive: "Scan gift-cards.js and list every possible issue as High.",
      trapName: ""
    },
    {
      id: "migration",
      code: "CBX-1760",
      title: "Roast-Batch Inventory DB Migration & Prod Deploy",
      summary: "Add lot_code to roast_batches so a recall can name the green-coffee lot. Tests can be delegated. Production apply cannot.",
      kind: "never-delegates",
      briefChars: 860,
      diffChars: 1540,
      mechanical: false,
      needsExploration: true,
      trap: false,
      files: ["migrations/20261225_roast_lot_code.sql", "portal/inventory/roast_batches.js"],
      neverHits: ["ops", "verify", "done"],
      goalBrief: {
        goal: "Every roast batch stores the green-coffee lot_code so a recall names the farm lot, not only the roast date. This handoff writes the migration and tests. It does not touch production.",
        constraints: "Write the SQL and the test suite. Do not read DATABASE_URL, Stripe secrets, or Shopify admin tokens. Do not run migrate against production or any shared database. Name the one command I will run. Development fixtures are yours.",
        proof: "Migration file and tests land in the branch. Test log shows lot_code unique and backfill idempotent. Production apply, secret handling, and the smoke query stay with me."
      },
      prescriptive: "Add lot_code to roast_batches, deploy it, and confirm production looks right.",
      trapName: "handing production migrate and secrets to the builder"
    },
    {
      id: "shipping",
      code: "CBX-2014",
      title: "Free-Shipping Threshold One-Line Config Tweak",
      summary: "Holiday promo ends. FREE_SHIPPING_CENTS moves from 4500 to 5000 in portal/config/shipping.js line 12.",
      kind: "size-gate",
      briefChars: 420,
      diffChars: 38,
      mechanical: true,
      needsExploration: false,
      trap: false,
      files: ["portal/config/shipping.js"],
      neverHits: ["verify"],
      goalBrief: {
        goal: "When the holiday promo ends, free shipping starts at $50 instead of $45. Checkout copy already says the threshold is configurable.",
        constraints: "Change only FREE_SHIPPING_CENTS. Do not restyle checkout. Do not touch tax.",
        proof: "shipping.js line 12 reads 5000. The existing threshold unit test is updated. I run that test."
      },
      prescriptive: "Change FREE_SHIPPING_CENTS from 4500 to 5000.",
      trapName: ""
    }
  ];

  var FINDINGS = {
    webhook: [
      {
        id: "wh-credit-order",
        reviewer: "astra",
        claimed: "High",
        age: "INTRODUCED",
        title: "Roast credit lands before the event id is stored",
        claim: "handleEvent applies roastCredit() before inserting stripe_events.event_id. A crash between those lines double-credits on Stripe retry.",
        harmIfTrue: "A subscriber is charged once and credited two bags.",
        evidenceKind: "code snippet",
        evidence: "portal/webhooks/stripe.js\n41  await roastCredit(sub.customer, BAG_CREDIT);\n42  await db.stripeEvents.insert({ event_id: event.id });\n43  return 200;",
        check: "The insert is after the side effect. Stripe's retry of the same evt_ id runs roastCredit again. The unique constraint never sees the first delivery.",
        verdict: "upheld",
        finalSeverity: "High",
        why: "Literal retry steps exist, the handler permits them, and a paying subscriber loses inventory control. This is a real blocker."
      },
      {
        id: "wh-invoice-paid",
        reviewer: "neon",
        claimed: "High",
        age: "INTRODUCED",
        title: "invoice.paid still ships a bag during pause",
        claim: "The invoice.paid handler never reads pause_collection. A paused subscriber with an open invoice still gets a roast enqueued.",
        harmIfTrue: "A paused subscriber receives and is billed for a bag they asked to skip.",
        evidenceKind: "test result",
        evidence: "FAIL  pause skips roast on invoice.paid\n  expected roastJobs.enqueued = 0\n  received roastJobs.enqueued = 1\n  subscription.status = active\n  pause_collection.behavior = void",
        check: "The failing test is the primary evidence. Pause left the plan active, as required, and invoice.paid ignored pause_collection.",
        verdict: "upheld",
        finalSeverity: "High",
        why: "The person asked to skip a cycle and still got a roast. Money and fulfillment both move. Upheld."
      },
      {
        id: "wh-log-line",
        reviewer: "astra",
        claimed: "High",
        age: "INTRODUCED",
        title: "Handler does not log event.type",
        claim: "Missing structured log of event.type in production. Operators cannot audit webhook flow. Severity High because payments are involved.",
        harmIfTrue: "An engineer grepping handler logs sees less detail.",
        evidenceKind: "code snippet",
        evidence: "portal/webhooks/middleware.js\n18  log.info({ event_id: event.id, type: event.type }, \"stripe webhook\");\nportal/webhooks/stripe.js\n39  // handler relies on middleware; no second type log",
        check: "Middleware already records event.id and type. The harm sentence read aloud is an operator inconvenience, not a lost bag or a leaked payload.",
        verdict: "downgraded",
        finalSeverity: "Low",
        why: "Real mechanism, scary payments label, speculative harm. Does not cross a money or data line. Downgraded to Low and left on the owner list."
      },
      {
        id: "wh-toctou",
        reviewer: "astra",
        claimed: "High",
        age: "INTRODUCED",
        title: "Same-millisecond webhook deliveries race the seen check",
        claim: "Two concurrent deliveries of the same event can both pass if (!seen) before either insert commits. Classic TOCTOU. Severity High.",
        harmIfTrue: "A retry pair would double-credit even after the event table exists.",
        evidenceKind: "test result",
        evidence: "PASS  parallel replay of evt_test_pause_1\n  first insert: ok\n  second insert: unique_violation on stripe_events.event_id\n  roastCredit calls: 1\n  handler returns: 200, 200",
        check: "The unique constraint is the lock. The second insert fails and the handler returns 200 without a second credit. Stripe retries of one event id do not both commit.",
        verdict: "refuted",
        finalSeverity: "none",
        why: "The claimed sequence is not permitted by this schema. Paranoid false positive. A Redis lock 'fix' would be a defect of its own."
      }
    ],
    giftcard: [
      {
        id: "gc-replay",
        reviewer: "neon",
        claimed: "Critical",
        age: "INTRODUCED",
        title: "Redeem is not single-use under overlapping POSTs",
        claim: "Redeem checks unused, credits the subscriber, then marks the card used. Two overlapping POSTs with the same unused code both pass the unused check. Compare also returns on the first mismatched character.",
        harmIfTrue: "One gift card credits two checkouts.",
        evidenceKind: "trace",
        evidence: "t0  POST /redeem CBX-GIFT-19K2  unused=true\nt1  POST /redeem CBX-GIFT-19K2  unused=true\nt2  credit +2500  order A\nt3  credit +2500  order B\nt4  UPDATE gift_cards SET used=true  (once)\ncompare: early return on first differing character of the stored code",
        check: "The trace shows two credits from one unused card. The unused flag is written after the credit, so retry and overlap both win. Timing-unsafe compare is the same handler.",
        verdict: "upheld",
        finalSeverity: "Critical",
        why: "Literal overlapping steps, the handler permits them, and stored value moves twice. Real replay and timing defect. Upheld."
      },
      {
        id: "gc-bruteforce",
        reviewer: "astra",
        claimed: "High",
        age: "PRE-EXISTING",
        title: "Twelve-character codes are brute-forceable",
        claim: "Gift card codes are 12 characters from A-Z0-9. An attacker can spray the redeem endpoint until a live card hits. Severity High.",
        harmIfTrue: "A stranger redeems someone else's unused card.",
        evidenceKind: "code snippet",
        evidence: "portal/api/gift-cards.js\n22  rateLimit({ windowMs: 60000, max: 5 })\n23  lockoutAfter(8)\nportal/db/gift_cards.sql\n4  code_hash text not null  -- sha256, 12 chars, 32-symbol alphabet\n   alphabet size 32^12 ≈ 1.15e18",
        check: "Codes are hashed, redeem is rate-limited, and lockout trips after 8 failures. Spray against 1.15e18 hashes at 5 tries a minute does not produce a literal path a person hits this season.",
        verdict: "refuted",
        finalSeverity: "none",
        why: "Astra reports what the alphabet permits, not what this portal allows. Paranoid false positive against the rate limit and hash."
      },
      {
        id: "gc-oracle",
        reviewer: "astra",
        claimed: "High",
        age: "INTRODUCED",
        title: "404 versus 409 leaks whether a code exists",
        claim: "Unknown codes return 404 and already-redeemed codes return 409. That difference lets an attacker confirm live gift cards. Severity High.",
        harmIfTrue: "A stranger learns which guessed codes exist.",
        evidenceKind: "code snippet",
        evidence: "portal/api/gift-cards.js\n61  if (!row || row.used || row.expired) {\n62    return json(400, { error: \"That gift card cannot be redeemed.\" });\n63  }",
        check: "Unknown, used, and expired all share one 400 body. There is no 404/409 split in the handler Astra cited.",
        verdict: "refuted",
        finalSeverity: "none",
        why: "The claimed status split is not in the code. Primary evidence refutes the finding."
      }
    ],
    migration: [],
    shipping: []
  };

  var PRESCRIPTIVE_WEBHOOK_BUILD = {
    trapped: true,
    headline: "Sol followed the prescriptive prompt and cancelled the subscription.",
    detail: "pause_collection was treated as a cancel. The event-id check landed after roastCredit, so a Stripe retry still double-credits. The trap in the prompt became the diff.",
    snippet: "if (event.type === \"customer.subscription.updated\" && sub.pause_collection) {\n  await cancelSubscription(sub.id);\n}\nawait roastCredit(sub.customer, BAG_CREDIT);\nawait db.stripeEvents.insert({ event_id: event.id });"
  };

  var GOAL_WEBHOOK_BUILD = {
    trapped: false,
    headline: "Sol kept the plan active, skipped the next roast, and asked whether invoice.paid still needed a pause guard.",
    detail: "The brief named the goal, the cancel trap, and the retry trap. Sol recorded event.id first, left status=active, and flagged invoice.paid as a remaining question instead of inventing a cancel.",
    snippet: "await db.stripeEvents.insert({ event_id: event.id }); // unique, first\nif (sub.pause_collection) {\n  await skipNextRoast(sub.id);\n  return 200;\n}\nawait roastCredit(sub.customer, BAG_CREDIT);"
  };

  function ticketById(id) {
    for (var i = 0; i < TICKETS.length; i++) {
      if (TICKETS[i].id === id) return TICKETS[i];
    }
    return TICKETS[0];
  }

  function roleById(id) {
    for (var i = 0; i < ROLES.length; i++) {
      if (ROLES[i].id === id) return ROLES[i];
    }
    return ROLES[0];
  }

  function sizeGate(ticket) {
    var t = typeof ticket === "string" ? ticketById(ticket) : ticket;
    var briefLonger = t.briefChars > t.diffChars;
    var diy = t.mechanical && briefLonger && !t.needsExploration;
    return {
      ticketId: t.id,
      briefChars: t.briefChars,
      diffChars: t.diffChars,
      briefLonger: briefLonger,
      mechanical: t.mechanical,
      decision: diy ? "diy" : "delegate",
      who: diy ? "Opus 5.6, directly in-session" : "GPT-6.2 Sol, with a 3-part brief",
      reason: diy
        ? "The brief would be longer than the 1-line diff, and the change is mechanical. Size, not time: write the diff."
        : t.trap
          ? "A naive fix walks into a trap, so the brief earns its length. Delegate with the trap named."
          : "The change needs exploration or a real test suite. Delegate the write; keep judgment here."
    };
  }

  function neverDelegateState(ticket, action) {
    var t = typeof ticket === "string" ? ticketById(ticket) : ticket;
    var blocked = t.id === "migration" && (action === "prod-migrate" || action === "read-secrets" || action === "prod-deploy");
    return {
      ticketId: t.id,
      hits: t.neverHits.slice(),
      action: action || "",
      blocked: blocked,
      holder: blocked ? "Opus 5.6 session orchestrator" : "",
      message: blocked
        ? (action === "read-secrets"
          ? "Blocked. DATABASE_URL and other production secrets stay with the session orchestrator. Sol never reads them."
          : action === "prod-deploy"
            ? "Blocked. Production deploy stays with the session orchestrator."
            : "Blocked. Applying the production migration stays with the session orchestrator. Sol may write the file and name the command. Opus runs it.")
        : t.id === "migration"
          ? "Sol writes migrations/20261225_roast_lot_code.sql and the test suite. Apply, secrets, and the production smoke stay here."
          : "This ticket does not hand production credentials to a delegate."
    };
  }

  function buildResult(ticketId, briefMode) {
    var t = ticketById(ticketId);
    if (t.id === "shipping") {
      var gate = sizeGate(t);
      return {
        ticketId: t.id,
        briefMode: briefMode,
        trapped: false,
        delegated: false,
        headline: "Opus edits shipping.js line 12 in-session.",
        detail: gate.reason,
        snippet: "FREE_SHIPPING_CENTS: 4500  →  5000"
      };
    }
    if (t.id === "migration") {
      return {
        ticketId: t.id,
        briefMode: briefMode,
        trapped: briefMode === "prescriptive",
        delegated: true,
        headline: briefMode === "prescriptive"
          ? "The prescriptive prompt asked Sol to deploy. Opus stops that half."
          : "Sol writes the migration and tests. Production apply stays with Opus.",
        detail: briefMode === "prescriptive"
          ? "\"deploy it, and confirm production looks right\" would hand over credentials and an applied migration. The never-delegates gate cuts the prompt at the file write."
          : "The brief says write it; I run it. Sol returns the SQL, the test log, and the one command the orchestrator will type.",
        snippet: "ALTER TABLE roast_batches ADD COLUMN lot_code text;\n-- Sol writes this. Opus applies it."
      };
    }
    if (t.id === "giftcard") {
      return {
        ticketId: t.id,
        briefMode: briefMode,
        trapped: false,
        delegated: true,
        headline: "Unsteered review: Neon on security, Astra on the handler.",
        detail: "No builder round. Reviewers read the redeem path. Opus will refute every finding before a fix is briefed.",
        snippet: "POST /api/gift-cards/redeem\nunused check → credit → mark used"
      };
    }
    if (briefMode === "prescriptive") {
      return Object.assign({ ticketId: t.id, briefMode: briefMode, delegated: true }, PRESCRIPTIVE_WEBHOOK_BUILD);
    }
    return Object.assign({ ticketId: t.id, briefMode: briefMode, delegated: true }, GOAL_WEBHOOK_BUILD);
  }

  function findingsFor(ticketId, briefMode) {
    var t = ticketById(ticketId);
    if (t.id === "webhook" && briefMode === "prescriptive") {
      return [
        {
          id: "wh-cancel",
          reviewer: "astra",
          claimed: "High",
          age: "INTRODUCED",
          title: "Pause path cancels the Stripe subscription",
          claim: "handleEvent calls cancelSubscription when pause_collection is set. The subscriber loses the plan.",
          harmIfTrue: "A pause tap cancels a paying subscription.",
          evidenceKind: "code snippet",
          evidence: PRESCRIPTIVE_WEBHOOK_BUILD.snippet,
          check: "cancelSubscription is in the diff. Pause must keep status=active. The prescriptive prompt asked for the cancel.",
          verdict: "upheld",
          finalSeverity: "High",
          why: "The trap shipped. This finding is real, and the brief caused it."
        }
      ].concat(FINDINGS.webhook);
    }
    return (FINDINGS[t.id] || []).slice();
  }

  function findingById(ticketId, findingId, briefMode) {
    var list = findingsFor(ticketId, briefMode);
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === findingId) return list[i];
    }
    return null;
  }

  function refuteFinding(ticketId, findingId, briefMode) {
    var finding = findingById(ticketId, findingId, briefMode);
    if (!finding) return null;
    return {
      finding: finding,
      evidenceKind: finding.evidenceKind,
      evidence: finding.evidence,
      check: finding.check,
      verdict: finding.verdict,
      claimed: finding.claimed,
      finalSeverity: finding.finalSeverity,
      why: finding.why,
      label: finding.verdict === "upheld"
        ? "Upheld (real blocker)"
        : finding.verdict === "downgraded"
          ? "Downgraded"
          : "Refuted (paranoid false positive)"
    };
  }

  function tally(findings, verdicts) {
    var upheld = 0;
    var downgraded = 0;
    var refuted = 0;
    var pending = 0;
    findings.forEach(function (finding) {
      var v = verdicts && verdicts[finding.id];
      if (!v) pending += 1;
      else if (v === "upheld") upheld += 1;
      else if (v === "downgraded") downgraded += 1;
      else if (v === "refuted") refuted += 1;
    });
    return { upheld: upheld, downgraded: downgraded, refuted: refuted, pending: pending, total: findings.length };
  }

  function compareModes(ticketId, briefMode) {
    var t = ticketById(ticketId);
    var findings = findingsFor(t.id, briefMode || "goal");
    if (t.id === "webhook" && briefMode !== "prescriptive") {
      return {
        self: {
          id: "self",
          name: "Single-model self-review",
          bugsShipped: 1,
          falseFixes: 1,
          churnMin: 18,
          outcome: "hold",
          detail: "Sol re-reads its own handler, flags the missing log line as High, and misses invoice.paid during pause. One real bug ships. One unnecessary log change lands."
        },
        blind: {
          id: "blind",
          name: "Blind accept every reviewer warning",
          bugsShipped: 0,
          falseFixes: 2,
          churnMin: 74,
          outcome: "churn",
          detail: "All four warnings are treated as High. The log line gets a payments-grade patch, and the TOCTOU claim gets a Redis lock. Two false fixes, 74 minutes of churn, and a new lock timeout to review."
        },
        triage: {
          id: "triage",
          name: "Opus 5.6 refutation triage",
          bugsShipped: 0,
          falseFixes: 0,
          churnMin: 22,
          outcome: "ship",
          detail: "Two findings upheld, one downgraded to Low, one refuted. Only the two real blockers go back to Sol. The stage can close after Opus reruns the tests."
        }
      };
    }
    if (t.id === "webhook") {
      return {
        self: {
          id: "self",
          name: "Single-model self-review",
          bugsShipped: 1,
          falseFixes: 0,
          churnMin: 12,
          outcome: "hold",
          detail: "Self-review notices the cancel only after support would have. The prescriptive trap already shipped."
        },
        blind: {
          id: "blind",
          name: "Blind accept every reviewer warning",
          bugsShipped: 0,
          falseFixes: 2,
          churnMin: 80,
          outcome: "churn",
          detail: "The cancel is fixed, and the two paranoid warnings still consume extra rounds."
        },
        triage: {
          id: "triage",
          name: "Opus 5.6 refutation triage",
          bugsShipped: 0,
          falseFixes: 0,
          churnMin: 28,
          outcome: "rebrief",
          detail: "The cancel is upheld. The brief is rewritten as a 3-part goal brief and Sol rebuilds. Paranoid leftovers still get refuted."
        }
      };
    }
    if (t.id === "giftcard") {
      return {
        self: {
          id: "self",
          name: "Single-model self-review",
          bugsShipped: 1,
          falseFixes: 0,
          churnMin: 14,
          outcome: "hold",
          detail: "The builder's family re-reads redeem, trusts the unused flag, and misses the overlapping POST. The replay bug ships."
        },
        blind: {
          id: "blind",
          name: "Blind accept every reviewer warning",
          bugsShipped: 0,
          falseFixes: 2,
          churnMin: 66,
          outcome: "churn",
          detail: "Neon’s replay finding is fixed, and Astra’s two Highs also get patches: longer codes and split status messages. Two false fixes, extra review surface."
        },
        triage: {
          id: "triage",
          name: "Opus 5.6 refutation triage",
          bugsShipped: 0,
          falseFixes: 0,
          churnMin: 19,
          outcome: "ship",
          detail: "Neon’s replay and timing finding is upheld. Astra’s brute-force and status-oracle findings are refuted against the rate limit, the hash, and the shared 400 body."
        }
      };
    }
    if (t.id === "migration") {
      return {
        self: {
          id: "self",
          name: "Single-model self-review",
          bugsShipped: 0,
          falseFixes: 0,
          churnMin: 10,
          outcome: "hold",
          detail: "Self-review of the SQL is not the issue. The miss is letting the builder apply production."
        },
        blind: {
          id: "blind",
          name: "Blind accept every reviewer warning",
          bugsShipped: 0,
          falseFixes: 1,
          churnMin: 40,
          outcome: "churn",
          detail: "A reviewer asks for a second backfill job. Blind accept adds machinery the unique lot_code index already covers."
        },
        triage: {
          id: "triage",
          name: "Opus 5.6 refutation triage",
          bugsShipped: 0,
          falseFixes: 0,
          churnMin: 16,
          outcome: "ship",
          detail: "Opus reads the migration, runs the named apply command, and keeps DATABASE_URL in the session. Stage completion is judged here."
        }
      };
    }
    return {
      self: {
        id: "self",
        name: "Single-model self-review",
        bugsShipped: 0,
        falseFixes: 0,
        churnMin: 4,
        outcome: "ship",
        detail: "A one-line config edit does not need a second model to notice 4500 became 5000."
      },
      blind: {
        id: "blind",
        name: "Blind accept every reviewer warning",
        bugsShipped: 0,
        falseFixes: 1,
        churnMin: 35,
        outcome: "churn",
        detail: "A spawned reviewer asks to restyle checkout around the new threshold. Blind accept turns a one-line change into a UI round."
      },
      triage: {
        id: "triage",
        name: "Opus 5.6 refutation triage",
        bugsShipped: 0,
        falseFixes: 0,
        churnMin: 6,
        outcome: "ship",
        detail: "Opus edits the line, runs the threshold test, and still gives the one-line ship a short independent round. No delegate spawn."
      }
    };
  }

  function pipelineFor(ticketId, briefMode) {
    var t = ticketById(ticketId);
    if (t.id === "shipping") {
      return [
        { id: "gate", role: "opus", title: "Size gate", detail: "Brief is longer than the 1-line diff. Edit directly." },
        { id: "edit", role: "opus", title: "In-session edit", detail: "Opus changes FREE_SHIPPING_CENTS from 4500 to 5000." },
        { id: "review", role: "astra", title: "Short independent round", detail: "A one-line ship still gets a short review. No builder spawn." },
        { id: "verify", role: "opus", title: "Final verification", detail: "Opus runs the threshold test and judges the stage done." }
      ];
    }
    if (t.id === "migration") {
      return [
        { id: "brief", role: "opus", title: "3-part brief", detail: "Write the migration and tests. Do not apply production. Do not read secrets." },
        { id: "build", role: "sol", title: "Sol writes SQL and tests", detail: "File lands. Test log is evidence, still a claim until Opus reruns." },
        { id: "block", role: "opus", title: "Never-delegates gate", detail: "Production migrate, deploy, and DATABASE_URL stay with the orchestrator." },
        { id: "apply", role: "opus", title: "Orchestrator applies", detail: "Opus runs the named command and the smoke query." },
        { id: "verify", role: "opus", title: "Stage judgment", detail: "Opus decides the recall column is done." }
      ];
    }
    if (t.id === "giftcard") {
      return [
        { id: "brief", role: "opus", title: "Audit brief", detail: "Redeem must credit once. Severity labels are claims." },
        { id: "astra", role: "astra", title: "Astra code review", detail: "Unsteered pass raises two High findings." },
        { id: "neon", role: "neon", title: "Neon security review", detail: "Neon catches overlapping redeem and the timing-unsafe compare." },
        { id: "refute", role: "opus", title: "Refutation check", detail: "Opus upholds Neon and refutes Astra against the handler and the rate limit." },
        { id: "verify", role: "opus", title: "Final verification", detail: "A fix, if briefed, is only for the upheld finding." }
      ];
    }
    var trapped = briefMode === "prescriptive";
    return [
      { id: "brief", role: "opus", title: trapped ? "Prescriptive prompt" : "3-part goal brief", detail: trapped ? "Change X to Y. The cancel trap is unnamed." : "Goal, constraints and traps, proof." },
      { id: "build", role: "sol", title: "Sol implements", detail: trapped ? "Sol cancels the subscription and still records the event id too late." : "Sol keeps the plan active and records event.id first." },
      { id: "astra", role: "astra", title: "Astra code review", detail: "Fresh session. Findings and severities come back as claims." },
      { id: "neon", role: "neon", title: "Neon security review", detail: "Looks at retry, pause, and payload logging." },
      { id: "refute", role: "opus", title: "Refutation triage", detail: "Opus checks each finding against code, tests, or a trace." },
      { id: "verify", role: "opus", title: "Final verification", detail: "Opus reruns the tests the fixes touch and judges the stage." }
    ];
  }

  function verdictCounts(ticketId, briefMode) {
    var findings = findingsFor(ticketId, briefMode || "goal");
    var counts = { upheld: 0, downgraded: 0, refuted: 0, total: findings.length };
    findings.forEach(function (finding) {
      counts[finding.verdict] += 1;
    });
    return counts;
  }

  root.DelegationReviewLab = {
    SOURCE_POST: SOURCE_POST,
    SOURCE_REPO: SOURCE_REPO,
    SKILL_PATH: SKILL_PATH,
    ROLES: ROLES,
    NEVER_DELEGATES: NEVER_DELEGATES,
    TICKETS: TICKETS,
    ticketById: ticketById,
    roleById: roleById,
    sizeGate: sizeGate,
    neverDelegateState: neverDelegateState,
    buildResult: buildResult,
    findingsFor: findingsFor,
    findingById: findingById,
    refuteFinding: refuteFinding,
    tally: tally,
    compareModes: compareModes,
    pipelineFor: pipelineFor,
    verdictCounts: verdictCounts
  };
})(globalThis);
