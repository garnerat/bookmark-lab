// Renders the three lists. All scoring lives in model.js.
(function () {
  "use strict";

  var model = globalThis.HybridMemory;
  if (!model || !document.getElementById("presets")) return;

  var GOTCHA = "The Harbor Glass sales tax note from 12 Apr 2023 still matches the words, and it is marked superseded. Keyword and the vector both rank it above the 3 Feb 2026 note, which moved the due date to the 15th. Age and the superseded flag are what reverse that. Choose Sales tax due date, then turn the date features off, and the 2023 note leads the hybrid list again.";

  function $(id) { return document.getElementById(id); }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    var opts = attrs || {};
    Object.keys(opts).forEach(function (key) {
      if (key === "class") node.className = opts[key];
      else if (key === "text") node.textContent = opts[key];
      else node.setAttribute(key, opts[key]);
    });
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function maintenanceOn() {
    return $("maintenance").checked;
  }

  function activePreset() {
    var text = $("question").value.trim();
    var i;
    for (i = 0; i < model.PRESETS.length; i++) {
      if (model.PRESETS[i].question === text) return model.PRESETS[i];
    }
    return null;
  }

  function findRow(list, id) {
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].note.id === id) return list[i];
    }
    return null;
  }

  function yesNo(value) {
    return value ? "yes" : "no";
  }

  function paintPresets(preset) {
    var box = $("presets");
    clear(box);
    model.PRESETS.forEach(function (item) {
      var button = el("button", { type: "button", text: item.label });
      button.setAttribute("aria-pressed", preset && preset.id === item.id ? "true" : "false");
      button.addEventListener("click", function () {
        $("question").value = item.question;
        render();
      });
      box.appendChild(button);
    });
  }

  function leadArticle(title, list, scoreLabel, digits) {
    var article = el("article");
    article.appendChild(el("h3", { text: title }));
    if (!list.length) {
      article.appendChild(el("p", { class: "who", text: "No match." }));
      return article;
    }
    var row = list[0];
    var when = model.formatDay(row.note.date);
    if (row.note.status === "superseded") when += " · Superseded";
    article.appendChild(el("p", { class: "who", text: model.clientName(row.note.client) }));
    article.appendChild(el("p", { class: "who", text: when }));
    article.appendChild(el("p", { class: "meta", text: scoreLabel }));
    article.appendChild(el("p", { class: "score", text: row.score.toFixed(digits) }));
    return article;
  }

  function missLine(list, preset) {
    if (!preset) return "";
    var shown = list.slice(0, model.TOP);
    var i;
    for (i = 0; i < shown.length; i++) {
      if (preset.useful.indexOf(shown[i].note.id) !== -1) return "";
    }
    return "The useful note is outside these five.";
  }

  function chips(row, maintenance) {
    var features = row.features;
    var pairs = [
      ["Fusion", features.rrf.toFixed(2)],
      ["Meaning", features.meaning.toFixed(2)],
      ["Client", yesNo(features.client)],
      ["Exact id", yesNo(features.identifier)],
      ["Type", yesNo(features.type)],
      ["Age", maintenance ? features.recency.toFixed(2) : "off"],
      ["Current", maintenance ? yesNo(features.current) : "off"]
    ];
    var list = el("ul", { class: "chips" });
    pairs.forEach(function (pair) {
      list.appendChild(el("li", { text: pair[0] + " " + pair[1] }));
    });
    return list;
  }

  function card(row, mode, preset, maintenance) {
    var note = row.note;
    var useful = preset && preset.useful.indexOf(note.id) !== -1;
    var stale = note.status === "superseded";
    var classes = "card";
    if (useful) classes += " hit";
    if (stale) classes += " stale";
    var node = el("article", { class: classes });
    var head = el("p", { class: "card-top" });
    head.appendChild(el("span", { class: "rank", text: String(row.rank) }));
    if (useful) head.appendChild(el("span", { class: "tag", text: "Useful note" }));
    if (stale) head.appendChild(el("span", { class: "tag warn", text: "Superseded" }));
    node.appendChild(head);
    node.appendChild(el("p", {
      class: "meta",
      text: [model.formatDay(note.date), model.clientName(note.client), model.typeLabel(note.type)].join(" · ")
    }));
    node.appendChild(el("p", { class: "body", text: note.text }));
    if (mode === "keyword") {
      node.appendChild(el("p", { class: "score", text: "BM25 " + row.score.toFixed(2) }));
    } else if (mode === "vector") {
      node.appendChild(el("p", { class: "score", text: "Cosine " + row.score.toFixed(3) }));
    } else {
      node.appendChild(el("p", { class: "score", text: "Rerank " + row.score.toFixed(3) }));
      var ranks = el("p", { class: "meta" });
      ranks.textContent = [
        row.kwRank ? "Keyword rank " + row.kwRank : "Outside keyword top " + model.POOL,
        row.vecRank ? "Vector rank " + row.vecRank : "Outside vector top " + model.POOL,
        "Fusion " + row.rrf.toFixed(4)
      ].join(" · ");
      node.appendChild(ranks);
      node.appendChild(chips(row, maintenance));
    }
    return node;
  }

  function fillList(id, list, mode, preset, maintenance) {
    var box = $(id);
    clear(box);
    var miss = missLine(list, preset);
    if (miss) box.appendChild(el("p", { class: "miss", text: miss }));
    if (!list.length) {
      var empty = "No match.";
      if (mode === "vector") empty = "No concept in this question is on the map. Exact ids still reach keyword search.";
      box.appendChild(el("p", { class: "empty", text: empty }));
      return;
    }
    list.slice(0, model.TOP).forEach(function (row) {
      box.appendChild(card(row, mode, preset, maintenance));
    });
  }

  function pointFor(result, preset) {
    if (preset) return preset.point;
    var text = result.query.trim();
    if (!text) return "Type a question, or pick one above.";
    if (!result.keyword.length && !result.vector.length) {
      return "No note matches this question. Try a client name, 1099-NEC, or an invoice number such as INV-4418.";
    }
    if (!result.vector.length) {
      return "Nothing in the question is on the concept map, so the vector list is empty. Keyword can still hit an exact token.";
    }
    var keyword = result.keyword[0];
    var vector = result.vector[0];
    var hybrid = result.hybrid[0];
    if (keyword && vector && hybrid && keyword.note.id === vector.note.id && vector.note.id === hybrid.note.id) {
      return "Keyword, the vector, and the rerank all lead with the same note.";
    }
    return "The three lists disagree. Read the scores on each card. Fusion, meaning, client, exact id, type, age, and the superseded flag are the whole rerank.";
  }

  function gotchaFor(preset, maintenance) {
    if (!preset || preset.id !== "deadline") return GOTCHA;
    var full = model.search(preset.question, { maintenance: true });
    var shown = model.search(preset.question, { maintenance: maintenance });
    var stale = model.noteById("n18");
    var fresh = model.noteById("n19");
    var keywordStale = findRow(full.keyword, "n18");
    var vectorStale = findRow(full.vector, "n18");
    var keywordFresh = findRow(full.keyword, "n19");
    var vectorFresh = findRow(full.vector, "n19");
    var leader = shown.hybrid[0];
    return "Keyword rank " + keywordStale.rank + " is the " + model.formatDay(stale.date) +
      " note, BM25 " + keywordStale.score.toFixed(2) + ". It says the 20th, and it is marked superseded. " +
      "Vector rank " + vectorStale.rank + " is that same note, cosine " + vectorStale.score.toFixed(3) +
      ". The " + model.formatDay(fresh.date) + " note, due on the 15th, is keyword rank " + keywordFresh.rank +
      " and vector rank " + vectorFresh.rank + ". Hybrid rank 1 is the " + model.formatDay(leader.note.date) +
      " note while age and the superseded flag are " + (maintenance ? "on" : "off") + ".";
  }

  function render() {
    var maintenance = maintenanceOn();
    var preset = activePreset();
    var result = model.search($("question").value, { maintenance: maintenance });
    paintPresets(preset);
    $("point").textContent = pointFor(result, preset);
    $("formula").textContent = model.formulaLine(maintenance);
    $("hybrid-hint").textContent = maintenance
      ? "Fusion of the two lists, then the readable score, including age and the superseded flag."
      : "Fusion of the two lists. Age and the superseded flag are off.";
    $("gotcha-body").textContent = gotchaFor(preset, maintenance);

    var compare = $("compare");
    clear(compare);
    if (!result.query) {
      compare.appendChild(el("p", { class: "empty", text: "Type a question to compare the three lists." }));
      clear($("keyword-list"));
      clear($("vector-list"));
      clear($("hybrid-list"));
      $("live").textContent = "";
      return;
    }
    compare.appendChild(leadArticle("Keyword", result.keyword, "BM25", 2));
    compare.appendChild(leadArticle("Vector", result.vector, "cosine", 3));
    compare.appendChild(leadArticle("Hybrid", result.hybrid, "rerank", 3));
    fillList("keyword-list", result.keyword, "keyword", preset, maintenance);
    fillList("vector-list", result.vector, "vector", preset, maintenance);
    fillList("hybrid-list", result.hybrid, "hybrid", preset, maintenance);

    var live = "Keyword: " + (result.keyword[0] ? result.keyword[0].note.text : "no match") +
      " Vector: " + (result.vector[0] ? result.vector[0].note.text : "no match") +
      " Hybrid: " + (result.hybrid[0] ? result.hybrid[0].note.text : "no match");
    $("live").textContent = live;
  }

  $("question").value = model.PRESETS[0].question;
  $("ask").addEventListener("submit", function (event) {
    event.preventDefault();
    render();
  });
  $("question").addEventListener("input", render);
  $("maintenance").addEventListener("change", render);
  render();
})();
