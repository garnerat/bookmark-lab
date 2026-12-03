// Cheap Company Brain Retrieval for Ledgerline Bookkeeping & Tax.
// A fictional practice. Notes, clients, amounts, and ids are made up.
// Keyword stage is BM25, in the spirit of Postgres ts_rank.
// Vector stage is a hand-built concept map, not a model and not pgvector.
// The rerank is a readable weighted sum, not the classifier named Jev.
// Nothing here calls a network.
// Source post: https://x.com/_philliping/status/2127601302066937994
(function () {
  "use strict";

  var SHOP = "Ledgerline Bookkeeping & Tax";
  var SOURCE = "https://x.com/_philliping/status/2127601302066937994";
  var RRF_K = 60;
  var BM25_K1 = 1.2;
  var BM25_B = 0.75;
  var POOL = 20;
  var TOP = 5;

  var WEIGHTS = {
    rrf: 0.22,
    meaning: 0.40,
    client: 0.18,
    recency: 0.16,
    type: 0.10,
    identifier: 0.40,
    current: 0.14
  };

  var CLIENTS = {
    northwind: { name: "Northwind Ceramics", aliases: ["northwind", "ceramics"] },
    harbor: { name: "Harbor Glass Studio", aliases: ["harbor glass", "harbor"] },
    maple: { name: "Maple Street Dental", aliases: ["maple street dental", "maple", "dental"] },
    redbird: { name: "Redbird Catering", aliases: ["redbird", "catering"] },
    plover: { name: "Plover Design Co.", aliases: ["plover"] },
    brightmill: { name: "Brightmill Day School", aliases: ["brightmill"] },
    cobalt: { name: "Cobalt Print Shop", aliases: ["cobalt"] }
  };

  var TYPE_LABELS = {
    invoice: "Invoice",
    deadline: "Deadline",
    engagement: "Engagement",
    "tax-form": "Tax form",
    payroll: "Payroll",
    memo: "Memo",
    policy: "Policy"
  };

  // Codes like INV-4418, LL-1042, and 1099-NEC stay one token.
  // They are intentionally absent from LEX, so the toy vector cannot see them.
  var STOP = {
    a: 1, an: 1, the: 1, of: 1, for: 1, to: 1, and: 1, on: 1, in: 1, is: 1, it: 1,
    be: 1, as: 1, at: 1, or: 1, by: 1, we: 1, our: 1, their: 1, with: 1, from: 1,
    this: 1, that: 1, are: 1, was: 1, were: 1, been: 1, do: 1, does: 1, did: 1,
    what: 1, which: 1, who: 1, when: 1, where: 1, how: 1, its: 1, into: 1, than: 1,
    then: 1, them: 1, they: 1, you: 1, your: 1, not: 1, no: 1, if: 1, but: 1, so: 1,
    about: 1, after: 1, before: 1, over: 1, under: 1, each: 1, per: 1, yet: 1,
    still: 1, has: 1, have: 1, had: 1, will: 1, can: 1, just: 1, once: 1, only: 1,
    out: 1, up: 1, there: 1, here: 1, also: 1, than: 1, any: 1, all: 1, new: 1,
    one: 1, two: 1, the: 1
  };

  var LEX = {
    behind: { arrears: 2.8 },
    outstanding: { arrears: 1.2 },
    unpaid: { arrears: 1 },
    overdue: { arrears: 1 },
    owes: { arrears: 1 },
    owing: { arrears: 1 },
    delinquent: { arrears: 1 },
    bill: { billing: 1 },
    billed: { billing: 1 },
    billing: { billing: 1 },
    invoice: { billing: 1 },
    statement: { billing: 1 },
    balance: { billing: 0.7, arrears: 0.5 },
    paid: { billing: 0.45 },
    payment: { billing: 0.55 },
    amount: { billing: 0.25 },
    books: { books: 1 },
    bookkeeping: { books: 1 },
    close: { books: 0.55 },
    reconciliation: { books: 0.8 },
    reconcile: { books: 0.8 },
    payroll: { payroll: 1 },
    wages: { payroll: 1 },
    "w-2s": { payroll: 1 },
    "w-2": { payroll: 1 },
    withholding: { payroll: 0.7 },
    "sales-tax": { sales_tax: 1.6 },
    tax: { tax: 0.35 },
    meals: { meals_tax: 1 },
    due: { deadline: 1 },
    deadline: { deadline: 1 },
    filing: { deadline: 0.45 },
    filings: { deadline: 0.45 },
    return: { deadline: 0.85 },
    "1099-nec": { form_1099: 1.5 },
    "1099": { form_1099: 0.8 },
    nonemployee: { form_1099: 1.4 },
    compensation: { compensation: 1 },
    contractor: { contractor: 1 },
    contractors: { contractor: 1 },
    freelance: { contractor: 0.8 },
    engagement: { engagement: 1 },
    letter: { engagement: 0.35 },
    scope: { engagement: 1 },
    promise: { engagement: 0.9 },
    promises: { engagement: 0.9 },
    promised: { engagement: 0.9 },
    client: { client: 0.55 },
    clients: { client: 0.55 },
    file: { folder: 1 },
    files: { folder: 1 },
    folder: { folder: 1 },
    cabinet: { folder: 0.6 },
    northwind: { client_northwind: 1 },
    ceramics: { client_northwind: 0.7 },
    harbor: { client_harbor: 1 },
    glass: { client_harbor: 0.75 },
    maple: { client_maple: 1 },
    dental: { client_maple: 1 },
    redbird: { client_redbird: 1 },
    catering: { client_redbird: 0.7 },
    plover: { client_plover: 1 },
    brightmill: { client_brightmill: 1 },
    cobalt: { client_cobalt: 1 },
    superseded: { stale_flag: 1 },
    changed: { stale_flag: 0.65 },
    old: { stale_flag: 0.45 }
  };

  var NOTES = [
    {
      id: "n01", date: "2026-03-18", type: "invoice", client: "northwind", status: "current",
      text: "INV-4418 covers March bookkeeping for Northwind Ceramics. Amount 640. Paid by check on 2 April."
    },
    {
      id: "n02", date: "2026-01-09", type: "invoice", client: "harbor", status: "current",
      text: "INV-2201 is the January invoice for Harbor Glass Studio payroll filings. Amount 880. Paid."
    },
    {
      id: "n03", date: "2025-11-02", type: "invoice", client: "maple", status: "current",
      text: "INV-3302 monthly invoice for Maple Street Dental, bookkeeping plus sales tax. Amount 720. Paid."
    },
    {
      id: "n04", date: "2026-06-14", type: "invoice", client: "redbird", status: "current",
      text: "INV-5104 June invoice for Redbird Catering. Tips reporting and meals tax. Amount 540. Paid in July."
    },
    {
      id: "n05", date: "2026-09-30", type: "memo", client: "northwind", status: "current",
      text: "Northwind Ceramics has an outstanding balance. The statement is still open after the September close. No payment received."
    },
    {
      id: "n06", date: "2026-08-01", type: "policy", client: "plover", status: "current",
      text: "Send the new client a bill once the engagement letter is signed. Plover Design Co. has not been billed yet."
    },
    {
      id: "n07", date: "2024-05-20", type: "memo", client: "maple", status: "current",
      text: "Maple Street Dental asked us to bill the second location separately once the lease starts."
    },
    {
      id: "n08", date: "2025-02-01", type: "policy", client: null, status: "current",
      text: "A bill is the monthly invoice. Send the invoice with the statement. The statement shows the amount billed."
    },
    {
      id: "n09", date: "2025-02-02", type: "policy", client: null, status: "current",
      text: "Every invoice is a bill. The billed amount sits on the statement. Keep the invoice next to the bill."
    },
    {
      id: "n10", date: "2025-02-03", type: "policy", client: null, status: "current",
      text: "Billing means the invoice, the bill, and the statement. Record the amount billed on the invoice."
    },
    {
      id: "n11", date: "2025-02-04", type: "policy", client: null, status: "current",
      text: "The invoice copy is the bill the client sees. File the statement with the invoice. Billing is that pair."
    },
    {
      id: "n12", date: "2025-02-05", type: "policy", client: null, status: "current",
      text: "When someone asks what was billed, start from the invoice and the statement, then the bill total."
    },
    {
      id: "n13", date: "2024-09-01", type: "policy", client: null, status: "current",
      text: "Do not describe a payment as a bill. The bill is the invoice. The payment closes the statement."
    },
    {
      id: "n14", date: "2026-02-11", type: "tax-form", client: "redbird", status: "current",
      text: "Issued 1099-NEC to the weekend photographer and the dishwasher tech at Redbird Catering. Tax year 2025. E-filed."
    },
    {
      id: "n15", date: "2026-01-28", type: "tax-form", client: "cobalt", status: "current",
      text: "1099-NEC issued to the freelance press operator at Cobalt Print Shop for 2025. E-filed."
    },
    {
      id: "n16", date: "2026-02-02", type: "tax-form", client: "brightmill", status: "current",
      text: "No 1099-NEC for Brightmill Day School. Everyone there is an employee. W-2s only for 2025."
    },
    {
      id: "n17", date: "2025-12-04", type: "policy", client: null, status: "current",
      text: "Staff compensation reviews happen in December. The form is a paper sheet in June Hale's desk drawer."
    },
    {
      id: "n18", date: "2023-04-12", type: "deadline", client: "harbor", status: "superseded",
      text: "Harbor Glass Studio sales tax return is due on the 20th. Submit the sales tax return by the 20th of each month. The sales tax deadline is the 20th."
    },
    {
      id: "n19", date: "2026-02-03", type: "deadline", client: "harbor", status: "current",
      text: "Harbor Glass Studio sales tax filing date changed to the 15th. The return is now due on the 15th. The old 20th sales tax date is superseded."
    },
    {
      id: "n20", date: "2026-01-06", type: "deadline", client: "brightmill", status: "current",
      text: "Brightmill Day School payroll tax deposit is due on the 15th each month."
    },
    {
      id: "n21", date: "2026-01-08", type: "deadline", client: "plover", status: "current",
      text: "Plover Design Co. quarterly estimated tax is due 15 January, 15 April, 15 June, and 15 September."
    },
    {
      id: "n22", date: "2025-08-19", type: "deadline", client: "redbird", status: "current",
      text: "Redbird Catering meals tax return is due the 20th of the following month."
    },
    {
      id: "n23", date: "2026-01-15", type: "engagement", client: "maple", status: "current",
      text: "Maple Street Dental signed the scope memo on 15 January 2026. Monthly books, sales tax filings, and payroll are in scope. The personal taxes are out of scope."
    },
    {
      id: "n24", date: "2025-03-01", type: "engagement", client: "northwind", status: "current",
      text: "Engagement letter for Northwind Ceramics covers monthly bookkeeping only. No payroll and no sales tax. The owner's own taxes are separate."
    },
    {
      id: "n25", date: "2024-11-20", type: "engagement", client: "harbor", status: "current",
      text: "Engagement letter for Harbor Glass Studio. The engagement letter promises payroll, sales tax, and the annual income statement. The engagement letter says the owner's own taxes are separate."
    },
    {
      id: "n26", date: "2024-01-09", type: "policy", client: null, status: "current",
      text: "We promise a ten day turnaround on questions. This promise is office policy. The promise is not written in any engagement letter."
    },
    {
      id: "n27", date: "2026-04-04", type: "memo", client: "northwind", status: "current",
      text: "Client id LL-1042 is Northwind Ceramics. Primary contact is Robin Pell, the owner. Monthly books. The entity is an LLC."
    },
    {
      id: "n28", date: "2025-06-02", type: "policy", client: null, status: "current",
      text: "Each client file has a folder in the cabinet. The folder is the file."
    },
    {
      id: "n29", date: "2025-06-03", type: "policy", client: null, status: "current",
      text: "Open the client file before you answer. The file lives in the folder for that client. Check the folder first."
    },
    {
      id: "n30", date: "2025-06-04", type: "policy", client: null, status: "current",
      text: "The client folder is the file of record. If it is not in the folder, it is not in the file."
    },
    {
      id: "n31", date: "2025-06-05", type: "policy", client: null, status: "current",
      text: "Label every client folder on the tab. Keep the file in that folder. Do not leave a file on the desk."
    },
    {
      id: "n32", date: "2025-06-06", type: "policy", client: null, status: "current",
      text: "A client file is one folder. New pages go in the front of the file. Earlier pages stay in the folder."
    },
    {
      id: "n33", date: "2026-05-12", type: "payroll", client: "redbird", status: "current",
      text: "Redbird Catering runs payroll every other Friday. Sam Okonkwo submits hours on Thursday."
    },
    {
      id: "n34", date: "2026-07-22", type: "memo", client: "cobalt", status: "current",
      text: "Cobalt Print Shop switched from cash to accrual in July 2026. Priya Shah noted it in the July close."
    },
    {
      id: "n35", date: "2025-10-01", type: "memo", client: "plover", status: "current",
      text: "Plover Design Co. client id is LL-1202. Contact is Ellis Cho. Quarterly books, no payroll."
    },
    {
      id: "n36", date: "2026-10-16", type: "memo", client: "brightmill", status: "current",
      text: "Brightmill Day School board meets the first Tuesday. June Hale attends only if a payroll question is on the agenda."
    },
    {
      id: "n37", date: "2023-11-02", type: "invoice", client: "harbor", status: "superseded",
      text: "INV-1008 was the 2023 setup invoice for Harbor Glass Studio. Amount 400. Replaced by the monthly arrangement."
    },
    {
      id: "n38", date: "2026-11-20", type: "deadline", client: "maple", status: "current",
      text: "Maple Street Dental fourth-quarter estimated tax is due 15 January 2027. Priya Shah prepares it in December."
    }
  ];

  var PRESETS = [
    {
      id: "arrears",
      label: "Behind on a bill",
      question: "Which client is behind on their bill?",
      point: "Keyword looks for bill and behind. The note says outstanding balance and statement. The toy vector was told those are the same idea, so vector and the rerank surface Northwind. Keyword surfaces a note about a bill that has not been sent.",
      useful: ["n05"]
    },
    {
      id: "invoice",
      label: "Invoice INV-4418",
      question: "What was billed on INV-4418?",
      point: "The toy vector has no dimension for INV-4418, so it returns generic billing policy. Keyword treats that rare token like a Postgres tsquery hit. The rerank keeps the note that actually contains the number.",
      useful: ["n01"]
    },
    {
      id: "clientid",
      label: "Client LL-1042",
      question: "Pull the file for client id LL-1042.",
      point: "LL-1042 is a client id, not a concept. Vector search returns the cabinet rules about files and folders. Keyword and the rerank return the Northwind memo that carries that id.",
      useful: ["n27"]
    },
    {
      id: "form",
      label: "Nonemployee form",
      question: "Who needs a nonemployee form?",
      point: "The notes say 1099-NEC and never say nonemployee. Keyword matches a staff compensation form in a desk drawer. The toy vector maps nonemployee and 1099-NEC to one concept. It also surfaces the Brightmill note that says no 1099-NEC was filed. The toy rerank cannot see the word no.",
      useful: ["n14", "n15"]
    },
    {
      id: "deadline",
      label: "Sales tax due date",
      question: "When is the Harbor Glass sales tax return due?",
      point: "The 2023 note repeats sales tax, return, and due, and it is marked superseded. Keyword and the vector still rank it first. Recency and that flag are what move the February 2026 note up. Uncheck the date features and the old 20th comes back.",
      useful: ["n19"],
      trap: "n18"
    },
    {
      id: "scope",
      label: "Engagement scope",
      question: "What did we promise Maple Street Dental in the engagement letter?",
      point: "Keyword chases promise and engagement letter, and lands on office policy. Maple's note says scope, not promise. The toy vector treats scope and engagement as one idea, and client match keeps Maple Street Dental ahead of the other letters.",
      useful: ["n23"]
    }
  ];

  function tokenize(text) {
    var lower = String(text || "").toLowerCase().replace(/sales tax/g, "sales-tax");
    var found = lower.match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) || [];
    var out = [];
    var i;
    for (i = 0; i < found.length; i++) {
      if (!STOP[found[i]] && found[i].length > 1) out.push(found[i]);
    }
    return out;
  }

  function isIdentifier(token) {
    return /^(?:inv-\d+|ll-\d+|\d{3,}-[a-z0-9]+)$/.test(token);
  }

  function addWeights(bag, weights, times) {
    var key;
    for (key in weights) {
      if (Object.prototype.hasOwnProperty.call(weights, key)) {
        bag[key] = (bag[key] || 0) + weights[key] * times;
      }
    }
  }

  function embed(tokens) {
    var bag = {};
    var counts = {};
    var i;
    for (i = 0; i < tokens.length; i++) {
      counts[tokens[i]] = (counts[tokens[i]] || 0) + 1;
    }
    var token;
    for (token in counts) {
      if (Object.prototype.hasOwnProperty.call(counts, token) && LEX[token]) {
        addWeights(bag, LEX[token], counts[token]);
      }
    }
    var norm = 0;
    var key;
    for (key in bag) {
      if (Object.prototype.hasOwnProperty.call(bag, key)) norm += bag[key] * bag[key];
    }
    norm = Math.sqrt(norm);
    return { bag: bag, norm: norm };
  }

  function cosine(a, b) {
    if (!a.norm || !b.norm) return 0;
    var dot = 0;
    var key;
    for (key in a.bag) {
      if (Object.prototype.hasOwnProperty.call(a.bag, key) && b.bag[key]) {
        dot += a.bag[key] * b.bag[key];
      }
    }
    return dot / (a.norm * b.norm);
  }

  function dayNumber(iso) {
    var parts = iso.split("-");
    return Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])) / 86400000;
  }

  function prepare() {
    var docs = NOTES.map(function (note) {
      return {
        note: note,
        tokens: tokenize(note.text),
        day: dayNumber(note.date)
      };
    });
    var i;
    var df = {};
    var totalLen = 0;
    for (i = 0; i < docs.length; i++) {
      totalLen += docs[i].tokens.length;
      var seen = {};
      var t;
      for (t = 0; t < docs[i].tokens.length; t++) {
        var token = docs[i].tokens[t];
        if (!seen[token]) {
          seen[token] = 1;
          df[token] = (df[token] || 0) + 1;
        }
      }
      var tf = {};
      for (t = 0; t < docs[i].tokens.length; t++) {
        tf[docs[i].tokens[t]] = (tf[docs[i].tokens[t]] || 0) + 1;
      }
      docs[i].tf = tf;
      docs[i].vector = embed(docs[i].tokens);
    }
    var n = docs.length;
    var avgdl = totalLen / n;
    var idf = {};
    var term;
    for (term in df) {
      if (Object.prototype.hasOwnProperty.call(df, term)) {
        idf[term] = Math.log(1 + (n - df[term] + 0.5) / (df[term] + 0.5));
      }
    }
    var days = docs.map(function (doc) { return doc.day; });
    var minDay = Math.min.apply(Math, days);
    var maxDay = Math.max.apply(Math, days);
    return { docs: docs, idf: idf, avgdl: avgdl, n: n, minDay: minDay, maxDay: maxDay };
  }

  var INDEX = prepare();

  function bm25(queryTokens, doc) {
    var score = 0;
    var seen = {};
    var i;
    for (i = 0; i < queryTokens.length; i++) {
      var term = queryTokens[i];
      if (seen[term]) continue;
      seen[term] = 1;
      var tf = doc.tf[term] || 0;
      if (!tf || !INDEX.idf[term]) continue;
      var denom = tf + BM25_K1 * (1 - BM25_B + BM25_B * (doc.tokens.length / INDEX.avgdl));
      score += INDEX.idf[term] * (tf * (BM25_K1 + 1)) / denom;
    }
    return score;
  }

  function clientsIn(text) {
    var lower = String(text || "").toLowerCase();
    var found = [];
    var id;
    for (id in CLIENTS) {
      if (!Object.prototype.hasOwnProperty.call(CLIENTS, id)) continue;
      var aliases = CLIENTS[id].aliases;
      var a;
      for (a = 0; a < aliases.length; a++) {
        var alias = aliases[a];
        var pattern = new RegExp("(^|[^a-z])" + alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^a-z]|$)");
        if (pattern.test(lower)) {
          found.push(id);
          break;
        }
      }
    }
    return found;
  }

  function guessType(query) {
    var q = String(query || "").toLowerCase();
    if (/inv-\d/.test(q) || /billed|billing|invoice/.test(q)) return "invoice";
    if (/1099|nonemployee/.test(q)) return "tax-form";
    if (/due|deadline|when is/.test(q)) return "deadline";
    if (/engagement|promise|scope/.test(q)) return "engagement";
    if (/ll-\d|client id|pull the file/.test(q)) return "memo";
    if (/behind|outstanding|unpaid|owes/.test(q)) return "memo";
    return null;
  }

  function rankList(rows, scoreKey) {
    var copy = rows.slice().sort(function (a, b) {
      if (b[scoreKey] !== a[scoreKey]) return b[scoreKey] - a[scoreKey];
      if (a.note.id < b.note.id) return -1;
      if (a.note.id > b.note.id) return 1;
      return 0;
    });
    var ranked = [];
    var i;
    for (i = 0; i < copy.length; i++) {
      if (copy[i][scoreKey] <= 0) continue;
      ranked.push({
        note: copy[i].note,
        score: copy[i][scoreKey],
        rank: ranked.length + 1
      });
    }
    return ranked;
  }

  function byId(list) {
    var map = {};
    var i;
    for (i = 0; i < list.length; i++) map[list[i].note.id] = list[i];
    return map;
  }

  function topIds(list, n) {
    return list.slice(0, n || TOP).map(function (row) { return row.note.id; });
  }

  function round3(value) {
    return Math.round(value * 1000) / 1000;
  }

  function search(query, options) {
    var opts = options || {};
    var maintenance = opts.maintenance !== false;
    var text = String(query || "").trim();
    var queryTokens = tokenize(text);
    var queryVector = embed(queryTokens);
    var wantedType = guessType(text);
    var wantedClients = clientsIn(text);
    var identifiers = {};
    var i;
    for (i = 0; i < queryTokens.length; i++) {
      if (isIdentifier(queryTokens[i])) identifiers[queryTokens[i]] = 1;
    }

    var scored = INDEX.docs.map(function (doc) {
      return {
        note: doc.note,
        doc: doc,
        kw: bm25(queryTokens, doc),
        vec: cosine(queryVector, doc.vector)
      };
    });

    var keyword = rankList(scored, "kw").slice(0, POOL);
    var vector = rankList(scored, "vec").slice(0, POOL);
    var kwMap = byId(keyword);
    var vecMap = byId(vector);
    var raw = {};
    scored.forEach(function (row) {
      raw[row.note.id] = row;
    });
    var ids = {};
    keyword.forEach(function (row) { ids[row.note.id] = row.note; });
    vector.forEach(function (row) { ids[row.note.id] = row.note; });

    var fused = [];
    var id;
    for (id in ids) {
      if (!Object.prototype.hasOwnProperty.call(ids, id)) continue;
      var kw = kwMap[id];
      var vec = vecMap[id];
      var rrf = 0;
      if (kw) rrf += 1 / (RRF_K + kw.rank);
      if (vec) rrf += 1 / (RRF_K + vec.rank);
      fused.push({
        note: ids[id],
        rrf: rrf,
        kwRank: kw ? kw.rank : null,
        vecRank: vec ? vec.rank : null,
        kwScore: raw[id] ? raw[id].kw : 0,
        vecScore: raw[id] ? raw[id].vec : 0
      });
    }
    fused.sort(function (a, b) {
      if (b.rrf !== a.rrf) return b.rrf - a.rrf;
      if (a.note.id < b.note.id) return -1;
      if (a.note.id > b.note.id) return 1;
      return 0;
    });

    var maxRrf = fused.length ? fused[0].rrf : 1;
    var docById = {};
    INDEX.docs.forEach(function (doc) { docById[doc.note.id] = doc; });

    var hybrid = fused.map(function (row) {
      var doc = docById[row.note.id];
      var hasId = 0;
      var token;
      for (token in identifiers) {
        if (Object.prototype.hasOwnProperty.call(identifiers, token) && doc.tf[token]) hasId = 1;
      }
      var clientHit = 0;
      if (row.note.client && wantedClients.indexOf(row.note.client) !== -1) clientHit = 1;
      var span = INDEX.maxDay - INDEX.minDay || 1;
      var recency = (doc.day - INDEX.minDay) / span;
      var typeHit = wantedType && row.note.type === wantedType ? 1 : 0;
      var current = row.note.status === "current" ? 1 : 0;
      var features = {
        rrf: maxRrf ? row.rrf / maxRrf : 0,
        meaning: row.vecScore,
        client: clientHit,
        recency: recency,
        type: typeHit,
        identifier: hasId,
        current: current
      };
      var parts = {
        rrf: WEIGHTS.rrf * features.rrf,
        meaning: WEIGHTS.meaning * features.meaning,
        client: WEIGHTS.client * features.client,
        recency: maintenance ? WEIGHTS.recency * features.recency : 0,
        type: WEIGHTS.type * features.type,
        identifier: WEIGHTS.identifier * features.identifier,
        current: maintenance ? WEIGHTS.current * features.current : 0
      };
      var finalScore = 0;
      var key;
      for (key in parts) {
        if (Object.prototype.hasOwnProperty.call(parts, key)) finalScore += parts[key];
      }
      return {
        note: row.note,
        rrf: row.rrf,
        kwRank: row.kwRank,
        vecRank: row.vecRank,
        kwScore: row.kwScore,
        vecScore: row.vecScore,
        features: features,
        parts: parts,
        score: finalScore
      };
    });
    hybrid.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (a.note.id < b.note.id) return -1;
      if (a.note.id > b.note.id) return 1;
      return 0;
    });
    hybrid.forEach(function (row, index) { row.rank = index + 1; });

    return {
      query: text,
      empty: text.length === 0,
      maintenance: maintenance,
      wantedType: wantedType,
      wantedClients: wantedClients,
      keyword: keyword,
      vector: vector,
      fused: fused,
      hybrid: hybrid,
      top: {
        keyword: topIds(keyword),
        vector: topIds(vector),
        hybrid: topIds(hybrid)
      }
    };
  }

  function noteById(id) {
    var i;
    for (i = 0; i < NOTES.length; i++) if (NOTES[i].id === id) return NOTES[i];
    return null;
  }

  function clientName(id) {
    return CLIENTS[id] ? CLIENTS[id].name : "Internal";
  }

  function typeLabel(type) {
    return TYPE_LABELS[type] || type;
  }

  function formatDay(iso) {
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var parts = iso.split("-");
    return Number(parts[2]) + " " + months[Number(parts[1]) - 1] + " " + parts[0];
  }

  function formulaLine(maintenance) {
    var parts = [
      WEIGHTS.rrf.toFixed(2) + " fusion",
      WEIGHTS.meaning.toFixed(2) + " meaning",
      WEIGHTS.client.toFixed(2) + " client",
      WEIGHTS.identifier.toFixed(2) + " exact id",
      WEIGHTS.type.toFixed(2) + " note type"
    ];
    if (maintenance) {
      parts.push(WEIGHTS.recency.toFixed(2) + " age");
      parts.push(WEIGHTS.current.toFixed(2) + " still current");
    }
    return "Rerank = " + parts.join(" + ") + ".";
  }

  function containsId(list, id) {
    var i;
    for (i = 0; i < list.length; i++) if (list[i] === id) return true;
    return false;
  }

  globalThis.HybridMemory = {
    SHOP: SHOP,
    SOURCE: SOURCE,
    RRF_K: RRF_K,
    BM25_K1: BM25_K1,
    BM25_B: BM25_B,
    POOL: POOL,
    TOP: TOP,
    WEIGHTS: WEIGHTS,
    CLIENTS: CLIENTS,
    NOTES: NOTES,
    PRESETS: PRESETS,
    tokenize: tokenize,
    search: search,
    noteById: noteById,
    clientName: clientName,
    typeLabel: typeLabel,
    formatDay: formatDay,
    round3: round3,
    formulaLine: formulaLine,
    containsId: containsId,
    guessType: guessType
  };
})();
