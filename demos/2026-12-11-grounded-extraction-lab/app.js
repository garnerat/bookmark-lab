(function () {
  var lab = globalThis.GroundedExtractionLab;
  var state = {
    emailId: "elena",
    examples: 0,
    grounding: true,
    activeField: "date",
    scroll: false
  };

  var emailsEl = document.getElementById("emails");
  var sheetEl = document.getElementById("sheet");
  var letterEl = document.getElementById("letter");
  var examplesEl = document.getElementById("example-list");
  var liveEl = document.getElementById("live");
  var liveBar = document.getElementById("livebar");
  var lessonEl = document.getElementById("lesson");
  var statusEl = document.getElementById("span-status");

  function emailById(id) {
    for (var i = 0; i < lab.emails.length; i++) {
      if (lab.emails[i].id === id) return lab.emails[i];
    }
    return lab.emails[0];
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function rowsFor(email) {
    return lab.buildRows(email, state.examples, state.grounding);
  }

  function preview(email) {
    var rows = lab.buildRows(email, state.examples, state.grounding);
    function cell(id) {
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].id === id) return rows[i].sheet;
      }
      return "";
    }
    return cell("date") + " · " + cell("guest_count") + " · " + cell("budget");
  }

  function renderLetter(email, rows) {
    var marks = [];
    rows.forEach(function (row) {
      row.marks.forEach(function (mark) { marks.push(mark); });
    });
    marks.sort(function (a, b) {
      return a.start_pos - b.start_pos || a.end_pos - b.end_pos;
    });
    var html = "";
    var cursor = 0;
    var text = email.text;
    marks.forEach(function (mark) {
      html += escapeHtml(text.slice(cursor, mark.start_pos));
      var cls = "hl hl-" + mark.field + " role-" + mark.role;
      if (mark.field === state.activeField) cls += " is-active";
      html += '<mark class="' + cls + '" data-field="' + mark.field + '" data-role="' + mark.role + '">' +
        escapeHtml(text.slice(mark.start_pos, mark.end_pos)) + "</mark>";
      cursor = mark.end_pos;
    });
    html += escapeHtml(text.slice(cursor));
    return html;
  }

  function sourceText(row) {
    if (!state.grounding) return "Not recorded";
    var values = row.marks.filter(function (mark) { return mark.role === "value"; });
    if (!values.length) {
      return row.refused ? "char_interval empty" : "No extraction this pass";
    }
    return values.map(function (mark) {
      return "start_pos " + mark.start_pos + ", end_pos " + mark.end_pos;
    }).join("; ");
  }

  function render() {
    var email = emailById(state.emailId);
    var rows = rowsFor(email);
    var active = null;
    rows.forEach(function (row) {
      if (row.id === state.activeField) active = row;
    });

    document.getElementById("ex-0").setAttribute("aria-pressed", state.examples === 0 ? "true" : "false");
    document.getElementById("ex-1").setAttribute("aria-pressed", state.examples === 1 ? "true" : "false");
    document.getElementById("ex-3").setAttribute("aria-pressed", state.examples === 3 ? "true" : "false");
    document.getElementById("ground-on").setAttribute("aria-pressed", state.grounding ? "true" : "false");
    document.getElementById("ground-off").setAttribute("aria-pressed", state.grounding ? "false" : "true");

    var exampleNote = state.examples === 0
      ? "No worked example. Fields come back in whatever words were grabbed."
      : state.examples === 1
        ? "One example: a single-day wedding, an exact guest count, and a total budget."
        : "Three examples: a single date, a range with an approximate count, and a corrected date with a per-head price.";
    document.getElementById("example-note").textContent = exampleNote;

    liveBar.className = "livebar " + (state.grounding ? "good" : "bad");
    var mode = state.grounding ? "Grounding check on." : "Grounding check off.";
    liveEl.innerHTML = "<strong>" + mode + "</strong> Simulated pass, " +
      state.examples + " example" + (state.examples === 1 ? "" : "s") +
      " · " + escapeHtml(email.from) + ". No model was called.";
    lessonEl.textContent = email.lesson;

    emailsEl.innerHTML = lab.emails.map(function (item) {
      var pressed = item.id === email.id ? "true" : "false";
      return '<button type="button" data-email="' + item.id + '" aria-pressed="' + pressed + '">' +
        "<strong>" + escapeHtml(item.from) + "</strong>" +
        "<span>" + escapeHtml(item.tease) + "</span>" +
        '<span class="preview">' + escapeHtml(preview(item)) + "</span>" +
        "</button>";
    }).join("");

    sheetEl.innerHTML = rows.map(function (row) {
      var pressed = row.id === state.activeField ? "true" : "false";
      var valueClass = "value" + (row.tone === "refused" || row.tone === "missing" ? " " + row.tone : "");
      var flag = row.refused
        ? '<span class="flag">Flagged. Ungrounded fill “' + escapeHtml(row.refused) +
          "” has no matching span. Not written on the sheet.</span>"
        : "";
      var hint = row.hint ? '<span class="hint">' + escapeHtml(row.hint) + "</span>" : "";
      var attrs = row.attributes && state.grounding
        ? '<span class="attrs">attributes ' + escapeHtml(row.attributes) + "</span>"
        : "";
      var extra = "";
      if (state.grounding) {
        var sides = row.marks.filter(function (mark) { return mark.role !== "value"; });
        if (sides.length) {
          extra = '<span class="extras">' + sides.map(function (mark) {
            var name = mark.role === "retracted" ? "Retracted span" : "In the email, not used";
            return name + ": “" + escapeHtml(mark.extractionText) + "” start_pos " +
              mark.start_pos + ", end_pos " + mark.end_pos;
          }).join("<br>") + "</span>";
        }
      }
      return '<button type="button" class="row" data-field="' + row.id + '" aria-pressed="' + pressed + '">' +
        '<span class="field">' + escapeHtml(row.label) +
        '<code>' + escapeHtml(row.extractionClass) + "</code></span>" +
        '<span class="' + valueClass + '">' + escapeHtml(row.sheet) + flag + hint + attrs + extra + "</span>" +
        '<span class="source">' + escapeHtml(sourceText(row)) + "</span>" +
        "</button>";
    }).join("");

    document.getElementById("letter-from").textContent = email.from;
    document.getElementById("letter-subject").textContent = email.subject;
    letterEl.innerHTML = renderLetter(email, rows);
    letterEl.classList.toggle("is-plain", !state.grounding);

    var shown = state.examples === 0 ? [] : lab.examples.filter(function (item) {
      return state.examples === 3 || item.n === 1;
    });
    if (!shown.length) {
      examplesEl.innerHTML = "<p>No example text is attached. The pass has the field list only.</p>";
    } else {
      examplesEl.innerHTML = shown.map(function (item) {
        return "<article><h3>" + escapeHtml(item.title) + "</h3>" +
          "<p class=\"hint\">" + escapeHtml(item.when) + " Illustrative example text, not one of the six inquiries.</p>" +
          "<p class=\"sample\">" + escapeHtml(item.text) + "</p>" +
          "<p>" + escapeHtml(item.teaches) + "</p></article>";
      }).join("");
    }

    if (!active || !active.marks.length) {
      statusEl.textContent = state.grounding
        ? "This cell has no source span to scroll to."
        : "Grounding is off, so the email is not highlighted. Turn it on, then tap a cell.";
    } else {
      var valueMarks = active.marks.filter(function (mark) { return mark.role === "value"; });
      var shownMark = valueMarks[0] || active.marks[0];
      statusEl.textContent = "Showing " + active.label + " on “" + shownMark.extractionText +
        "”, characters " + shownMark.start_pos + " through " + shownMark.end_pos + " (end exclusive).";
    }

    if (state.scroll) {
      var target = letterEl.querySelector('mark.is-active.role-value') ||
        letterEl.querySelector("mark.is-active");
      if (target) {
        var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
      }
    }
  }

  document.getElementById("examples-control").addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button || !button.dataset.examples) return;
    state.examples = Number(button.dataset.examples);
    state.scroll = false;
    render();
  });

  document.getElementById("ground-on").addEventListener("click", function () {
    state.grounding = true;
    state.scroll = false;
    render();
  });
  document.getElementById("ground-off").addEventListener("click", function () {
    state.grounding = false;
    state.scroll = false;
    render();
  });

  emailsEl.addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    var email = emailById(button.dataset.email);
    state.emailId = email.id;
    state.activeField = email.focus;
    state.scroll = false;
    render();
  });

  sheetEl.addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    state.activeField = button.dataset.field;
    state.scroll = true;
    render();
    state.scroll = false;
  });

  letterEl.addEventListener("click", function (event) {
    var mark = event.target.closest("mark");
    if (!mark) return;
    state.activeField = mark.dataset.field;
    state.scroll = false;
    render();
  });

  render();
})();
