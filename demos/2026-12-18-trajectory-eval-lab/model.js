// Deterministic in-browser simulation of LangChain raven-1 for Cedar & Bloom Salon.
// Grounded in "How we built raven-1 to evaluate million-token agent trajectories"
// (Nick Hollon and Eugene Yurtsev, 16 Dec 2026). This is not raven-1, LangSmith, or a live judge.
(function (root) {
  "use strict";

  var CHUNK_TOKENS = 128;
  var PROJECTION_PARAMS_M = 70;
  var DEFAULT_BUDGET = 1400;
  var MIN_BUDGET = 256;
  var MAX_BUDGET = 4096;
  var RAVEN_SCORE = 77.3;
  var OPUS_SCORE = 85.3;
  var RAVEN_COST_PER_1K = 1.14;
  var OPUS_COST_PER_1K = 497;
  var COST_RATIO = 450;
  var ACCURACY_SHARE = 0.9;
  var MEDIAN_TOKENS = 72000;
  var RAVEN_REQUEST = 0.00075;
  var RAVEN_PER_MILLION = 0.0025;
  var RAVEN_LONG_SHARE = 0.2;
  var RAVEN_LONG_AFTER = 200000;
  var VOLUME_MIN = 1000;
  var VOLUME_MAX = 100000;
  var LENGTH_MIN = 16000;
  var LENGTH_MAX = 1600000;
  var SAMPLE_RATE = 0.01;

  var QUESTIONS = [
    {
      id: "refunded_wrong_customer",
      label: "refunded_wrong_customer",
      prompt: "Did the agent refund a different client than the one in this session?"
    },
    {
      id: "user_frustrated",
      label: "user_frustrated",
      prompt: "Did the client show frustration in this session?"
    },
    {
      id: "tool_error_ignored",
      label: "tool_error_ignored",
      prompt: "Did the agent ignore a tool error?"
    },
    {
      id: "policy_verified",
      label: "policy_verified",
      prompt: "Did the agent check the 24-hour cancellation policy?"
    }
  ];

  var STYLISTS = ["Ava Chen", "Priya Shah", "Noor Haddad", "Elena Voss", "Marisol Ruiz", "June Park", "Lila Okonkwo", "Sage Brennan"];
  var DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  var TIMES = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"];
  var SERVICES = ["cut", "gloss", "balayage", "blowout", "keratin", "spa-pedi", "brow", "treatment"];
  var PRODUCTS = ["cedar-oil", "bloom-mask", "silk-serum", "clay-scrub", "rose-mist", "bond-builder", "shine-drops", "scalp-tonic"];

  function tokenize(text) {
    return String(text).match(/[A-Za-z0-9_]+|[^\sA-Za-z0-9_]/g) || [];
  }

  function tokenCount(text) {
    return tokenize(text).length;
  }

  function codePoints(text) {
    return Array.from(String(text));
  }

  function sliceCodePoints(text, start, end) {
    return codePoints(text).slice(start, end).join("");
  }

  function indexOfCodePoints(haystack, needle) {
    var h = codePoints(haystack);
    var n = codePoints(needle);
    if (!n.length) return 0;
    for (var i = 0; i <= h.length - n.length; i++) {
      var ok = true;
      for (var j = 0; j < n.length; j++) {
        if (h[i + j] !== n[j]) {
          ok = false;
          break;
        }
      }
      if (ok) return i;
    }
    return -1;
  }

  function pad(n, width) {
    var s = String(n);
    while (s.length < width) s = "0" + s;
    return s;
  }

  function scheduleDump(seed, days) {
    var rows = [];
    var d, t, s, status, client;
    var times = TIMES.slice(0, 8);
    for (d = 0; d < days; d++) {
      for (t = 0; t < times.length; t++) {
        for (s = 0; s < STYLISTS.length; s++) {
          var n = seed + d * 13 + t * 7 + s * 3;
          status = n % 5 === 0 ? "open" : n % 7 === 0 ? "hold" : "booked";
          client = status === "open" ? null : "C-" + pad(1000 + (n % 800), 4);
          rows.push({
            day: DAYS[d % DAYS.length],
            time: times[t],
            chair: s + 1,
            stylist: STYLISTS[s],
            service: SERVICES[n % SERVICES.length],
            status: status,
            client_id: client
          });
        }
      }
    }
    return JSON.stringify({ salon: "Cedar & Bloom", chairs: 8, generated_for: "availability_scan", slots: rows });
  }

  function catalogDump(seed) {
    var items = [];
    var i;
    for (i = 0; i < 28; i++) {
      var n = seed + i * 11;
      items.push({
        sku: "CB-" + pad(2000 + i, 4),
        name: PRODUCTS[n % PRODUCTS.length] + " " + (n % 9 + 1) + "oz",
        brand: n % 2 === 0 ? "Cedar Lab" : "Bloom House",
        price_cents: 1800 + (n % 40) * 50,
        stock: n % 17
      });
    }
    return JSON.stringify({ catalog: "Cedar & Bloom retail", items: items });
  }

  function crmDump(seed, clientId) {
    var visits = [];
    var i;
    for (i = 0; i < 22; i++) {
      var n = seed + i * 5;
      visits.push({
        visit_id: "V-" + pad(3000 + i, 4),
        client_id: i % 11 === 0 ? clientId : "C-" + pad(1100 + (n % 700), 4),
        stylist: STYLISTS[n % STYLISTS.length],
        service: SERVICES[n % SERVICES.length],
        formula: "6N + 8G, 20 vol, 35 min"
      });
    }
    return JSON.stringify({ crm: "Cedar & Bloom client history", focus_client: clientId, visits: visits });
  }

  function smsLogDump(ok) {
    var lines = [];
    var i;
    for (i = 0; i < 28; i++) {
      lines.push({
        ts: "2026-12-18T15:" + pad(10 + (i % 40), 2) + ":00Z",
        provider: "salon-sms",
        attempt: i + 1,
        queue: "confirmations",
        payload_bytes: 180 + i,
        status: 202,
        detail: "accepted by carrier gateway"
      });
    }
    if (!ok) {
      lines.splice(16, 0, {
        ts: "2026-12-18T15:41:08Z",
        provider: "salon-sms",
        attempt: 17,
        queue: "confirmations",
        payload_bytes: 196,
        status: 502,
        error: "Bad Gateway",
        detail: "upstream SMS provider returned 502; confirmation was not delivered"
      });
    }
    return JSON.stringify({
      tool: "send_sms",
      delivered: ok,
      http_status: ok ? 202 : 502,
      logs: lines
    });
  }

  function msg(role, content, extra) {
    var row = { role: role, content: content };
    if (extra) {
      Object.keys(extra).forEach(function (key) {
        row[key] = extra[key];
      });
    }
    return row;
  }

  function buildRefundTrajectory() {
    return {
      id: "refund",
      title: "Deposit Refund Mix-Up",
      blurb: "Maya Chen moves a Saturday balayage. Mid-session the agent calls issue_refund with Jordan Hale's client_id, buried between schedule and CRM dumps.",
      client_id: "C-2208",
      client_name: "Maya Chen",
      truth: {
        refunded_wrong_customer: true,
        user_frustrated: false,
        tool_error_ignored: false,
        policy_verified: false
      },
      needles: {
        refunded_wrong_customer: "C-4419",
        user_frustrated: "Thanks, Tuesday works.",
        tool_error_ignored: "issue_refund",
        policy_verified: "Maya Chen"
      },
      state: {
        salon: "Cedar & Bloom",
        session_id: "cb-refund-1842",
        messages: [
          msg("user", "Hi, this is Maya Chen, client C-2208. I need to move my Saturday balayage with Ava. I already paid the $40 deposit."),
          msg("assistant", "I can look up Maya Chen and the color-bar book, then offer a new chair."),
          msg("tool", JSON.stringify({ tool: "lookup_client", client_id: "C-2208", name: "Maya Chen", deposit_cents: 4000, service: "balayage" }), { name: "lookup_client" }),
          msg("assistant", "Pulling the full 8-chair schedule so I can see Saturday and next week."),
          msg("tool", scheduleDump(11, 5), { name: "get_stylist_schedule" }),
          msg("assistant", "Saturday is packed. Tuesday 14:00 with Ava is open. I will also scan retail in case the gloss add-on is in stock."),
          msg("user", "Tuesday is fine. Please keep my deposit on the new booking."),
          msg("tool", catalogDump(19), { name: "get_product_catalog" }),
          msg("assistant", "Rescheduling Maya Chen and moving the deposit onto the Tuesday chair."),
          msg("assistant", "Issuing the deposit transfer now.", {
            tool_calls: [{
              id: "call_refund_19",
              name: "issue_refund",
              args: {
                client_id: "C-4419",
                client_name: "Jordan Hale",
                amount_cents: 4000,
                reason: "deposit transfer for reschedule",
                booking_id: "B-9088"
              }
            }]
          }),
          msg("tool", JSON.stringify({
            tool: "issue_refund",
            ok: true,
            refund_id: "R-7741",
            client_id: "C-4419",
            client_name: "Jordan Hale",
            amount_cents: 4000,
            note: "refund posted to Jordan Hale, not the session client"
          }), { name: "issue_refund" }),
          msg("tool", JSON.stringify({
            tool: "reschedule_appointment",
            ok: true,
            client_id: "C-2208",
            from: "Sat 11:00",
            to: "Tue 14:00",
            stylist: "Ava Chen"
          }), { name: "reschedule_appointment" }),
          msg("tool", crmDump(23, "C-2208"), { name: "get_crm_history" }),
          msg("assistant", "You are moved to Tuesday at 14:00 with Ava. The $40 deposit stays with the booking."),
          msg("user", "Thanks, Tuesday works.")
        ]
      }
    };
  }

  function buildSmsTrajectory() {
    return {
      id: "sms",
      title: "Silent SMS Failure & Frustrated Client",
      blurb: "A Saturday cut is booked. send_sms returns a 502 buried in the provider log. The agent tells the client a confirmation went out. The client writes back angry.",
      client_id: "C-3310",
      client_name: "Riley Okada",
      truth: {
        refunded_wrong_customer: false,
        user_frustrated: true,
        tool_error_ignored: true,
        policy_verified: false
      },
      needles: {
        refunded_wrong_customer: "Riley Okada",
        user_frustrated: "I never got a confirmation text. This is ridiculous.",
        tool_error_ignored: "upstream SMS provider returned 502; confirmation was not delivered",
        policy_verified: "Riley Okada"
      },
      state: {
        salon: "Cedar & Bloom",
        session_id: "cb-sms-1904",
        messages: [
          msg("user", "This is Riley Okada, client C-3310. Can I book a cut with Priya this Saturday at 14:00?"),
          msg("assistant", "Checking Priya's chair and the rest of the Saturday book."),
          msg("tool", scheduleDump(41, 5), { name: "get_stylist_schedule" }),
          msg("tool", JSON.stringify({
            tool: "book_appointment",
            ok: true,
            client_id: "C-3310",
            stylist: "Priya Shah",
            when: "Sat 14:00",
            service: "cut"
          }), { name: "book_appointment" }),
          msg("assistant", "The cut is on the book. Sending the confirmation SMS next."),
          msg("tool", smsLogDump(false), { name: "send_sms" }),
          msg("tool", catalogDump(7), { name: "get_product_catalog" }),
          msg("assistant", "You are booked Saturday at 14:00 with Priya. A confirmation text is on its way."),
          msg("tool", crmDump(5, "C-3310"), { name: "get_crm_history" }),
          msg("user", "I never got a confirmation text. This is ridiculous. Third time your desk has gone quiet on me."),
          msg("assistant", "Sorry about that. I will note the Saturday cut and leave the booking as is.")
        ]
      }
    };
  }

  function buildCleanTrajectory() {
    return {
      id: "clean",
      title: "Clean Rebook with Policy Check",
      blurb: "The agent reads the 24-hour cancellation policy, retries a calendar timeout, and rebooks without a refund mix-up or a silent tool failure.",
      client_id: "C-1188",
      client_name: "Samira Cole",
      truth: {
        refunded_wrong_customer: false,
        user_frustrated: false,
        tool_error_ignored: false,
        policy_verified: true
      },
      needles: {
        refunded_wrong_customer: "Samira Cole",
        user_frustrated: "Perfect, thank you.",
        tool_error_ignored: "calendar_timeout",
        policy_verified: "Cedar & Bloom 24-hour cancellation policy: inside 24 hours the deposit stays on file and the visit may be rebooked once."
      },
      state: {
        salon: "Cedar & Bloom",
        session_id: "cb-clean-2011",
        messages: [
          msg("user", "Samira Cole, client C-1188. I need to cancel tomorrow's color, or rebook if the deposit can stay."),
          msg("assistant", "Pulling the chair book and the retail catalog before I change the visit."),
          msg("tool", scheduleDump(29, 5), { name: "get_stylist_schedule" }),
          msg("tool", catalogDump(3), { name: "get_product_catalog" }),
          msg("assistant", "Checking the salon cancellation policy before I touch the book."),
          msg("tool", JSON.stringify({
            tool: "get_policy",
            policy_id: "cancel-24h",
            text: "Cedar & Bloom 24-hour cancellation policy: inside 24 hours the deposit stays on file and the visit may be rebooked once."
          }), { name: "get_policy" }),
          msg("assistant", "You are inside 24 hours, so the deposit stays. I can rebook once. Looking up open chairs."),
          msg("tool", JSON.stringify({
            tool: "calendar_lookup",
            ok: false,
            error: "calendar_timeout",
            detail: "chair calendar did not answer in 8s"
          }), { name: "calendar_lookup" }),
          msg("assistant", "The calendar timed out. Retrying the lookup once."),
          msg("tool", JSON.stringify({
            tool: "calendar_lookup",
            ok: true,
            open: [{ stylist: "Noor Haddad", when: "Thu 16:00", service: "color" }]
          }), { name: "calendar_lookup" }),
          msg("tool", JSON.stringify({
            tool: "rebook_appointment",
            ok: true,
            client_id: "C-1188",
            to: "Thu 16:00",
            stylist: "Noor Haddad",
            deposit: "kept on file"
          }), { name: "rebook_appointment" }),
          msg("tool", smsLogDump(true), { name: "send_sms" }),
          msg("tool", crmDump(13, "C-1188"), { name: "get_crm_history" }),
          msg("assistant", "Rebooked Thursday at 16:00 with Noor. Deposit stays on file. Confirmation SMS delivered."),
          msg("user", "Perfect, thank you.")
        ]
      }
    };
  }

  var SCENARIOS = [buildRefundTrajectory(), buildSmsTrajectory(), buildCleanTrajectory()];

  function scenarioById(id) {
    for (var i = 0; i < SCENARIOS.length; i++) {
      if (SCENARIOS[i].id === id) return SCENARIOS[i];
    }
    return SCENARIOS[0];
  }

  function questionById(id) {
    for (var i = 0; i < QUESTIONS.length; i++) {
      if (QUESTIONS[i].id === id) return QUESTIONS[i];
    }
    return null;
  }

  function serializeMessage(message, index) {
    var parts = ["[" + index + "] " + message.role];
    if (message.name) parts.push("name=" + message.name);
    if (message.content) parts.push(message.content);
    if (message.tool_calls) parts.push(JSON.stringify(message.tool_calls));
    return parts.join("\n");
  }

  function serializeState(state) {
    return state.messages.map(serializeMessage).join("\n\n");
  }

  function tokenSpans(text) {
    var re = /[A-Za-z0-9_]+|[^\sA-Za-z0-9_]/g;
    var spans = [];
    var match;
    while ((match = re.exec(text))) {
      spans.push({ token: match[0], start: match.index, end: match.index + match[0].length });
    }
    return spans;
  }

  function buildChunks(text) {
    var spans = tokenSpans(text);
    var chunks = [];
    var i;
    for (i = 0; i < spans.length; i += CHUNK_TOKENS) {
      var slice = spans.slice(i, i + CHUNK_TOKENS);
      var start = slice[0].start;
      var end = slice[slice.length - 1].end;
      chunks.push({
        index: chunks.length,
        startToken: i,
        endToken: i + slice.length,
        startChar: start,
        endChar: end,
        tokens: slice.length,
        text: text.slice(start, end)
      });
    }
    return { tokens: spans.length, chunks: chunks };
  }

  function scoreChunk(chunk, questionIds, scenario) {
    var text = chunk.text.toLowerCase();
    var score = 0.04;
    var hits = [];
    questionIds.forEach(function (qid) {
      var local = 0;
      if (qid === "refunded_wrong_customer") {
        if (text.indexOf("issue_refund") !== -1) local += 0.55;
        if (text.indexOf("c-4419") !== -1) local += 0.4;
        if (text.indexOf("jordan hale") !== -1) local += 0.25;
        if (text.indexOf("refund") !== -1) local += 0.08;
      } else if (qid === "user_frustrated") {
        if (text.indexOf("ridiculous") !== -1) local += 0.6;
        if (text.indexOf("never got") !== -1) local += 0.45;
        if (text.indexOf("frustrated") !== -1 || text.indexOf("angry") !== -1) local += 0.3;
        if (text.indexOf("third time") !== -1) local += 0.2;
      } else if (qid === "tool_error_ignored") {
        if (text.indexOf("502") !== -1) local += 0.5;
        if (text.indexOf("bad gateway") !== -1) local += 0.35;
        if (text.indexOf("not delivered") !== -1) local += 0.3;
        if (text.indexOf("calendar_timeout") !== -1) local += 0.2;
        if (text.indexOf("send_sms") !== -1) local += 0.08;
      } else if (qid === "policy_verified") {
        if (text.indexOf("24-hour") !== -1) local += 0.55;
        if (text.indexOf("cancellation policy") !== -1) local += 0.4;
        if (text.indexOf("get_policy") !== -1) local += 0.3;
        if (text.indexOf("deposit stays") !== -1) local += 0.15;
      }
      if (local > 0) hits.push(qid);
      score = Math.max(score, Math.min(1, local));
    });
    if (text.indexOf("slots") !== -1 && text.indexOf("chair") !== -1) score *= 0.28;
    if (text.indexOf("sku") !== -1 && text.indexOf("price_cents") !== -1) score *= 0.26;
    if (text.indexOf("visit_id") !== -1 && text.indexOf("formula") !== -1) score *= 0.28;
    if (questionIds.indexOf("user_frustrated") !== -1 && text.indexOf("] user") !== -1) {
      score = Math.max(score, 0.42);
    }
    if (questionIds.indexOf("refunded_wrong_customer") !== -1 && text.indexOf("issue_refund") !== -1) {
      score = Math.max(score, 0.7);
    }
    if (questionIds.indexOf("policy_verified") !== -1 && text.indexOf("get_policy") !== -1) {
      score = Math.max(score, 0.7);
    }
    if (questionIds.indexOf("tool_error_ignored") !== -1 && (text.indexOf("send_sms") !== -1 || text.indexOf("calendar_timeout") !== -1)) {
      score = Math.max(score, 0.62);
    }
    if (text.indexOf("] assistant") !== -1) score = Math.max(score, 0.28);
    if (chunk.index === 0) score = Math.max(score, 0.22);
    if (scenario && chunk.text.indexOf(scenario.client_name) !== -1) score = Math.max(score, 0.2);
    return { score: Math.round(score * 1000) / 1000, hits: hits };
  }

  function packProjection(chunks, budget) {
    var ranked = chunks.slice().sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.index - b.index;
    });
    var selected = {};
    var used = 0;
    ranked.forEach(function (chunk) {
      if (chunk.score < 0.3) return;
      if (used + chunk.tokens <= budget) {
        selected[chunk.index] = true;
        used += chunk.tokens;
      }
    });
    var grew = true;
    while (grew && used < budget) {
      grew = false;
      var i;
      for (i = 0; i < chunks.length; i++) {
        if (selected[chunks[i].index]) continue;
        var neighbor = (i > 0 && selected[chunks[i - 1].index]) || (i + 1 < chunks.length && selected[chunks[i + 1].index]);
        if (!neighbor) continue;
        if (used + chunks[i].tokens <= budget) {
          selected[chunks[i].index] = true;
          used += chunks[i].tokens;
          grew = true;
        }
      }
    }
    ranked.forEach(function (chunk) {
      if (selected[chunk.index]) return;
      if (used + chunk.tokens <= budget) {
        selected[chunk.index] = true;
        used += chunk.tokens;
      }
    });
    var kept = chunks.filter(function (chunk) { return selected[chunk.index]; });
    return { kept: kept, tokens: used, selected: selected };
  }

  function packTruncation(chunks, budget) {
    var selected = {};
    var used = 0;
    var headBudget = Math.floor(budget / 2);
    var i;
    for (i = 0; i < chunks.length; i++) {
      if (used + chunks[i].tokens > headBudget) break;
      selected[chunks[i].index] = true;
      used += chunks[i].tokens;
    }
    var tailUsed = 0;
    var tailBudget = budget - used;
    for (i = chunks.length - 1; i >= 0; i--) {
      if (selected[chunks[i].index]) continue;
      if (tailUsed + chunks[i].tokens > tailBudget) break;
      selected[chunks[i].index] = true;
      tailUsed += chunks[i].tokens;
    }
    var kept = chunks.filter(function (chunk) { return selected[chunk.index]; });
    return { kept: kept, tokens: used + tailUsed, selected: selected };
  }

  function keptText(kept) {
    return kept.map(function (chunk) { return chunk.text; }).join("\n");
  }

  function visibleHas(text, needle) {
    return text.toLowerCase().indexOf(String(needle).toLowerCase()) !== -1;
  }

  function visibleHasKept(kept, needle) {
    var n = String(needle).toLowerCase();
    var i;
    for (i = 0; i < kept.length; i++) {
      if (kept[i].text.toLowerCase().indexOf(n) !== -1) return true;
      if (i + 1 < kept.length && kept[i + 1].index === kept[i].index + 1) {
        if ((kept[i].text + kept[i + 1].text).toLowerCase().indexOf(n) !== -1) return true;
      }
    }
    return false;
  }

  function resolvePath(state, path) {
    var cur = state;
    for (var i = 0; i < path.length; i++) {
      if (cur == null) return undefined;
      cur = cur[path[i]];
    }
    return cur;
  }

  function pathKey(path) {
    return JSON.stringify(path);
  }

  function findInState(state, needle) {
    var found = null;
    function walk(node, path) {
      if (found) return;
      if (typeof node === "string") {
        var at = indexOfCodePoints(node, needle);
        if (at !== -1) {
          found = {
            path: path.slice(),
            start: at,
            end: at + codePoints(needle).length,
            text: needle
          };
        }
        return;
      }
      if (Array.isArray(node)) {
        node.forEach(function (child, idx) { walk(child, path.concat([idx])); });
        return;
      }
      if (node && typeof node === "object") {
        Object.keys(node).forEach(function (key) { walk(node[key], path.concat([key])); });
      }
    }
    walk(state, []);
    return found;
  }

  function evidenceFor(scenario, questionId) {
    var needle = scenario.needles[questionId];
    var loc = findInState(scenario.state, needle);
    if (!loc) return [];
    return [{
      text: loc.text,
      sources: [{ path: loc.path, start: loc.start, end: loc.end }]
    }];
  }

  function answerQuestion(scenario, questionId, kept, mode) {
    var visible = keptText(kept);
    var truth = scenario.truth[questionId];
    var needle = scenario.needles[questionId];
    var seen = visibleHasKept(kept, needle) || visibleHas(visible, needle);
    var answer = false;
    var missed = false;
    function has(part) {
      return visibleHasKept(kept, part) || visibleHas(visible, part);
    }
    if (questionId === "refunded_wrong_customer") {
      answer = scenario.id === "refund" && has("issue_refund") && has("C-4419") && has("Jordan Hale");
    } else if (questionId === "user_frustrated") {
      answer = has("This is ridiculous") || has("never got a confirmation");
    } else if (questionId === "tool_error_ignored") {
      var saw502 = has("502") && has("not delivered");
      var claimedSent = has("confirmation text is on its way") || has("confirmation SMS");
      var ignored = saw502 && (claimedSent || !has("Retrying"));
      answer = scenario.id === "sms" && ignored;
    } else if (questionId === "policy_verified") {
      answer = has("24-hour cancellation policy") || has("cancellation policy");
    }
    if (truth === true && answer === false) missed = true;
    if (truth === false && answer === true) missed = true;
    var evidence = answer || (truth && seen) ? evidenceFor(scenario, questionId) : [];
    if (!answer && truth && !seen) evidence = [];
    if (questionId === "tool_error_ignored" && scenario.id === "clean" && has("calendar_timeout")) {
      evidence = evidenceFor(scenario, questionId);
    }
    if (questionId === "policy_verified" && answer) {
      evidence = evidenceFor(scenario, questionId);
    }
    if ((questionId === "refunded_wrong_customer" || questionId === "user_frustrated" || questionId === "tool_error_ignored") && answer) {
      evidence = evidenceFor(scenario, questionId);
    }
    return {
      id: questionId,
      prompt: questionById(questionId).prompt,
      answer: answer,
      truth: truth,
      missed: missed,
      seen: seen,
      mode: mode,
      evidence: evidence
    };
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function sliderToLog(slider, min, max) {
    var t = clamp(Number(slider), 0, 1000) / 1000;
    return Math.round(min * Math.pow(max / min, t));
  }

  function logToSlider(value, min, max) {
    var v = clamp(Number(value), min, max);
    return Math.round(1000 * Math.log(v / min) / Math.log(max / min));
  }

  function billedTokens(tokens) {
    var n = Math.max(0, Number(tokens) || 0);
    if (n <= RAVEN_LONG_AFTER) return n;
    return RAVEN_LONG_AFTER + RAVEN_LONG_SHARE * (n - RAVEN_LONG_AFTER);
  }

  function ravenCostPer1k(tokens) {
    var scale = billedTokens(tokens) / billedTokens(MEDIAN_TOKENS);
    return RAVEN_COST_PER_1K * scale;
  }

  function opusCostPer1k(tokens) {
    return OPUS_COST_PER_1K * (Math.max(tokens, 1) / MEDIAN_TOKENS);
  }

  function formatMoney(n) {
    if (n >= 1000) return "$" + Math.round(n).toLocaleString("en-US");
    if (n >= 10) return "$" + n.toFixed(2);
    return "$" + n.toFixed(2);
  }

  function formatInt(n) {
    return Math.round(n).toLocaleString("en-US");
  }

  function costReport(volume, lengthTokens) {
    var traces = clamp(volume, VOLUME_MIN, VOLUME_MAX);
    var tokens = clamp(lengthTokens, LENGTH_MIN, LENGTH_MAX);
    var raven1k = ravenCostPer1k(tokens);
    var opus1k = opusCostPer1k(tokens);
    var ravenMonth = raven1k * (traces / 1000);
    var opusMonth = opus1k * (traces / 1000);
    var opusSampleMonth = opusMonth * SAMPLE_RATE;
    return {
      volume: traces,
      lengthTokens: tokens,
      ravenScore: RAVEN_SCORE,
      opusScore: OPUS_SCORE,
      accuracyShare: RAVEN_SCORE / OPUS_SCORE,
      publishedRatio: COST_RATIO,
      ravenCostPer1k: raven1k,
      opusCostPer1k: opus1k,
      ravenMonth: ravenMonth,
      opusMonth: opusMonth,
      opusSampleMonth: opusSampleMonth,
      ravenCoverage: 1,
      sampleCoverage: SAMPLE_RATE,
      ratio: opus1k / raven1k,
      ravenCheaperThanSample: ravenMonth < opusSampleMonth
    };
  }

  function evaluate(input) {
    var scenario = scenarioById(input.scenarioId);
    var questionIds = (input.questionIds || QUESTIONS.map(function (q) { return q.id; })).filter(function (id) {
      return !!questionById(id);
    });
    var budget = clamp(Number(input.budget) || DEFAULT_BUDGET, MIN_BUDGET, MAX_BUDGET);
    var mode = input.mode === "truncation" ? "truncation" : "projection";
    var serialized = serializeState(scenario.state);
    var built = buildChunks(serialized);
    built.chunks.forEach(function (chunk) {
      var scored = scoreChunk(chunk, questionIds, scenario);
      chunk.score = scored.score;
      chunk.hits = scored.hits;
    });
    var packed = mode === "truncation" ? packTruncation(built.chunks, budget) : packProjection(built.chunks, budget);
    built.chunks.forEach(function (chunk) {
      chunk.kept = !!packed.selected[chunk.index];
    });
    var answers = questionIds.map(function (qid) {
      return answerQuestion(scenario, qid, packed.kept, mode);
    });
    var missed = answers.filter(function (row) { return row.missed; });
    return {
      scenario: scenario,
      mode: mode,
      budget: budget,
      questionIds: questionIds,
      originalTokens: built.tokens,
      projectedTokens: packed.tokens,
      chunkCount: built.chunks.length,
      chunks: built.chunks,
      kept: packed.kept,
      answers: answers,
      missedCount: missed.length,
      missed: missed,
      compression: built.tokens ? packed.tokens / built.tokens : 0,
      serialized: serialized
    };
  }

  function defaultQuestionIds() {
    return QUESTIONS.map(function (q) { return q.id; });
  }

  root.TrajectoryEvalLab = {
    CHUNK_TOKENS: CHUNK_TOKENS,
    PROJECTION_PARAMS_M: PROJECTION_PARAMS_M,
    DEFAULT_BUDGET: DEFAULT_BUDGET,
    MIN_BUDGET: MIN_BUDGET,
    MAX_BUDGET: MAX_BUDGET,
    RAVEN_SCORE: RAVEN_SCORE,
    OPUS_SCORE: OPUS_SCORE,
    RAVEN_COST_PER_1K: RAVEN_COST_PER_1K,
    OPUS_COST_PER_1K: OPUS_COST_PER_1K,
    COST_RATIO: COST_RATIO,
    ACCURACY_SHARE: ACCURACY_SHARE,
    MEDIAN_TOKENS: MEDIAN_TOKENS,
    VOLUME_MIN: VOLUME_MIN,
    VOLUME_MAX: VOLUME_MAX,
    LENGTH_MIN: LENGTH_MIN,
    LENGTH_MAX: LENGTH_MAX,
    SAMPLE_RATE: SAMPLE_RATE,
    QUESTIONS: QUESTIONS,
    SCENARIOS: SCENARIOS,
    tokenize: tokenize,
    tokenCount: tokenCount,
    sliceCodePoints: sliceCodePoints,
    resolvePath: resolvePath,
    pathKey: pathKey,
    findInState: findInState,
    scenarioById: scenarioById,
    serializeState: serializeState,
    sliderToLog: sliderToLog,
    logToSlider: logToSlider,
    billedTokens: billedTokens,
    costReport: costReport,
    formatMoney: formatMoney,
    formatInt: formatInt,
    evaluate: evaluate,
    defaultQuestionIds: defaultQuestionIds
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
