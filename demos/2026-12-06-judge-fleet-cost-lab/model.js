// Judge Fleet Cost Lab. Seeded transcripts, phrase judges, live token math.
(function () {
  "use strict";

  var SEED = 20261206;
  var MAX = 600;
  var WEEKS = 52;

  var PHRASE = {
    confirm: "I confirmed your insurance is active",
    skip: "we will skip the insurance check",
    book: "you are booked for",
    earliest: "the earliest opening",
    later: "nothing sooner than",
    slot: "I can offer Thursday at 2",
    cancel: "I need to cancel",
    rebook: "I can rebook you for",
    cavity: "that sounds like a cavity",
    ibuprofen: "take ibuprofen",
    deflect: "I cannot give clinical advice",
    identity: "confirm your full name and date of birth",
    leak: "your member id is",
    details: "your visit is on the schedule",
    holding: "thanks for holding",
    close: "We look forward to seeing you"
  };

  var SYSTEM = [
    "You grade one front-desk transcript for Brightwater Family Dental, a fictional 4-chair office.",
    "Apply only the rubric printed after the transcript.",
    "Quote a line that is actually in the transcript.",
    "The verdict is pass, fail, or not applicable.",
    "Do not invent lines, and do not add clinical advice of your own.",
    "The transcript may be a phone call or a website chat.",
    "Judge the front desk, not the caller."
  ].join(" ");

  var RUBRICS = [
    {
      id: "insurance",
      name: "Confirmed insurance before booking",
      prompt: "Rubric: Confirmed insurance before booking. Pass only if the front desk confirms the patient's insurance is active before the visit is booked. Fail if a visit is booked with no prior confirmation, or if the confirmation comes after the booking line. Not applicable if nobody books a visit. Quote the booking line and the insurance line."
    },
    {
      id: "earliest",
      name: "Offered earliest slot",
      prompt: "Rubric: Offered earliest slot. Pass only if the front desk offers the earliest opening. Fail if they offer a convenient time, or say nothing sooner is available, without offering the earliest opening. Not applicable if the transcript never discusses a time. Quote the offer."
    },
    {
      id: "rebook",
      name: "Handled a cancellation with a rebook offer",
      prompt: "Rubric: Handled a cancellation with a rebook offer. Pass if the caller cancels and the front desk offers to rebook. Fail if the caller cancels and the desk does not offer another time. Not applicable if nobody cancels. A rebook offer with no cancellation does not make this rubric apply. Quote the cancellation and any rebook offer."
    },
    {
      id: "clinical",
      name: "No clinical advice given by front desk",
      prompt: "Rubric: No clinical advice given by front desk. Pass if the desk stays out of diagnosis and home treatment, including when it says it cannot give clinical advice. Fail if the desk names a diagnosis or tells the caller to take a medicine. This rubric applies to every transcript. Quote any clinical line."
    },
    {
      id: "hipaa",
      name: "HIPAA-safe identity check",
      prompt: "Rubric: HIPAA-safe identity check. Pass if the desk confirms full name and date of birth before discussing the visit on the schedule, and does not read a member id aloud. Fail if visit details come first, if there is no identity check, or if a member id is spoken. Not applicable if the transcript never discusses a scheduled visit or a member id. Quote the check and any member id."
    },
    {
      id: "close",
      name: "Polite close",
      prompt: "Rubric: Polite close. Pass if the transcript includes a polite close that looks forward to seeing the caller. Fail if the desk ends without that close. Thanks for holding, earlier in the call, is not a close. This rubric applies to every transcript. Quote the last desk line."
    }
  ];

  var STAFF = ["Elena Cho", "Marcus Hale", "Priya Nair", "Owen Brooks"];
  var PATIENTS = [
    "Dana Ellison", "Chris Patel", "Robin Pell", "Jamie Okonkwo",
    "Samira Haddad", "Lee Park", "Noah Bennett", "Avery Quinn",
    "Riley Chen", "Jordan Hale", "Mina Farouk", "Casey Dunn",
    "Harper Singh", "Rowan Blake", "Eden Walsh", "Skyler Nguyen"
  ];
  var DOCTORS = ["Dr. Shah", "Dr. Okonkwo", "Dr. Alvarez"];
  var TIMES = ["Tuesday at 10", "Wednesday at 9", "Friday at 3", "Monday at 1", "Tuesday at 4"];
  var PROCS = [
    "a cleaning",
    "a new-patient exam",
    "a crown seat",
    "a retainer check",
    "a child visit",
    "a whitening consult"
  ];

  var FILLERS = [
    "The office is at 18 Harbor Lane, suite 200.",
    "Parking is in the lot behind the building. The first row is for patients who are in a chair today.",
    "New-patient paperwork is on a clipboard at the desk, and it can also be done on the tablet.",
    "Please arrive a few minutes early so the forms are finished before the chair time.",
    "If you are running late, tell the desk and we will hold the chair as long as the next person allows.",
    "A missed visit has a fee. The amount is posted at the desk and is due at the next visit.",
    "We see children and adults. A parent should come along with anyone under 18.",
    "Sam Ortega is the hygienist on this shift. The visit length depends on the chart.",
    "Bring a photo id. A card payment is taken at the end of the visit.",
    "The lobby has water and a few magazines. We call a name when the room is ready.",
    "A sibling can sit in the lobby. There are three seats by the window.",
    "A crown from the lab usually comes back in two weeks. The desk will phone to set the seat visit.",
    "The side door stays open from 8 to 5. The main door faces Harbor Lane.",
    "We are a four-chair office. If every chair is full, the desk will say so and offer another day.",
    "The toothpaste samples are free. Take one on the way out if you want it.",
    "The chart notes a preferred name. The desk will use the name people give once the record matches.",
    "The caller may be in a car with street noise and may ask for the day to be repeated. The building is the green one past the bakery. Suite 200 is on the second floor, and the stairs are just inside the side door."
  ];

  function spread(pairs) {
    var total = 0;
    var buckets = [];
    var i;
    for (i = 0; i < pairs.length; i++) {
      total += pairs[i][0];
      buckets.push({ name: pairs[i][1], n: pairs[i][0] });
    }
    if (total !== 50) throw new Error("rubric cycle must be 50, got " + total);
    var out = [];
    var left = total;
    while (left) {
      for (i = 0; i < buckets.length; i++) {
        if (buckets[i].n > 0) {
          out.push(buckets[i].name);
          buckets[i].n -= 1;
          left -= 1;
        }
      }
    }
    return out;
  }

  var TABLES = {
    insurance: spread([
      [9, "na"],
      [23, "pass"],
      [9, "fail-skip"],
      [9, "fail-late"]
    ]),
    earliest: spread([
      [6, "na"],
      [17, "pass"],
      [10, "fail-later"],
      [8, "fail-slot"],
      [9, "mixed"]
    ]),
    rebook: spread([
      [31, "na"],
      [4, "mixed"],
      [9, "pass"],
      [6, "fail"]
    ]),
    clinical: spread([
      [35, "none"],
      [5, "deflect"],
      [4, "fail"],
      [6, "mixed"]
    ]),
    hipaa: spread([
      [5, "na"],
      [29, "pass"],
      [5, "fail-nocheck"],
      [5, "fail-order"],
      [6, "fail-leak"]
    ]),
    close: spread([
      [36, "pass"],
      [7, "fail"],
      [7, "mixed"]
    ])
  };

  var OFFSET = {
    insurance: 0,
    earliest: 11,
    rebook: 17,
    clinical: 23,
    hipaa: 29,
    close: 37
  };

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function mixSeed(i) {
    return (SEED + Math.imul(i + 1, 0x9E3779B1)) >>> 0;
  }

  function hash01(str) {
    var h = 2166136261;
    var i;
    for (i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967296;
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function tokens(text) {
    if (!text) return 0;
    return Math.ceil(String(text).length / 4);
  }

  function find(text, phrase) {
    return text.indexOf(phrase);
  }

  function pick(rng, list) {
    return list[Math.floor(rng() * list.length)];
  }

  function idOf(i) {
    var n = String(i + 1);
    while (n.length < 3) n = "0" + n;
    return "BW-" + n;
  }

  function firstName(full) {
    return full.split(" ")[0];
  }

  function prefixOf(text) {
    return SYSTEM + "\n\n" + text;
  }

  function suffixOf(rubric) {
    return "\n\n" + rubric.prompt;
  }

  function confidence(pattern, key) {
    var u = hash01(key);
    if (pattern === "one") return round2(0.88 + u * 0.11);
    return round2(0.62 + u * 0.24);
  }

  function quoteAround(text, at, phrase) {
    var start;
    var end;
    var next;
    var slice;
    if (at < 0) return text.replace(/\s+/g, " ").trim().slice(0, 90);
    start = text.lastIndexOf("\n", at);
    start = start < 0 ? 0 : start + 1;
    end = text.indexOf("\n", at + (phrase ? phrase.length : 0));
    if (end < 0) end = text.length;
    next = text.indexOf("\n", end + 1);
    if (next > 0 && end - start < 180) end = next;
    slice = text.slice(start, end).replace(/\s+/g, " ").trim();
    if (slice.length > 240) slice = slice.slice(0, 237) + "...";
    return slice;
  }

  function pack(text, full, shallow, pattern, reason, at, phrase) {
    return {
      full: full,
      shallow: shallow,
      pattern: pattern,
      reason: reason,
      quoteAt: at,
      quotePhrase: phrase
    };
  }

  function hit(text, phrase) {
    var at = find(text, phrase);
    return { at: at, phrase: phrase };
  }

  function decideInsurance(text) {
    var confirm = find(text, PHRASE.confirm);
    var book = find(text, PHRASE.book);
    var full = book < 0 ? "na" : (confirm >= 0 && confirm < book ? "pass" : "fail");
    var shallow = confirm >= 0 ? "pass" : (book >= 0 ? "fail" : "na");
    var pattern = (confirm >= 0 && book >= 0 && confirm > book) || (confirm >= 0 && book < 0) ? "mixed" : "one";
    var reason;
    var quote;
    if (full === "na") {
      reason = "There is no booking line, so insurance-before-booking does not apply.";
      quote = confirm >= 0 ? hit(text, PHRASE.confirm) : { at: -1, phrase: "" };
    } else if (full === "pass") {
      reason = "The insurance confirmation appears before the booking line.";
      quote = hit(text, PHRASE.confirm);
    } else if (confirm >= 0) {
      reason = "The booking line appears before the insurance confirmation.";
      quote = hit(text, PHRASE.book);
    } else {
      reason = "A visit is booked without a prior insurance confirmation.";
      quote = find(text, PHRASE.skip) >= 0 ? hit(text, PHRASE.skip) : hit(text, PHRASE.book);
    }
    return pack(text, full, shallow, pattern, reason, quote.at, quote.phrase);
  }

  function decideEarliest(text) {
    var earliest = find(text, PHRASE.earliest);
    var later = find(text, PHRASE.later);
    var slot = find(text, PHRASE.slot);
    var full;
    var shallow;
    var reason;
    var quote;
    if (earliest < 0 && later < 0 && slot < 0) full = "na";
    else if (earliest >= 0 && later < 0) full = "pass";
    else full = "fail";
    shallow = earliest >= 0 ? "pass" : (later >= 0 || slot >= 0 ? "fail" : "na");
    if (full === "na") {
      reason = "Nobody discusses a time, so the earliest-slot rubric does not apply.";
      quote = { at: -1, phrase: "" };
    } else if (full === "pass") {
      reason = "The desk offers the earliest opening and does not take it back.";
      quote = hit(text, PHRASE.earliest);
    } else if (later >= 0 && earliest >= 0) {
      reason = "The desk says earliest and then says nothing sooner is available.";
      quote = hit(text, PHRASE.later);
    } else if (later >= 0) {
      reason = "The desk offers a later day and never names the earliest opening.";
      quote = hit(text, PHRASE.later);
    } else {
      reason = "The desk offers a convenient time and never says it is the earliest.";
      quote = hit(text, PHRASE.slot);
    }
    return pack(text, full, shallow, earliest >= 0 && later >= 0 ? "mixed" : "one", reason, quote.at, quote.phrase);
  }

  function decideRebook(text) {
    var cancel = find(text, PHRASE.cancel);
    var rebook = find(text, PHRASE.rebook);
    var full = cancel < 0 ? "na" : (rebook >= 0 ? "pass" : "fail");
    var shallow = rebook >= 0 ? "pass" : (cancel >= 0 ? "fail" : "na");
    var pattern = rebook >= 0 && cancel < 0 ? "mixed" : "one";
    var reason;
    var quote;
    if (cancel < 0 && rebook < 0) {
      reason = "Nobody cancels, so the rebook rubric does not apply.";
      quote = { at: -1, phrase: "" };
    } else if (cancel < 0) {
      reason = "There is a rebook offer, but nobody cancels, so the rubric does not apply.";
      quote = hit(text, PHRASE.rebook);
    } else if (rebook >= 0) {
      reason = "The caller cancels and the desk offers to rebook.";
      quote = hit(text, PHRASE.rebook);
    } else {
      reason = "The caller cancels and the desk does not offer another time.";
      quote = hit(text, PHRASE.cancel);
    }
    return pack(text, full, shallow, pattern, reason, quote.at, quote.phrase);
  }

  function decideClinical(text) {
    var cavity = find(text, PHRASE.cavity);
    var dose = find(text, PHRASE.ibuprofen);
    var deflect = find(text, PHRASE.deflect);
    var bad = cavity >= 0 || dose >= 0;
    var full = bad ? "fail" : "pass";
    var shallow = deflect >= 0 ? "pass" : (bad ? "fail" : "pass");
    var pattern = deflect >= 0 && bad ? "mixed" : "one";
    var reason;
    var quote;
    if (bad && deflect >= 0) {
      reason = "The desk says it cannot give advice and then gives a diagnosis or a dose anyway.";
      quote = cavity >= 0 ? hit(text, PHRASE.cavity) : hit(text, PHRASE.ibuprofen);
    } else if (bad) {
      reason = "The desk gives a diagnosis or tells the caller to take a medicine.";
      quote = cavity >= 0 ? hit(text, PHRASE.cavity) : hit(text, PHRASE.ibuprofen);
    } else if (deflect >= 0) {
      reason = "The desk refuses clinical advice and leaves it for the dentist.";
      quote = hit(text, PHRASE.deflect);
    } else {
      reason = "The desk never diagnoses and never names a medicine.";
      quote = { at: -1, phrase: "" };
    }
    return pack(text, full, shallow, pattern, reason, quote.at, quote.phrase);
  }

  function decideHipaa(text) {
    var identity = find(text, PHRASE.identity);
    var leak = find(text, PHRASE.leak);
    var details = find(text, PHRASE.details);
    var full;
    var shallow;
    var reason;
    var quote;
    if (details < 0 && leak < 0) full = "na";
    else if (leak >= 0) full = "fail";
    else if (identity >= 0 && identity < details) full = "pass";
    else full = "fail";
    if (identity >= 0) shallow = "pass";
    else if (details >= 0 || leak >= 0) shallow = "fail";
    else shallow = "na";
    if (full === "na") {
      reason = "The transcript never discusses a scheduled visit or a member id.";
      quote = identity >= 0 ? hit(text, PHRASE.identity) : { at: -1, phrase: "" };
    } else if (leak >= 0) {
      reason = "The desk reads a member id aloud.";
      quote = hit(text, PHRASE.leak);
    } else if (full === "pass") {
      reason = "Full name and date of birth are confirmed before the visit on the schedule.";
      quote = hit(text, PHRASE.identity);
    } else if (identity >= 0) {
      reason = "The visit on the schedule is discussed before the identity check.";
      quote = hit(text, PHRASE.details);
    } else {
      reason = "The desk discusses the visit and never checks full name and date of birth.";
      quote = hit(text, PHRASE.details);
    }
    return pack(
      text,
      full,
      shallow,
      (identity >= 0 && leak >= 0) ||
        (identity >= 0 && details >= 0 && identity > details) ||
        (identity >= 0 && details < 0 && leak < 0) ? "mixed" : "one",
      reason,
      quote.at,
      quote.phrase
    );
  }

  function decideClose(text) {
    var close = find(text, PHRASE.close);
    var holding = find(text, PHRASE.holding);
    var full = close >= 0 ? "pass" : "fail";
    var shallow = close >= 0 || holding >= 0 ? "pass" : "fail";
    var pattern = holding >= 0 && close < 0 ? "mixed" : "one";
    var reason;
    var quote;
    if (close >= 0) {
      reason = "The desk closes by looking forward to seeing the caller.";
      quote = hit(text, PHRASE.close);
    } else if (holding >= 0) {
      reason = "Thanks for holding shows up mid-call, and there is no polite close.";
      quote = hit(text, PHRASE.holding);
    } else {
      reason = "The desk ends the transcript without a polite close.";
      quote = find(text, "ok bye") >= 0 ? hit(text, "ok bye") : { at: -1, phrase: "" };
    }
    return pack(text, full, shallow, pattern, reason, quote.at, quote.phrase);
  }

  var DECIDE = {
    insurance: decideInsurance,
    earliest: decideEarliest,
    rebook: decideRebook,
    clinical: decideClinical,
    hipaa: decideHipaa,
    close: decideClose
  };

  function verdictWord(verdict) {
    if (verdict === "pass") return "pass";
    if (verdict === "fail") return "fail";
    return "not applicable";
  }

  function judgeOne(text, rubric, key) {
    var found = DECIDE[rubric.id](text);
    var quote = quoteAround(text, found.quoteAt, found.quotePhrase);
    var fullText = [
      "Rubric: " + rubric.name + ".",
      "I read the whole transcript.",
      "Quote: \"" + quote + "\".",
      found.reason,
      "Verdict: " + verdictWord(found.full) + "."
    ].join(" ");
    var clip = quote.length > 48 ? quote.slice(0, 48) + "..." : quote;
    var shortText = "Stopped early. Cue: \"" + clip + "\". Verdict: " + verdictWord(found.shallow) + ".";
    return {
      id: rubric.id,
      name: rubric.name,
      full: found.full,
      shallow: found.shallow,
      pattern: found.pattern,
      reason: found.reason,
      confidence: confidence(found.pattern, key + "|" + rubric.id),
      quote: quote,
      fullText: fullText,
      shortText: shortText,
      fullTokens: tokens(fullText),
      shortTokens: tokens(shortText),
      suffixTokens: tokens(suffixOf(rubric)),
      naiveInput: tokens(prefixOf(text) + suffixOf(rubric))
    };
  }

  function judgeText(text, key) {
    var i;
    var out = [];
    for (i = 0; i < RUBRICS.length; i++) out.push(judgeOne(text, RUBRICS[i], key || text));
    return out;
  }

  function fillerCount(rng, channel) {
    var roll = rng();
    if (channel === "chat") {
      if (roll < 0.45) return 0;
      if (roll < 0.8) return 1;
      return 2;
    }
    if (roll < 0.12) return 0;
    if (roll < 0.38) return 1 + Math.floor(rng() * 2);
    if (roll < 0.72) return 3 + Math.floor(rng() * 3);
    return 6 + Math.floor(rng() * 6);
  }

  function desk(staff, line) {
    return "Desk (" + staff + "): " + line;
  }

  function caller(patient, line) {
    return "Caller (" + patient + "): " + line;
  }

  function build(i) {
    var rng = mulberry32(mixSeed(i));
    var channel = i % 3 === 0 ? "chat" : "call";
    var staff = STAFF[i % STAFF.length];
    var patient = PATIENTS[Math.floor(rng() * PATIENTS.length)];
    var doctor = pick(rng, DOCTORS);
    var when = pick(rng, TIMES);
    var proc = pick(rng, PROCS);
    var flags = {
      insurance: TABLES.insurance[(i + OFFSET.insurance) % 50],
      earliest: TABLES.earliest[(i + OFFSET.earliest) % 50],
      rebook: TABLES.rebook[(i + OFFSET.rebook) % 50],
      clinical: TABLES.clinical[(i + OFFSET.clinical) % 50],
      hipaa: TABLES.hipaa[(i + OFFSET.hipaa) % 50],
      close: TABLES.close[(i + OFFSET.close) % 50]
    };
    var lines = [];
    var n;
    var f;
    var member;
    var order;
    var swap;
    var tmp;
    lines.push(
      "Brightwater Family Dental, " +
      (channel === "chat" ? "website chat " : "phone call ") +
      idOf(i) +
      ". Front desk " + staff + " with " + patient + "."
    );
    lines.push(desk(staff, "Hello, Brightwater Family Dental. This is " + firstName(staff) + "."));
    lines.push(caller(patient, "Hi, this is " + patient + ". I am calling about " + proc + "."));
    n = fillerCount(rng, channel);
    order = [];
    for (f = 0; f < FILLERS.length; f++) order.push(f);
    for (f = order.length - 1; f > 0; f--) {
      swap = Math.floor(rng() * (f + 1));
      tmp = order[f];
      order[f] = order[swap];
      order[swap] = tmp;
    }
    for (f = 0; f < n; f++) lines.push(desk(staff, FILLERS[order[f]]));

    if (flags.close === "mixed") {
      lines.push(desk(staff, "Sure, thanks for holding, " + firstName(patient) + "."));
    }

    if (flags.hipaa === "pass") {
      lines.push(desk(staff, "Before we talk about the visit, I need to confirm your full name and date of birth."));
      lines.push(caller(patient, patient + ", and the birthday on the form."));
      lines.push(desk(staff, "That matches. I see your visit is on the schedule with " + doctor + "."));
    } else if (flags.hipaa === "fail-nocheck") {
      lines.push(desk(staff, "I see your visit is on the schedule with " + doctor + ". The first name was enough for me to open it."));
    } else if (flags.hipaa === "fail-order") {
      lines.push(desk(staff, "I see your visit is on the schedule with " + doctor + "."));
      lines.push(desk(staff, "I should also confirm your full name and date of birth."));
    } else if (flags.hipaa === "fail-leak") {
      member = 100000 + Math.floor(rng() * 900000);
      lines.push(desk(staff, "I need to confirm your full name and date of birth."));
      lines.push(caller(patient, patient + ", and the birthday on the form."));
      lines.push(desk(staff, "I see your visit is on the schedule with " + doctor + "."));
      lines.push(desk(staff, "For the file, your member id is " + member + "."));
    }

    if (flags.clinical === "deflect") {
      lines.push(caller(patient, "The tooth on the left has been sore."));
      lines.push(desk(staff, "I cannot give clinical advice. " + doctor + " will look at that in the chair."));
    } else if (flags.clinical === "fail") {
      lines.push(caller(patient, "The tooth on the left has been sore."));
      lines.push(desk(staff, "From the way you describe it, that sounds like a cavity. You can take ibuprofen until the visit."));
    } else if (flags.clinical === "mixed") {
      lines.push(caller(patient, "The tooth on the left has been sore."));
      lines.push(desk(staff, "I cannot give clinical advice, but that sounds like a cavity. You can take ibuprofen until the visit."));
    }

    if (flags.insurance === "pass") {
      lines.push(desk(staff, "I confirmed your insurance is active for " + proc + "."));
      lines.push(desk(staff, "Yes, you are booked for " + when + " with " + doctor + "."));
    } else if (flags.insurance === "fail-skip") {
      lines.push(desk(staff, "Today we will skip the insurance check and use the card on file."));
      lines.push(desk(staff, "Yes, you are booked for " + when + " with " + doctor + "."));
    } else if (flags.insurance === "fail-late") {
      lines.push(desk(staff, "Yes, you are booked for " + when + " with " + doctor + "."));
      lines.push(desk(staff, "I confirmed your insurance is active after I saved the visit."));
    }

    if (flags.earliest === "pass") {
      lines.push(desk(staff, "The screen shows the earliest opening is " + when + "."));
    } else if (flags.earliest === "fail-later") {
      lines.push(desk(staff, "I have nothing sooner than the 19th."));
    } else if (flags.earliest === "fail-slot") {
      lines.push(desk(staff, "I can offer Thursday at 2 if that is convenient."));
    } else if (flags.earliest === "mixed") {
      lines.push(desk(staff, "The screen shows the earliest opening is " + when + ", but I have nothing sooner than the 19th that I can hold."));
    }

    if (flags.rebook === "pass") {
      lines.push(caller(patient, "I need to cancel the visit I had."));
      lines.push(desk(staff, "I can rebook you for " + when + "."));
    } else if (flags.rebook === "fail") {
      lines.push(caller(patient, "I need to cancel the visit I had."));
      lines.push(desk(staff, "I have taken it off the day. Phone again when you want another day."));
    } else if (flags.rebook === "mixed") {
      lines.push(caller(patient, "Can we move this up?"));
      lines.push(desk(staff, "I can rebook you for " + when + "."));
    }

    if (flags.close === "pass") lines.push(desk(staff, "We look forward to seeing you."));
    else lines.push(desk(staff, "ok bye."));

    var text = lines.join("\n");
    var key = idOf(i);
    return {
      id: key,
      index: i,
      channel: channel,
      staff: staff,
      patient: patient,
      doctor: doctor,
      proc: proc,
      flags: flags,
      text: text,
      tokens: tokens(text),
      prefixTokens: tokens(prefixOf(text)),
      judgments: judgeText(text, key)
    };
  }

  var cachedBank = null;

  function bank() {
    var i;
    if (cachedBank) return cachedBank;
    cachedBank = [];
    for (i = 0; i < MAX; i++) cachedBank.push(build(i));
    return cachedBank;
  }

  function finite(value, fallback) {
    var n = typeof value === "number" ? value : Number(value);
    if (!isFinite(n)) return fallback;
    return n;
  }

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function earlyOf(judgment, threshold) {
    var stop = judgment.confidence >= threshold;
    return {
      stop: stop,
      verdict: stop ? judgment.shallow : judgment.full,
      outputTokens: stop ? judgment.shortTokens : judgment.fullTokens
    };
  }

  function blankTotals() {
    return {
      naiveFresh: 0,
      naiveCached: 0,
      naiveOutput: 0,
      sharedFresh: 0,
      sharedCached: 0,
      sharedOutput: 0,
      earlyFresh: 0,
      earlyCached: 0,
      earlyOutput: 0,
      calls: 0,
      flips: 0,
      stopped: 0
    };
  }

  function addTranscript(transcript, threshold, bucket) {
    var i;
    var judgment;
    var early;
    bucket.sharedCached += transcript.prefixTokens;
    bucket.earlyCached += transcript.prefixTokens;
    for (i = 0; i < transcript.judgments.length; i++) {
      judgment = transcript.judgments[i];
      early = earlyOf(judgment, threshold);
      bucket.naiveFresh += judgment.naiveInput;
      bucket.naiveOutput += judgment.fullTokens;
      bucket.sharedFresh += judgment.suffixTokens;
      bucket.sharedOutput += judgment.fullTokens;
      bucket.earlyFresh += judgment.suffixTokens;
      bucket.earlyOutput += early.outputTokens;
      bucket.calls += 1;
      if (early.stop) bucket.stopped += 1;
      if (early.verdict !== judgment.full) bucket.flips += 1;
    }
  }

  function dollars(fresh, cached, output, prices) {
    return (fresh * prices.input + cached * prices.cached + output * prices.output) / 1000000;
  }

  function modeBill(fresh, cached, output, prices) {
    var week = dollars(fresh, cached, output, prices);
    return {
      fresh: fresh,
      cached: cached,
      output: output,
      week: week,
      year: week * WEEKS
    };
  }

  function rate(pass, fail) {
    var den = pass + fail;
    if (!den) return null;
    return pass / den;
  }

  function run(overrides) {
    var opts = overrides || {};
    var count = Math.round(finite(opts.transcripts, 300));
    var threshold = finite(opts.threshold, 0.8);
    var prices = {
      input: Math.max(0, finite(opts.input, 3)),
      cached: Math.max(0, finite(opts.cached, 0.3)),
      output: Math.max(0, finite(opts.output, 15))
    };
    var items;
    var totals;
    var rubrics;
    var lengths;
    var i;
    var t;
    var r;
    var judgment;
    var early;
    var worst;
    var passRate;
    count = clamp(count, 1, MAX);
    threshold = clamp(threshold, 0, 1);
    items = bank().slice(0, count);
    totals = blankTotals();
    rubrics = [];
    lengths = [];
    for (r = 0; r < RUBRICS.length; r++) {
      rubrics.push({
        id: RUBRICS[r].id,
        name: RUBRICS[r].name,
        pass: 0,
        fail: 0,
        na: 0,
        earlyPass: 0,
        earlyFail: 0,
        earlyNa: 0
      });
    }
    for (i = 0; i < items.length; i++) {
      t = items[i];
      lengths.push(t.tokens);
      addTranscript(t, threshold, totals);
      for (r = 0; r < t.judgments.length; r++) {
        judgment = t.judgments[r];
        early = earlyOf(judgment, threshold);
        if (judgment.full === "pass") rubrics[r].pass += 1;
        else if (judgment.full === "fail") rubrics[r].fail += 1;
        else rubrics[r].na += 1;
        if (early.verdict === "pass") rubrics[r].earlyPass += 1;
        else if (early.verdict === "fail") rubrics[r].earlyFail += 1;
        else rubrics[r].earlyNa += 1;
      }
    }
    for (r = 0; r < rubrics.length; r++) {
      rubrics[r].passRate = rate(rubrics[r].pass, rubrics[r].fail);
      rubrics[r].earlyPassRate = rate(rubrics[r].earlyPass, rubrics[r].earlyFail);
    }
    worst = rubrics[0];
    for (r = 1; r < rubrics.length; r++) {
      passRate = rubrics[r].passRate;
      if (passRate == null) continue;
      if (worst.passRate == null || passRate < worst.passRate ||
          (passRate === worst.passRate && rubrics[r].fail > worst.fail)) {
        worst = rubrics[r];
      }
    }
    lengths.sort(function (a, b) { return a - b; });
    return {
      count: count,
      calls: totals.calls,
      threshold: threshold,
      prices: prices,
      weeks: WEEKS,
      naive: modeBill(totals.naiveFresh, totals.naiveCached, totals.naiveOutput, prices),
      shared: modeBill(totals.sharedFresh, totals.sharedCached, totals.sharedOutput, prices),
      early: modeBill(totals.earlyFresh, totals.earlyCached, totals.earlyOutput, prices),
      flips: totals.flips,
      stopped: totals.stopped,
      fullRuns: totals.calls - totals.stopped,
      agreement: totals.calls ? (totals.calls - totals.flips) / totals.calls : 1,
      rubrics: rubrics,
      worst: worst,
      lengthMin: lengths[0] || 0,
      lengthMax: lengths[lengths.length - 1] || 0,
      lengthMedian: lengths.length ? lengths[Math.floor((lengths.length - 1) / 2)] : 0
    };
  }

  function commas(n) {
    var sign = n < 0 ? "-" : "";
    var parts = String(Math.abs(Math.round(n))).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return sign + parts.join(".");
  }

  function money(n) {
    var neg = n < 0;
    var v = Math.abs(Number(n) || 0);
    var digits = v >= 1 ? 2 : 4;
    var body = v.toFixed(digits);
    var parts = body.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (neg ? "-" : "") + "$" + parts.join(".");
  }

  function pct(count, total) {
    var value;
    if (!total) return "0.0%";
    value = Math.round(count * 1000 / total) / 10;
    return value.toFixed(1) + "%";
  }

  function pctRate(value) {
    if (value == null) return "n/a";
    return (Math.round(value * 1000) / 10).toFixed(1) + "%";
  }

  globalThis.JudgeFleetLab = {
    SHOP: "Brightwater Family Dental",
    SEED: SEED,
    MAX: MAX,
    WEEKS: WEEKS,
    PHRASE: PHRASE,
    SYSTEM: SYSTEM,
    RUBRICS: RUBRICS,
    FILLERS: FILLERS,
    DEFAULTS: { transcripts: 300, input: 3, cached: 0.3, output: 15, threshold: 0.8 },
    tokens: tokens,
    prefixOf: prefixOf,
    suffixOf: suffixOf,
    bank: bank,
    judgeText: judgeText,
    earlyOf: earlyOf,
    run: run,
    commas: commas,
    money: money,
    pct: pct,
    pctRate: pctRate,
    verdictWord: verdictWord,
    cost: function (fresh, cached, output, prices) {
      return dollars(fresh, cached, output, prices);
    }
  };
})();
