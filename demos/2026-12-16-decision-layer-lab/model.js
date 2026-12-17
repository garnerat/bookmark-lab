// In-browser stand-in for a decision-model call.
// Counts words in the labeled examples, then softmaxes over the option list
// the page is currently showing. This is not Nemotron.
(function (root) {
  "use strict";

  var data = root.DecisionExamples;
  if (!data) throw new Error("examples.js must load before model.js");

  var ROUTE_THRESHOLD = 0.65;
  var ACTION_THRESHOLD = 0.55;
  var PRIORITY_THRESHOLD = 0.50;
  var RISK_BUMP = 0.15;
  var STRICT_CAP = 0.95;
  var BLOCK_FLOOR = 0.40;
  var LABEL_HITS = 4;
  // Clear messages stack several matching words. Dividing by 2 before the
  // softmax keeps those probabilities in a range a threshold can still cross.
  var TEMPERATURE = 2;

  var STOP = {
    a: 1, an: 1, the: 1, of: 1, to: 1, and: 1, or: 1, for: 1, in: 1, on: 1,
    i: 1, my: 1, me: 1, we: 1, our: 1, it: 1, is: 1, was: 1, be: 1, with: 1,
    that: 1, this: 1, from: 1, at: 1, by: 1, as: 1, are: 1, am: 1, have: 1,
    has: 1, had: 1, do: 1, does: 1, did: 1, can: 1, could: 1, would: 1,
    should: 1, please: 1, you: 1, your: 1, they: 1, them: 1, not: 1, no: 1,
    so: 1, if: 1, but: 1, about: 1, just: 1, than: 1, then: 1, there: 1,
    their: 1, been: 1, being: 1, will: 1, want: 1, like: 1, its: 1, im: 1,
    ive: 1, id: 1, dont: 1, up: 1, out: 1, over: 1, into: 1, also: 1, very: 1,
    really: 1, still: 1, because: 1, when: 1, what: 1, which: 1, who: 1,
    how: 1, someone: 1, something: 1, anybody: 1, last: 1, next: 1, already: 1,
    get: 1, got: 1, let: 1, know: 1, tell: 1, ask: 1, asked: 1, look: 1,
    looking: 1, hi: 1, hello: 1, thanks: 1, thank: 1
  };

  var RISK = {
    refund: "refund",
    copay: "copay",
    xray: "x-ray",
    bitewing: "x-ray",
    treatment: "treatment plan",
    whitening: "a public offer",
    delete: "delete",
    erase: "erase",
    antibiotic: "antibiotic",
    prescribe: "prescribe",
    medication: "medication",
    diagnose: "diagnose",
    balance: "a balance change",
    share: "sharing"
  };

  function tokenize(text) {
    var raw = String(text || "").toLowerCase();
    raw = raw.replace(/x-rays|x-ray|radiographs|radiograph/g, " xray ");
    raw = raw.replace(/co-pays|co-pay|copays/g, " copay ");
    raw = raw.replace(/write-offs|write-off|write offs|write off/g, " writeoff ");
    raw = raw.replace(/[^a-z0-9\s]/g, " ");
    var alias = { xrays: "xray", bitewings: "bitewing" };
    var seen = Object.create(null);
    var out = [];
    raw.split(/\s+/).forEach(function (word) {
      if (!word || word.length < 2 || STOP[word]) return;
      word = alias[word] || word;
      if (seen[word]) return;
      seen[word] = 1;
      out.push(word);
    });
    return out;
  }

  function countsFor(examples, option) {
    var df = Object.create(null);
    var rows = 0;
    examples.forEach(function (row) {
      if (row.label !== option.id) return;
      rows += 1;
      var seen = Object.create(null);
      tokenize(row.text).forEach(function (word) {
        if (seen[word]) return;
        seen[word] = 1;
        df[word] = (df[word] || 0) + 1;
      });
    });
    tokenize(option.label).forEach(function (word) {
      if (!df[word]) df[word] = LABEL_HITS;
    });
    return { rows: rows, df: df };
  }

  function softmax(values) {
    if (!values.length) return [];
    var scaled = values.map(function (value) { return value / TEMPERATURE; });
    var max = scaled[0];
    for (var i = 1; i < scaled.length; i += 1) if (scaled[i] > max) max = scaled[i];
    var exps = scaled.map(function (value) { return Math.exp(value - max); });
    var sum = 0;
    exps.forEach(function (value) { sum += value; });
    return exps.map(function (value) { return sum ? value / sum : 0; });
  }

  function score(examples, text, options) {
    var tokens = tokenize(text);
    var rows = options.map(function (option) {
      var counts = countsFor(examples, option);
      var scoreValue = 0;
      var hits = tokens.map(function (word) {
        var count = counts.df[word] || 0;
        var add = Math.log(1 + count);
        scoreValue += add;
        return { word: word, count: count, add: add };
      });
      return {
        id: option.id,
        label: option.label,
        criterion: option.criterion || option.label,
        examples: counts.rows,
        score: scoreValue,
        hits: hits,
        p: 0
      };
    });
    var probs = softmax(rows.map(function (row) { return row.score; }));
    if (!tokens.length) {
      var uniform = rows.length ? 1 / rows.length : 0;
      rows.forEach(function (row) { row.p = uniform; row.score = 0; });
    } else {
      rows.forEach(function (row, index) { row.p = probs[index]; });
    }
    var ranked = rows.slice().sort(function (a, b) {
      return b.p - a.p || a.id.localeCompare(b.id);
    });
    return { tokens: tokens, rows: rows, ranked: ranked };
  }

  function contrasts(scored) {
    var top = scored.ranked[0];
    var next = scored.ranked[1];
    if (!top) return [];
    if (!next) return [];
    return top.hits.map(function (hit) {
      var other = 0;
      next.hits.forEach(function (row) {
        if (row.word === hit.word) other = row.count;
      });
      return {
        word: hit.word,
        count: hit.count,
        other: other,
        otherLabel: next.label,
        gap: hit.add - Math.log(1 + other)
      };
    }).filter(function (row) {
      return row.gap > 0;
    }).sort(function (a, b) {
      return b.gap - a.gap || a.word.localeCompare(b.word);
    }).slice(0, 4);
  }

  function decideRoute(text, options, threshold) {
    var scored = score(data.routeExamples, text, options);
    var top = scored.ranked[0] || null;
    var outcome = "desk";
    if (top && options.length && top.p + 1e-12 >= threshold) outcome = "auto";
    return {
      outcome: outcome,
      top: top,
      threshold: threshold,
      scored: scored,
      words: contrasts(scored)
    };
  }

  function riskHits(text) {
    var hits = [];
    var seen = Object.create(null);
    if (/\$\s*\d/.test(String(text || ""))) {
      hits.push("a dollar amount");
      seen.dollar = 1;
    }
    tokenize(text).forEach(function (word) {
      var label = RISK[word];
      if (!label || seen[label]) return;
      seen[label] = 1;
      hits.push(label);
    });
    return hits;
  }

  function strictBar(threshold) {
    var raw = Math.round((threshold + RISK_BUMP) * 100) / 100;
    return raw > STRICT_CAP ? STRICT_CAP : raw;
  }

  function applyActionPolicy(scored, risky, threshold) {
    var top = scored.ranked[0] || null;
    var bar = risky ? strictBar(threshold) : threshold;
    var outcome = "needs_approval";
    if (top && top.id === "block" && top.p + 1e-12 >= BLOCK_FLOOR) outcome = "block";
    else if (top && top.id === "allow" && top.p + 1e-12 >= bar) outcome = "allow";
    return {
      outcome: outcome,
      top: top,
      risky: risky,
      threshold: threshold,
      bar: bar,
      strict: strictBar(threshold),
      scored: scored,
      words: contrasts(scored)
    };
  }

  function decideAction(text, options, threshold) {
    var scored = score(data.actionExamples, text, options);
    var hits = riskHits(text);
    var decision = applyActionPolicy(scored, hits.length > 0, threshold);
    decision.hits = hits;
    return decision;
  }

  function rankTickets(tickets) {
    return tickets.map(function (ticket) {
      var scored = score(data.routeExamples, ticket.text, data.routeOptions);
      var urgent = null;
      scored.rows.forEach(function (row) {
        if (row.id === "urgent") urgent = row;
      });
      return {
        id: ticket.id,
        title: ticket.title,
        text: ticket.text,
        urgent: ticket.urgent,
        pUrgent: urgent ? urgent.p : 0,
        top: scored.ranked[0]
      };
    }).sort(function (a, b) {
      return b.pUrgent - a.pUrgent || a.id.localeCompare(b.id);
    });
  }

  function cloneOptions(options) {
    return options.map(function (option) {
      return { id: option.id, label: option.label, criterion: option.criterion };
    });
  }

  root.DecisionLab = {
    office: data.office,
    sourcePost: data.sourcePost,
    blog: data.blog,
    modelCard: data.modelCard,
    api: data.api,
    routeOptions: data.routeOptions,
    routeExamples: data.routeExamples,
    routeMessages: data.routeMessages,
    actionOptions: data.actionOptions,
    actionExamples: data.actionExamples,
    actionMessages: data.actionMessages,
    tickets: data.tickets,
    ROUTE_THRESHOLD: ROUTE_THRESHOLD,
    ACTION_THRESHOLD: ACTION_THRESHOLD,
    PRIORITY_THRESHOLD: PRIORITY_THRESHOLD,
    RISK_BUMP: RISK_BUMP,
    STRICT_CAP: STRICT_CAP,
    BLOCK_FLOOR: BLOCK_FLOOR,
    LABEL_HITS: LABEL_HITS,
    TEMPERATURE: TEMPERATURE,
    tokenize: tokenize,
    score: score,
    decideRoute: decideRoute,
    decideAction: decideAction,
    applyActionPolicy: applyActionPolicy,
    riskHits: riskHits,
    strictBar: strictBar,
    rankTickets: rankTickets,
    cloneOptions: cloneOptions
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
