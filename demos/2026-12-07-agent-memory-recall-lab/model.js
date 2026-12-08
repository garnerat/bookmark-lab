// Pinecrest Labs, a fictional 3-person SaaS startup.
// Brindle, their product, is a changelog for small software teams.
// Session summaries are hand-written fiction. Nothing here is a real trace.
// Source post: https://x.com/art_zucker/status/2128467099198935489
// funes: https://github.com/huggingface/funes
(function () {
  "use strict";

  var SOURCE = "https://x.com/art_zucker/status/2128467099198935489";
  var FUNES = "https://github.com/huggingface/funes";
  var SHOP = "Pinecrest Labs";
  var PRODUCT = "Brindle";
  var BM25_K1 = 1.2;
  var BM25_B = 0.75;
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  var STOP = {
    a: 1, an: 1, the: 1, of: 1, to: 1, and: 1, or: 1, for: 1, in: 1, on: 1,
    we: 1, our: 1, it: 1, is: 1, was: 1, be: 1, with: 1, that: 1, this: 1,
    not: 1, do: 1, did: 1, why: 1, how: 1, what: 1, should: 1, instead: 1,
    from: 1, at: 1, by: 1, as: 1, are: 1, were: 1, been: 1, its: 1, their: 1,
    they: 1, them: 1, you: 1, your: 1, into: 1, then: 1, than: 1, so: 1,
    if: 1, but: 1, about: 1, over: 1, after: 1, before: 1, out: 1, up: 1,
    off: 1, no: 1, yes: 1
  };

  // A handful of words that merely end in s. Folding them would change the stem.
  var NO_STEM = { process: 1, success: 1, business: 1, address: 1, across: 1, always: 1 };

  var WEBHOOK_OFF = "No sessions were consulted. A first draft compares the webhook signature to the shared secret with string equality (===) and logs both sides when they differ.";
  var EMAIL_OFF = "No sessions were consulted. A first draft sends the welcome email with setTimeout inside the signup handler, in the web process.";
  var DATABASE_OFF = "No sessions were consulted. A first draft uses one SQLite file on the app server as the only database.";
  var TRIAL_OFF = "No sessions were consulted. A first draft ships a 7-day free trial.";
  var CARDS_OFF = "No sessions were consulted. A first draft commits a test card number in the checkout fixture so a charge is easy to retry.";
  var SMTP_OFF = "No sessions were consulted. A first draft sends announcement mail from a self-hosted SMTP relay on the app server.";
  var GENERIC_OFF = "No sessions were consulted. With memory off there is no record of earlier decisions, so the agent answers from the question alone and can repeat an approach this team already dropped.";

  var SESSIONS = [
    {
      id: "s01",
      topic: "workspace",
      date: "2026-11-16",
      ts: "2026-11-16T15:10:00Z",
      agent: "Claude Code",
      harness: "claude",
      person: "Ava Lin",
      outcome: "success",
      title: "A customer is a workspace",
      text: "A Brindle customer is a workspace, not a single login. Billing and changelogs hang off workspace_id. One person can belong to two workspaces. Rationale: the first support case we wrote on paper was two founders sharing one login and needing separate bills.",
      cwd: "/home/ava/brindle"
    },
    {
      id: "s02",
      topic: "database",
      date: "2026-11-17",
      ts: "2026-11-17T18:22:00Z",
      agent: "Codex",
      harness: "codex",
      person: "Marcus Bell",
      outcome: "failed",
      title: "SQLite locked under two writers",
      text: "Tried SQLite as the only database, one file on the app server. Failed under two signup workers. The second worker reported database is locked, and a second machine could not open the file. Finding: SQLite cannot serve two writers. Postgres is the database two writers need, and this attempt never switched over.",
      retry: "use one SQLite file on the app server as the only database",
      cwd: "/home/marcus/brindle"
    },
    {
      id: "s03",
      topic: "database",
      date: "2026-11-18",
      ts: "2026-11-18T11:05:00Z",
      agent: "Codex",
      harness: "codex",
      person: "Marcus Bell",
      outcome: "success",
      title: "Postgres and a tenant column",
      text: "Postgres is the production database. One shared instance, a tenant_id column on every table, pool max 10. Migrations run as their own step before the new server boots.",
      cwd: "/home/marcus/brindle"
    },
    {
      id: "s04",
      topic: "webhook",
      date: "2026-11-18",
      ts: "2026-11-18T16:40:00Z",
      agent: "Codex",
      harness: "codex",
      person: "Marcus Bell",
      outcome: "reverted",
      title: "String equality on webhook signatures",
      text: "Tried comparing the webhook signature to the shared secret with string equality. Reverted that evening. The mismatch branch logged the expected signature and the secret, and string equality is not timing-safe. Finding: stop comparing webhook signatures with string equality.",
      retry: "compare webhook signatures to the shared secret with string equality (===) and log the secret when they differ",
      cwd: "/home/marcus/brindle"
    },
    {
      id: "s05",
      topic: "webhook",
      date: "2026-11-19",
      ts: "2026-11-19T14:12:00Z",
      agent: "Claude Code",
      harness: "claude",
      person: "Ava Lin",
      outcome: "success",
      title: "HMAC and a timing-safe compare",
      text: "Webhook verification uses HMAC-SHA256 and a timing-safe compare. The signed bytes are the raw request body. The header name is X-Brindle-Signature. The secret is read from the environment and is never written to logs.",
      cwd: "/home/ava/brindle"
    },
    {
      id: "s06",
      topic: "welcome",
      date: "2026-11-20",
      ts: "2026-11-20T19:03:00Z",
      agent: "Pi",
      harness: "pi",
      person: "Priya Nair",
      outcome: "reverted",
      title: "setTimeout in the web process",
      text: "Tried sending the welcome email with setTimeout inside the signup handler, in the web process. Reverted. A restart dropped the pending timers, and a double click sent two welcome emails. Finding: do not run the welcome email inside the web process.",
      retry: "send the welcome email with setTimeout inside the web process",
      cwd: "/home/priya/brindle"
    },
    {
      id: "s07",
      topic: "welcome",
      date: "2026-11-21",
      ts: "2026-11-21T10:18:00Z",
      agent: "Codex",
      harness: "codex",
      person: "Marcus Bell",
      outcome: "success",
      title: "Welcome mail through an outbox",
      text: "The welcome email is a row in the outbox table. A worker claims the row with an idempotency key of workspace id plus template welcome. The server only inserts that row. Retries do not double-send.",
      cwd: "/home/marcus/brindle"
    },
    {
      id: "s08",
      topic: "trial",
      date: "2026-11-22",
      ts: "2026-11-22T13:44:00Z",
      agent: "Claude Code",
      harness: "claude",
      person: "Ava Lin",
      outcome: "reverted",
      title: "A 7-day trial ended too soon",
      text: "Shipped a 7-day free trial. Reverted after the first dogfood. The invited teammate arrived on day 6 and the trial ended before workspace setup finished. Decision: 14 days, a free trial counted from workspace create, because 7 days ended too soon.",
      retry: "ship a 7-day free trial",
      cwd: "/home/ava/brindle"
    },
    {
      id: "s09",
      topic: "trial",
      date: "2026-11-24",
      ts: "2026-11-24T09:30:00Z",
      agent: "Pi",
      harness: "pi",
      person: "Priya Nair",
      outcome: "success",
      title: "Trial clock is 14 days",
      text: "Trial length is 14 days. The clock starts at workspace create. The billing page reads trial_ends_at.",
      cwd: "/home/priya/brindle"
    },
    {
      id: "s10",
      topic: "cards",
      date: "2026-11-25",
      ts: "2026-11-25T17:55:00Z",
      agent: "Codex",
      harness: "codex",
      person: "Marcus Bell",
      outcome: "reverted",
      title: "A test card landed in git",
      text: "A checkout fixture committed the processor's public test card number into the repo. Reverted the fixture the same hour. Decision: never store card numbers. The processor returns a token. The card number stays off disk, out of logs, and out of git.",
      retry: "commit a test card number in the checkout fixture",
      cwd: "/home/marcus/brindle"
    },
    {
      id: "s11",
      topic: "cards",
      date: "2026-11-26",
      ts: "2026-11-26T15:20:00Z",
      agent: "Claude Code",
      harness: "claude",
      person: "Ava Lin",
      outcome: "success",
      title: "Hosted fields and a processor id",
      text: "Checkout uses hosted payment fields. We persist processor_customer_id and processor_payment_method_id. A retry uses that payment method id.",
      cwd: "/home/ava/brindle"
    },
    {
      id: "s12",
      topic: "pricing",
      date: "2026-11-27",
      ts: "2026-11-27T12:00:00Z",
      agent: "Claude Code",
      harness: "claude",
      person: "Ava Lin",
      outcome: "success",
      title: "Price per seat",
      text: "Price is per seat, not per workspace. Rationale: a 2-person workspace and a 40-person workspace should not pay the same. The price page says 12 dollars per seat per month. The first 2 seats are included while the workspace is new.",
      cwd: "/home/ava/brindle"
    },
    {
      id: "s13",
      topic: "smtp",
      date: "2026-11-28",
      ts: "2026-11-28T16:16:00Z",
      agent: "Pi",
      harness: "pi",
      person: "Priya Nair",
      outcome: "failed",
      title: "Self-hosted SMTP landed in spam",
      text: "Tried a self-hosted SMTP relay for announcement mail. Failed. The relay IP had no warm-up, and three sample messages landed in spam. Finding: do not send announcement mail from our own SMTP relay on the app server.",
      retry: "send announcement mail from a self-hosted SMTP relay on the app server",
      cwd: "/home/priya/brindle"
    },
    {
      id: "s14",
      topic: "smtp",
      date: "2026-12-01",
      ts: "2026-12-01T11:41:00Z",
      agent: "Claude Code",
      harness: "claude",
      person: "Ava Lin",
      outcome: "success",
      title: "Transactional mail API",
      text: "Customer announcement mail goes through the transactional mail API, from announcements@brindle.example. The app server does not open port 25.",
      cwd: "/home/ava/brindle"
    },
    {
      id: "s15",
      topic: "editor",
      date: "2026-12-02",
      ts: "2026-12-02T14:08:00Z",
      agent: "Pi",
      harness: "pi",
      person: "Priya Nair",
      outcome: "success",
      title: "Markdown, then a sanitizer",
      text: "The changelog body is markdown, not HTML. Rationale: HTML from customers is a stored-XSS path, and markdown covers headings, links, and lists. We render markdown on read with a sanitizer.",
      cwd: "/home/priya/brindle"
    },
    {
      id: "s16",
      topic: "migration",
      date: "2026-12-03",
      ts: "2026-12-03T18:27:00Z",
      agent: "Codex",
      harness: "codex",
      person: "Marcus Bell",
      outcome: "failed",
      title: "A locked rewrite blocked signups",
      text: "A migration that rewrote the changelog table under a lock failed in staging. Signups blocked for the whole rewrite. We removed that migration file. Decision: add columns as nullable, backfill in batches of 500, then set not null. Do not lock the changelog table for a rewrite.",
      retry: "rewrite the changelog table under a lock",
      cwd: "/home/marcus/brindle"
    },
    {
      id: "s17",
      topic: "api-keys",
      date: "2026-12-04",
      ts: "2026-12-04T10:02:00Z",
      agent: "Claude Code",
      harness: "claude",
      person: "Ava Lin",
      outcome: "success",
      title: "API keys stored as a hash",
      text: "The public API uses a workspace API key in the Authorization bearer header. Keys are stored as a hash. A prefix of 8 characters is shown in the UI so a person can tell keys apart. The full key is shown once, at create.",
      cwd: "/home/ava/brindle"
    },
    {
      id: "s18",
      topic: "flags",
      date: "2026-12-05",
      ts: "2026-12-05T15:36:00Z",
      agent: "Pi",
      harness: "pi",
      person: "Priya Nair",
      outcome: "reverted",
      title: "A flag SDK blocked boot",
      text: "Tried a third-party feature-flag service for the markdown editor. Reverted. The flag SDK blocked boot when its network call timed out, and the editor is not optional. Decision: a workspace column editor_v2 boolean, default false. No remote flag service.",
      retry: "call a third-party feature-flag service during boot",
      cwd: "/home/priya/brindle"
    }
  ];

  var PRESETS = [
    {
      id: "webhook",
      label: "Webhook signatures",
      question: "Why did we stop comparing webhook signatures with string equality?",
      memoryOff: WEBHOOK_OFF,
      failureId: "s04",
      laterId: "s05"
    },
    {
      id: "email",
      label: "Welcome email",
      question: "Should the welcome email run inside the web process?",
      memoryOff: EMAIL_OFF,
      failureId: "s06",
      laterId: "s07"
    },
    {
      id: "database",
      label: "Postgres vs SQLite",
      question: "Why Postgres instead of SQLite?",
      memoryOff: DATABASE_OFF,
      failureId: "s02",
      laterId: "s03"
    },
    {
      id: "trial",
      label: "Trial length",
      question: "Why is the free trial 14 days and not 7?",
      memoryOff: TRIAL_OFF,
      failureId: "s08",
      laterId: "s09"
    },
    {
      id: "cards",
      label: "Card numbers",
      question: "What happened to the test card number in the checkout fixture?",
      memoryOff: CARDS_OFF,
      failureId: "s10",
      laterId: "s11"
    }
  ];

  function byId(id) {
    var i;
    for (i = 0; i < SESSIONS.length; i++) {
      if (SESSIONS[i].id === id) return SESSIONS[i];
    }
    return null;
  }

  function formatDate(iso) {
    var parts = String(iso || "").split("-");
    if (parts.length < 3) return String(iso || "");
    return Number(parts[2]) + " " + MONTHS[Number(parts[1]) - 1] + " " + parts[0];
  }

  function stem(token) {
    if (NO_STEM[token]) return token;
    if (token.length > 4 && token.charAt(token.length - 1) === "s" && token.slice(-2) !== "ss") {
      return token.slice(0, -1);
    }
    return token;
  }

  function tokenize(text) {
    var found = String(text || "").toLowerCase().match(/[a-z0-9]+/g) || [];
    var out = [];
    var seen = {};
    var i;
    for (i = 0; i < found.length; i++) {
      var token = found[i];
      if (STOP[token]) continue;
      if (token.length < 2 && !/^[0-9]+$/.test(token)) continue;
      token = stem(token);
      if (!seen[token]) {
        seen[token] = 1;
        out.push(token);
      }
    }
    return out;
  }

  function docTokens(text) {
    var found = String(text || "").toLowerCase().match(/[a-z0-9]+/g) || [];
    var out = [];
    var i;
    for (i = 0; i < found.length; i++) {
      var token = found[i];
      if (STOP[token]) continue;
      if (token.length < 2 && !/^[0-9]+$/.test(token)) continue;
      out.push(stem(token));
    }
    return out;
  }

  function indexCorpus(sessions) {
    var docs = [];
    var df = {};
    var total = 0;
    var i;
    for (i = 0; i < sessions.length; i++) {
      var tokens = docTokens(sessions[i].text + " " + sessions[i].title);
      var tf = {};
      var seen = {};
      var t;
      for (t = 0; t < tokens.length; t++) {
        tf[tokens[t]] = (tf[tokens[t]] || 0) + 1;
        if (!seen[tokens[t]]) {
          seen[tokens[t]] = 1;
          df[tokens[t]] = (df[tokens[t]] || 0) + 1;
        }
      }
      total += tokens.length;
      docs.push({ session: sessions[i], tokens: tokens, tf: tf });
    }
    var n = docs.length || 1;
    var idf = {};
    var term;
    for (term in df) {
      if (Object.prototype.hasOwnProperty.call(df, term)) {
        idf[term] = Math.log(1 + (n - df[term] + 0.5) / (df[term] + 0.5));
      }
    }
    return { docs: docs, idf: idf, avgdl: total / n };
  }

  function bm25(queryTokens, doc, index) {
    var score = 0;
    var i;
    for (i = 0; i < queryTokens.length; i++) {
      var term = queryTokens[i];
      var tf = doc.tf[term] || 0;
      if (!tf || !index.idf[term]) continue;
      var denom = tf + BM25_K1 * (1 - BM25_B + BM25_B * (doc.tokens.length / index.avgdl));
      score += index.idf[term] * (tf * (BM25_K1 + 1)) / denom;
    }
    return score;
  }

  function rank(question, sessions) {
    var queryTokens = tokenize(question);
    var index = indexCorpus(sessions);
    var hits = [];
    var i;
    for (i = 0; i < index.docs.length; i++) {
      var score = bm25(queryTokens, index.docs[i], index);
      if (score > 0) hits.push({ session: index.docs[i].session, score: score });
    }
    hits.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (a.session.date !== b.session.date) return a.session.date < b.session.date ? 1 : -1;
      return a.session.id < b.session.id ? 1 : -1;
    });
    return hits;
  }

  function visibleSessions(mode) {
    if (mode !== "overwrite") return SESSIONS.slice();
    var best = {};
    var i;
    for (i = 0; i < SESSIONS.length; i++) {
      var session = SESSIONS[i];
      var current = best[session.topic];
      if (!current || session.date > current.date || (session.date === current.date && session.id > current.id)) {
        best[session.topic] = session;
      }
    }
    var kept = [];
    for (i = 0; i < SESSIONS.length; i++) {
      if (best[SESSIONS[i].topic] === SESSIONS[i]) kept.push(SESSIONS[i]);
    }
    return kept;
  }

  function outcomeCounts(sessions) {
    var counts = { success: 0, failed: 0, reverted: 0, total: 0 };
    var i;
    for (i = 0; i < sessions.length; i++) {
      counts[sessions[i].outcome] += 1;
      counts.total += 1;
    }
    return counts;
  }

  function memoryOff(question) {
    var q = String(question || "").toLowerCase();
    var i;
    for (i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].question.toLowerCase() === q) return PRESETS[i].memoryOff;
    }
    if (/string equality|===|webhook/.test(q)) return WEBHOOK_OFF;
    if (/welcome/.test(q) && /email/.test(q)) return EMAIL_OFF;
    if (/sqlite/.test(q) || (/postgres/.test(q) && /database|sqlite/.test(q))) return DATABASE_OFF;
    if (/trial/.test(q) && (/7|14|day/.test(q))) return TRIAL_OFF;
    if (/card|fixture/.test(q)) return CARDS_OFF;
    if (/smtp|relay/.test(q)) return SMTP_OFF;
    return GENERIC_OFF;
  }

  function toJsonl(session) {
    var row = {
      format: 1,
      session_id: session.id,
      turn_uuid: "t-" + session.id,
      seq: 0,
      ts: session.ts,
      role: "assistant",
      harness: session.harness,
      cwd: session.cwd,
      blocks: [{ block_type: "text", text: session.text }]
    };
    return JSON.stringify(row);
  }

  function sourceLine(hit) {
    var session = hit.session;
    return session.agent + " (" + session.person + ") on " + formatDate(session.date) + ", session " + session.id + ", outcome " + session.outcome;
  }

  function ask(question, options) {
    var memory = !options || options.memory !== false;
    var mode = options && options.mode === "overwrite" ? "overwrite" : "append";
    var trimmed = String(question || "").replace(/\s+/g, " ").trim();
    var visible = visibleSessions(mode);
    var visibleIds = {};
    var i;
    for (i = 0; i < visible.length; i++) visibleIds[visible[i].id] = 1;
    var fullHits = trimmed ? rank(trimmed, SESSIONS) : [];
    var hits = memory && trimmed ? rank(trimmed, visible).slice(0, 4) : [];
    var topFull = fullHits[0] || null;
    var warning = null;
    if (topFull && !visibleIds[topFull.session.id]) {
      warning = { session: topFull.session, score: topFull.score, retry: topFull.session.retry || "" };
    }
    var example = byId("s04");
    if (warning) example = warning.session;
    else if (topFull && topFull.session.outcome !== "success") example = topFull.session;
    else {
      for (i = 0; i < fullHits.length; i++) {
        if (fullHits[i].session.outcome !== "success") {
          example = fullHits[i].session;
          break;
        }
      }
    }

    var kind = "empty";
    var answer = "Type a question to search the fictional sessions.";
    if (!trimmed) {
      kind = "empty";
    } else if (!memory) {
      kind = "blind";
      answer = memoryOff(trimmed);
    } else if (!hits.length) {
      kind = "none";
      answer = "No session scored above zero. Keyword overlap with the sessions still in memory is empty, so there is nothing to quote.";
    } else {
      kind = "grounded";
      var parts = ["Grounded answer, quoted from the hits. No model wrote this."];
      var limit = Math.min(3, hits.length);
      for (i = 0; i < limit; i++) {
        parts.push(sourceLine(hits[i]) + ": " + hits[i].session.text);
      }
      if (warning) {
        parts.push("The passages still in memory do not include session " + warning.session.id + ". They do not record why the team stopped. A later agent would retry: " + warning.retry + ".");
      }
      answer = parts.join(" ");
    }

    var note = "";
    if (!trimmed) {
      note = "";
    } else if (!memory && warning) {
      note = "Memory is off, so this answer did not look anything up. Overwrite latest has also dropped session " + warning.session.id + " (" + warning.session.agent + ", " + formatDate(warning.session.date) + ", " + warning.session.outcome + "). Turning memory back on would still miss why the team stopped. A later agent would retry: " + warning.retry + ".";
    } else if (!memory) {
      note = "Memory is off. The sessions are still in the store, and this answer did not read them.";
    } else if (mode === "append" && hits[0] && hits[0].session.outcome !== "success") {
      note = "Append-only kept session " + hits[0].session.id + ". The failure is still in memory, so the answer can name why the team stopped.";
    } else if (mode === "append") {
      note = "Append-only keeps every session. On this question the top passage is still in memory.";
    } else if (warning) {
      note = "Overwrite latest dropped session " + warning.session.id + " (" + warning.session.agent + ", " + formatDate(warning.session.date) + ", " + warning.session.outcome + "). That passage is why the team stopped. The newest note on this topic does not say it. A later agent would retry: " + warning.retry + ".";
    } else {
      note = "Overwrite latest kept the newest session on each topic. The top passage for this question is still that newest note.";
    }

    return {
      question: trimmed,
      memory: memory,
      mode: mode,
      kind: kind,
      answer: answer,
      note: note,
      hits: hits,
      warning: warning,
      counts: outcomeCounts(visible),
      example: {
        session: example,
        jsonl: toJsonl(example),
        kept: !!visibleIds[example.id]
      },
      visibleCount: visible.length
    };
  }

  globalThis.MemoryRecallLab = {
    SOURCE: SOURCE,
    FUNES: FUNES,
    SHOP: SHOP,
    PRODUCT: PRODUCT,
    BM25_K1: BM25_K1,
    BM25_B: BM25_B,
    SESSIONS: SESSIONS,
    PRESETS: PRESETS,
    tokenize: tokenize,
    rank: rank,
    visibleSessions: visibleSessions,
    outcomeCounts: outcomeCounts,
    toJsonl: toJsonl,
    formatDate: formatDate,
    memoryOff: memoryOff,
    ask: ask
  };
})();
