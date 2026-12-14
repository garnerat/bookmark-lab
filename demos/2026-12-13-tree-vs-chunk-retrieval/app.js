(function () {
  "use strict";

  var lab = globalThis.TreeChunk;
  var presetsEl = document.getElementById("presets");
  var questionEl = document.getElementById("question");
  var form = document.getElementById("ask");
  var kGroup = document.getElementById("k-group");
  var sizeGroup = document.getElementById("size-group");
  var settingsNote = document.getElementById("settings-note");
  var tallyEl = document.getElementById("tally");
  var chunkSide = document.getElementById("chunk-side");
  var treeSide = document.getElementById("tree-side");
  var handbookEl = document.getElementById("handbook");
  var live = document.getElementById("live");

  var chunkWords = lab.DEFAULT_CHUNK_WORDS;
  var topK = lab.DEFAULT_TOP_K;
  var activeId = lab.QUESTIONS[0].id;

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function highlight(text, phrase) {
    var safe = esc(text);
    if (!phrase) return safe;
    var target = esc(phrase);
    if (!target || safe.indexOf(target) === -1) return safe;
    return safe.split(target).join("<mark>" + target + "</mark>");
  }

  function pageLabel(pages) {
    if (!pages || !pages.length) return "";
    if (pages.length === 1) return "Page " + pages[0];
    return "Pages " + pages[0] + "–" + pages[pages.length - 1];
  }

  function statusWord(status) {
    if (status === "right") return "Right";
    if (status === "wrong") return "Wrong";
    return "Incomplete";
  }

  function chunkClass(marks) {
    var kinds = marks.map(function (mark) { return mark.kind; });
    if (kinds.indexOf("decisive") !== -1) return "decisive";
    if (kinds.indexOf("cutoff") !== -1) return "cutoff";
    if (kinds.indexOf("pointer") !== -1) return "pointer";
    if (kinds.indexOf("general") !== -1) return "general";
    return "";
  }

  function renderToggles() {
    var kHtml = "";
    var i;
    for (i = 0; i < lab.TOP_K.length; i++) {
      var k = lab.TOP_K[i];
      kHtml += "<button type=\"button\" class=\"k\" data-k=\"" + k + "\" aria-pressed=\"" + (k === topK) + "\">Top " + k + "</button>";
    }
    kGroup.innerHTML = kHtml;
    var sizeHtml = "";
    for (i = 0; i < lab.CHUNK_SIZES.length; i++) {
      var size = lab.CHUNK_SIZES[i];
      sizeHtml += "<button type=\"button\" class=\"size\" data-size=\"" + size + "\" aria-pressed=\"" + (size === chunkWords) + "\">" + size + " words</button>";
    }
    sizeGroup.innerHTML = sizeHtml;
  }

  function renderPresets() {
    var html = "";
    var i;
    for (i = 0; i < lab.QUESTIONS.length; i++) {
      var q = lab.QUESTIONS[i];
      html += "<button type=\"button\" class=\"preset\" data-id=\"" + q.id + "\" aria-pressed=\"" + (q.id === activeId) + "\"><strong>" + esc(q.label) + "</strong><span>" + esc(q.question) + "</span></button>";
    }
    presetsEl.innerHTML = html;
  }

  function banner(result) {
    if (result.custom) return "";
    var text;
    if (result.status === "wrong") {
      text = "Decisive clause is missing. These chunks do not name " + (result.ref || "the cross-reference") + " either.";
    } else if (result.status === "incomplete" && result.cutOff) {
      text = "The decisive clause is missing. A deciding sentence or a cross-reference was cut off at a chunk boundary.";
    } else if (result.status === "incomplete") {
      text = "A chunk names " + result.ref + ". The clause that decides the question was not retrieved.";
    } else if (result.decisiveRank > 1) {
      text = "The decisive clause is in this list at rank " + result.decisiveRank + ". A higher chunk states the general rule. Stopping at rank 1 gives the other answer.";
    } else {
      text = "The decisive clause is the top chunk.";
    }
    return "<p class=\"banner " + result.status + "\">" + esc(text) + "</p>";
  }

  function renderChunks(result) {
    var html = banner(result);
    if (!result.custom) {
      html += "<p><span class=\"pill " + result.status + "\">" + statusWord(result.status) + "</span></p>";
      html += "<p>" + esc(result.answer) + "</p>";
      html += "<p class=\"hint\">That sentence was written ahead of time for this outcome. It is chosen from which clauses landed in the top chunks. No model wrote it.</p>";
      html += "<p class=\"hint\">" + esc(result.notice) + "</p>";
    } else {
      html += "<p class=\"hint\">No preset verdict for a question that was not written ahead of time. The rank is still the real TF-IDF score.</p>";
    }
    var i;
    for (i = 0; i < result.chunks.length; i++) {
      var chunk = result.chunks[i];
      var marks = chunk.marks || [];
      var markHtml = "";
      var m;
      for (m = 0; m < marks.length; m++) {
        markHtml += "<p><strong>" + esc(marks[m].text) + "</strong></p>";
      }
      html += "<article class=\"chunk " + chunkClass(marks) + "\">" +
        "<header><h3>Rank " + chunk.rank + " · " + esc(pageLabel(chunk.pages)) + "</h3>" +
        "<span class=\"hint\">" + chunk.score.toFixed(3) + " · " + chunk.words + " words</span></header>" +
        markHtml +
        "<p class=\"body\">" + highlight(chunk.text, result.phrase) + "</p></article>";
    }
    return html;
  }

  function renderWalk(result) {
    var html = "<p class=\"hint\">Scripted walk, not a live model call. PageIndex would ask a model to choose each branch. These steps were written for this question.</p>";
    html += "<ol class=\"steps\">";
    var i;
    for (i = 0; i < result.walk.length; i++) {
      var step = result.walk[i];
      var node = lab.findNode(step.node_id);
      html += "<li><strong>" + esc(node.title) + "</strong> <span class=\"hint\">" + esc(step.node_id) + " · pages " + node.start_index + "–" + node.end_index + "</span><br><span class=\"why\">Why this branch: " + esc(step.why) + "</span></li>";
    }
    html += "</ol>";
    html += "<p><span class=\"pill right\">Right</span></p>";
    html += "<p>" + esc(result.treeAnswer) + "</p>";
    html += "<p>Cited pages: " + result.pages.join(", ") + ".</p>";
    var last = result.walk[result.walk.length - 1];
    var lastNode = lab.findNode(last.node_id);
    var shown = {
      title: lastNode.title,
      node_id: lastNode.node_id,
      start_index: lastNode.start_index,
      end_index: lastNode.end_index,
      summary: lastNode.summary
    };
    if (lastNode.nodes) {
      shown.nodes = lastNode.nodes.map(function (child) {
        return { node_id: child.node_id, title: child.title, start_index: child.start_index, end_index: child.end_index };
      });
    }
    html += "<p class=\"hint\">The node the walk ends on. Field names match PageIndex.</p>";
    html += "<pre>" + esc(JSON.stringify(shown, null, 2)) + "</pre>";
    html += renderCited(result);
    html += renderToc(result.walk.map(function (step) { return step.node_id; }), null);
    return html;
  }

  function renderCited(result) {
    var html = "<h3>Cited pages</h3>";
    var i;
    for (i = 0; i < result.pages.length; i++) {
      var page = lab.pageByNumber(result.pages[i]);
      var body = page.paragraphs.map(function (item) { return item.text; }).join("\n\n");
      html += "<article class=\"page\"><h3>Page " + page.page + "</h3><p class=\"body\">" + highlight(body, result.phrase) + "</p></article>";
    }
    return html;
  }

  function renderToc(pathIds, hits) {
    var scores = {};
    if (hits) {
      var h;
      for (h = 0; h < hits.length; h++) scores[hits[h].node_id] = hits[h];
    }
    var path = {};
    var stepNo = {};
    var i;
    for (i = 0; i < (pathIds || []).length; i++) {
      path[pathIds[i]] = 1;
      if (!stepNo[pathIds[i]]) stepNo[pathIds[i]] = i + 1;
    }
    function draw(node) {
      var cls = "node";
      if (path[node.node_id]) cls += " on";
      else if (scores[node.node_id]) cls += " hit";
      var extra = "";
      if (stepNo[node.node_id]) extra = "Step " + stepNo[node.node_id] + ". ";
      if (scores[node.node_id]) extra += "Keyword score " + scores[node.node_id].score.toFixed(3) + ". ";
      var html = "<li><article class=\"" + cls + "\"><h3>" + esc(extra + node.title) + "</h3>" +
        "<p class=\"sum\">" + esc(node.node_id) + " · pages " + node.start_index + "–" + node.end_index + ". " + esc(node.summary) + "</p></article>";
      var kids = node.nodes || [];
      if (kids.length) {
        html += "<ul>";
        var k;
        for (k = 0; k < kids.length; k++) html += draw(kids[k]);
        html += "</ul>";
      }
      return html + "</li>";
    }
    return "<details><summary>Table of contents</summary><ul class=\"tree\">" + draw(lab.TREE) + "</ul></details>";
  }

  function renderCustomTree(result) {
    var top = result.nodes.filter(function (row) { return row.score > 0; }).slice(0, 3);
    var html = "<p class=\"hint\">No scripted walk for this question. The highlight is a keyword score on titles and summaries, the same TF-IDF cosine as the chunks, and it does not read the page text. It is a heuristic, not a model choosing a branch.</p>";
    var i;
    if (!top.length || top[0].score === 0) {
      html += "<p>No title or summary shares words with this question.</p>";
    } else {
      html += "<ol class=\"steps\">";
      for (i = 0; i < top.length; i++) {
        var row = top[i];
        html += "<li><strong>" + esc(row.title) + "</strong> <span class=\"hint\">" + esc(row.node_id) + " · " + row.score.toFixed(3) + " · pages " + row.start_index + "–" + row.end_index + "</span><br><span class=\"why\">" + esc(row.summary) + "</span></li>";
      }
      html += "</ol>";
    }
    html += renderToc(null, top);
    return html;
  }

  function renderHandbook() {
    var html = "";
    var i;
    for (i = 1; i <= lab.PAGE_COUNT; i++) {
      var page = lab.pageByNumber(i);
      var body = page.paragraphs.map(function (item) { return item.text; }).join("\n\n");
      html += "<details id=\"page-" + i + "\"><summary>Page " + i + "</summary><p class=\"body\">" + esc(body) + "</p></details>";
    }
    handbookEl.innerHTML = html;
  }

  function renderTally() {
    var tally = lab.tally(chunkWords, topK);
    var counts = tally.counts;
    var bits = [];
    var i;
    for (i = 0; i < tally.rows.length; i++) {
      bits.push(tally.rows[i].label + ": " + tally.rows[i].status);
    }
    tallyEl.innerHTML = "<p><strong>Six preset questions, " + chunkWords + "-word chunks, top " + topK + ".</strong> Chunk retrieval: " +
      counts.right + " right, " + counts.wrong + " wrong, " + counts.incomplete + " incomplete. Tree walks: " + tally.treeRight + " right.</p>" +
      "<p class=\"hint\">" + esc(bits.join(". ")) + ".</p>";
  }

  function run() {
    var text = questionEl.value.trim();
    if (!text) {
      chunkSide.innerHTML = "<p>Type a question, or pick one above.</p>";
      treeSide.innerHTML = "";
      return;
    }
    var result = lab.ask(text, chunkWords, topK);
    chunkSide.innerHTML = renderChunks(result);
    treeSide.innerHTML = result.custom ? renderCustomTree(result) : renderWalk(result);
    renderTally();
    var summary;
    if (result.custom) {
      summary = "Custom question. Chunks ranked. Tree highlight is a keyword heuristic.";
    } else {
      summary = result.label + ". Chunks " + result.status + ". Tree right, pages " + result.pages.join(" and ") + ".";
    }
    live.textContent = summary;
    settingsNote.textContent = chunkWords + "-word chunks, keeping the top " + topK + ". Changing either one reruns the six questions and the question on screen.";
  }

  presetsEl.addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    activeId = button.getAttribute("data-id");
    var q = lab.QUESTIONS.filter(function (item) { return item.id === activeId; })[0];
    questionEl.value = q.question;
    renderPresets();
    run();
  });

  kGroup.addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    topK = Number(button.getAttribute("data-k"));
    renderToggles();
    run();
  });

  sizeGroup.addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    chunkWords = Number(button.getAttribute("data-size"));
    renderToggles();
    run();
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var match = lab.QUESTIONS.filter(function (item) {
      return item.question === questionEl.value.trim();
    })[0];
    activeId = match ? match.id : "";
    renderPresets();
    run();
  });

  questionEl.value = lab.QUESTIONS[0].question;
  renderPresets();
  renderToggles();
  renderHandbook();
  run();
})();
