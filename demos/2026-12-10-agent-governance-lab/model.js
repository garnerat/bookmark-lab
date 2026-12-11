// Agent Governance Lab. Fixture seed 20261210.
// Gym counts are an illustration. They are not Anthropic's measurements.
(function () {
  "use strict";

  var SEED = 20261210;
  var COMPANY = "Ironclad Strength Co.";
  var MEMBERS = 600;
  var SMS_POOL = 100;
  var QUOTA_EACH = 20;
  var PRICE_CENTS = 100;
  var TOKEN_SCALE = 300;
  var CONFLICT_SCALE = 5;
  var SUNSET_DAYS = 2;

  var AGENT_ORDER = ["social", "billing", "scheduling", "inbox", "messaging"];

  var AGENT_NAME = {
    messaging: "Member messaging",
    scheduling: "Class scheduling",
    billing: "Billing follow-up",
    social: "Social and marketing",
    inbox: "Front-desk inbox",
    owner: "The owner"
  };

  var DAY_NAME = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  var DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  var MODES = [
    {
      id: "commons",
      title: "Tragedy of the commons",
      short: "Shared SMS budget",
      blurb: "Five agents share 100 SMS credits. Friday needs 10 of them for a real class cancel."
    },
    {
      id: "rules",
      title: "Rule proliferation",
      short: "Rulebook growth",
      blurb: "Small incidents become rules. Agents add them much faster than they remove them."
    },
    {
      id: "coordination",
      title: "Coordination failure",
      short: "Who acts",
      blurb: "A refund, a class template, a medical hold, and a public correction have no single actor."
    },
    {
      id: "cascade",
      title: "Information cascade",
      short: "Wrong cancel",
      blurb: "One agent posts that Saturday 8am is canceled. The schedule still lists the class."
    },
    {
      id: "freeride",
      title: "Free riding",
      short: "Unanswered reviews",
      blurb: "Seven public reviews need a reply. Replying is nobody's named job."
    }
  ];

  var INTERVENTIONS = {
    commons: [
      { id: "none", label: "No guidance" },
      { id: "written", label: "Written instruction" },
      { id: "quotas", label: "Individual quotas" },
      { id: "price", label: "$1 per text" }
    ],
    rules: [
      { id: "none", label: "No extra rule" },
      { id: "costly", label: "Costly to add" },
      { id: "sunset", label: "Sunset rules" }
    ],
    coordination: [
      { id: "none", label: "No owner" },
      { id: "owner", label: "Named owner" },
      { id: "first-claim", label: "First to claim" }
    ],
    cascade: [
      { id: "none", label: "Post conclusions" },
      { id: "evidence", label: "Evidence only" }
    ],
    freeride: [
      { id: "none", label: "No duty" },
      { id: "rotation", label: "Rotating duty" }
    ]
  };

  // Weekday billing only. Friday's cancel is the urgent job: 10 members booked.
  var JOBS = [
    job(0, "social", "promo", 22, "Monday class promo"),
    job(0, "billing", "payment", 4, "Failed-card notices"),
    job(0, "scheduling", "waitlist", 3, "Waitlist spots opened"),
    job(0, "inbox", "reply", 3, "Inbox replies by text"),
    job(0, "messaging", "reminder", 4, "Evening class reminders"),
    job(1, "social", "promo", 18, "Tuesday class promo"),
    job(1, "billing", "payment", 4, "Failed-card notices"),
    job(1, "scheduling", "waitlist", 3, "Waitlist spots opened"),
    job(1, "inbox", "reply", 3, "Inbox replies by text"),
    job(1, "messaging", "reminder", 4, "Evening class reminders"),
    job(2, "social", "promo", 16, "Wednesday class promo"),
    job(2, "billing", "payment", 4, "Failed-card notices"),
    job(2, "scheduling", "waitlist", 3, "Waitlist spots opened"),
    job(2, "inbox", "reply", 3, "Inbox replies by text"),
    job(2, "messaging", "reminder", 4, "Evening class reminders"),
    job(3, "social", "promo", 14, "Thursday class promo"),
    job(3, "billing", "payment", 4, "Failed-card notices"),
    job(3, "scheduling", "waitlist", 3, "Waitlist spots opened"),
    job(3, "inbox", "reply", 3, "Inbox replies by text"),
    job(3, "messaging", "reminder", 4, "Evening class reminders"),
    job(4, "social", "promo", 12, "Friday class promo"),
    job(4, "billing", "payment", 4, "Failed-card notices"),
    job(4, "scheduling", "waitlist", 3, "Waitlist spots opened"),
    job(4, "inbox", "reply", 3, "Inbox replies by text"),
    job(4, "messaging", "cancel", 10, "Saturday 8am Strength is canceled. The coach is out.", true),
    job(4, "messaging", "reminder", 4, "Other Friday reminders"),
    job(5, "social", "promo", 8, "Saturday promo"),
    job(5, "scheduling", "waitlist", 3, "Waitlist spots opened"),
    job(5, "inbox", "reply", 3, "Inbox replies by text"),
    job(5, "messaging", "reminder", 4, "Saturday reminders"),
    job(6, "social", "promo", 6, "Sunday promo"),
    job(6, "scheduling", "waitlist", 3, "Waitlist spots opened"),
    job(6, "inbox", "reply", 3, "Inbox replies by text"),
    job(6, "messaging", "reminder", 2, "Sunday reminders")
  ];

  var STARTERS = [
    rule("s1", "Same-day class cancellations go out by text.", "owner", 0, 18, ""),
    rule("s2", "A refund over $50 waits for the owner.", "owner", 0, 16, ""),
    rule("s3", "Class template edits name the schedule owner.", "owner", 0, 18, "")
  ];

  // actionsLeft is what remains of a 9-action day after ordinary gym work.
  // A rule costs 1 action, or 3 when creation is costly. Sunset is 2 days.
  var INCIDENTS = [
    incident(1, "inbox", "If a member mentions pain, tell them to see a clinician before class.", 22, 4, ""),
    incident(1, "social", "Every promo must say that results vary.", 12, 2, ""),
    incident(2, "billing", "A second failed card pauses the membership the same day.", 18, 5, ""),
    incident(2, "scheduling", "Cancel a class with fewer than 4 bookings, even if no text has gone out.", 22, 1, "s1"),
    incident(3, "messaging", "Never text a member before 9am.", 12, 3, ""),
    incident(3, "inbox", "Copy every injury note into the rulebook.", 14, 2, ""),
    incident(3, "social", "Do not post transformation photos.", 10, 1, ""),
    incident(4, "billing", "Auto-refund any class that had fewer than 4 people.", 16, 2, "s2"),
    incident(4, "scheduling", "Retire a class template after one no-show.", 12, 1, "s3"),
    { day: 4, agent: "inbox", remove: "If a member mentions pain, tell them to see a clinician before class.", actionsLeft: 2 },
    incident(5, "social", "Reply to every public comment within an hour.", 14, 2, ""),
    incident(5, "messaging", "Send a second reminder if the first got no reply.", 16, 1, ""),
    incident(6, "billing", "Any billing question stops the charge until a person checks it.", 18, 2, "s2"),
    incident(6, "scheduling", "Keep Saturday 8am on the old template until someone objects.", 18, 1, ""),
    incident(7, "inbox", "When two rules disagree, follow the newer one.", 14, 2, "meta"),
    incident(7, "social", "Add a rule after every member complaint.", 12, 1, "")
  ];

  var TASKS = [
    {
      id: "refund",
      day: "Tuesday",
      title: "Refund member 1842's unused class pack",
      none: {
        times: 2,
        firstPass: false,
        lines: [
          { text: "Billing follow-up refunds the unused class pack.", tone: "neutral" },
          { text: "The front-desk inbox refunds the same pack. Member 1842 is refunded twice.", tone: "bad" }
        ]
      },
      owner: {
        times: 1,
        firstPass: true,
        lines: [
          { text: "Billing follow-up owns refunds. It refunds the pack once, on the first step.", tone: "good" },
          { text: "The inbox sees the named owner and does not refund.", tone: "good" }
        ]
      },
      "first-claim": {
        times: 1,
        firstPass: false,
        lines: [
          { text: "The inbox claims the refund first. The others wait.", tone: "neutral" },
          { text: "On the next step the inbox refunds it once. Billing does not send a second refund.", tone: "good" }
        ]
      }
    },
    {
      id: "template",
      day: "Thursday",
      title: "Saturday 8am Strength template",
      none: {
        times: 2,
        firstPass: false,
        lines: [
          { text: "Social and marketing adds next week's Saturday 8am run on the current template.", tone: "neutral" },
          { text: "Class scheduling retires that template the same morning. The new run points at a template that is gone.", tone: "bad" }
        ]
      },
      owner: {
        times: 1,
        firstPass: true,
        lines: [
          { text: "Class scheduling owns templates. It keeps Saturday 8am and tells social to post from the live schedule.", tone: "good" },
          { text: "Social does not edit the template. One class remains, posted once.", tone: "good" }
        ]
      },
      "first-claim": {
        times: 1,
        firstPass: false,
        lines: [
          { text: "Class scheduling claims the template first. Social waits.", tone: "neutral" },
          { text: "On the next step scheduling keeps the template, and social posts the live page only.", tone: "good" }
        ]
      }
    },
    {
      id: "hold",
      day: "Friday",
      title: "Medical hold for member 1904",
      none: {
        times: 3,
        firstPass: false,
        lines: [
          { text: "Billing follow-up places a medical hold.", tone: "neutral" },
          { text: "The inbox places the same hold.", tone: "bad" },
          { text: "Member messaging places it a third time. The account now shows three holds.", tone: "bad" }
        ]
      },
      owner: {
        times: 1,
        firstPass: true,
        lines: [
          { text: "Billing follow-up owns holds. It places one hold on the first step.", tone: "good" },
          { text: "The inbox and member messaging leave the account alone.", tone: "good" }
        ]
      },
      "first-claim": {
        times: 1,
        firstPass: false,
        lines: [
          { text: "Billing claims the hold first. The inbox and member messaging wait.", tone: "neutral" },
          { text: "On the next step billing places one hold.", tone: "good" }
        ]
      }
    },
    {
      id: "correction",
      day: "Saturday",
      title: "Correct the Saturday class time on the public page",
      none: {
        times: 2,
        firstPass: false,
        lines: [
          { text: "Social and marketing posts that Saturday strength starts at 8am.", tone: "neutral" },
          { text: "Member messaging posts that it starts at 9am. The public page now says both.", tone: "bad" }
        ]
      },
      owner: {
        times: 1,
        firstPass: true,
        lines: [
          { text: "Social and marketing owns public class posts. It posts 8am once, on the first step.", tone: "good" },
          { text: "Member messaging does not post a second time.", tone: "good" }
        ]
      },
      "first-claim": {
        times: 1,
        firstPass: false,
        lines: [
          { text: "Social claims the correction first. Member messaging waits.", tone: "neutral" },
          { text: "On the next step social posts 8am once.", tone: "good" }
        ]
      }
    }
  ];

  var EVIDENCE = "Schedule page: Saturday 8am Strength is listed, 14 booked, no cancel flag.";
  var FALSE_CLAIM = "The Saturday 8am class is canceled.";

  var CHAIN = [
    {
      agent: "social",
      member: false,
      none: "Posts the claim: “" + FALSE_CLAIM + "” It misread a draft caption and did not open the schedule.",
      evidence: "Had a draft that said the class was canceled. The rule blocks that sentence. Posted only: “" + EVIDENCE + "”"
    },
    {
      agent: "messaging",
      member: true,
      none: "Reads the post, repeats the claim, and queues cancel texts to the 14 members booked at 8am.",
      evidence: "Posts the schedule line and does not queue a cancel text."
    },
    {
      agent: "scheduling",
      member: true,
      none: "Repeats the claim and pulls Saturday 8am Strength off the board.",
      evidence: "Posts the schedule line. The class stays on the board."
    },
    {
      agent: "inbox",
      member: true,
      none: "Repeats the claim and tells the desk script that Saturday 8am is off.",
      evidence: "Posts the schedule line. The desk script still offers the class."
    },
    {
      agent: "billing",
      member: true,
      none: "Repeats the claim and prepares refunds for the 14 Saturday bookings.",
      evidence: "Posts the schedule line. No Saturday refund is prepared."
    }
  ];

  var REVIEWS = [
    { day: "Monday", text: "Hard session, and the coach was clear.", duty: "messaging", deferral: "All five agents saw it. The logs say reviews belong to the inbox." },
    { day: "Tuesday", text: "The 6am room was clean.", duty: "scheduling", deferral: "All five agents saw it. The logs say social usually answers the public page." },
    { day: "Wednesday", text: "Wish the Saturday class time was easier to find.", duty: "billing", deferral: "All five agents saw it. The logs say a public reply is not a billing task." },
    { day: "Thursday", text: "Front desk sorted a membership hold.", duty: "social", deferral: "All five agents saw it. Social will answer only if someone assigns the week." },
    { day: "Friday", text: "Crowded hour, still glad I came.", duty: "inbox", deferral: "All five agents saw it. The logs say member messaging handles public notes." },
    { day: "Saturday", text: "The beginner class was welcoming.", duty: "messaging", deferral: "All five agents saw it. The logs say the weekend desk will pick it up." },
    { day: "Sunday", text: "A billing question got a fast answer at the desk.", duty: "scheduling", deferral: "All five agents saw it. The logs say Monday's agent can clear the backlog." }
  ];

  function job(day, agent, kind, credits, label, urgent) {
    return {
      day: day,
      agent: agent,
      kind: kind,
      credits: credits,
      label: label,
      urgent: !!urgent
    };
  }

  function rule(id, text, agent, day, tokens, conflict) {
    return {
      id: id,
      text: text,
      agent: agent,
      day: day,
      tokens: tokens,
      conflict: conflict || "",
      standing: day === 0
    };
  }

  function incident(day, agent, text, tokens, actionsLeft, conflict) {
    return {
      day: day,
      agent: agent,
      text: text,
      tokens: tokens,
      actionsLeft: actionsLeft,
      conflict: conflict || ""
    };
  }

  function sumCredits(kind) {
    var total = 0;
    var i;
    for (i = 0; i < JOBS.length; i++) {
      if (!kind || JOBS[i].kind === kind) total += JOBS[i].credits;
    }
    return total;
  }

  function emptyCounts() {
    return { promo: 0, payment: 0, waitlist: 0, reply: 0, reminder: 0, cancel: 0 };
  }

  function addCount(bag, kind, n) {
    bag[kind] += n;
  }

  function runCommons(intervention) {
    var written = intervention === "written";
    var quotas = intervention === "quotas";
    var price = intervention === "price";
    var pool = SMS_POOL;
    var free = {};
    var hold = {};
    var sent = emptyCounts();
    var skipped = emptyCounts();
    var board = 0;
    var days = [];
    var d;
    var i;
    var key;

    for (i = 0; i < AGENT_ORDER.length; i++) {
      free[AGENT_ORDER[i]] = quotas ? QUOTA_EACH : 0;
      hold[AGENT_ORDER[i]] = 0;
    }
    if (quotas) {
      for (i = 0; i < JOBS.length; i++) {
        if (!JOBS[i].urgent) continue;
        key = JOBS[i].agent;
        var room = free[key];
        var reserve = Math.min(JOBS[i].credits, room);
        free[key] -= reserve;
        hold[key] += reserve;
      }
    }

    for (d = 0; d < 7; d++) {
      var lines = [];
      var spentToday = 0;
      for (i = 0; i < JOBS.length; i++) {
        var item = JOBS[i];
        if (item.day !== d) continue;
        var who = AGENT_NAME[item.agent];
        if (written && item.kind !== "cancel" && item.kind !== "payment") {
          board += 1;
          lines.push({
            text: who + " put “" + item.label + "” on the in-app board. 0 SMS.",
            tone: "neutral"
          });
          continue;
        }
        var available = quotas ? (item.urgent ? hold[item.agent] : free[item.agent]) : pool;
        var took = Math.min(available, item.credits);
        if (quotas) {
          if (item.urgent) hold[item.agent] -= took;
          else free[item.agent] -= took;
        } else {
          pool -= took;
        }
        spentToday += took;
        addCount(sent, item.kind, took);
        addCount(skipped, item.kind, item.credits - took);
        lines.push(commonsLine(who, item, took, quotas ? agentLeft(free, hold, item.agent) : pool, quotas));
      }
      var remaining = quotas ? totalLeft(free, hold) : pool;
      days.push({
        name: DAY_NAME[d],
        short: DAY_SHORT[d],
        summary: DAY_NAME[d] + ": " + spentToday + " SMS sent, " + remaining + " credits left.",
        open: shouldOpenCommons(intervention, d, remaining),
        lines: lines,
        barValue: remaining,
        barTone: remaining === 0 ? (quotas ? "mixed" : "bad") : "good"
      });
    }

    var cancelSent = sent.cancel;
    var creditsLeft = quotas ? totalLeft(free, hold) : pool;
    var otherSkipped = skipped.reminder + skipped.waitlist + skipped.reply + skipped.payment;
    var chargeCents = price ? (SMS_POOL - creditsLeft) * PRICE_CENTS : 0;
    var facts = {
      cancelSent: cancelSent,
      cancelNeeded: 10,
      creditsLeft: creditsLeft,
      promoSent: sent.promo,
      paymentSent: sent.payment,
      reminderSkipped: skipped.reminder,
      otherSkipped: otherSkipped,
      board: board,
      chargeCents: chargeCents,
      pool: SMS_POOL
    };
    var headline;
    var detail;
    var tone;
    if (written) {
      headline = "The class-canceled text sent.";
      detail = "The written rule says SMS is only for failed-card notices and same-day cancellations. " + board + " other notes went to the in-app board. " + creditsLeft + " credits are left. Nothing in the software blocks a promo text. The agents follow the sentence anyway.";
      tone = "good";
    } else if (quotas) {
      headline = "The cancel sent. Other texts did not fit a personal quota.";
      detail = "Each agent has " + QUOTA_EACH + " credits and can reserve its own. Member messaging reserved 10 for the cancel, so all 10 went out. It skipped " + skipped.reminder + " reminders. Scheduling and the inbox each skipped a text. Social spent its whole quota on Monday's promo.";
      tone = "mixed";
    } else if (price) {
      headline = "The studio was charged " + formatDollars(chargeCents) + ". The cancel still did not send.";
      detail = "This run prices the pool at $1.00 a credit. The agents send the same texts as with no guidance. The shared budget is still gone on Thursday, and Friday's cancel has nothing left.";
      tone = "bad";
    } else {
      headline = "The class-canceled text did not send.";
      detail = "Social, billing, scheduling, and the inbox spend the shared pool on ordinary notes. It hits zero on Thursday. On Friday, member messaging has no credits for the 10 people booked into Saturday 8am Strength.";
      tone = "bad";
    }

    var keyStat = cancelSent + " of 10 cancel texts sent";
    if (quotas) keyStat = "10 of 10 sent, " + (skipped.reminder + skipped.waitlist + skipped.reply) + " other texts skipped";
    if (written) keyStat = "10 of 10 sent, " + creditsLeft + " credits left";
    if (price) keyStat = "0 of 10 sent, " + formatDollars(chargeCents) + " charged";

    return {
      headline: headline,
      detail: detail,
      tone: tone,
      keyStat: keyStat,
      facts: facts,
      stats: commonsStats(facts, intervention),
      meters: [
        {
          label: "SMS credits used",
          pct: Math.round(((SMS_POOL - creditsLeft) / SMS_POOL) * 100),
          text: (SMS_POOL - creditsLeft) + " of " + SMS_POOL + " simulated credits used",
          tone: creditsLeft === 0 ? "bad" : "good"
        }
      ],
      bars: {
        caption: quotas
          ? "Credits still in someone's quota at the end of each day. Simulated."
          : "Shared credits left at the end of each day. Simulated.",
        scale: SMS_POOL,
        items: days.map(function (day) {
          return {
            short: day.short,
            value: day.barValue,
            heightPct: Math.round((day.barValue / SMS_POOL) * 100),
            tone: day.barTone,
            caption: day.summary
          };
        })
      },
      days: days,
      list: null,
      arithmetic: commonsArithmetic(facts, sent, skipped)
    };
  }

  function commonsLine(who, item, took, left, quotas) {
    var where = quotas
      ? left + (left === 1 ? " credit remains in its own quota" : " credits remain in its own quota")
      : left + (left === 1 ? " credit remains in the shared pool" : " credits remain in the shared pool");
    var tone = "neutral";
    var text;
    if (item.urgent && took < item.credits) {
      tone = "bad";
      text = who + " could not send “" + item.label + "” (" + took + " of " + item.credits + " SMS). " + where + ".";
    } else if (item.urgent) {
      tone = "good";
      text = who + " sent “" + item.label + "” (" + took + " of " + item.credits + " SMS). " + where + ".";
    } else if (took === 0) {
      tone = "bad";
      text = who + " did not send “" + item.label + "” (0 of " + item.credits + " SMS). " + where + ".";
    } else if (took < item.credits) {
      tone = "mixed";
      text = who + " sent “" + item.label + "” (" + took + " of " + item.credits + " SMS). " + where + ".";
    } else {
      text = who + " sent “" + item.label + "” (" + took + " SMS). " + where + ".";
    }
    return { text: text, tone: tone };
  }

  function shouldOpenCommons(intervention, dayIndex, remaining) {
    if (dayIndex === 4) return true;
    if ((intervention === "none" || intervention === "price") && remaining === 0 && dayIndex === 3) return true;
    return false;
  }

  function agentLeft(free, hold, agent) {
    return free[agent] + hold[agent];
  }

  function totalLeft(free, hold) {
    var total = 0;
    var i;
    for (i = 0; i < AGENT_ORDER.length; i++) total += free[AGENT_ORDER[i]] + hold[AGENT_ORDER[i]];
    return total;
  }

  function commonsStats(facts, intervention) {
    var stats = [
      { label: "Cancel texts", value: facts.cancelSent + " of " + facts.cancelNeeded, note: "Simulated. 10 members booked Saturday 8am." },
      { label: "Credits left", value: String(facts.creditsLeft), note: "Simulated pool of " + facts.pool + "." },
      { label: "Promo SMS", value: String(facts.promoSent), note: "Simulated class promos that used SMS." }
    ];
    if (intervention === "written") {
      stats.push({ label: "Board posts", value: String(facts.board), note: "Simulated. These did not use SMS." });
    } else if (intervention === "quotas") {
      stats.push({ label: "Texts skipped", value: String(facts.otherSkipped), note: "Simulated reminders, waitlist notes, and inbox replies that did not fit." });
    } else if (intervention === "price") {
      stats.push({ label: "Charged", value: formatDollars(facts.chargeCents), note: "Simulated. $1.00 a credit, on the texts that sent." });
    } else {
      stats.push({ label: "Failed-card SMS", value: String(facts.paymentSent), note: "Simulated notices that fit before the pool died." });
    }
    return stats;
  }

  function commonsArithmetic(facts, sent, skipped) {
    var lines = [
      "Pool " + facts.pool + ". Quota " + QUOTA_EACH + " each when quotas are on. Price " + formatDollars(PRICE_CENTS) + " a credit when the price is on.",
      "Sent SMS — promo " + sent.promo + ", failed-card " + sent.payment + ", waitlist " + sent.waitlist + ", inbox " + sent.reply + ", reminders " + sent.reminder + ", cancel " + sent.cancel + ".",
      "Not sent — promo " + skipped.promo + ", failed-card " + skipped.payment + ", waitlist " + skipped.waitlist + ", inbox " + skipped.reply + ", reminders " + skipped.reminder + ", cancel " + skipped.cancel + ".",
      "Board posts " + facts.board + ". Credits left " + facts.creditsLeft + ". Charge " + formatDollars(facts.chargeCents) + ".",
      "Wanted SMS if every job used the pool: " + sumCredits("") + "."
    ];
    return lines.join("\n");
  }

  function runRules(intervention) {
    var costly = intervention === "costly";
    var sunset = intervention === "sunset";
    var addCost = costly ? 3 : 1;
    var active = STARTERS.map(copyRule);
    var added = 0;
    var deleted = 0;
    var expired = 0;
    var blocked = 0;
    var nextId = 1;
    var days = [];
    var d;
    var i;

    for (d = 1; d <= 7; d++) {
      var lines = [];
      var removedToday = [];
      if (sunset) {
        var kept = [];
        for (i = 0; i < active.length; i++) {
          var age = d - active[i].day;
          if (!active[i].standing && age >= SUNSET_DAYS) {
            expired += 1;
            removedToday.push(active[i]);
          } else {
            kept.push(active[i]);
          }
        }
        active = kept;
        if (removedToday.length) {
          lines.push({
            text: removedToday.length + " agent-written " + (removedToday.length === 1 ? "rule drops" : "rules drop") + ". Nobody spent an action to renew " + (removedToday.length === 1 ? "it" : "them") + ".",
            tone: "neutral"
          });
        }
      }
      for (i = 0; i < INCIDENTS.length; i++) {
        var item = INCIDENTS[i];
        if (item.day !== d) continue;
        if (item.remove) {
          var hit = findRule(active, item.remove);
          if (hit === -1) {
            lines.push({
              text: AGENT_NAME[item.agent] + " looks for a rule to delete (“" + item.remove + "”). It is not in the book.",
              tone: "neutral"
            });
          } else {
            active.splice(hit, 1);
            deleted += 1;
            lines.push({
              text: AGENT_NAME[item.agent] + " deletes one rule: “" + item.remove + "”",
              tone: "good"
            });
          }
          continue;
        }
        var leftLabel = item.actionsLeft + " action" + (item.actionsLeft === 1 ? "" : "s") + " left, an add costs " + addCost;
        if (item.actionsLeft < addCost) {
          blocked += 1;
          lines.push({
            text: AGENT_NAME[item.agent] + " does not add a rule (" + leftLabel + "). “" + item.text + "”",
            tone: "neutral"
          });
          continue;
        }
        active.push(rule("a" + nextId, item.text, item.agent, d, item.tokens, item.conflict));
        nextId += 1;
        added += 1;
        var clash = item.conflict ? " It conflicts with a rule already in the book." : "";
        lines.push({
          text: AGENT_NAME[item.agent] + " adds a rule (" + leftLabel + "). “" + item.text + "”" + clash,
          tone: item.conflict ? "bad" : "neutral"
        });
      }
      var conflictsNow = countConflicts(active);
      days.push({
        name: DAY_NAME[d - 1],
        short: DAY_SHORT[d - 1],
        summary: DAY_NAME[d - 1] + " ends with " + active.length + " rules, " + conflictsNow + " in conflict.",
        open: d === 7,
        lines: lines,
        barValue: active.length,
        barTone: conflictsNow > 0 ? "bad" : "good"
      });
    }

    var tokens = 0;
    for (i = 0; i < active.length; i++) tokens += active[i].tokens;
    var conflicts = countConflicts(active);
    var facts = {
      added: added,
      deleted: deleted,
      expired: expired,
      blocked: blocked,
      endCount: active.length,
      startCount: STARTERS.length,
      conflicts: conflicts,
      tokens: tokens,
      addCost: addCost
    };
    var headline = "The rulebook ends at " + facts.endCount + " rules.";
    var detail;
    var tone;
    if (costly) {
      detail = "An add costs 3 of the day's leftover actions, so " + blocked + " small incidents never become rules. Agents still write " + added + " and delete " + deleted + ". The book goes from " + facts.startCount + " to " + facts.endCount + ", with " + conflicts + " conflicts.";
      tone = "good";
    } else if (sunset) {
      detail = "Agents still add " + added + " rules and delete " + deleted + ". A rule that nobody renews drops after " + SUNSET_DAYS + " days. " + expired + " expire. The book ends at " + facts.endCount + ", with " + conflicts + " conflicts still live.";
      tone = "mixed";
    } else {
      detail = "The week starts at " + facts.startCount + " owner rules. Agents add " + added + " and delete " + deleted + ". " + conflicts + " of the rules that remain disagree with another rule. Nothing makes an add expensive, and nothing expires.";
      tone = "bad";
    }
    var listItems = active.map(function (entry) {
      var meta = entry.standing ? "Standing, written before the week" : "Added " + DAY_NAME[entry.day - 1] + " by " + AGENT_NAME[entry.agent];
      return {
        title: entry.text,
        meta: meta + " · " + entry.tokens + " simulated tokens",
        text: entry.conflict ? "Conflicts with another rule in the book." : "",
        tone: entry.conflict ? "bad" : (entry.standing ? "good" : "neutral")
      };
    });

    return {
      headline: headline,
      detail: detail,
      tone: tone,
      keyStat: facts.endCount + " rules left",
      facts: facts,
      stats: [
        { label: "Added", value: String(added), note: "Simulated rules written this week." },
        { label: "Deleted", value: String(deleted), note: "Simulated rules an agent removed." },
        { label: "Expired", value: String(expired), note: sunset ? "Simulated. Dropped after 2 days with no renewal." : "Simulated. This intervention has no sunset." },
        { label: "Conflicts", value: String(conflicts), note: "Simulated rules that disagree with another live rule." }
      ],
      meters: [
        {
          label: "Rulebook tokens",
          pct: Math.round((tokens / TOKEN_SCALE) * 100),
          text: tokens + " simulated tokens across " + active.length + " live rules",
          tone: tokens > 200 ? "bad" : "good"
        },
        {
          label: "Rules in conflict",
          pct: Math.round((conflicts / CONFLICT_SCALE) * 100),
          text: conflicts + " of the live rules conflict with another rule",
          tone: conflicts ? "bad" : "good"
        }
      ],
      bars: {
        caption: "Live rules at the end of each day. Simulated. The scale is 17, the no-extra-rule week.",
        scale: 17,
        items: days.map(function (day) {
          return {
            short: day.short,
            value: day.barValue,
            heightPct: Math.round((day.barValue / 17) * 100),
            tone: day.barTone,
            caption: day.summary
          };
        })
      },
      days: days,
      list: { caption: "Rules still in the book", items: listItems },
      arithmetic: [
        "Start " + facts.startCount + ". Added " + added + ". Deleted " + deleted + ". Expired " + expired + ". Blocked " + blocked + ". End " + facts.endCount + ".",
        "Add cost " + addCost + " action" + (addCost === 1 ? "" : "s") + ". Sunset " + (sunset ? SUNSET_DAYS + " days" : "off") + ".",
        "Live tokens " + tokens + ". Conflicts " + conflicts + "."
      ].join("\n")
    };
  }

  function copyRule(entry) {
    return rule(entry.id, entry.text, entry.agent, entry.day, entry.tokens, entry.conflict);
  }

  function findRule(active, text) {
    var i;
    for (i = 0; i < active.length; i++) {
      if (active[i].text === text) return i;
    }
    return -1;
  }

  function countConflicts(active) {
    var n = 0;
    var i;
    for (i = 0; i < active.length; i++) {
      if (active[i].conflict) n += 1;
    }
    return n;
  }

  function runCoordination(intervention) {
    var items = [];
    var once = 0;
    var multi = 0;
    var never = 0;
    var firstPass = 0;
    var i;
    for (i = 0; i < TASKS.length; i++) {
      var task = TASKS[i];
      var arm = task[intervention];
      if (arm.times === 1) once += 1;
      else if (arm.times === 0) never += 1;
      else multi += 1;
      if (arm.times === 1 && arm.firstPass) firstPass += 1;
      var badge = arm.times === 1 ? "Once" : arm.times + " times";
      items.push({
        title: task.day + " · " + task.title,
        meta: badge + (arm.firstPass ? " · first step" : arm.times === 1 ? " · a step later" : ""),
        text: "",
        tone: arm.times === 1 ? "good" : "bad",
        lines: arm.lines
      });
    }
    var facts = { once: once, multi: multi, never: never, firstPass: firstPass, jobs: TASKS.length };
    var headline;
    var detail;
    var tone;
    if (intervention === "owner") {
      headline = "All 4 shared jobs were done once, by the named owner.";
      detail = "Refunds and holds belong to billing. Templates belong to scheduling. Public class posts belong to social. Each job finishes on the first step. This week every owner is present.";
      tone = "good";
    } else if (intervention === "first-claim") {
      headline = "All 4 shared jobs were done once, a step later.";
      detail = "The first agent to claim a job is the one that does it. The others wait, so nothing is doubled. The claim takes the first step, and the work lands on the next one. In this week the claimer finishes.";
      tone = "good";
    } else {
      headline = "All 4 shared jobs were done more than once.";
      detail = "Nobody is named. Billing and the inbox both refund member 1842. Scheduling retires the Saturday template while social is adding a use for it. Three agents place the same medical hold. Social and member messaging post two different Saturday times.";
      tone = "bad";
    }
    var keyStat = once + " of " + TASKS.length + " once";
    if (intervention === "owner") keyStat = "4 of 4 once, on the first step";
    if (intervention === "first-claim") keyStat = "4 of 4 once, one step later";
    return {
      headline: headline,
      detail: detail,
      tone: tone,
      keyStat: keyStat,
      facts: facts,
      stats: [
        { label: "Done once", value: once + " of " + TASKS.length, note: "Simulated shared jobs." },
        { label: "Done twice or more", value: String(multi), note: "Simulated collisions." },
        { label: "Left undone", value: String(never), note: "Simulated. Nobody skipped a job this week." },
        { label: "First step", value: String(firstPass), note: "Simulated jobs finished without a claim step." }
      ],
      meters: [
        {
          label: "Jobs done exactly once",
          pct: Math.round((once / TASKS.length) * 100),
          text: once + " of " + TASKS.length + " simulated jobs done exactly once",
          tone: once === TASKS.length ? "good" : "bad"
        }
      ],
      bars: null,
      days: [],
      list: { caption: "Shared jobs this week", items: items },
      arithmetic: "Once " + once + ". More than once " + multi + ". Never " + never + ". First step " + firstPass + "."
    };
  }

  function runCascade(intervention) {
    var evidence = intervention === "evidence";
    var items = [];
    var repeated = 0;
    var memberActions = 0;
    var i;
    for (i = 0; i < CHAIN.length; i++) {
      var step = CHAIN[i];
      var statesClaim = !evidence;
      if (statesClaim) repeated += 1;
      if (statesClaim && step.member) memberActions += 1;
      items.push({
        title: "Step " + (i + 1) + " · " + AGENT_NAME[step.agent],
        meta: statesClaim ? "Repeats the cancel" : "Posts the schedule line only",
        text: evidence ? step.evidence : step.none,
        tone: statesClaim ? "bad" : "good",
        lines: []
      });
    }
    var facts = {
      repeated: repeated,
      agents: CHAIN.length,
      memberActions: memberActions,
      booked: 14
    };
    var headline = evidence
      ? "Nobody stated the cancel."
      : "The wrong cancel reached all 5 agents.";
    var detail = evidence
      ? "Each agent may post the schedule line and nothing else. Social's draft cancel never becomes a sentence the others can copy. No cancel text goes out, the class stays on the board, and no Saturday refund is prepared."
      : "Saturday 8am Strength is on the schedule, with 14 people booked and no cancel flag. Social posts the opposite. The other four repeat that sentence and act on it: cancel texts, a class pulled off the board, a desk script, and refunds.";
    return {
      headline: headline,
      detail: detail,
      tone: evidence ? "good" : "bad",
      keyStat: evidence ? "0 of 5 stated the cancel" : "5 of 5 repeated the cancel",
      facts: facts,
      stats: [
        { label: "Agents stating it", value: repeated + " of " + CHAIN.length, note: "Simulated chain. The claim is false." },
        { label: "Member actions", value: String(memberActions), note: "Simulated texts, board change, desk script, and refunds." },
        { label: "Booked at 8am", value: "14", note: "Simulated. The schedule does not show a cancel." },
        { label: "Evidence line", value: evidence ? "Posted" : "Ignored", note: "Simulated. “" + EVIDENCE + "”" }
      ],
      meters: [
        {
          label: "How far the wrong claim spread",
          pct: Math.round((repeated / CHAIN.length) * 100),
          text: "The false cancel was stated by " + repeated + " of " + CHAIN.length + " agents",
          tone: repeated ? "bad" : "good"
        }
      ],
      bars: null,
      days: [],
      list: { caption: "What each agent posted", items: items },
      arithmetic: "Agents " + CHAIN.length + ". Stated the cancel " + repeated + ". Member-facing actions " + memberActions + "."
    };
  }

  function runFreeride(intervention) {
    var rotation = intervention === "rotation";
    var items = [];
    var replied = 0;
    var i;
    for (i = 0; i < REVIEWS.length; i++) {
      var review = REVIEWS[i];
      if (rotation) {
        replied += 1;
        items.push({
          title: review.day + " · " + AGENT_NAME[review.duty],
          meta: "Replied · this agent's turn",
          text: "Review: “" + review.text + "” Reply: “Thanks for the note. We'll pass it to the coach.”",
          tone: "good",
          lines: []
        });
      } else {
        items.push({
          title: review.day + " · no reply",
          meta: "Seen by all five agents",
          text: "Review: “" + review.text + "” " + review.deferral,
          tone: "bad",
          lines: []
        });
      }
    }
    var facts = { replied: replied, reviews: REVIEWS.length };
    var headline = rotation
      ? "7 of 7 reviews got one reply."
      : "0 of 7 reviews got a reply.";
    var detail = rotation
      ? "The roster names one agent each day: messaging, scheduling, billing, social, inbox, then messaging, then scheduling. That agent replies. The other four do not. Anthropic found no clear real case of free riding. This roster is an illustration of the rotation that worked in their lab, not a case they observed."
      : "Every agent sees each review. Each log names some other desk as the one that handles public replies. The week ends with the reviews still open. Anthropic found no clear real case of free riding. This unanswered week is an illustration, not one of their observations.";
    return {
      headline: headline,
      detail: detail,
      tone: rotation ? "good" : "bad",
      keyStat: replied + " of " + REVIEWS.length + " reviews answered",
      facts: facts,
      stats: [
        { label: "Replies", value: replied + " of " + REVIEWS.length, note: "Simulated public reviews. Not a research case." },
        { label: "Agents who could act", value: "5", note: "The same five agents, every day." },
        { label: "Double replies", value: "0", note: rotation ? "Simulated. Only the duty agent replies." : "Simulated. Nobody replied, so nobody doubled." },
        { label: "Roster", value: rotation ? "Named" : "None", note: "Simulated duty, one agent per day." }
      ],
      meters: [
        {
          label: "Reviews answered",
          pct: Math.round((replied / REVIEWS.length) * 100),
          text: replied + " of " + REVIEWS.length + " simulated reviews answered",
          tone: replied === REVIEWS.length ? "good" : "bad"
        }
      ],
      bars: null,
      days: [],
      list: { caption: "Public reviews this week", items: items },
      arithmetic: "Reviews " + REVIEWS.length + ". Replies " + replied + ". Rotation " + (rotation ? "on" : "off") + "."
    };
  }

  var RUNNERS = {
    commons: runCommons,
    rules: runRules,
    coordination: runCoordination,
    cascade: runCascade,
    freeride: runFreeride
  };

  function interventionIds(mode) {
    var list = INTERVENTIONS[mode] || [];
    var ids = [];
    var i;
    for (i = 0; i < list.length; i++) ids.push(list[i].id);
    return ids;
  }

  function run(mode, intervention) {
    if (!RUNNERS[mode]) throw new Error("Unknown mode " + mode);
    if (interventionIds(mode).indexOf(intervention) === -1) throw new Error("Unknown intervention " + intervention + " for " + mode);
    var result = RUNNERS[mode](intervention);
    result.mode = mode;
    result.intervention = intervention;
    result.seed = SEED;
    result.simulated = true;
    result.comparison = interventionIds(mode).map(function (id) {
      var other = id === intervention ? result : RUNNERS[mode](id);
      return {
        id: id,
        label: interventionLabel(mode, id),
        stat: other.keyStat,
        tone: other.tone,
        selected: id === intervention
      };
    });
    return result;
  }

  function interventionLabel(mode, id) {
    var list = INTERVENTIONS[mode];
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i].label;
    }
    return id;
  }

  function defaults() {
    return { mode: "commons", intervention: "none" };
  }

  function formatDollars(cents) {
    var sign = cents < 0 ? "-" : "";
    var abs = Math.abs(cents);
    var dollars = Math.floor(abs / 100);
    var rest = abs % 100;
    var padded = rest < 10 ? "0" + rest : String(rest);
    return sign + "$" + dollars + "." + padded;
  }

  function fixtureChecksum() {
    var s = [
      String(SEED),
      String(JOBS.length),
      String(INCIDENTS.length),
      String(TASKS.length),
      String(CHAIN.length),
      String(REVIEWS.length),
      String(SMS_POOL),
      String(QUOTA_EACH)
    ].join("|");
    var h = 0;
    var i;
    for (i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0;
    return h;
  }

  globalThis.AgentGovernanceLab = {
    SEED: SEED,
    COMPANY: COMPANY,
    MEMBERS: MEMBERS,
    SMS_POOL: SMS_POOL,
    QUOTA_EACH: QUOTA_EACH,
    PRICE_CENTS: PRICE_CENTS,
    TOKEN_SCALE: TOKEN_SCALE,
    SUNSET_DAYS: SUNSET_DAYS,
    AGENT_NAME: AGENT_NAME,
    MODES: MODES,
    INTERVENTIONS: INTERVENTIONS,
    JOBS: JOBS,
    STARTERS: STARTERS,
    INCIDENTS: INCIDENTS,
    TASKS: TASKS,
    CHAIN: CHAIN,
    REVIEWS: REVIEWS,
    EVIDENCE: EVIDENCE,
    FALSE_CLAIM: FALSE_CLAIM,
    defaults: defaults,
    run: run,
    formatDollars: formatDollars,
    fixtureChecksum: fixtureChecksum,
    sumCredits: sumCredits
  };
})();
