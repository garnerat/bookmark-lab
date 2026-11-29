// Illustrative effort dial for Bellwether Insurance Agency.
// The agency, the carrier, the people, the minutes, the token units,
// and the catch counts were invented for this page.
// They are not Terminal-Bench scores and not a measurement of any model.
// Source post: https://x.com/trq212/status/2103576349499855160
// Companion write-up: https://claude.dev/blog/spending-your-effort/
(function () {
  "use strict";

  var AGENCY = "Bellwether Insurance Agency";
  var SOURCE = "https://x.com/trq212/status/2103576349499855160";
  var BLOG = "https://claude.dev/blog/spending-your-effort/";
  var AUTHOR = "Thariq Shihipar";
  var HANDLE = "trq212";

  var LEVELS = [
    { id: "low", name: "Low" },
    { id: "medium", name: "Medium" },
    { id: "high", name: "High" },
    { id: "xhigh", name: "xhigh" },
    { id: "max", name: "Max" }
  ];

  // A scripted stand-in for the interview step. It is not a model call.
  var INTERVIEW = { minutes: 6, units: 4, name: "Interview about the sketch" };

  var VECTORS = [
    {
      id: "script",
      name: "Script element",
      sample: "<script>alert(1)</script>",
      minLevel: 0,
      detail: "The handwritten case. A low pass tries this note and stops."
    },
    {
      id: "onerror",
      name: "Image event handler",
      sample: "<img src=\"x\" onerror=\"alert(1)\">",
      minLevel: 1,
      detail: "An attribute that runs when the image fails to load."
    },
    {
      id: "javascript",
      name: "javascript: link",
      sample: "<a href=\"javascript:alert(1)\">notes</a>",
      minLevel: 1,
      detail: "A link whose address is a script."
    },
    {
      id: "svg",
      name: "SVG onload",
      sample: "<svg onload=\"alert(1)\"></svg>",
      minLevel: 2,
      detail: "A handler on an SVG element instead of an img."
    },
    {
      id: "entities",
      name: "Encoded javascript: link",
      sample: "<a href=\"&#106;avascript:alert(1)\">notes</a>",
      minLevel: 2,
      detail: "The word javascript is written with an HTML character reference."
    },
    {
      id: "srcdoc",
      name: "Iframe srcdoc",
      sample: "<iframe srcdoc=\"<script>alert(1)</script>\"></iframe>",
      minLevel: 2,
      detail: "A document nested inside an attribute."
    },
    {
      id: "object",
      name: "Object data address",
      sample: "<object data=\"javascript:alert(1)\"></object>",
      minLevel: 2,
      detail: "The same javascript: trick on a different element."
    },
    {
      id: "comment",
      name: "Comment-split handler",
      sample: "<img src=\"x\" o<!-->nerror=\"alert(1)\">",
      minLevel: 3,
      detail: "A comment breaks the handler name in the raw text. The parser still sees it."
    }
  ];

  var ISSUES = [
    {
      id: "early-log",
      name: "Early success log",
      minLevel: 0,
      detail: "The log line says bound before Larkspur Mutual has answered."
    },
    {
      id: "conflict",
      name: "409 counted as success",
      minLevel: 1,
      detail: "A 409 from the carrier is stored as a successful bind."
    },
    {
      id: "timezone",
      name: "Effective date timezone",
      minLevel: 2,
      detail: "The effective date is sent in the office's local time. Larkspur Mutual reads UTC."
    },
    {
      id: "double",
      name: "Double-click bind",
      minLevel: 2,
      detail: "There is no idempotency key, so a double-click can bind two policies."
    },
    {
      id: "partial",
      name: "Partial bind",
      minLevel: 2,
      detail: "Liability can bind while property fails, and the portal stores the policy as fully bound."
    },
    {
      id: "retry",
      name: "Timeout retry",
      minLevel: 3,
      detail: "A timeout retries the POST with a new key, so one slow bind can become two policies."
    }
  ];

  function step(id, minutes, units, caught, assumptions, note) {
    return {
      id: id,
      minutes: minutes,
      units: units,
      caught: caught,
      assumptions: assumptions,
      note: note
    };
  }

  var TASKS = [
    {
      id: "button",
      name: "Change the button label",
      kind: "Trivial change",
      shape: "flat",
      cases: 100,
      reworkFull: 6,
      request: "Change the portal button from Submit a claim to File a claim. Do not change anything else.",
      why: "A one-line change. Extra effort mostly buys time.",
      levels: [
        step("low", 1, 1, 97, 0, "Renames the label and stops."),
        step("medium", 2, 2, 98, 0, "Renames it and checks that the button still submits."),
        step("high", 6, 6, 98, 1, "Checks the label in the empty, error, and success states."),
        step("xhigh", 14, 16, 99, 1, "Searches the portal for every other Submit a claim string."),
        step("max", 32, 40, 99, 3, "Also rewrites the helper text under the button. The request did not ask for that.")
      ]
    },
    {
      id: "sketch",
      name: "Sketch the renewal dashboard",
      kind: "Underspecified sketch",
      shape: "opens",
      cases: 100,
      reworkFull: 20,
      request: "Sketch a renewal-reminder dashboard for Nora and Eli. Who is due in the next 30 days.",
      why: "The request is one sentence. Higher effort makes more of the choices.",
      levels: [
        step("low", 2, 2, 60, 1, "A list and a count. You can still say what is missing."),
        step("medium", 5, 5, 58, 3, "Adds a line-of-business filter the request never mentioned."),
        step("high", 12, 14, 55, 8, "Assumes policies on autopay are out, and adds a producer ranking."),
        step("xhigh", 26, 32, 52, 14, "Writes the reminder emails and a calendar."),
        step("max", 58, 72, 48, 22, "A heat chart of who is late, plus segments and scheduled email. Many choices made for you.")
      ],
      interviewed: [
        step("low", 3, 2, 90, 1, "Builds the list Nora described. Due in 30 days, home and small commercial, no email, no chart."),
        step("medium", 4, 3, 92, 1, "Same list, plus the empty state she asked for."),
        step("high", 7, 6, 94, 2, "Same list, and a check that a policy due on day 31 stays off it."),
        step("xhigh", 11, 10, 95, 2, "Same list. Extra tests around the month boundary."),
        step("max", 18, 18, 95, 2, "Same list, then spends time restyling it.")
      ]
    },
    {
      id: "field",
      name: "Add the prior-carrier field",
      kind: "Highly specified",
      shape: "converges",
      cases: 100,
      reworkFull: 12,
      request: "Label: Prior carrier. Required. 40 characters. Save it as priorCarrier. Empty message: Enter the prior carrier. No other fields.",
      why: "The spec already answers the questions, so the levels land in the same place.",
      levels: [
        step("low", 3, 2, 92, 0, "Adds the field as specified: label, required, 40 characters, priorCarrier."),
        step("medium", 4, 3, 94, 0, "Same field, plus the empty message from the spec."),
        step("high", 8, 7, 95, 1, "Same field, and a test that the 41st character is refused."),
        step("xhigh", 14, 14, 96, 1, "Same behavior. Extra tests for paste and surrounding spaces."),
        step("max", 26, 30, 96, 2, "Same field, then spends time tightening helper text that was already specified.")
      ]
    },
    {
      id: "csv",
      name: "Export the commission statement",
      kind: "Regular feature",
      shape: "gentle",
      cases: 100,
      reworkFull: 20,
      request: "Columns: producer, policy, line, commission. One row per policy this month. A producer with no rows still gets a zero line. Dates as YYYY-MM-DD.",
      why: "Ordinary feature work. Medium picks up the miss. Max starts restyling.",
      levels: [
        step("low", 4, 3, 70, 1, "Writes the four columns and a happy-path file. The zero-commission producer is missing. A follow-up on low is the cheap way to add it."),
        step("medium", 9, 7, 86, 1, "Happy path, plus the zero line for a producer with no policies."),
        step("high", 16, 15, 92, 2, "Checks the date format and a policy that cancels mid-month."),
        step("xhigh", 28, 30, 94, 2, "Adds a fixture for a negative adjustment."),
        step("max", 44, 55, 94, 4, "Also renames the column headers to a style the request did not specify.")
      ]
    },
    {
      id: "sanitizer",
      name: "Sanitize claim-note HTML",
      kind: "Security, many edge cases",
      shape: "steep",
      cases: 8,
      reworkFull: 80,
      checks: VECTORS,
      request: "Client claim notes can contain HTML. Strip every way of smuggling JavaScript before staff read the note in the portal.",
      why: "The hidden cases are the task. A single handwritten note does not find them.",
      levels: [
        step("low", 2, 2, 1, 0, "Writes the filter in one pass. Tests it against a single handwritten note, the script element."),
        step("medium", 7, 6, 3, 1, "Also strips an onerror attribute and a javascript: link. Stops after those."),
        step("high", 16, 18, 7, 1, "Reviews the draft against a list of smuggling tricks. Misses the comment split inside a handler."),
        step("xhigh", 33, 40, 8, 2, "Reads how the parser treats comments, runs this suite clean, then a short random pass."),
        step("max", 61, 88, 8, 4, "Same clean suite, then keeps generating variants that are not in this list.")
      ]
    },
    {
      id: "review",
      name: "Review the carrier bind pull request",
      kind: "Code review",
      shape: "steep",
      cases: 6,
      reworkFull: 60,
      checks: ISSUES,
      request: "Review Eli's pull request before it merges. It binds a home or small-commercial policy through Larkspur Mutual.",
      why: "A quiet failure here binds the wrong policy, or binds it twice.",
      levels: [
        step("low", 3, 2, 1, 0, "Reads the diff and comments on the early log line. Does not run a bind."),
        step("medium", 8, 6, 2, 0, "Also notices a 409 stored as success. Stops there."),
        step("high", 18, 16, 5, 1, "Walks the date, the double-click, the partial bind, and the log. Misses the timeout retry."),
        step("xhigh", 34, 36, 6, 1, "All six issues, each with the test that would have failed."),
        step("max", 52, 70, 6, 3, "All six issues, then starts rewriting the client.")
      ]
    }
  ];

  var PRESETS = {
    loop: {
      id: "loop",
      name: "The loop",
      interview: true,
      effort: {
        button: "low",
        sketch: "low",
        field: "low",
        csv: "low",
        sanitizer: "high",
        review: "high"
      }
    },
    low: {
      id: "low",
      name: "Low everything",
      interview: false,
      effort: {
        button: "low",
        sketch: "low",
        field: "low",
        csv: "low",
        sanitizer: "low",
        review: "low"
      }
    },
    max: {
      id: "max",
      name: "Max everything",
      interview: false,
      effort: {
        button: "max",
        sketch: "max",
        field: "max",
        csv: "max",
        sanitizer: "max",
        review: "max"
      }
    }
  };

  function levelIndex(id) {
    var i;
    for (i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].id === id) return i;
    }
    return -1;
  }

  function levelName(id) {
    var i;
    for (i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].id === id) return LEVELS[i].name;
    }
    return id;
  }

  function taskById(id) {
    var i;
    for (i = 0; i < TASKS.length; i++) {
      if (TASKS[i].id === id) return TASKS[i];
    }
    throw new Error("Unknown task " + id);
  }

  function levelAt(table, id) {
    var i;
    for (i = 0; i < table.length; i++) {
      if (table[i].id === id) return table[i];
    }
    throw new Error("Unknown level " + id);
  }

  function caughtCount(checks, levelId) {
    var index = levelIndex(levelId);
    var n = 0;
    var i;
    if (index < 0) throw new Error("Unknown level " + levelId);
    for (i = 0; i < checks.length; i++) {
      if (checks[i].minLevel <= index) n += 1;
    }
    return n;
  }

  function formatMinutes(n) {
    var h;
    var m;
    if (n < 60) return n + " min";
    h = Math.floor(n / 60);
    m = n % 60;
    if (m === 0) return h + (h === 1 ? " hour" : " hours");
    return h + " h " + m + " min";
  }

  function formatUnits(n) {
    return n + (n === 1 ? " unit" : " units");
  }

  function formatCatch(caught, cases) {
    if (cases >= 100) return caught + "%";
    return caught + " of " + cases;
  }

  function selectionFromPreset(id) {
    var preset = PRESETS[id];
    var effort = {};
    var i;
    if (!preset) throw new Error("Unknown preset " + id);
    for (i = 0; i < TASKS.length; i++) {
      effort[TASKS[i].id] = preset.effort[TASKS[i].id];
    }
    return { interview: preset.interview, effort: effort };
  }

  function sameSelection(input, preset) {
    var i;
    if (!!input.interview !== preset.interview) return false;
    for (i = 0; i < TASKS.length; i++) {
      if (input.effort[TASKS[i].id] !== preset.effort[TASKS[i].id]) return false;
    }
    return true;
  }

  function presetId(input) {
    var keys = ["loop", "low", "max"];
    var i;
    for (i = 0; i < keys.length; i++) {
      if (sameSelection(input, PRESETS[keys[i]])) return keys[i];
    }
    return "";
  }

  function captionFor(task, table, interview) {
    var first = table[0];
    var last = table[table.length - 1];
    if (task.id === "sketch" && interview) {
      return "After the interview, fit stays high. Extra effort mostly adds minutes.";
    }
    if (task.id === "sketch") {
      return "Fit slips from " + first.caught + "% to " + last.caught + "% as assumptions climb from " + first.assumptions + " to " + last.assumptions + ".";
    }
    if (task.shape === "steep") return "Steep. Higher effort is what catches the hidden cases.";
    if (task.shape === "flat") return "Flat. The result barely moves. The minutes do.";
    if (task.shape === "converges") return "Converges. A tight spec, so the levels land near each other.";
    return "Gentle. Medium picks up the miss. Max spends more for a small step.";
  }

  function barPercent(caught, cases) {
    return Math.round(1000 * caught / cases) / 10;
  }

  function flagsFor(byId) {
    var flags = [];
    var san = byId.sanitizer;
    var review = byId.review;
    var button = byId.button;
    var sketch = byId.sketch;
    if (san.caught <= 3) {
      flags.push({ tone: "bad", text: "Sanitizer catches " + san.caught + " of " + san.cases });
    }
    if (review.caught <= 2) {
      flags.push({ tone: "bad", text: "Carrier review catches " + review.caught + " of " + review.cases });
    }
    if (button.minutes >= 20) {
      flags.push({ tone: "bad", text: "Button label takes " + formatMinutes(button.minutes) });
    }
    if (sketch.assumptions >= 12) {
      flags.push({ tone: "bad", text: "Sketch makes " + sketch.assumptions + " assumptions" });
    }
    if (!flags.length) {
      if (san.caught >= 7 && review.caught >= 5 && button.minutes <= 6 && sketch.assumptions < 12) {
        flags.push({
          tone: "ok",
          text: "Ordinary tasks stay on a short pass. The sanitizer and the review are up where the hidden cases are."
        });
      } else {
        flags.push({
          tone: "ok",
          text: "Sanitizer " + formatCatch(san.caught, san.cases) + ". Carrier review " + formatCatch(review.caught, review.cases) + "."
        });
      }
    }
    return flags;
  }

  function verdictFor(result, byId) {
    var time = formatMinutes(result.totals.minutes);
    var cost = formatUnits(result.totals.units);
    var rework = formatMinutes(result.totals.rework);
    var button = byId.button;
    var sketch = byId.sketch;
    var san = byId.sanitizer;
    if (result.preset === "loop") {
      return "The balance on this backlog. The interview is on. The button, the sketch, the quote field, and the commission export stay on low. The sanitizer and the carrier review sit on high. " +
        time + ", " + cost + ", and " + rework + " of expected rework. High still misses one smuggling trick and the timeout retry. xhigh closes both.";
    }
    if (result.preset === "low") {
      return "The passes finish in " + time + " and " + cost + ". Expected rework is " + rework + ". The sanitizer catches 1 of 8, and the carrier review catches 1 of 6. The holes are the expensive part.";
    }
    if (result.preset === "max") {
      return time + " and " + cost + ", for " + rework + " of expected rework. The button goes from 1 min at low to " +
        formatMinutes(button.minutes) + ", and first-pass fit goes from 97% to " + button.caught +
        "%. The sketch's fit goes from 60% to " + sketch.caught + "% while assumptions go from 1 to " +
        sketch.assumptions + ". The sanitizer is no cleaner than it is at xhigh: " +
        formatCatch(san.caught, san.cases) + " either way.";
    }
    return "Custom mix. " + time + ", " + cost + ", and " + rework + " of expected rework. The sanitizer catches " +
      formatCatch(san.caught, san.cases) + ".";
  }

  function evaluate(input) {
    var interview = !!input.interview;
    var tasks = [];
    var lines = [];
    var byId = {};
    var totals = { minutes: 0, units: 0, rework: 0 };
    var i;
    var task;
    var levelId;
    var table;
    var level;
    var derived;
    var rework;
    var low;
    var gain;
    var bars;
    var b;
    var row;
    var warn;

    if (!input || !input.effort) throw new Error("Missing effort");

    for (i = 0; i < TASKS.length; i++) {
      task = TASKS[i];
      levelId = input.effort[task.id];
      if (levelIndex(levelId) < 0) throw new Error("Unknown level " + levelId);
      table = interview && task.interviewed ? task.interviewed : task.levels;
      level = levelAt(table, levelId);
      if (task.checks) {
        derived = caughtCount(task.checks, levelId);
        if (derived !== level.caught) {
          throw new Error(task.id + " " + levelId + " records " + level.caught + " but the checks sum to " + derived);
        }
        if (task.cases !== task.checks.length) {
          throw new Error(task.id + " cases do not match its checks");
        }
      }
      low = table[0];
      rework = Math.round(task.reworkFull * (task.cases - level.caught) / task.cases);
      gain = level.caught - low.caught;
      warn = rework >= 30 || level.assumptions >= 12 ||
        ((task.shape === "flat" || task.shape === "converges") && level.minutes >= 20 && gain <= 5);
      bars = [];
      for (b = 0; b < table.length; b++) {
        bars.push({
          id: table[b].id,
          name: levelName(table[b].id),
          pct: barPercent(table[b].caught, task.cases),
          catchText: formatCatch(table[b].caught, task.cases),
          minutes: table[b].minutes,
          units: table[b].units,
          assumptions: table[b].assumptions,
          selected: table[b].id === levelId
        });
      }
      row = {
        id: task.id,
        name: task.name,
        kind: task.kind,
        shape: task.shape,
        request: task.request,
        why: task.why,
        levelId: levelId,
        levelName: levelName(levelId),
        minutes: level.minutes,
        units: level.units,
        caught: level.caught,
        cases: task.cases,
        catchText: formatCatch(level.caught, task.cases),
        assumptions: level.assumptions,
        note: level.note,
        rework: rework,
        caption: captionFor(task, table, interview),
        bars: bars,
        warn: warn,
        checks: task.checks || null
      };
      tasks.push(row);
      byId[task.id] = row;
      totals.minutes += row.minutes;
      totals.units += row.units;
      totals.rework += row.rework;
      lines.push({
        id: row.id,
        name: row.name,
        minutes: row.minutes,
        units: row.units,
        rework: row.rework,
        catchText: row.catchText,
        assumptions: row.assumptions,
        warn: row.warn
      });
    }

    if (interview) {
      totals.minutes += INTERVIEW.minutes;
      totals.units += INTERVIEW.units;
      lines.unshift({
        id: "interview",
        name: INTERVIEW.name,
        minutes: INTERVIEW.minutes,
        units: INTERVIEW.units,
        rework: 0,
        catchText: "Spec filled in",
        assumptions: 0,
        warn: false
      });
    }

    totals.burden = totals.minutes + totals.rework;

    var result = {
      illustrative: true,
      label: "Illustrative, not benchmark data.",
      interview: interview,
      preset: presetId(input),
      tasks: tasks,
      byId: byId,
      lines: lines,
      totals: totals,
      flags: []
    };
    result.flags = flagsFor(byId);
    result.verdict = verdictFor(result, byId);
    result.sanitizer = checksFor(byId.sanitizer);
    result.review = checksFor(byId.review);
    return result;
  }

  function checksFor(row) {
    var index = levelIndex(row.levelId);
    var items = [];
    var i;
    var check;
    for (i = 0; i < row.checks.length; i++) {
      check = row.checks[i];
      items.push({
        id: check.id,
        name: check.name,
        sample: check.sample || "",
        detail: check.detail,
        minLevel: check.minLevel,
        minName: LEVELS[check.minLevel].name,
        caught: check.minLevel <= index
      });
    }
    return {
      caught: row.caught,
      cases: row.cases,
      catchText: row.catchText,
      levelId: row.levelId,
      levelName: row.levelName,
      items: items
    };
  }

  function spread(task, interviewed) {
    var table = interviewed && task.interviewed ? task.interviewed : task.levels;
    var min = table[0].caught / task.cases;
    var max = min;
    var i;
    var rate;
    for (i = 1; i < table.length; i++) {
      rate = table[i].caught / task.cases;
      if (rate < min) min = rate;
      if (rate > max) max = rate;
    }
    return max - min;
  }

  globalThis.EffortDial = {
    AGENCY: AGENCY,
    SOURCE: SOURCE,
    BLOG: BLOG,
    AUTHOR: AUTHOR,
    HANDLE: HANDLE,
    LEVELS: LEVELS,
    TASKS: TASKS,
    PRESETS: PRESETS,
    INTERVIEW: INTERVIEW,
    VECTORS: VECTORS,
    ISSUES: ISSUES,
    levelIndex: levelIndex,
    formatMinutes: formatMinutes,
    formatUnits: formatUnits,
    formatCatch: formatCatch,
    selectionFromPreset: selectionFromPreset,
    presetId: presetId,
    evaluate: evaluate,
    spread: spread,
    caughtCount: caughtCount
  };
})();
