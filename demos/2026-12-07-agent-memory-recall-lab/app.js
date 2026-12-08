(function () {
  "use strict";

  var lab = globalThis.MemoryRecallLab;
  var state = {
    question: lab.PRESETS[0].question,
    memory: true,
    mode: "append"
  };

  var questionBox = document.getElementById("question");
  var presets = document.getElementById("presets");
  var answerEl = document.getElementById("answer");
  var noteEl = document.getElementById("note");
  var hitsEl = document.getElementById("hits");
  var scoreNote = document.getElementById("score-note");
  var countsEl = document.getElementById("counts");
  var exampleLabel = document.getElementById("example-label");
  var jsonlEl = document.getElementById("jsonl");
  var logEl = document.getElementById("log");

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function highlight(text, tokenSet) {
    var parts = String(text).split(/([A-Za-z0-9]+)/);
    return parts.map(function (part) {
      var folded = lab.tokenize(part);
      var hit = false;
      var i;
      for (i = 0; i < folded.length; i++) {
        if (tokenSet[folded[i]]) hit = true;
      }
      if (hit) return "<mark>" + esc(part) + "</mark>";
      return esc(part);
    }).join("");
  }

  function tokenSet(question) {
    var set = {};
    var tokens = lab.tokenize(question);
    var i;
    for (i = 0; i < tokens.length; i++) set[tokens[i]] = 1;
    return set;
  }

  function pill(outcome) {
    return '<span class="pill ' + esc(outcome) + '">' + esc(outcome) + "</span>";
  }

  function renderPresets() {
    var html = "";
    var i;
    for (i = 0; i < lab.PRESETS.length; i++) {
      var preset = lab.PRESETS[i];
      var pressed = preset.question === state.question ? "true" : "false";
      html += '<button type="button" data-question="' + esc(preset.question) + '" aria-pressed="' + pressed + '">' + esc(preset.label) + "</button>";
    }
    presets.innerHTML = html;
  }

  function renderAnswer(result) {
    var title = "Grounded answer";
    if (result.kind === "blind") title = "Answer with memory off";
    if (result.kind === "none") title = "Nothing to quote";
    if (result.kind === "empty") title = "Ask something";
    answerEl.className = "answer " + result.kind;
    var chunks = result.answer.split(/\s+(?=(?:Claude Code|Codex|Pi) \(|The passages still )/);
    var body = chunks.map(function (chunk) { return "<p>" + esc(chunk) + "</p>"; }).join("");
    answerEl.innerHTML = '<p class="kicker">' + esc(title) + "</p>" + body;
  }

  function renderNote(result) {
    if (!result.note) {
      noteEl.hidden = true;
      noteEl.textContent = "";
      noteEl.className = "banner";
      return;
    }
    noteEl.hidden = false;
    noteEl.textContent = result.note;
    noteEl.className = result.warning ? "banner warn" : "banner ok";
  }

  function renderHits(result) {
    if (result.kind === "blind") {
      hitsEl.innerHTML = '<p class="hint">No hits. The agent did not look anything up.</p>';
      return;
    }
    if (!result.hits.length) {
      hitsEl.innerHTML = result.question ? '<p class="hint">No ranked hits.</p>' : "";
      return;
    }
    var tokens = tokenSet(result.question);
    var html = "<h3>Recall hits</h3>";
    var i;
    for (i = 0; i < result.hits.length; i++) {
      var hit = result.hits[i];
      var session = hit.session;
      html += '<article class="hit">';
      html += "<header><strong>" + (i + 1) + ". " + esc(session.title) + "</strong> " + pill(session.outcome) + "</header>";
      html += '<p class="meta">' + esc(session.agent) + " · " + esc(session.person) + " · " + esc(lab.formatDate(session.date)) + " · session " + esc(session.id) + " · score " + hit.score.toFixed(2) + "</p>";
      html += "<p>" + highlight(session.text, tokens) + "</p>";
      html += "</article>";
    }
    hitsEl.innerHTML = html;
  }

  function renderCounts(result) {
    var counts = result.counts;
    var labels = [
      ["success", "success"],
      ["failed", "failed"],
      ["reverted", "reverted"]
    ];
    var html = "";
    var i;
    for (i = 0; i < labels.length; i++) {
      html += '<p class="count"><strong>' + counts[labels[i][0]] + '</strong><span>' + labels[i][1] + "</span></p>";
    }
    countsEl.innerHTML = html;
  }

  function renderExample(result) {
    var session = result.example.session;
    var kept = result.example.kept;
    var badge = kept ? '<span class="pill kept">kept</span>' : '<span class="pill dropped">dropped</span>';
    exampleLabel.innerHTML = badge + " " + esc(session.agent) + " · " + esc(lab.formatDate(session.date)) + " · session " + esc(session.id) + " · " + esc(session.outcome) + ". " + (kept
      ? "This failure is still in the store, which is the point of keeping it."
      : "Overwrite latest removed this row. A dataset exported from what remains would not include it.");
    var pretty = JSON.stringify(JSON.parse(result.example.jsonl), null, 2);
    jsonlEl.textContent = pretty;
  }

  function renderLog() {
    var html = "";
    var i;
    for (i = 0; i < lab.SESSIONS.length; i++) {
      var session = lab.SESSIONS[i];
      html += '<article class="session">';
      html += "<header><strong>" + esc(session.title) + "</strong> " + pill(session.outcome) + "</header>";
      html += '<p class="meta">' + esc(session.agent) + " · " + esc(session.person) + " · " + esc(lab.formatDate(session.date)) + " · session " + esc(session.id) + "</p>";
      html += "<p>" + esc(session.text) + "</p>";
      html += "</article>";
    }
    logEl.innerHTML = html;
  }

  function render() {
    var result = lab.ask(state.question, { memory: state.memory, mode: state.mode });
    questionBox.value = state.question;
    document.getElementById("memory-on").setAttribute("aria-pressed", state.memory ? "true" : "false");
    document.getElementById("memory-off").setAttribute("aria-pressed", state.memory ? "false" : "true");
    document.getElementById("mode-append").setAttribute("aria-pressed", state.mode === "append" ? "true" : "false");
    document.getElementById("mode-overwrite").setAttribute("aria-pressed", state.mode === "overwrite" ? "true" : "false");
    renderPresets();
    renderAnswer(result);
    renderNote(result);
    renderHits(result);
    renderCounts(result);
    renderExample(result);
    scoreNote.textContent = "Score is BM25 with k1 = " + lab.BM25_K1 + " and b = " + lab.BM25_B + ", over the sessions the store still holds (" + result.visibleCount + " of " + lab.SESSIONS.length + "). A trailing s on a long word is folded so signature and signatures match. funes also embeds the query and reranks with a local cross-encoder. Those steps are not on this page.";
  }

  presets.addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    state.question = button.getAttribute("data-question");
    render();
  });

  document.getElementById("ask").addEventListener("submit", function (event) {
    event.preventDefault();
    state.question = questionBox.value;
    render();
  });

  document.getElementById("memory-on").addEventListener("click", function () {
    state.memory = true;
    render();
  });
  document.getElementById("memory-off").addEventListener("click", function () {
    state.memory = false;
    render();
  });
  document.getElementById("mode-append").addEventListener("click", function () {
    state.mode = "append";
    render();
  });
  document.getElementById("mode-overwrite").addEventListener("click", function () {
    state.mode = "overwrite";
    render();
  });

  renderLog();
  render();
})();
