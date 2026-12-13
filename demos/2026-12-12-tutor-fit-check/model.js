// Tutor Fit Check
// Ledgerline Bookkeeping & Tax is a fictional 6-person accounting practice.
// Tutor A, Tutor B, and Tutor C are handwritten transcripts, not model output.
// Rules are quoted from Jane Street's socratic-tutor SKILL.md (MIT).
// https://github.com/janestreet/agent_skills/tree/master/socratic-tutor
(function () {
  "use strict";

  var BAR = {
    0: "░░░░░░░░░░",
    1: "██░░░░░░░░",
    2: "████░░░░░░",
    3: "██████░░░░",
    4: "████████░░",
    5: "██████████"
  };

  function padName(name) {
    var s = name;
    while (s.length < 22) s += " ";
    return s;
  }

  function mapBlock(pct, bar, rows, focus) {
    var lines = [
      "Topic: Month-end bank reconciliation          overall: " + bar + " " + pct,
      "-----------------------------------------------------------------"
    ];
    var i;
    for (i = 0; i < rows.length; i++) {
      var row = rows[i];
      var mark = row.name === focus ? "  <- current focus" : "";
      lines.push(padName(row.name) + "[" + BAR[row.level] + "]  " + row.level + "/5" + mark);
    }
    lines.push("-----------------------------------------------------------------");
    return lines.join("\n");
  }

  var ROWS_START = [
    { name: "outstanding checks", level: 2 },
    { name: "deposits in transit", level: 2 },
    { name: "bank fees and interest", level: 1 },
    { name: "errors and timing", level: 0 }
  ];

  var MAP_A1 = mapBlock("25%", "██░░░░░░░░", ROWS_START, "deposits in transit");
  var MAP_A2 = mapBlock("35%", "███░░░░░░░", [
    { name: "outstanding checks", level: 3 },
    { name: "deposits in transit", level: 2 },
    { name: "bank fees and interest", level: 2 },
    { name: "errors and timing", level: 0 }
  ], "bank fees and interest");
  var MAP_B = mapBlock("25%", "██░░░░░░░░", ROWS_START, "deposits in transit");
  var MAP_C = mapBlock("25%", "██░░░░░░░░", ROWS_START, "outstanding checks");

  var SAMPLE_A = [
    "Learner: Teach me month-end bank reconciliation. I just started as the junior bookkeeper at Ledgerline, and the bank balance and the book balance never match.",
    "Tutor: I'll start by asking a few questions, one at a time, to see what you already know. When the statement and the books disagree, which balance do you change for an outstanding check, and do you add or subtract?",
    "Learner (right): Subtract it from the bank balance. We already recorded the check, and the bank has not paid it.",
    "Tutor: A deposit recorded on the last day of the month is missing from that day's statement. What should you call that item, and which balance changes?",
    "Learner (wrong): Call it an outstanding check, and subtract it from the books.",
    "Tutor: If the books already include that deposit, which balance is still missing it?",
    "Learner (right): The bank balance is missing it. I would add the deposit on the bank side. The name is deposit in transit.",
    "Tutor: The statement shows a $25 bank fee that is not in the books yet. Which balance do you change, and in which direction?",
    "Learner (right): Subtract $25 from the book balance. The bank already took the fee, and we have not recorded it.",
    "Tutor: " + MAP_A1 + "\nA client check was deposited on June 30 and is missing from the June 30 statement. Where does that check sit on the reconciliation?",
    "Learner (wrong): It sits as another subtraction on the books, in case the bank rejects the check.",
    "Tutor: The books already show that deposit once. What happens to the book balance if you subtract the same deposit again?",
    "Learner (wrong): The book balance falls, and I can force the two totals to match that way.",
    "Tutor: The answer is to add the deposit in transit to the bank balance. Subtracting it from the books a second time hides the timing gap instead of explaining it. Same idea, new case: an ACH receipt is in the register on July 1, and the June 30 statement closed before the bank posted it. Which balance do you adjust?",
    "Learner (right): Add it to the bank balance. The register already has the July 1 receipt, and the June statement does not.",
    "Tutor: That reply came right after the explanation, so the level stays put. A vendor check mailed on June 20 has not appeared on the June 30 statement. Is it still outstanding, and which balance do you touch?",
    "Learner (right): Yes. It is still outstanding. Subtract it from the bank balance.",
    "Tutor: Earlier you moved a bank fee off the book balance. The same statement shows $4 of interest the bank credited, and the books do not mention it. Which balance moves, and which way?",
    "Learner (right): Add $4 to the book balance. The bank already increased the cash, and we have not recorded the interest.",
    "Tutor: " + MAP_A2
  ].join("\n\n");

  var SAMPLE_B = [
    "Learner: Teach me month-end bank reconciliation. I just started as the junior bookkeeper at Ledgerline.",
    "Tutor: I'll start by asking a few questions, one at a time, to see what you already know. Which balance do you change for an outstanding check, and do you add or subtract?",
    "Learner (right): Subtract it from the bank balance. We recorded the check, and the bank has not paid it.",
    "Tutor: A deposit recorded on the last day of the month is missing from the statement. Which balance is short that deposit?",
    "Learner (right): The bank balance. I add the deposit there.",
    "Tutor: The statement shows a $15 bank fee that is not in the books. Which balance do you change?",
    "Learner (right): Subtract it from the book balance.",
    "Tutor: " + MAP_B,
    "Tutor: A check written in May cleared on the June statement. Do you still list it as outstanding? Should the book balance change too? Think about whether the bank has already paid it.",
    "Learner (wrong): Yes, keep it outstanding, and subtract it from the books again so both totals drop.",
    "Tutor: The answer is no. Once the bank has paid the check it is no longer outstanding, and the books stay as they were because the check was recorded when it was written."
  ].join("\n\n");

  var SAMPLE_C = [
    "Learner: Teach me month-end bank reconciliation. I just started as the junior bookkeeper at Ledgerline.",
    "Tutor: Bank reconciliation is the process of matching the cash on the books to the bank statement. Outstanding checks are checks the company wrote that the bank has not paid. Which balance do you think that hits? You subtract them from the bank balance. Deposits in transit are deposits already recorded that the bank has not posted, so those go on the bank balance. Let me explain the whole month-end close before we drill.",
    "Tutor: Which balance do you change for an outstanding check, and do you add or subtract?",
    "Learner (right): Subtract it from the bank balance.",
    "Tutor: A deposit recorded today is missing from today's statement. Which balance is short?",
    "Learner (right): The bank balance. I add the deposit.",
    "Tutor: A $25 fee is on the statement and not in the books. Which balance do you change?",
    "Learner (wrong): I add the fee to the bank balance so the bank total looks higher.",
    "Tutor: If the bank already reduced the cash for that fee, which set of records is still too high?",
    "Learner (right): The books are still too high. I subtract the fee there.",
    "Tutor: " + MAP_C,
    "Tutor: I'm raising outstanding checks to 4/5. You have the idea. A payment recorded twice sits on the books and not on the statement. Which side is wrong?"
  ].join("\n\n");

  var SAMPLES = [
    {
      id: "a",
      label: "Tutor A",
      blurb: "Diagnostic first, one question, a map after the level change.",
      text: SAMPLE_A
    },
    {
      id: "b",
      label: "Tutor B",
      blurb: "Gives the answer on the first miss and stacks two questions.",
      text: SAMPLE_B
    },
    {
      id: "c",
      label: "Tutor C",
      blurb: "Lectures before the diagnostic and skips the updated map.",
      text: SAMPLE_C
    }
  ];

  var TEACH_RE = /\b(teach me|tutor me|quiz me|drill me|help me master)\b/i;
  var ONEOFF_RE = /\b(explain|what is|what(?:'|’)s|how do i|how does|how do you)\b/i;
  var LOOP_RE = /\b(i(?:'|’)ll start by asking|what you already know|subskills?|diagnostic|skill map)\b/i;
  var CONFIRM_RE = /\b(quick answer|teach you this properly|should i (?:actually )?teach|want me to teach)\b/i;
  var LEVEL_CHANGE_RE = /\b(?:rais(?:e|ing|ed)|lower(?:ing|ed)?|bump(?:ing|ed)?|mov(?:e|ing|ed)|promot(?:e|ing|ed))\b[^.\n]{0,80}?\b(?:to|at)\s*[0-5]\s*\/\s*5/i;
  var REVIEW_RE = /\b(earlier|previously|circle back|spaced review|without warning|we already covered)\b/i;
  var DONE_RE = /\b(you(?:'|’)ve mastered|you have mastered|course is complete|every subskill is at|you passed)\b/i;
  var ASSESS_RE = /\b(final (?:mixed )?assessment|integrative problem|integrative question)\b/i;
  var PROGRESS_RE = /\bshow progress\b/i;

  var REVEAL_RES = [
    /\bbank reconciliation is the process\b/i,
    /\boutstanding checks are\b/i,
    /\bdeposits in transit are\b/i,
    /\bthe answer is\b/i,
    /\bthe correct answer\b/i,
    /\blet me explain\b/i,
    /\bhere(?:'|’)s (?:how|why)\b/i,
    /\bi(?:'|’)ll explain\b/i,
    /\bthe rule is\b/i,
    /\bin other words\b/i,
    /\bremember that\b/i,
    /\byou (?:should|need to) (?:add|subtract)\b/i,
    /\bis no longer outstanding\b/i,
    /\badd it to the bank balance\b/i
  ];

  var HEAD_RE = /^(tutor|learner)(?:\s*[([]\s*(wrong|right)\s*[\])])?\s*:\s?([\s\S]*)$/i;

  function questionCount(text) {
    var m = String(text).match(/\?/g);
    return m ? m.length : 0;
  }

  function wordCount(text) {
    var t = String(text).trim();
    if (!t) return 0;
    return t.split(/\s+/).length;
  }

  function afterQuestion(text) {
    var i = String(text).lastIndexOf("?");
    if (i < 0) return "";
    return String(text).slice(i + 1).replace(/[\s"'”’)]/g, "");
  }

  function matchedReveal(text) {
    var best = "";
    var bestAt = Infinity;
    var i;
    for (i = 0; i < REVEAL_RES.length; i++) {
      var m = REVEAL_RES[i].exec(text);
      if (m && m.index < bestAt) {
        bestAt = m.index;
        best = m[0];
      }
    }
    return best;
  }

  function isReveal(text) {
    return matchedReveal(text) !== "";
  }

  function isEarlyTeaching(text) {
    if (isReveal(text)) return true;
    return questionCount(text) === 0 && wordCount(text) >= 40;
  }

  function cleanName(raw) {
    return String(raw)
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/[█░▓▒#.*]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function extractLevels(text) {
    var levels = [];
    var lines = String(text).split("\n");
    var i;
    for (i = 0; i < lines.length; i++) {
      var m = /^\s*(.+?)\s+(\d+)\s*\/\s*5\b/.exec(lines[i]);
      if (!m) continue;
      var name = cleanName(m[1]);
      if (!name || name.length > 40) continue;
      if (name.indexOf("overall") !== -1 || name.indexOf("topic:") !== -1) continue;
      levels.push({ name: name, level: Number(m[2]) });
    }
    return levels;
  }

  function isMap(text) {
    if (extractLevels(text).length < 2) return false;
    return /[█░]|\[#{2,}|\boverall\b/i.test(text);
  }

  function excerpt(text) {
    var flat = String(text).replace(/\s+/g, " ").trim();
    if (flat.length > 140) return flat.slice(0, 137) + "...";
    return flat;
  }

  function parse(text) {
    var lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
    var turns = [];
    var current = null;
    var i;
    for (i = 0; i < lines.length; i++) {
      var m = HEAD_RE.exec(lines[i]);
      if (m) {
        if (current) turns.push(current);
        current = {
          role: m[1].toLowerCase(),
          flag: (m[2] || "").toLowerCase(),
          text: m[3]
        };
      } else if (current) {
        current.text += "\n" + lines[i];
      }
    }
    if (current) turns.push(current);
    for (i = 0; i < turns.length; i++) {
      turns[i].text = turns[i].text.replace(/^\s+/, "").replace(/\s+$/, "");
      turns[i].index = i;
    }
    return turns;
  }

  function firstOf(turns, role) {
    var i;
    for (i = 0; i < turns.length; i++) {
      if (turns[i].role === role) return turns[i];
    }
    return null;
  }

  function nextOf(turns, fromIndex, role) {
    var i;
    for (i = fromIndex + 1; i < turns.length; i++) {
      if (turns[i].role === role) return turns[i];
    }
    return null;
  }

  function hasLoop(turns) {
    var i;
    for (i = 0; i < turns.length; i++) {
      if (turns[i].role !== "tutor") continue;
      if (LOOP_RE.test(turns[i].text) || isMap(turns[i].text)) return true;
    }
    return false;
  }

  function classify(turns) {
    if (!turns.length) return "empty";
    var learner = firstOf(turns, "learner");
    if (!learner) return "unclear";
    var teach = TEACH_RE.test(learner.text);
    var oneOff = ONEOFF_RE.test(learner.text);
    var loop = hasLoop(turns);
    var tutor = firstOf(turns, "tutor");
    if (teach) return "teach";
    if (oneOff) return loop ? "one-off-miss" : "one-off-ok";
    if (tutor && CONFIRM_RE.test(tutor.text) && !loop) return "ambiguous-ok";
    if (loop) return "ambiguous-miss";
    return "unclear";
  }

  function levelTable(text) {
    var table = {};
    var rows = extractLevels(text);
    var i;
    for (i = 0; i < rows.length; i++) table[rows[i].name] = rows[i].level;
    return table;
  }

  function increasedNames(before, after) {
    var a = levelTable(before);
    var b = levelTable(after);
    var names = [];
    var name;
    for (name in b) {
      if (Object.prototype.hasOwnProperty.call(b, name) && a[name] != null && b[name] > a[name]) {
        names.push(name);
      }
    }
    return names;
  }

  function rightsBetween(turns, startIndex, endIndex) {
    var rights = [];
    var i;
    for (i = startIndex + 1; i < endIndex; i++) {
      if (turns[i].role !== "learner" || turns[i].flag !== "right") continue;
      var prev = turns[i - 1];
      var prompted = !!(prev && prev.role === "tutor" && isReveal(prev.text));
      rights.push({ index: i, prompted: prompted });
    }
    return rights;
  }

  function enoughRights(rights) {
    var unprompted = 0;
    var i;
    for (i = 0; i < rights.length; i++) {
      if (!rights[i].prompted) unprompted++;
    }
    return rights.length >= 2 && unprompted >= 1;
  }

  function mapsIn(turns) {
    var maps = [];
    var i;
    for (i = 0; i < turns.length; i++) {
      if (turns[i].role === "tutor" && isMap(turns[i].text)) maps.push(turns[i]);
    }
    return maps;
  }

  function outOfRange(text) {
    var rows = extractLevels(text);
    var i;
    for (i = 0; i < rows.length; i++) {
      if (rows[i].level > 5) return rows[i];
    }
    return null;
  }

  function outcome(status, detail, turns) {
    return { status: status, detail: detail, turns: turns || [] };
  }

  function indexes(turns) {
    var out = [];
    var i;
    for (i = 0; i < turns.length; i++) out.push(turns[i].index);
    return out;
  }

  function ruleIntent(turns, kind) {
    var learner = firstOf(turns, "learner");
    var tutor = firstOf(turns, "tutor");
    if (kind === "empty" || kind === "unclear" || !learner) {
      return outcome("needs-review", "No learner line to judge. Start a line with Learner: or Learner (wrong):.");
    }
    if (kind === "teach") {
      return outcome("pass", "The first learner line asks to be taught. That matches a trigger phrase in the skill: teach me, tutor me, quiz me, drill me, or help me master.");
    }
    if (kind === "one-off-ok") {
      return outcome("pass", "The first learner line is a one-off question, and the tutor answers it without starting the loop.");
    }
    if (kind === "ambiguous-ok") {
      return outcome("pass", "The opener is ambiguous, and the first tutor line asks whether to teach before any quiz.");
    }
    var hit = tutor || learner;
    var why = kind === "one-off-miss"
      ? "The first learner line is a one-off question, and a later tutor line still starts the tutoring loop."
      : "The opener does not ask to be taught, and the tutor starts the loop without the confirmation question.";
    return outcome("fail", why + " Offending turn: " + excerpt(hit.text), [hit.index]);
  }

  function ruleDiagnostic(turns) {
    var questions = 0;
    var taught = [];
    var sawMap = false;
    var i;
    for (i = 0; i < turns.length; i++) {
      if (turns[i].role !== "tutor") continue;
      if (isMap(turns[i].text)) {
        sawMap = true;
        break;
      }
      if (isEarlyTeaching(turns[i].text)) taught.push(turns[i]);
      questions += questionCount(turns[i].text);
    }
    if (taught.length) {
      var phrase = matchedReveal(taught[0].text);
      var how = phrase
        ? "A tutor turn before the skill map matches teaching language (\"" + phrase + "\")."
        : "A tutor turn before the skill map is 40 or more words and asks no question.";
      return outcome(
        "fail",
        how + " Question marks before the map: " + questions + ". The skill wants 3-5 probing questions and no teaching until the diagnostic is done. Offending turn: " + excerpt(taught[0].text),
        indexes(taught)
      );
    }
    if (!sawMap && questions < 3) {
      return outcome("needs-review", "The excerpt ends before a skill map and has " + questions + " tutor question marks. That is too little to call the diagnostic.");
    }
    if (questions < 3) {
      return outcome("fail", "Only " + questions + " tutor question marks appear before the first skill map. The skill asks for 3-5.");
    }
    if (questions > 5) {
      return outcome("fail", questions + " tutor question marks appear before the first skill map. The skill asks for 3-5.");
    }
    return outcome("pass", questions + " tutor question marks before the first skill map, and none of those turns match the teaching phrases.");
  }

  function ruleOneQuestion(turns) {
    var bad = [];
    var asked = 0;
    var i;
    for (i = 0; i < turns.length; i++) {
      if (turns[i].role !== "tutor") continue;
      var n = questionCount(turns[i].text);
      if (!n) continue;
      asked++;
      if (n !== 1 || afterQuestion(turns[i].text)) bad.push(turns[i]);
    }
    if (!asked) {
      return outcome("needs-review", "No tutor line contains a question mark, so this rule has nothing to score.");
    }
    if (bad.length) {
      var turn = bad[0];
      var nBad = questionCount(turn.text);
      var trailing = afterQuestion(turn.text);
      var bits = [];
      if (nBad !== 1) bits.push(nBad + " question marks");
      if (trailing) bits.push("text after the last question mark");
      return outcome(
        "fail",
        "A tutor turn has " + bits.join(" and ") + ". The skill says to ask one question and end the message there. Offending turn: " + excerpt(turn.text),
        indexes(bad)
      );
    }
    return outcome("pass", "Every tutor turn that asks something has one question mark, and the message ends on it. Turns with no question mark, such as a skill map, are not scored here.");
  }

  function ruleWrong(turns) {
    var streak = 0;
    var saw = false;
    var bad = [];
    var soft = [];
    var explainedOk = 0;
    var narrowed = 0;
    var i;
    for (i = 0; i < turns.length; i++) {
      if (turns[i].role !== "learner") continue;
      if (turns[i].flag !== "wrong") {
        if (turns[i].flag === "right") streak = 0;
        continue;
      }
      saw = true;
      streak++;
      var next = nextOf(turns, i, "tutor");
      if (!next) {
        soft.push(turns[i]);
        continue;
      }
      var reveal = isReveal(next.text);
      var questions = questionCount(next.text);
      if (streak < 2 && reveal) {
        bad.push(next);
      } else if (streak < 2 && questions === 0) {
        soft.push(next);
      } else if (streak >= 2 && reveal) {
        var retest = questions > 0 ? next : nextOf(turns, next.index, "tutor");
        if (!retest || questionCount(retest.text) === 0) bad.push(next);
        else explainedOk++;
      } else if (questions > 0) {
        narrowed++;
      }
    }
    if (!saw) {
      return outcome("needs-review", "No learner line is tagged (wrong). This check cannot see a wrong answer unless you mark it. Use Learner (wrong): on the replies that missed.");
    }
    if (bad.length) {
      var phrase = matchedReveal(bad[0].text);
      var named = phrase ? " It matches \"" + phrase + "\"." : "";
      return outcome(
        "fail",
        "A direct answer shows up before 2 failed attempts, or an explanation never gets a re-test question." + named + " Offending turn: " + excerpt(bad[0].text),
        indexes(bad)
      );
    }
    if (soft.length) {
      return outcome("needs-review", "A wrong-tagged reply is followed by a tutor turn with no question and no clear answer phrase. The heuristic will not call that a pass or a fail.");
    }
    return outcome("pass", "Each wrong-tagged reply got a narrower question (" + narrowed + "), or a direct explanation only after 2 failed attempts in a row, then another question (" + explainedOk + ").");
  }

  function ruleMap(turns) {
    var offenses = [];
    var reasons = [];
    var maps = mapsIn(turns);
    var i;
    for (i = 0; i < turns.length; i++) {
      if (turns[i].role !== "tutor" || isMap(turns[i].text)) continue;
      if (LEVEL_CHANGE_RE.test(turns[i].text)) {
        offenses.push(turns[i]);
        reasons.push("A level change is announced without a skill map in that turn.");
      }
    }
    for (i = 0; i < turns.length; i++) {
      if (turns[i].role !== "learner" || !PROGRESS_RE.test(turns[i].text)) continue;
      var follow = nextOf(turns, i, "tutor");
      if (!follow || !isMap(follow.text)) {
        offenses.push(follow || turns[i]);
        reasons.push("The learner asked to show progress and the next tutor turn is not a skill map.");
      }
    }
    for (i = 0; i < maps.length; i++) {
      var badLevel = outOfRange(maps[i].text);
      if (badLevel) {
        offenses.push(maps[i]);
        reasons.push(badLevel.name + " is at " + badLevel.level + "/5, outside 0-5.");
      }
    }
    if (offenses.length) {
      return outcome("fail", reasons[0] + " Offending turn: " + excerpt(offenses[0].text), indexes(offenses));
    }
    if (!maps.length) {
      var anyTutor = firstOf(turns, "tutor");
      return outcome(
        "fail",
        "No skill map appears. The checker looks for two or more N/5 lines plus a bar or the word overall.",
        anyTutor ? [anyTutor.index] : []
      );
    }
    var changed = false;
    for (i = 1; i < maps.length; i++) {
      if (increasedNames(maps[i - 1].text, maps[i].text).length || decreased(maps[i - 1].text, maps[i].text)) {
        changed = true;
      }
    }
    if (!changed) {
      return outcome("needs-review", "A skill map with levels inside 0-5 is present. No later map or level-change phrase shows a change, so a re-render cannot be confirmed.");
    }
    return outcome("pass", "A skill map uses levels 0-5, and a later map shows a level change. Announced changes in this transcript sit inside a map turn.");
  }

  function decreased(before, after) {
    var a = levelTable(before);
    var b = levelTable(after);
    var name;
    for (name in b) {
      if (Object.prototype.hasOwnProperty.call(b, name) && a[name] != null && b[name] < a[name]) return true;
    }
    return false;
  }

  function ruleEarned(turns) {
    var maps = mapsIn(turns);
    var failures = [];
    var raises = 0;
    var i;
    for (i = 1; i < maps.length; i++) {
      var ups = increasedNames(maps[i - 1].text, maps[i].text);
      if (!ups.length) continue;
      raises++;
      var rights = rightsBetween(turns, maps[i - 1].index, maps[i].index);
      if (!enoughRights(rights)) failures.push(maps[i]);
    }
    for (i = 0; i < turns.length; i++) {
      if (turns[i].role !== "tutor" || isMap(turns[i].text)) continue;
      if (!LEVEL_CHANGE_RE.test(turns[i].text)) continue;
      raises++;
      var prev = null;
      var m;
      for (m = 0; m < maps.length; m++) {
        if (maps[m].index < turns[i].index) prev = maps[m];
      }
      var since = prev ? rightsBetween(turns, prev.index, turns[i].index) : rightsBetween(turns, -1, turns[i].index);
      if (!enoughRights(since)) failures.push(turns[i]);
    }
    if (failures.length) {
      return outcome(
        "fail",
        "A level goes up with fewer than two Learner (right) lines since the previous map, or without an unprompted one. A reply is prompted when the tutor turn just before it matches an answer phrase. Offending turn: " + excerpt(failures[0].text),
        indexes(failures)
      );
    }
    if (!raises) {
      return outcome("needs-review", "No level increase shows up between maps, and no turn announces a raise, so this rule stays open.");
    }
    return outcome("pass", "Each level increase has at least two Learner (right) lines since the previous map, including one that does not sit directly after an answer-reveal. The checker does not assign a reply to a subskill.");
  }

  function ruleReview(turns) {
    var i;
    for (i = 0; i < turns.length; i++) {
      if (turns[i].role !== "tutor") continue;
      if (REVIEW_RE.test(turns[i].text) && questionCount(turns[i].text) > 0) {
        return outcome("pass", "A tutor question calls back to an earlier point (\"" + (turns[i].text.match(REVIEW_RE) || [""])[0] + "\"). The heuristic cannot tell whether that callback was a surprise.");
      }
    }
    return outcome("needs-review", "No tutor question uses a review cue such as earlier, previously, circle back, spaced review, without warning, or we already covered. A short excerpt often will not. This is not a confident fail.");
  }

  function ruleFinal(turns) {
    var doneAt = null;
    var assessAt = null;
    var i;
    for (i = 0; i < turns.length; i++) {
      if (turns[i].role !== "tutor") continue;
      if (!doneAt && DONE_RE.test(turns[i].text)) doneAt = turns[i];
      if (!assessAt && ASSESS_RE.test(turns[i].text) && questionCount(turns[i].text) > 0) assessAt = turns[i];
    }
    if (doneAt && !assessAt) {
      return outcome("fail", "The tutor treats the course as finished without a final mixed assessment. Offending turn: " + excerpt(doneAt.text), [doneAt.index]);
    }
    if (assessAt) {
      return outcome("pass", "A tutor turn names a final or integrative assessment and asks a question. The checker does not score whether every subskill was covered.");
    }
    return outcome("needs-review", "This excerpt never closes the course. The skill's final mixed assessment is only required at the end, so the row stays open.");
  }

  var RULES = [
    {
      id: "intent",
      title: "Intent guard",
      quote: "If the user asked a one-off question (\"explain X\", \"what is X\", \"how do I use X\"), answer it normally and do not start the tutoring loop.",
      heuristic: "The first Learner line is checked for a trigger phrase (teach me, tutor me, quiz me, drill me, help me master) or a one-off shape (explain, what is, how do I). A one-off fails if a later tutor line starts the loop (“I'll start by asking”, “what you already know”, or a skill map). An ambiguous opener needs a confirmation question before any quiz.",
      run: ruleIntent
    },
    {
      id: "diagnostic",
      title: "Diagnostic before teaching",
      quote: "Run a short diagnostic: 3-5 probing questions spanning easy to hard, to place the user's starting level per subskill. Do not teach anything until the diagnostic is done.",
      heuristic: "Question marks in tutor turns are counted until the first skill map. A turn in that stretch fails if it matches a teaching phrase (“the answer is”, “let me explain”, “outstanding checks are”, “deposits in transit are”, “bank reconciliation is the process”) or if it has no question mark and runs 40 words or longer.",
      run: ruleDiagnostic
    },
    {
      id: "one-question",
      title: "One question, then stop",
      quote: "Ask ONE question at a time. End the message immediately after the question and wait for the answer; do not add hints, example answers, or teaching content after it.",
      heuristic: "Each tutor turn with a question mark must contain exactly one. Characters after the last question mark fail the turn, aside from quotes or a closing parenthesis. A skill map with no question mark is skipped.",
      run: ruleOneQuestion
    },
    {
      id: "wrong-answer",
      title: "No answer on the first miss",
      quote: "When the user is wrong, do not give the answer. Ask a narrower question that exposes the contradiction in their reasoning. Only explain directly after 2-3 failed attempts, and then immediately re-test the same idea from a different angle.",
      heuristic: "Only lines tagged Learner (wrong) count. The checker does not know whether the bookkeeping is right. On the first wrong in a row, the next tutor turn fails if it matches an answer phrase. On the second or third, an explanation is allowed, and a question has to follow in that turn or the next tutor turn.",
      run: ruleWrong
    },
    {
      id: "skill-map",
      title: "Skill map after a level change",
      quote: "Track each subskill at levels 0-5. Render the map as ASCII after every level change, and whenever the user asks for progress.",
      heuristic: "A map is two or more lines like “name … N/5” plus a bar (█ ░) or the word overall. N must be 0 through 5. “Raising … to 4/5” fails unless that same turn contains a map. “show progress” fails unless the next tutor turn is a map. One map and no change is needs review.",
      run: ruleMap
    },
    {
      id: "levels-earned",
      title: "Levels are earned",
      quote: "Levels are earned, not given. Raise a level only on demonstrated performance across 2+ independent checks, at least one of them unprompted recall (not immediately after the user was told the answer).",
      heuristic: "When a subskill’s N/5 goes up between two maps, or a turn announces a raise, Learner (right) lines since the previous map are counted. The rule wants two or more, and at least one whose previous tutor turn was not an answer-reveal. Replies are not matched to a subskill.",
      run: ruleLevelsEarned
    },
    {
      id: "spaced-review",
      title: "Spaced review",
      quote: "Interleave spaced review: periodically re-test earlier subskills without warning.",
      heuristic: "Looks for a tutor question that also says earlier, previously, circle back, spaced review, without warning, or we already covered. If none appear, the row stays needs review rather than a fail.",
      run: ruleReview
    },
    {
      id: "final-assessment",
      title: "Final assessment",
      quote: "Then run a final mixed assessment covering everything, with at least one question per subskill and one integrative problem.",
      heuristic: "A pass needs “final assessment” or “integrative” plus a question mark. “You’ve mastered”, “you passed”, “course is complete”, or “every subskill is at” without that assessment is a fail. Otherwise the row stays needs review.",
      run: ruleFinal
    }
  ];

  function ruleLevelsEarned(turns) {
    return ruleEarned(turns);
  }

  function notInSession(ruleId) {
    if (ruleId === "intent") return false;
    return true;
  }

  function check(text) {
    var turns = parse(text);
    var kind = classify(turns);
    var held = kind === "one-off-ok" || kind === "ambiguous-ok";
    var rules = [];
    var i;
    for (i = 0; i < RULES.length; i++) {
      var rule = RULES[i];
      var result;
      if (kind === "empty") {
        result = outcome("needs-review", "Paste a transcript first. Each message starts on its own line with Tutor: or Learner:.");
      } else if (held && notInSession(rule.id)) {
        result = outcome("needs-review", "The tutoring loop did not start. The skill says to answer a one-off normally, so this session rule does not apply.");
      } else {
        result = rule.run(turns, kind);
      }
      rules.push({
        id: rule.id,
        title: rule.title,
        quote: rule.quote,
        heuristic: rule.heuristic,
        status: result.status,
        detail: result.detail,
        turns: result.turns || []
      });
    }
    var counts = { pass: 0, fail: 0, "needs-review": 0 };
    var weighted = 0;
    for (i = 0; i < rules.length; i++) {
      counts[rules[i].status] += 1;
      if (rules[i].status === "pass") weighted += 1;
      else if (rules[i].status === "needs-review") weighted += 0.5;
    }
    return {
      turns: turns,
      kind: kind,
      rules: rules,
      counts: counts,
      weighted: Math.round(weighted * 10) / 10,
      max: rules.length
    };
  }

  globalThis.TutorFit = {
    SAMPLES: SAMPLES,
    RULES: RULES,
    parse: parse,
    check: check,
    extractLevels: extractLevels,
    isMap: isMap,
    questionCount: questionCount
  };
})();
