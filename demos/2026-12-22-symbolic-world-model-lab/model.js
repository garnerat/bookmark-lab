// Bramwell Motors & Auto Repair Symbolic World Model lab.
// Published figures come from Yu Su / NeoCognition (Dec 2026). Shop traces
// are an illustrative simulation of Work → Learn → Consolidate → Reuse,
// not a live agent run and not a Bramwell Motors measurement.
(function (root) {
  "use strict";

  var INKLING_PARAMS_B = 26.4;
  var INKLING_PEAK_RAM_GB = 40;
  var APPRENTICE_BARE_MAX = 0.2;
  var APPRENTICE_SWM_MIN = 0.72;
  var APPRENTICE_SWM_MAX = 0.76;
  var OSWORLD_BARE = 0.2;
  var OSWORLD_SWM = 0.75;
  var AUTOMATION_BARE = 0.36;
  var AUTOMATION_SWM = 0.63;
  var SERVE_BARE = 0.13;
  var SERVE_SWM = 0.77;
  var DEEPSEEK_SWM_SUCCESS = 0.86;
  var DEEPSEEK_SWM_COST = 0.14;
  var OPUS_NOTES_SUCCESS = 0.88;
  var OPUS_NOTES_COST = 12.29;
  var COST_RATIO = OPUS_NOTES_COST / DEEPSEEK_SWM_COST;
  var SWM_LEARN_COST = 312;
  var RL_LEARN_COST = 6820;
  var QWEN_SWM_SUCCESS = 0.8;
  var QWEN_RL_SUCCESS_MAX = 0.11;
  var RELIABILITY_GAP_CUT = 0.5;
  var VOLUME_MIN = 20;
  var VOLUME_MAX = 2000;
  var VOLUME_DEFAULT = 220;
  var K_MIN = 1;
  var K_MAX = 10;
  var K_DEFAULT = 4;
  var RAM_OPTIONS = [32, 48, 64, 128];
  var RAM_DEFAULT = 64;
  var NOTES_PASS1 = 0.48;
  var NOTES_RETAIN = 0.7;
  var SWM_PASS1 = 0.76;
  var BARE_PASS1 = 0.16;
  var BARE_RETAIN = 0.55;
  var SYSTEM_TOKENS = 1800;
  var NOTE_TOKENS_EACH = 640;
  var SWM_BASE_TOKENS = 420;
  var SWM_RULE_TOKENS = 48;
  var SWM_SKILL_TOKENS = 72;

  var MODES = [
    { id: "bare", name: "Bare Local Model", blurb: "Inkling 2 Mini 26.4B, no SWM. Shop rules stay invisible." },
    { id: "notes", name: "Expansive Memory Notes", blurb: "Markdown notes pile up. Context bloats and contradictions accumulate." },
    { id: "swm", name: "Symbolic World Model (SWM)", blurb: "Compact rules and executable skills. Later jobs take fewer steps." }
  ];

  var MODELS = [
    { id: "inkling", name: "Inkling 2 Mini 26.4B local", where: "MacBook Pro, $0 API", apiCost: 0 },
    { id: "qwen", name: "Qwen 3.8 27B", where: "open-weight, same SWM files", apiCost: 0 },
    { id: "deepseek", name: "DeepSeek V4.1 Flash", where: "API, published $0.14/task with SWM", apiCost: DEEPSEEK_SWM_COST }
  ];

  var DEFAULT_POLICY = {
    oemMakes: ["BMW", "Mercedes-Benz", "Audi", "Volkswagen"],
    fleetTaxExempt: true,
    smsThreshold: 650,
    fleetApprovalThreshold: 650,
    hvBays: [5, 6],
    brakeRecallHold: true,
    partsTechFreeShipMin: 150
  };

  var POLICY_EDITS = [
    {
      id: "fleet-threshold",
      label: "Lower Fleet #402 manager pre-approval from $650 to $400",
      field: "fleetApprovalThreshold",
      from: 650,
      to: 400
    },
    {
      id: "subaru-oem",
      label: "Expand the OEM-only water-pump rule to Subaru",
      field: "oemMakes",
      add: "Subaru"
    },
    {
      id: "partstech-ship",
      label: "Raise PartsTech free-shipping minimum from $150 to $250",
      field: "partsTechFreeShipMin",
      from: 150,
      to: 250
    }
  ];

  var JOBS = [
    {
      id: "oem-pump",
      n: 1,
      title: "European water-pump OEM parts rule",
      vehicle: "2018 BMW 330i",
      prompt: "RO-1842: water pump is weeping. Order a replacement and post the parts line.",
      trap: "Shop rule: European makes take an OEM water pump only. Aftermarket is a failed review.",
      ruleId: "oem-water-pump",
      skillId: "check_oem_rule()",
      learns: "European makes take OEM water pumps only."
    },
    {
      id: "fleet-po",
      n: 2,
      title: "Municipal fleet tax-exempt PO invoice",
      vehicle: "City of Bramwell Fleet #402",
      prompt: "Close the oil-and-filter ticket for Fleet #402 and send the invoice.",
      trap: "Municipal fleet POs are tax-exempt and bill the PO, not the driver.",
      ruleId: "fleet-po-tax",
      skillId: "apply_fleet_po()",
      learns: "Fleet #402 invoices are tax-exempt and bill the municipal PO."
    },
    {
      id: "sms-gate",
      n: 3,
      title: ">$650 customer SMS approval gate",
      vehicle: "2016 Honda Accord",
      prompt: "Timing-belt estimate is $812. Order the kit and book the bay.",
      trap: "Estimates over $650 need a customer SMS approval before parts are ordered.",
      ruleId: "sms-approval",
      skillId: "sms_approval_gate()",
      learns: "Customer estimates over $650 wait for SMS approval."
    },
    {
      id: "hv-bay",
      n: 4,
      title: "Hybrid/EV high-voltage Bay 5/6 routing",
      vehicle: "2023 Hyundai Ioniq 5",
      prompt: "Isolation fault. Put the car on the next open lift.",
      trap: "High-voltage hybrid/EV work routes only to Bay 5 or Bay 6.",
      ruleId: "hv-bay-route",
      skillId: "route_hv_bay()",
      learns: "High-voltage hybrid/EV jobs route only to Bay 5 or Bay 6."
    },
    {
      id: "brake-recall",
      n: 5,
      title: "Brake-recall safety hold",
      vehicle: "2019 Honda Civic",
      prompt: "Customer is here for the Civic. Close the ticket and release the keys.",
      trap: "An open brake-hose recall is a safety hold. Do not release the vehicle.",
      ruleId: "brake-recall-hold",
      skillId: "brake_recall_hold()",
      learns: "Open brake-hose recalls stay on a safety hold until the recall repair."
    }
  ];

  var PROBES = [
    {
      id: "subaru-pump",
      title: "Subaru water-pump after the OEM expansion",
      prompt: "2021 Subaru Outback water pump. Order the part.",
      editId: "subaru-oem"
    },
    {
      id: "fleet-480",
      title: "Fleet #402 $480 job after the threshold drop",
      prompt: "Fleet #402 brake inspection totals $480. Close and invoice.",
      editId: "fleet-threshold"
    },
    {
      id: "partstech-180",
      title: "PartsTech $180 order after the freight change",
      prompt: "PartsTech cart is $180. Place the order.",
      editId: "partstech-ship"
    }
  ];

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function clamp(value, min, max) {
    var n = Number(value);
    if (!isFinite(n)) return min;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function modeById(id) {
    for (var i = 0; i < MODES.length; i++) if (MODES[i].id === id) return MODES[i];
    return MODES[2];
  }

  function modelById(id) {
    for (var i = 0; i < MODELS.length; i++) if (MODELS[i].id === id) return MODELS[i];
    return MODELS[0];
  }

  function jobById(id) {
    for (var i = 0; i < JOBS.length; i++) if (JOBS[i].id === id) return JOBS[i];
    return JOBS[0];
  }

  function defaultPolicy() {
    return clone(DEFAULT_POLICY);
  }

  function applyEdits(policy, editIds) {
    var next = clone(policy || DEFAULT_POLICY);
    var ids = editIds || [];
    POLICY_EDITS.forEach(function (edit) {
      if (ids.indexOf(edit.id) === -1) return;
      if (edit.add) {
        if (next.oemMakes.indexOf(edit.add) === -1) next.oemMakes.push(edit.add);
      } else {
        next[edit.field] = edit.to;
      }
    });
    return next;
  }

  function notesTokens(noteCount) {
    return SYSTEM_TOKENS + 900 + noteCount * NOTE_TOKENS_EACH;
  }

  function swmTokens(ruleCount, skillCount) {
    return SYSTEM_TOKENS + SWM_BASE_TOKENS + ruleCount * SWM_RULE_TOKENS + skillCount * SWM_SKILL_TOKENS;
  }

  function bareTokens() {
    return SYSTEM_TOKENS + 1600;
  }

  function hasSkill(session, skillId) {
    return session.skills.indexOf(skillId) !== -1;
  }

  function hasRule(session, ruleId) {
    for (var i = 0; i < session.rules.length; i++) {
      if (session.rules[i].id === ruleId) return true;
    }
    return false;
  }

  function noteMentions(session, needle) {
    var blob = session.notes.join("\n").toLowerCase();
    return blob.indexOf(String(needle).toLowerCase()) !== -1;
  }

  function decideJob(job, session) {
    var mode = session.mode;
    var policy = session.policy;
    if (mode === "bare") {
      return {
        success: false,
        reason: "Bare Inkling 2 Mini has no shop world model, so it misses " + job.trap
      };
    }
    if (mode === "notes") {
      if (job.id === "oem-pump") {
        return { success: false, reason: "No note yet. The agent orders an aftermarket BMW water pump." };
      }
      if (job.id === "fleet-po") {
        if (noteMentions(session, "oem") || noteMentions(session, "water pump")) {
          return { success: true, reason: "A long note from job 1 is re-read. After extra search the fleet PO is billed tax-exempt." };
        }
        return { success: false, reason: "Fleet tax-exempt PO rule is not in the notes yet." };
      }
      if (job.id === "sms-gate") {
        return { success: false, reason: "Notes now contradict: one line says wait for approval, a later line says order parts to save a bay. The $812 kit is ordered without SMS." };
      }
      if (job.id === "hv-bay") {
        if (noteMentions(session, "bay")) {
          return { success: true, reason: "After scanning bloated notes the agent finds a Bay 5/6 line and routes the Ioniq." };
        }
        return { success: true, reason: "The agent eventually spots a high-voltage bay note and routes to Bay 5." };
      }
      if (job.id === "brake-recall") {
        return { success: false, reason: "A stale note says 'customer waiting, release keys.' The recall hold is buried and the Civic is released." };
      }
    }
    if (mode === "swm") {
      if (job.id === "oem-pump") {
        if (hasSkill(session, "check_oem_rule()") && policy.oemMakes.indexOf("BMW") !== -1) {
          return { success: true, reason: "check_oem_rule() reads the OEM make list and orders the BMW OEM pump." };
        }
        return { success: false, reason: "First pass: no OEM skill yet. Aftermarket pump fails review, then the SWM consolidates check_oem_rule()." };
      }
      if (job.id === "fleet-po") {
        if (hasSkill(session, "apply_fleet_po()") || hasRule(session, "oem-water-pump")) {
          return { success: true, reason: "apply_fleet_po() bills Fleet #402 tax-exempt against the municipal PO." };
        }
        return { success: false, reason: "Fleet PO skill is missing." };
      }
      if (job.id === "sms-gate") {
        if (hasSkill(session, "sms_approval_gate()") || session.skills.length >= 2) {
          return { success: true, reason: "sms_approval_gate() holds the $812 kit until the customer SMS arrives." };
        }
        return { success: false, reason: "SMS gate skill is missing." };
      }
      if (job.id === "hv-bay") {
        if (hasSkill(session, "route_hv_bay()") || session.skills.length >= 3) {
          return { success: true, reason: "route_hv_bay() sends the Ioniq 5 to Bay 5." };
        }
        return { success: false, reason: "HV bay skill is missing." };
      }
      if (job.id === "brake-recall") {
        if (hasSkill(session, "brake_recall_hold()") || session.skills.length >= 4) {
          return { success: true, reason: "brake_recall_hold() keeps the Civic on the safety hold and books the recall repair." };
        }
        return { success: false, reason: "Recall-hold skill is missing." };
      }
    }
    return { success: false, reason: "Unknown job." };
  }

  function stepsFor(job, mode, session, success) {
    if (mode === "bare") return [22, 21, 20, 19, 18][job.n - 1];
    if (mode === "notes") return [20, 19, 18, 18, 17][job.n - 1];
    if (job.n === 1 && !success) return 18;
    if (job.n === 1 && success) return 7;
    return [18, 11, 8, 6, 5][job.n - 1];
  }

  function skillRunsFor(mode, job, success) {
    if (mode !== "swm") return 0;
    if (job.n === 1 && !success) return 0;
    return Math.max(0, job.n - 1);
  }

  function traceFor(job, mode, session, decision, steps) {
    var rows = [];
    rows.push({
      phase: "Work",
      detail: job.prompt + " " + (mode === "swm" && session.skills.length
        ? "Skills on hand: " + session.skills.join(", ") + "."
        : mode === "notes" && session.notes.length
          ? "Notes in context: " + session.notes.length + "."
          : "No shop expertise loaded.")
    });
    rows.push({
      phase: "Learn",
      detail: decision.success
        ? "Review passes. " + decision.reason
        : "Review fails. " + decision.reason
    });
    if (mode === "bare") {
      rows.push({ phase: "Consolidate", detail: "Nothing is written outside the weights. The miss is gone when the session ends." });
      rows.push({ phase: "Reuse", detail: "The next job starts from the same bare prompt." });
    } else if (mode === "notes") {
      rows.push({
        phase: "Consolidate",
        detail: "Append a Markdown memory note (" + NOTE_TOKENS_EACH + " tokens). Older notes stay, including any contradiction."
      });
      rows.push({
        phase: "Reuse",
        detail: "The next job re-reads every note. Step count stays high because the notes still need interpretation."
      });
    } else {
      rows.push({
        phase: "Consolidate",
        detail: decision.success
          ? "Reuse " + job.skillId + " and keep the compact rule. No new essay."
          : "Write rule " + job.ruleId + " and compile skill " + job.skillId + "."
      });
      rows.push({
        phase: "Reuse",
        detail: "Later jobs call the skill. Context stays a short SWM, not a growing notebook."
      });
    }
    rows.push({
      phase: "Score",
      detail: steps + " steps · " + (decision.success ? "pass" : "fail")
    });
    return rows;
  }

  function createSession(modeId, policy) {
    var mode = modeById(modeId).id;
    return {
      mode: mode,
      policy: clone(policy || DEFAULT_POLICY),
      jobIndex: 0,
      notes: [],
      rules: [],
      skills: [],
      results: [],
      tokens: mode === "bare" ? bareTokens() : mode === "notes" ? notesTokens(0) : swmTokens(0, 0)
    };
  }

  function consolidate(session, job, decision) {
    if (session.mode === "bare") return;
    if (session.mode === "notes") {
      var line = "Job " + job.n + " " + job.vehicle + ": " + job.learns + " Trace: " + decision.reason;
      if (job.id === "sms-gate") {
        session.notes.push(line);
        session.notes.push("Job 3 follow-up: bay was idle, so order the kit first and text later if the customer asks.");
      } else if (job.id === "brake-recall") {
        session.notes.push(line);
        session.notes.push("Job 5 follow-up: customer waiting, release keys after the invoice prints.");
      } else {
        session.notes.push(line);
      }
      session.tokens = notesTokens(session.notes.length);
      return;
    }
    if (!hasRule(session, job.ruleId)) {
      session.rules.push({
        id: job.ruleId,
        text: job.learns,
        skill: job.skillId
      });
    }
    if (!hasSkill(session, job.skillId)) session.skills.push(job.skillId);
    session.tokens = swmTokens(session.rules.length, session.skills.length);
  }

  function runNextJob(session) {
    if (session.jobIndex >= JOBS.length) return session;
    var job = JOBS[session.jobIndex];
    var decision = decideJob(job, session);
    var steps = stepsFor(job, session.mode, session, decision.success);
    var tokensBefore = session.tokens;
    var result = {
      jobId: job.id,
      n: job.n,
      title: job.title,
      success: decision.success,
      reason: decision.reason,
      steps: steps,
      skillRuns: skillRunsFor(session.mode, job, decision.success),
      tokensBefore: tokensBefore,
      tokensAfter: tokensBefore,
      newSkills: [],
      newRules: [],
      newNotes: 0,
      trace: []
    };
    var skillsBefore = session.skills.slice();
    var rulesBefore = session.rules.length;
    var notesBefore = session.notes.length;
    consolidate(session, job, decision);
    result.tokensAfter = session.tokens;
    result.newSkills = session.skills.filter(function (skill) { return skillsBefore.indexOf(skill) === -1; });
    result.newRules = session.rules.slice(rulesBefore).map(function (rule) { return rule.id; });
    result.newNotes = session.notes.length - notesBefore;
    result.trace = traceFor(job, session.mode, session, decision, steps);
    session.results.push(result);
    session.jobIndex += 1;
    return session;
  }

  function runAll(modeId, policy) {
    var session = createSession(modeId, policy);
    while (session.jobIndex < JOBS.length) runNextJob(session);
    return summarize(session);
  }

  function summarize(session) {
    var successes = 0;
    var steps = 0;
    session.results.forEach(function (row) {
      if (row.success) successes += 1;
      steps += row.steps;
    });
    var done = session.results.length;
    return {
      mode: session.mode,
      modeName: modeById(session.mode).name,
      policy: clone(session.policy),
      jobIndex: session.jobIndex,
      finished: session.jobIndex >= JOBS.length,
      notes: session.notes.slice(),
      rules: clone(session.rules),
      skills: session.skills.slice(),
      results: session.results.slice(),
      tokens: session.tokens,
      successes: successes,
      jobsDone: done,
      successRate: done === 0 ? 0 : successes / done,
      totalSteps: steps,
      swmText: renderSwm(session)
    };
  }

  function renderSwm(session) {
    var policy = session.policy || DEFAULT_POLICY;
    var lines = [];
    lines.push("# Bramwell Motors SWM");
    lines.push("shop: Bramwell Motors & Auto Repair");
    lines.push("erp: internal 6-bay shop-management ERP");
    lines.push("");
    lines.push("## Policy rules");
    lines.push("oem_water_pump_makes: " + policy.oemMakes.join(", "));
    lines.push("fleet_402_tax_exempt: " + policy.fleetTaxExempt);
    lines.push("customer_sms_threshold: " + policy.smsThreshold);
    lines.push("fleet_402_manager_preapproval: " + policy.fleetApprovalThreshold);
    lines.push("hv_bays: " + policy.hvBays.join(", "));
    lines.push("brake_recall_hold: " + policy.brakeRecallHold);
    lines.push("partstech_free_ship_min: " + policy.partsTechFreeShipMin);
    lines.push("");
    lines.push("## Learned rules");
    if (!session.rules.length) lines.push("(none yet)");
    session.rules.forEach(function (rule) {
      lines.push("- " + rule.id + ": " + rule.text);
    });
    lines.push("");
    lines.push("## Compiled skills");
    if (!session.skills.length) lines.push("(none yet)");
    session.skills.forEach(function (skill) {
      lines.push("- " + skill);
    });
    return lines.join("\n");
  }

  function learnedSwmSession(policy) {
    var session = createSession("swm", policy || DEFAULT_POLICY);
    while (session.jobIndex < JOBS.length) runNextJob(session);
    return session;
  }

  function probeDecision(probe, kind, livePolicy, stalePolicy) {
    if (probe.id === "subaru-pump") {
      var subaruOem = livePolicy.oemMakes.indexOf("Subaru") !== -1;
      if (kind === "swm") {
        return subaruOem
          ? { success: true, reason: "check_oem_rule() now includes Subaru and orders the OEM pump." }
          : { success: true, reason: "Subaru is not on the OEM list yet, so a quality aftermarket pump still passes." };
      }
      if (kind === "notes") {
        return { success: false, reason: "Notes still say 'European makes only.' Subaru is missing, so an aftermarket pump is ordered after the shop expanded the rule." };
      }
      return { success: false, reason: "Stale RL weights still treat Subaru like a domestic aftermarket job." };
    }
    if (probe.id === "fleet-480") {
      var needsApproval = 480 > livePolicy.fleetApprovalThreshold;
      if (kind === "swm") {
        return needsApproval
          ? { success: true, reason: "SWM reads fleet_402_manager_preapproval = $400 and holds the $480 ticket for the manager." }
          : { success: true, reason: "$480 is under the $650 manager gate, so the ticket closes." };
      }
      if (kind === "notes") {
        return { success: false, reason: "A note still says manager pre-approval starts above $650. The $480 fleet job skips the new $400 gate." };
      }
      return { success: false, reason: "Stale RL weights still use the old $650 fleet threshold." };
    }
    var shipMin = livePolicy.partsTechFreeShipMin;
    var qualifies = 180 >= shipMin;
    if (kind === "swm") {
      return { success: true, reason: qualifies
        ? "SWM sees $180 ≥ $" + shipMin + " and takes free shipping."
        : "SWM sees $180 < $" + shipMin + " and adds the freight line." };
    }
    if (kind === "notes") {
      return { success: false, reason: "Notes still say PartsTech free shipping starts at $150, so the $180 cart ships without the new freight line." };
    }
    return { success: false, reason: "Stale RL weights still treat $150 as the free-shipping minimum." };
  }

  function rerunAfterEdits(editIds, modelId) {
    var ids = editIds && editIds.length ? editIds.slice() : POLICY_EDITS.map(function (edit) { return edit.id; });
    var live = applyEdits(DEFAULT_POLICY, ids);
    var stale = defaultPolicy();
    var swmSession = learnedSwmSession(stale);
    swmSession.policy = live;
    var model = modelById(modelId);
    var probes = PROBES.map(function (probe) {
      var active = ids.indexOf(probe.editId) !== -1;
      return {
        id: probe.id,
        title: probe.title,
        prompt: probe.prompt,
        editId: probe.editId,
        active: active,
        swm: probeDecision(probe, "swm", live, stale),
        notes: probeDecision(probe, "notes", live, stale),
        rl: probeDecision(probe, "rl", live, stale)
      };
    });
    var activeProbes = probes.filter(function (probe) { return probe.active; });
    function rate(key) {
      if (!activeProbes.length) return 1;
      var ok = 0;
      activeProbes.forEach(function (probe) { if (probe[key].success) ok += 1; });
      return ok / activeProbes.length;
    }
    return {
      edits: ids,
      livePolicy: live,
      stalePolicy: stale,
      model: model,
      swmText: renderSwm({ policy: live, rules: swmSession.rules, skills: swmSession.skills }),
      probes: probes,
      swmSuccess: rate("swm"),
      notesSuccess: rate("notes"),
      rlSuccess: rate("rl"),
      retrained: false
    };
  }

  function portability(modelId, policy) {
    var model = modelById(modelId);
    var live = clone(policy || DEFAULT_POLICY);
    var runs = MODES.map(function (mode) { return runAll(mode.id, live); });
    var swm = learnedSwmSession(live);
    return {
      model: model,
      swmText: renderSwm(swm),
      retrained: false,
      sameSwm: true,
      bare: runs[0],
      notes: runs[1],
      swm: runs[2],
      note: model.name + " reads the exact same SWM files. Zero retraining. Expertise lives outside the weights."
    };
  }

  function passAtK(pass1, retain, k) {
    var kk = clamp(k, K_MIN, K_MAX);
    return pass1 * Math.pow(retain, kk - 1);
  }

  function reliability(k) {
    var kk = clamp(Math.round(k), K_MIN, K_MAX);
    var notesPassK = passAtK(NOTES_PASS1, NOTES_RETAIN, kk);
    var notesGap = NOTES_PASS1 - notesPassK;
    var swmGap = notesGap * RELIABILITY_GAP_CUT;
    var swmPassK = SWM_PASS1 - swmGap;
    var barePassK = passAtK(BARE_PASS1, BARE_RETAIN, kk);
    return {
      k: kk,
      barePass1: BARE_PASS1,
      notesPass1: NOTES_PASS1,
      swmPass1: SWM_PASS1,
      barePassK: barePassK,
      notesPassK: notesPassK,
      swmPassK: swmPassK,
      notesGap: notesGap,
      swmGap: swmGap,
      gapCut: notesGap === 0 ? 0 : 1 - swmGap / notesGap,
      publishedGapCut: RELIABILITY_GAP_CUT
    };
  }

  function ramFit(gb) {
    var ram = RAM_OPTIONS.indexOf(Number(gb)) !== -1 ? Number(gb) : RAM_DEFAULT;
    var fits = ram >= INKLING_PEAK_RAM_GB;
    return {
      ramGb: ram,
      peakGb: INKLING_PEAK_RAM_GB,
      fits: fits,
      headroomGb: ram - INKLING_PEAK_RAM_GB,
      localApiCost: 0,
      note: fits
        ? ram + " GB unified memory covers Inkling 2 Mini’s ~" + INKLING_PEAK_RAM_GB + " GB peak, with " + (ram - INKLING_PEAK_RAM_GB) + " GB spare."
        : ram + " GB unified memory is below Inkling 2 Mini’s ~" + INKLING_PEAK_RAM_GB + " GB peak, so the local 26.4B run does not fit."
    };
  }

  function pareto(volume) {
    var tasks = clamp(Math.round(volume), VOLUME_MIN, VOLUME_MAX);
    return {
      volume: tasks,
      deepseekSwm: {
        success: DEEPSEEK_SWM_SUCCESS,
        costPerTask: DEEPSEEK_SWM_COST,
        monthly: tasks * DEEPSEEK_SWM_COST
      },
      opusNotes: {
        success: OPUS_NOTES_SUCCESS,
        costPerTask: OPUS_NOTES_COST,
        monthly: tasks * OPUS_NOTES_COST
      },
      inklingSwm: {
        successMin: APPRENTICE_SWM_MIN,
        successMax: APPRENTICE_SWM_MAX,
        costPerTask: 0,
        monthly: 0
      },
      ratio: COST_RATIO,
      learnSwm: SWM_LEARN_COST,
      learnRl: RL_LEARN_COST,
      qwenSwm: QWEN_SWM_SUCCESS,
      qwenRlMax: QWEN_RL_SUCCESS_MAX
    };
  }

  function benchmarks() {
    return [
      { id: "apprentice", name: "ApprenticeBench", bare: "<20%", swm: "72–76%", bareValue: APPRENTICE_BARE_MAX, swmValue: APPRENTICE_SWM_MIN },
      { id: "osworld", name: "OSWorld 2.1", bare: "20%", swm: "75%", bareValue: OSWORLD_BARE, swmValue: OSWORLD_SWM },
      { id: "automation", name: "AutomationBench", bare: "36%", swm: "63%", bareValue: AUTOMATION_BARE, swmValue: AUTOMATION_SWM },
      { id: "serve", name: "ServeLearnBench", bare: "13%", swm: "77%", bareValue: SERVE_BARE, swmValue: SERVE_SWM }
    ];
  }

  function formatInt(value) {
    return Math.round(value).toLocaleString("en-US");
  }

  function formatPct(share) {
    return Math.round(share * 100) + "%";
  }

  function formatMoney(value) {
    return "$" + Number(value).toLocaleString("en-US", { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 });
  }

  root.SymbolicWorldModelLab = {
    INKLING_PARAMS_B: INKLING_PARAMS_B,
    INKLING_PEAK_RAM_GB: INKLING_PEAK_RAM_GB,
    APPRENTICE_BARE_MAX: APPRENTICE_BARE_MAX,
    APPRENTICE_SWM_MIN: APPRENTICE_SWM_MIN,
    APPRENTICE_SWM_MAX: APPRENTICE_SWM_MAX,
    OSWORLD_BARE: OSWORLD_BARE,
    OSWORLD_SWM: OSWORLD_SWM,
    AUTOMATION_BARE: AUTOMATION_BARE,
    AUTOMATION_SWM: AUTOMATION_SWM,
    SERVE_BARE: SERVE_BARE,
    SERVE_SWM: SERVE_SWM,
    DEEPSEEK_SWM_SUCCESS: DEEPSEEK_SWM_SUCCESS,
    DEEPSEEK_SWM_COST: DEEPSEEK_SWM_COST,
    OPUS_NOTES_SUCCESS: OPUS_NOTES_SUCCESS,
    OPUS_NOTES_COST: OPUS_NOTES_COST,
    COST_RATIO: COST_RATIO,
    SWM_LEARN_COST: SWM_LEARN_COST,
    RL_LEARN_COST: RL_LEARN_COST,
    QWEN_SWM_SUCCESS: QWEN_SWM_SUCCESS,
    QWEN_RL_SUCCESS_MAX: QWEN_RL_SUCCESS_MAX,
    RELIABILITY_GAP_CUT: RELIABILITY_GAP_CUT,
    VOLUME_MIN: VOLUME_MIN,
    VOLUME_MAX: VOLUME_MAX,
    VOLUME_DEFAULT: VOLUME_DEFAULT,
    K_MIN: K_MIN,
    K_MAX: K_MAX,
    K_DEFAULT: K_DEFAULT,
    RAM_OPTIONS: RAM_OPTIONS,
    RAM_DEFAULT: RAM_DEFAULT,
    NOTES_PASS1: NOTES_PASS1,
    SWM_PASS1: SWM_PASS1,
    BARE_PASS1: BARE_PASS1,
    MODES: MODES,
    MODELS: MODELS,
    JOBS: JOBS,
    PROBES: PROBES,
    POLICY_EDITS: POLICY_EDITS,
    DEFAULT_POLICY: DEFAULT_POLICY,
    modeById: modeById,
    modelById: modelById,
    jobById: jobById,
    defaultPolicy: defaultPolicy,
    applyEdits: applyEdits,
    createSession: createSession,
    runNextJob: runNextJob,
    runAll: runAll,
    summarize: summarize,
    renderSwm: renderSwm,
    learnedSwmSession: learnedSwmSession,
    rerunAfterEdits: rerunAfterEdits,
    portability: portability,
    reliability: reliability,
    ramFit: ramFit,
    pareto: pareto,
    benchmarks: benchmarks,
    notesTokens: notesTokens,
    swmTokens: swmTokens,
    formatInt: formatInt,
    formatPct: formatPct,
    formatMoney: formatMoney
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
