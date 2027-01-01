// Agent CI Cost Lab
// Tallyroom is a fictional 6-person B2B SaaS startup that builds
// appointment-scheduling software. Coding agents open about 120 PRs a day.
// Every runner-hour, job count, dollar, and feedback time on this page is
// made-up example data. Nothing is billed, queued, or sent to CI.
(function (root) {
  "use strict";

  var BUSINESS = "Tallyroom";
  var TEAM_SIZE = 6;
  var PRS_PER_DAY = 120;
  var PRS_PER_WEEK = 840;
  var PUSHES_PER_PR = 2.4;
  var PR_RUNS_PER_WEEK = 2016;
  var JOBS_PER_PR_RUN = 8;
  var MINUTES_PER_PR_JOB = 12.5;
  var MERGES_PER_WEEK = 380;
  var JOBS_PER_MAIN_PUSH = 6;
  var MINUTES_PER_MAIN_JOB = 16;
  var RATE_PER_MINUTE = 0.008;
  var DAYS_PER_MONTH = 30;
  var DAYS_PER_WEEK = 7;
  var BASELINE_FEEDBACK_MIN = 22.4;
  var SETUP_MINUTES = 1.5;
  var INSTALL_COMMAND = "npx skills add vincentkoc/vstack --skill tune-ci -y";

  var BASELINE_JOBS = PR_RUNS_PER_WEEK * JOBS_PER_PR_RUN + MERGES_PER_WEEK * JOBS_PER_MAIN_PUSH;
  var BASELINE_MINUTES = PR_RUNS_PER_WEEK * JOBS_PER_PR_RUN * MINUTES_PER_PR_JOB +
    MERGES_PER_WEEK * JOBS_PER_MAIN_PUSH * MINUTES_PER_MAIN_JOB;
  var BASELINE_HOURS = BASELINE_MINUTES / 60;

  var TECHNIQUES = [
    {
      id: "waste",
      name: "Delete waste before optimizing",
      blurb: "Drop weak, implementation-mirroring tests and cap test-code growth so the suite stops expanding just because an agent can add files.",
      hoursRemain: 0.74,
      jobsRemain: 0.96,
      feedbackRemain: 0.90
    },
    {
      id: "stage",
      name: "Put each check at the right stage",
      blurb: "Cancel superseded runs, skip jobs before a runner starts, and stop replaying the full suite after every merge.",
      hoursRemain: 0.55,
      jobsRemain: 0.62,
      feedbackRemain: 0.78
    },
    {
      id: "review",
      name: "Stop paying for the same review twice",
      blurb: "Give a new PR one automatic review. Ask for a follow-up when the patch is ready, and keep local review off the runner bill.",
      hoursRemain: 0.92,
      jobsRemain: 0.90,
      feedbackRemain: 0.96
    },
    {
      id: "select",
      name: "Test the change, not the whole repo",
      blurb: "Select tests from the diff with deterministic rules. If the graph is uncertain, run the full suite. Score new predictors in shadow mode first.",
      hoursRemain: 0.28,
      jobsRemain: 0.38,
      feedbackRemain: 0.52
    },
    {
      id: "local",
      name: "Catch cheap failures locally",
      blurb: "Fail formatting, lint, and a focused test on the machine that made the change, and use faster tools on the checks authors wait for.",
      hoursRemain: 0.84,
      jobsRemain: 0.80,
      feedbackRemain: 0.72
    },
    {
      id: "cache",
      name: "Stop rebuilding the same environment",
      blurb: "Make cache hits real, fetch only what the job needs, and let a smaller selected run restore a smaller setup.",
      hoursRemain: 0.80,
      jobsRemain: 1,
      feedbackRemain: 0.84
    },
    {
      id: "pack",
      name: "Pack, balance, and size remaining work",
      blurb: "Sharding is not parallelism. Pack enough work into each job, then balance shards so wall-clock time is the longest shard, not a straggler.",
      hoursRemain: 0.82,
      jobsRemain: 0.48,
      feedbackRemain: 0.68
    }
  ];

  var MODULES = [
    { id: "retry", file: "src/retry.ts", label: "Retry helper", suite: "retry.test.ts", imports: [] },
    { id: "slots", file: "src/slots.ts", label: "Open slots", suite: "slots.test.ts", imports: ["retry"] },
    { id: "booking", file: "src/booking.ts", label: "Book appointment", suite: "booking.test.ts", imports: ["slots", "retry"] },
    { id: "calendar", file: "src/calendar-sync.ts", label: "Calendar sync", suite: "calendar-sync.test.ts", imports: ["retry"] },
    { id: "sms", file: "src/sms.ts", label: "SMS reminders", suite: "sms.test.ts", imports: ["retry"] },
    { id: "email", file: "src/email.ts", label: "Email reminders", suite: "email.test.ts", imports: ["retry"] },
    { id: "reminders", file: "src/reminders.ts", label: "Reminder scheduler", suite: "reminders.test.ts", imports: ["sms", "email"] },
    { id: "clients", file: "src/clients.ts", label: "Client records", suite: "clients.test.ts", imports: [] },
    { id: "staff", file: "src/staff.ts", label: "Staff calendars", suite: "staff.test.ts", imports: ["slots"] },
    { id: "billing", file: "src/billing.ts", label: "Deposits & invoices", suite: "billing.test.ts", imports: [] },
    { id: "auth", file: "src/auth.ts", label: "Clinic login", suite: "auth.test.ts", imports: [] },
    { id: "dashboard", file: "src/dashboard.ts", label: "Front-desk dashboard", suite: "dashboard.test.ts", imports: ["booking", "staff"] }
  ];

  var CHANGE_TARGETS = MODULES.map(function (mod) {
    return { id: mod.id, file: mod.file, label: mod.label, kind: "module" };
  }).concat([
    { id: "hours", file: "fixtures/hours.json", label: "Office-hours fixture", kind: "fixture" },
    { id: "lockfile", file: "pnpm-lock.yaml", label: "Lockfile", kind: "uncertain" }
  ]);

  var SUITE_DURATIONS = [
    { suite: "booking.test.ts", minutes: 9.2 },
    { suite: "slots.test.ts", minutes: 6.4 },
    { suite: "calendar-sync.test.ts", minutes: 4.1 },
    { suite: "reminders.test.ts", minutes: 3.8 },
    { suite: "dashboard.test.ts", minutes: 2.6 },
    { suite: "staff.test.ts", minutes: 2.2 },
    { suite: "sms.test.ts", minutes: 1.8 },
    { suite: "email.test.ts", minutes: 1.5 },
    { suite: "retry.test.ts", minutes: 1.2 },
    { suite: "billing.test.ts", minutes: 0.9 },
    { suite: "clients.test.ts", minutes: 0.7 },
    { suite: "auth.test.ts", minutes: 0.5 }
  ];

  function moduleById(id) {
    for (var i = 0; i < MODULES.length; i += 1) {
      if (MODULES[i].id === id) return MODULES[i];
    }
    return null;
  }

  function dependentsOf(id) {
    var found = {};
    var queue = [id];
    found[id] = true;
    while (queue.length) {
      var current = queue.shift();
      MODULES.forEach(function (mod) {
        if (mod.imports.indexOf(current) !== -1 && !found[mod.id]) {
          found[mod.id] = true;
          queue.push(mod.id);
        }
      });
    }
    return Object.keys(found);
  }

  function allSuites() {
    return MODULES.map(function (mod) { return mod.suite; });
  }

  function selectTests(targetId) {
    var suites = allSuites();
    if (targetId === "lockfile") {
      return {
        targetId: targetId,
        file: "pnpm-lock.yaml",
        confidence: "low",
        fallback: true,
        reason: "A lockfile change can rebuild every job. Confidence is low, so the lab runs the full suite.",
        selected: suites.slice(),
        skipped: []
      };
    }
    var ownerIds;
    var file;
    var reason;
    if (targetId === "hours") {
      ownerIds = dependentsOf("slots");
      file = "fixtures/hours.json";
      reason = "slots.test.ts reads fixtures/hours.json from disk. The import graph cannot see that read, so the fixture has an explicit owner. Callers of slots stay selected.";
    } else {
      var mod = moduleById(targetId);
      if (!mod) {
        return {
          targetId: targetId,
          file: String(targetId),
          confidence: "low",
          fallback: true,
          reason: "The changed path has no owner rule. Missing dependency data widens the run.",
          selected: suites.slice(),
          skipped: []
        };
      }
      ownerIds = dependentsOf(mod.id);
      file = mod.file;
      reason = "Start with " + mod.suite + ", then follow reverse imports to every caller. Unrelated suites stay skipped.";
    }
    var selected = [];
    var skipped = [];
    MODULES.forEach(function (item) {
      if (ownerIds.indexOf(item.id) !== -1) selected.push(item.suite);
      else skipped.push(item.suite);
    });
    return {
      targetId: targetId,
      file: file,
      confidence: "high",
      fallback: false,
      reason: reason,
      selected: selected,
      skipped: skipped,
      owners: ownerIds
    };
  }

  function blankFlags() {
    var flags = {};
    TECHNIQUES.forEach(function (technique) {
      flags[technique.id] = false;
    });
    return flags;
  }

  function allFlags() {
    var flags = {};
    TECHNIQUES.forEach(function (technique) {
      flags[technique.id] = true;
    });
    return flags;
  }

  function normalize(flags) {
    var on = blankFlags();
    TECHNIQUES.forEach(function (technique) {
      on[technique.id] = Boolean(flags && flags[technique.id]);
    });
    return on;
  }

  function remainFor(technique, flags) {
    var hours = technique.hoursRemain;
    var jobs = technique.jobsRemain;
    var feedback = technique.feedbackRemain;
    if (technique.id === "cache" && flags.select) {
      hours = 0.68;
      feedback = 0.80;
    }
    if (technique.id === "pack" && flags.select) {
      hours = 0.90;
      jobs = 0.62;
      feedback = 0.74;
    }
    return { hours: hours, jobs: jobs, feedback: feedback };
  }

  function monthlyCost(hours) {
    var weekly = hours * 60 * RATE_PER_MINUTE;
    return weekly * (DAYS_PER_MONTH / DAYS_PER_WEEK);
  }

  function simulate(flags) {
    var on = normalize(flags);
    var hours = BASELINE_HOURS;
    var jobs = BASELINE_JOBS;
    var feedback = BASELINE_FEEDBACK_MIN;
    var applied = [];
    TECHNIQUES.forEach(function (technique) {
      if (!on[technique.id]) return;
      var remain = remainFor(technique, on);
      hours *= remain.hours;
      jobs *= remain.jobs;
      feedback *= remain.feedback;
      applied.push({
        id: technique.id,
        name: technique.name,
        hoursRemain: remain.hours,
        jobsRemain: remain.jobs,
        feedbackRemain: remain.feedback
      });
    });
    var baselineMonthly = monthlyCost(BASELINE_HOURS);
    var monthly = monthlyCost(hours);
    return {
      flags: on,
      hours: hours,
      jobs: jobs,
      monthly: monthly,
      weekly: hours * 60 * RATE_PER_MINUTE,
      feedback: feedback,
      baselineHours: BASELINE_HOURS,
      baselineJobs: BASELINE_JOBS,
      baselineMonthly: baselineMonthly,
      baselineFeedback: BASELINE_FEEDBACK_MIN,
      hoursSavedPct: BASELINE_HOURS === 0 ? 0 : (1 - hours / BASELINE_HOURS) * 100,
      monthlySavedPct: baselineMonthly === 0 ? 0 : (1 - monthly / baselineMonthly) * 100,
      applied: applied,
      enabledCount: applied.length
    };
  }

  function additiveHours(flags) {
    var on = normalize(flags);
    var saved = 0;
    TECHNIQUES.forEach(function (technique) {
      if (!on[technique.id]) return;
      var remain = remainFor(technique, on);
      saved += BASELINE_HOURS * (1 - remain.hours);
    });
    return Math.max(0, BASELINE_HOURS - saved);
  }

  function emptyShards(count) {
    var shards = [];
    for (var i = 0; i < count; i += 1) {
      shards.push({ id: i + 1, items: [], work: 0, setup: SETUP_MINUTES, total: SETUP_MINUTES });
    }
    return shards;
  }

  function finishShards(shards) {
    var longest = 0;
    shards.forEach(function (shard) {
      shard.total = shard.setup + shard.work;
      if (shard.total > longest) longest = shard.total;
    });
    return { shards: shards, wallClock: longest, setupEach: SETUP_MINUTES };
  }

  function naivePack(durations, shardCount) {
    var n = Math.max(1, Math.min(8, Math.round(shardCount) || 1));
    var shards = emptyShards(n);
    durations.forEach(function (item, index) {
      var shard = shards[index % n];
      shard.items.push(item);
      shard.work += item.minutes;
    });
    return finishShards(shards);
  }

  function balancedPack(durations, shardCount) {
    var n = Math.max(1, Math.min(8, Math.round(shardCount) || 1));
    var shards = emptyShards(n);
    var sorted = durations.slice().sort(function (a, b) {
      return b.minutes - a.minutes;
    });
    sorted.forEach(function (item) {
      var best = shards[0];
      for (var i = 1; i < shards.length; i += 1) {
        if (shards[i].work < best.work) best = shards[i];
      }
      best.items.push(item);
      best.work += item.minutes;
    });
    return finishShards(shards);
  }

  function packComparison(shardCount) {
    var naive = naivePack(SUITE_DURATIONS, shardCount);
    var balanced = balancedPack(SUITE_DURATIONS, shardCount);
    return {
      shardCount: naive.shards.length,
      naive: naive,
      balanced: balanced,
      waitSaved: naive.wallClock - balanced.wallClock
    };
  }

  function formatHours(value) {
    return (Math.round(value * 10) / 10).toLocaleString("en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    });
  }

  function formatJobs(value) {
    return Math.round(value).toLocaleString("en-US");
  }

  function formatMoney(value) {
    return "$" + (Math.round(value * 100) / 100).toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    });
  }

  function formatMinutes(value) {
    var rounded = Math.round(value * 10) / 10;
    if (rounded < 10) return rounded.toFixed(1) + " min";
    return rounded.toFixed(1) + " min";
  }

  function formatPct(value) {
    return (Math.round(value * 10) / 10).toFixed(1) + "%";
  }

  var api = {
    BUSINESS: BUSINESS,
    TEAM_SIZE: TEAM_SIZE,
    PRS_PER_DAY: PRS_PER_DAY,
    PRS_PER_WEEK: PRS_PER_WEEK,
    PUSHES_PER_PR: PUSHES_PER_PR,
    PR_RUNS_PER_WEEK: PR_RUNS_PER_WEEK,
    JOBS_PER_PR_RUN: JOBS_PER_PR_RUN,
    MINUTES_PER_PR_JOB: MINUTES_PER_PR_JOB,
    MERGES_PER_WEEK: MERGES_PER_WEEK,
    RATE_PER_MINUTE: RATE_PER_MINUTE,
    BASELINE_JOBS: BASELINE_JOBS,
    BASELINE_MINUTES: BASELINE_MINUTES,
    BASELINE_HOURS: BASELINE_HOURS,
    BASELINE_FEEDBACK_MIN: BASELINE_FEEDBACK_MIN,
    SETUP_MINUTES: SETUP_MINUTES,
    INSTALL_COMMAND: INSTALL_COMMAND,
    TECHNIQUES: TECHNIQUES,
    MODULES: MODULES,
    CHANGE_TARGETS: CHANGE_TARGETS,
    SUITE_DURATIONS: SUITE_DURATIONS,
    blankFlags: blankFlags,
    allFlags: allFlags,
    normalize: normalize,
    simulate: simulate,
    additiveHours: additiveHours,
    monthlyCost: monthlyCost,
    selectTests: selectTests,
    naivePack: naivePack,
    balancedPack: balancedPack,
    packComparison: packComparison,
    formatHours: formatHours,
    formatJobs: formatJobs,
    formatMoney: formatMoney,
    formatMinutes: formatMinutes,
    formatPct: formatPct
  };

  root.AgentCiCostLab = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
