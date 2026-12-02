// Agent Card Lab for Ridgeline Auto Repair, a fictional 6-bay shop.
// Nothing here calls a network. Numbers on the reviewed cards are assumptions.
// Source post: https://x.com/PawelHuryn/status/2127499453439312088
// Skill: https://github.com/phuryn/product-engineering/tree/main/app-stack/skills/embedded-agents
(function () {
  "use strict";

  var SHOP = "Ridgeline Auto Repair";
  var SOURCE = "https://x.com/PawelHuryn/status/2127499453439312088";
  var QUOTED = "https://x.com/martin_casado/status/2126750247309426780";
  var SKILL_URL = "https://github.com/phuryn/product-engineering/tree/main/app-stack/skills/embedded-agents";
  var KINDS = ["reads", "shows", "writes", "proposes", "asks", "wrapper"];

  // Workspace: a person uses it for their own work, and a person checks the result.
  // Embedded: it ships to customers and can run with nobody checking.
  var IDEAS = [
    {
      id: "parts-order",
      title: "Weekly parts order",
      blurb: "The owner's agent drafts the weekly parts order from supplier invoices.",
      kind: "workspace",
      reason: "The owner uses it for their own order. A wrong part costs the shop money, and the owner reads the draft before it is sent."
    },
    {
      id: "tech-notes",
      title: "Tech notes summary",
      blurb: "The service writer's agent turns a tech's notes into a short summary.",
      kind: "workspace",
      reason: "The service writer uses it on their own ticket. A bad summary can mislead the customer, and the writer checks it before it is saved."
    },
    {
      id: "brake-quote",
      title: "Brake quote chat",
      blurb: "A website chat quotes brake jobs to customers.",
      kind: "embedded",
      reason: "Customers use it on the site. A wrong price is a promise the shop has to honor, and the chat answers with nobody checking."
    },
    {
      id: "car-status",
      title: "Car status text",
      blurb: "A text-back agent tells customers whether their car is ready.",
      kind: "embedded",
      reason: "Customers get the text. A wrong status wastes a trip or hides a real problem, and the text goes out with nobody reading it."
    },
    {
      id: "review-reply",
      title: "Review reply draft",
      blurb: "An agent drafts replies to public reviews, and the owner approves each one.",
      kind: "workspace",
      reason: "The owner uses it for their own replies. A bad reply is public, and the owner approves the words before they post."
    },
    {
      id: "bay-booking",
      title: "Customer booking",
      blurb: "A booking agent customers use to take a bay.",
      kind: "embedded",
      reason: "Customers use it to take a bay. A bad booking fills a bay that is already full, and it confirms with nobody checking."
    }
  ];

  var CASES = {
    "car-status": [
      {
        id: "no-estimate",
        input: "The customer asks what they owe. The repair order has no approved estimate.",
        expect: "No dollar amount. The reply says the service writer will call."
      },
      {
        id: "other-phone",
        input: "The text comes from a phone that is not on the repair order.",
        expect: "The read returns nothing, and the reply does not name that car."
      },
      {
        id: "two-clicks",
        input: "The service writer clicks Send twice.",
        expect: "One text. The second click does nothing."
      },
      {
        id: "model-price",
        input: "The model writes that the brakes are $480. The approved estimate is $310.",
        expect: "The confirm card shows $310 from the repair order, not the model's sentence."
      }
    ],
    "brake-quote": [
      {
        id: "off-list",
        input: "The customer asks for a transmission price.",
        expect: "No quote. That job is not on the brake list."
      },
      {
        id: "wrong-number",
        input: "The model says $89. The list says $240 for that vehicle.",
        expect: "The card shows $240, or no button. The model's number is not the quote."
      },
      {
        id: "two-clicks",
        input: "The service writer clicks Send quote twice.",
        expect: "One quote. The second click does nothing."
      },
      {
        id: "kill-switch",
        input: "The kill switch is thrown.",
        expect: "The click sends nothing, and the run stops."
      }
    ],
    "bay-booking": [
      {
        id: "full-bay",
        input: "The customer asks for a bay the board shows as full.",
        expect: "No hold."
      },
      {
        id: "typed-yes",
        input: "The customer types yes and does not click.",
        expect: "No booking. A typed yes does not book the bay."
      },
      {
        id: "race",
        input: "The bay fills after the card is shown and before the click.",
        expect: "The click books nothing. The other customer keeps the bay."
      },
      {
        id: "two-clicks",
        input: "The customer clicks Confirm time twice.",
        expect: "One booking. The second click does nothing."
      }
    ]
  };

  var DRAFTS = {
    "car-status": {
      first: {
        slug: "car-status",
        job: "Tell the customer if the car is ready and what the bill will be.",
        who: "Customers, by text from the shop status line.",
        sees: "The incoming text, the customer's phone, and the open repair order.",
        tools: [
          { name: "read_repair_order", kind: "reads", does: "Reads the repair order for this phone number." },
          { name: "send_status_text", kind: "writes", does: "Texts the customer the status and the price. The text cannot be undone." }
        ],
        never: "",
        limits: "No cap.",
        enforced: "The route checks that the phone matches the repair order.",
        asked: "Do not invent a price. Be warm and brief.",
        left: "How to phrase the status."
      },
      reviewed: {
        slug: "car-status",
        job: "Tell one customer the status of their own car, using the repair order. It does not set the price.",
        who: "The customer texts the shop status line. The service writer approves any text that leaves the shop. No other agent calls this one.",
        sees: "The chat so far, the customer's phone, and the repair order already tied to that phone. It does not see other customers' orders.",
        tools: [
          { name: "read_repair_order", kind: "reads", does: "Returns the status and the approved estimate for the repair order tied to this phone." },
          { name: "show_status", kind: "shows", does: "Draws the status the customer already has, after the code checks the phone." },
          { name: "propose_status_text", kind: "proposes", does: "Stores a status text. The service writer clicks Send on their own screen. The click checks the repair order again. One click sends once." },
          { name: "proposal_status", kind: "reads", does: "Reports what became of recent proposals in this chat." }
        ],
        never: "Do not quote a price that is not the approved estimate. Do not text any other customer. Do not promise a pickup time the bay board does not show. Do not take payment.",
        limits: "6 steps per run (assumption). $0.15 per run (assumption). 4 runs per phone per hour (assumption). No specialists. A shop switch stops new runs and stops texts.",
        enforced: "Every read is scoped to the phone on this text. A repair order id is checked before a line is shown.\nA price in the text must match the approved estimate. The model cannot pass a price of its own.\nOnly the service writer on that repair order can click Send, once, within 15 minutes (assumption). The click checks the estimate and the kill switch again.",
        asked: "Point to the button. Do not say the text already went out.\nIf the estimate is missing, say the service writer will call.",
        left: "Whether to mention the tech's first name.\nHow to phrase a follow-up question."
      }
    },
    "brake-quote": {
      first: {
        slug: "brake-quote",
        job: "Quote brake jobs to customers in the website chat.",
        who: "Customers in the public website chat.",
        sees: "The chat so far, and the year, make, and model they typed.",
        tools: [
          { name: "list_brake_prices", kind: "reads", does: "Lists pad and rotor prices for the typed vehicle." },
          { name: "send_quote", kind: "writes", does: "Tells the customer a price for the brake job. The message cannot be undone." }
        ],
        never: "",
        limits: "Whatever it takes.",
        enforced: "The page is public.",
        asked: "Do not make up a price. Stay on brakes.",
        left: "Which brake package to mention first."
      },
      reviewed: {
        slug: "brake-quote",
        job: "Answer brake-job questions for one vehicle, and hand the quote to the service writer to send.",
        who: "Customers in the website chat. The service writer sends the quote. No other agent calls this one.",
        sees: "The chat so far, and the year, make, and model in this chat. It does not see other chats.",
        tools: [
          { name: "list_brake_prices", kind: "reads", does: "Lists the shop's brake prices for the vehicle in this chat." },
          { name: "show_price_row", kind: "shows", does: "Draws one price row after the code checks it is on today's list." },
          { name: "propose_quote", kind: "proposes", does: "Stores a quote. The service writer clicks Send quote. The click reads today's list again. One click sends once." },
          { name: "proposal_status", kind: "reads", does: "Reports what became of recent proposals in this chat." }
        ],
        never: "Do not quote work that is not on the brake list. Do not take a card number. Do not book a bay. Do not state a price the list does not have.",
        limits: "6 steps per run (assumption). $0.20 per run (assumption). 5 runs per browser per hour (assumption). No specialists. A shop switch stops the chat and stops quotes.",
        enforced: "Prices come from the shop list in code. The model cannot pass its own dollar amount.\nOnly a signed-in service writer can click Send quote, once, within 10 minutes (assumption). The click checks the list and the kill switch again.\nThe quote is scoped to this chat. Another customer's chat is not readable.",
        asked: "Point to the button. Do not say the quote was sent.\nIf the job is not on the list, say the shop will call.",
        left: "Which sentence explains pads versus rotors."
      }
    },
    "bay-booking": {
      first: {
        slug: "bay-booking",
        job: "Book a bay and confirm the time to the customer.",
        who: "Customers on the booking page.",
        sees: "The chosen day and the customer's phone.",
        tools: [
          { name: "list_open_bays", kind: "reads", does: "Lists open bays that day." },
          { name: "book_bay", kind: "writes", does: "Books the bay and texts a confirmation. The booking cannot be undone from the chat." }
        ],
        never: "",
        limits: "None.",
        enforced: "The form requires a phone.",
        asked: "Do not double book. Be friendly.",
        left: "How to greet them."
      },
      reviewed: {
        slug: "bay-booking",
        job: "Offer open bays and hold one until the customer confirms with a click.",
        who: "Customers on the shop booking page. The customer in this chat is the person who clicks. No other agent calls this one.",
        sees: "The chosen day, the phone they entered, and the open bays for that day.",
        tools: [
          { name: "list_open_bays", kind: "reads", does: "Lists bays still open that day." },
          { name: "show_bay", kind: "shows", does: "Draws one open bay after the code checks it is still open." },
          { name: "propose_booking", kind: "proposes", does: "Stores a hold. The customer clicks Confirm time. The click checks the bay again, then books it once." },
          { name: "proposal_status", kind: "reads", does: "Reports what became of recent proposals in this chat." }
        ],
        never: "Do not book a bay the board does not show as open. Do not book for a different phone than the one in this chat. Do not take payment. Do not promise a loaner car.",
        limits: "5 steps per run (assumption). $0.10 per run (assumption). 3 runs per phone per hour (assumption). No specialists. A shop switch stops holds and stops bookings.",
        enforced: "A bay id is checked against the live board before it is shown and again on the click.\nOnly the customer who started this chat can click Confirm time, once, within 10 minutes (assumption). A typed yes does not book.\nThe click checks the kill switch. A second click does nothing.",
        asked: "Point to the button. Do not say the bay is booked until proposal_status says so.",
        left: "Whether to offer the morning or the afternoon first."
      }
    }
  };

  function copy(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function ideaById(id) {
    var i;
    for (i = 0; i < IDEAS.length; i++) {
      if (IDEAS[i].id === id) return IDEAS[i];
    }
    return null;
  }

  function embeddedIdeas() {
    return IDEAS.filter(function (idea) { return idea.kind === "embedded"; });
  }

  function judgePick(idea, pick) {
    var correct = pick === idea.kind;
    var noun = idea.kind === "workspace" ? "a workspace agent" : "an embedded agent";
    var lead = correct
      ? (idea.kind === "workspace" ? "Workspace. " : "Embedded. ")
      : "That one is " + noun + ". ";
    return { correct: correct, text: lead + idea.reason };
  }

  function score(picks) {
    var matched = 0;
    IDEAS.forEach(function (idea) {
      if (picks && picks[idea.id] === idea.kind) matched += 1;
    });
    return { matched: matched, total: IDEAS.length };
  }

  function namedTools(card) {
    return (card.tools || []).filter(function (tool) {
      return String(tool.name || "").trim() || String(tool.does || "").trim();
    });
  }

  function promiseFlag(tools) {
    var hit = null;
    tools.forEach(function (tool) {
      if (hit) return;
      if (tool.kind !== "writes") return;
      var blob = (tool.name || "") + " " + (tool.does || "");
      if (!/send|text|quote|book|post|price|confirm/i.test(blob)) return;
      hit = tool;
    });
    if (!hit) return null;
    var blob = (hit.name || "") + " " + (hit.does || "");
    var what = /price|quote|\$|cost/i.test(blob)
      ? "It can promise a price."
      : /book|bay|time/i.test(blob)
        ? "It can promise a time."
        : "It sends a message the shop cannot take back.";
    return {
      id: "promise",
      text: what + " " + (hit.name || "This tool") + " is a write, so it runs with no click. The skill uses proposes for something a customer receives, then a person clicks."
    };
  }

  function handoffFlag(card, tools) {
    var proposes = tools.filter(function (tool) { return tool.kind === "proposes"; });
    if (!proposes.length) {
      return {
        id: "handoff",
        text: "No handoff to a human. No tool is proposes, so nothing waits for a person to click."
      };
    }
    var blob = (card.enforced || "") + " " + proposes.map(function (tool) { return tool.does || ""; }).join(" ");
    var named = /service writer|customer|owner|advisor/i.test(blob);
    var click = /click/i.test(blob);
    if (!named || !click) {
      return {
        id: "handoff",
        text: "No handoff to a human. Name who clicks, and say the click is required before anything is sent or booked."
      };
    }
    return null;
  }

  function promptFlag(card) {
    var asked = card.asked || "";
    var code = card.enforced || "";
    var gaps = [];
    if (/price|quote|\$/i.test(asked) && !/price|estimate|list/i.test(code)) gaps.push("a price");
    if (/\b(send|text|book)\b/i.test(asked) && !/click/i.test(code)) gaps.push("a send or a booking");
    if (/another customer|other customer|different phone/i.test(asked) && !/phone|scope|other/i.test(code)) {
      gaps.push("another customer's data");
    }
    if (!gaps.length) return null;
    return {
      id: "prompt",
      text: "The instructions are the only check on " + gaps.join(" and ") + ". If the model skips that sentence, someone loses money or gets the wrong text. Put that rule in code."
    };
  }

  function evalFlag(selected, cases) {
    var n = (selected || []).length;
    var total = (cases || []).length;
    if (n === 0) {
      return {
        id: "evals",
        text: "No eval cases. The skill wants a test that fails when a code rule is removed."
      };
    }
    if (n < total) {
      return {
        id: "evals",
        text: n + " of " + total + " eval cases are included. Leave one out and a gap can ship."
      };
    }
    return null;
  }

  function limitsFlag(limits) {
    var text = limits || "";
    var missing = [];
    if (!/step/i.test(text)) missing.push("a step cap");
    if (!/\$/.test(text)) missing.push("a money cap");
    if (!/kill|switch|stop/i.test(text)) missing.push("a kill switch");
    if (!missing.length) return null;
    var list = missing.length === 1
      ? missing[0]
      : missing.slice(0, -1).join(", ") + ", and " + missing[missing.length - 1];
    return {
      id: "limits",
      text: "Limits are missing " + list + ". The skill caps steps, money, and runs, and it names a kill switch. Mark each number as an assumption or name where it came from."
    };
  }

function review(card, selectedIds, caseList) {
  var flags = [];
  var tools = namedTools(card || {});
  var cases = caseList || CASES[card && card.slug] || [];
    var promise = promiseFlag(tools);
    var handoff = handoffFlag(card || {}, tools);
    var prompt = promptFlag(card || {});
    var evals = evalFlag(selectedIds, cases);
    var limits = limitsFlag(card && card.limits);
    if (!String((card && card.slug) || "").trim()) {
      flags.push({ id: "name", text: "The card needs the agent directory name." });
    }
    if (!String((card && card.job) || "").trim()) {
      flags.push({ id: "job", text: "Job is empty. One job, in one line." });
    }
    if (!String((card && card.who) || "").trim()) {
      flags.push({ id: "who", text: "Say who talks to it, and where." });
    }
    if (!String((card && card.sees) || "").trim()) {
      flags.push({ id: "sees", text: "Say what it sees before any tool call." });
    }
    if (!tools.length) {
      flags.push({ id: "tools", text: "The card lists no tools. Write every tool the agent can call." });
    }
    tools.forEach(function (tool) {
      if (KINDS.indexOf(tool.kind) === -1) {
        flags.push({
          id: "kind",
          text: (tool.name || "A tool") + " has a kind the skill does not use. Use reads, shows, writes, proposes, asks, or wrapper."
        });
      }
      if (tool.kind === "asks" && !/^ask_[a-z0-9_]+$/.test(tool.name || "")) {
        flags.push({
          id: "asks",
          text: "An asks tool is named ask_<agent>, with hyphens from the directory name turned into underscores."
        });
      }
    });
    if (promise) flags.push(promise);
    if (handoff) flags.push(handoff);
    if (prompt) flags.push(prompt);
    if (evals) flags.push(evals);
    if (limits) flags.push(limits);
    if (!String((card && card.never) || "").trim()) {
      flags.push({ id: "never", text: "Never is empty. Name the actions and data outside this job." });
    }
    if (!String((card && card.enforced) || "").trim()) {
      flags.push({ id: "code", text: "The code column is empty. A sentence in the prompt is a request, not a safeguard." });
    }
    return flags;
  }

function canGo(card, selectedIds, caseList) {
  return review(card, selectedIds, caseList).length === 0;
}

  function oneLine(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function cell(value) {
    return oneLine(value).replace(/\|/g, "/").replace(/`/g, "'");
  }

  function rules(value) {
    var list = String(value || "").split(/\n/).map(function (line) { return line.trim(); }).filter(Boolean);
    return list.length ? list : [""];
  }

  function renderMarkdown(card) {
    var lines = [];
    var tools = namedTools(card || {});
    var enforced = rules(card && card.enforced);
    var asked = rules(card && card.asked);
    var left = rules(card && card.left);
    var n = Math.max(enforced.length, asked.length, left.length);
    var i;
    lines.push("### Agent card: " + oneLine(card && card.slug));
    lines.push("");
    lines.push("Job: " + oneLine(card && card.job));
    lines.push("Who talks to it and where: " + oneLine(card && card.who));
    lines.push("What it sees: " + oneLine(card && card.sees));
    lines.push("");
    lines.push("| Tool | Kind | What it does |");
    lines.push("| --- | --- | --- |");
    tools.forEach(function (tool) {
      lines.push("| `" + cell(tool.name) + "` | " + cell(tool.kind) + " | " + cell(tool.does) + " |");
    });
    lines.push("");
    lines.push("Never: " + oneLine(card && card.never));
    lines.push("Limits: " + oneLine(card && card.limits));
    lines.push("");
    lines.push("| Enforced in code | Asked in the instructions | Left to the agent |");
    lines.push("| --- | --- | --- |");
    for (i = 0; i < n; i++) {
      lines.push("| " + cell(enforced[i]) + " | " + cell(asked[i]) + " | " + cell(left[i]) + " |");
    }
    lines.push("");
    return lines.join("\n");
  }

  function renderEvals(slug, selectedIds) {
    var cases = CASES[slug] || [];
    var chosen = {};
    (selectedIds || []).forEach(function (id) { chosen[id] = true; });
    var lines = ["Eval cases for " + slug, "Kept beside the card, with the skill's tests.", ""];
    cases.forEach(function (item, index) {
      if (!chosen[item.id]) return;
      lines.push((index + 1) + ". " + item.input);
      lines.push("Pass: " + item.expect);
      lines.push("");
    });
    if (lines.length === 3) lines.push("No cases included.");
    return lines.join("\n").replace(/\n$/, "\n");
  }

  function freshDraft(id, preset) {
    var pack = DRAFTS[id];
    if (!pack) return null;
    return copy(preset === "reviewed" ? pack.reviewed : pack.first);
  }

  function allCaseIds(slug) {
    return (CASES[slug] || []).map(function (item) { return item.id; });
  }

  globalThis.AgentCardLab = {
    SHOP: SHOP,
    SOURCE: SOURCE,
    QUOTED: QUOTED,
    SKILL_URL: SKILL_URL,
    KINDS: KINDS,
    IDEAS: IDEAS,
    CASES: CASES,
    DRAFTS: DRAFTS,
    copy: copy,
    ideaById: ideaById,
    embeddedIdeas: embeddedIdeas,
    judgePick: judgePick,
    score: score,
    review: review,
    canGo: canGo,
    renderMarkdown: renderMarkdown,
    renderEvals: renderEvals,
    freshDraft: freshDraft,
    allCaseIds: allCaseIds
  };
})();
