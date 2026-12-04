// Renders the three paths. Scoring and SQL text live in model.js.
(function () {
  "use strict";

  var model = globalThis.GovernedLab;
  var duck = globalThis.GovernedDuck;
  if (!model || !document.getElementById("presets")) return;

  var tried = [];
  var activeId = null;
  var path = "semantic";
  var engine = "loading";
  var cache = {};
  var session = null;
  var booting = null;
  var queue = Promise.resolve();
  var COLORS = { semantic: "#1d4a38", raw: "#7a341f", post: "#1d4a38" };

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

  function esc(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function question() {
    return activeId ? model.questionById(activeId) : null;
  }

  function boot() {
    if (session) return Promise.resolve(session);
    if (booting) return booting;
    engine = "loading";
    booting = duck.open().then(function (opened) {
      session = opened;
      engine = "ready";
      return session;
    }).catch(function (err) {
      console.error(err && err.stack ? err.stack : err);
      engine = "fallback";
      booting = null;
      throw err;
    });
    return booting;
  }

  function rowsMatch(q, got, expected) {
    var keys;
    var i;
    var k;
    var a;
    var b;
    if (!got || got.length !== expected.length) return false;
    keys = q.columns.map(function (column) { return column.key; });
    for (i = 0; i < got.length; i++) {
      for (k = 0; k < keys.length; k++) {
        a = got[i][keys[k]];
        b = expected[i][keys[k]];
        if (typeof b === "number") {
          if (typeof a !== "number" || Math.abs(a - b) > 1e-6 * Math.max(1, Math.abs(b))) return false;
        } else if (String(a) !== String(b)) return false;
      }
    }
    return true;
  }

  function ensureSql(id) {
    var q = model.questionById(id);
    if (!q || cache[id] || engine === "fallback") return;
    queue = queue.then(function () {
      if (cache[id] || engine === "fallback") return null;
      return boot().then(function (opened) {
        return duck.runQuestion(opened, model.questionById(id));
      });
    }).then(function (result) {
      if (!result) return;
      cache[id] = result;
      engine = "ready";
      if (activeId === id) render();
    }).catch(function (err) {
      console.error(err && err.stack ? err.stack : err);
      if (!session) engine = "fallback";
      else engine = "query-failed";
      render();
    });
  }

  function engineText(q) {
    if (!q) {
      if (engine === "fallback") return "DuckDB-WASM did not load. The answers below are computed in the page from the same definitions.";
      if (engine === "ready") return "DuckDB-WASM is ready. Pick a question and it will run the SQL.";
      return "Loading DuckDB-WASM from jsDelivr. If that fails, the page still shows the answers.";
    }
    if (engine === "fallback") return "DuckDB-WASM did not load. These figures were computed in the page from the same definitions.";
    if (engine === "query-failed" && !cache[q.id]) return "DuckDB-WASM loaded, but this query failed. Showing the precomputed result.";
    if (cache[q.id]) {
      var rawOk = rowsMatch(q, cache[q.id].raw, q.rawRows);
      var postOk = rowsMatch(q, cache[q.id].post, q.postRows);
      if (rawOk && postOk) return "Ran in DuckDB-WASM. The SQL result matches the page's precomputed figures.";
      return "Ran in DuckDB-WASM. This table is the SQL result.";
    }
    if (engine === "ready") return "Running the SQL in DuckDB-WASM. The table is the precomputed result until that finishes.";
    return "Loading DuckDB-WASM from jsDelivr. The table is the precomputed result until it loads.";
  }

  function viewFor(q, kind) {
    var cached = cache[q.id];
    if (kind === "semantic") return q.expressible ? model.showRows(q, q.semanticRows) : null;
    if (cached && kind === "raw") return model.showRows(q, cached.raw);
    if (cached && kind === "post") return model.showRows(q, cached.post);
    if (kind === "raw") return model.showRows(q, q.rawRows);
    return model.showRows(q, q.postRows);
  }

  function chartValue(q, value) {
    if (q.id === "wow" || q.id === "repeat") return model.formatPct(value / 100);
    return model.formatMoney(Math.round(value * 100));
  }

  function chartSvg(q, chart, color) {
    var labels = chart.labels;
    var values = chart.values;
    var w = 320;
    var h = labels.length > 4 ? 168 : 150;
    var padL = 8;
    var padR = 8;
    var padT = 10;
    var padB = labels.length > 4 ? 52 : 32;
    var min = 0;
    var max = 0;
    var i;
    var plotH;
    var plotW;
    var gap = labels.length > 6 ? 3 : 6;
    var bw;
    var zero;
    var parts = [];
    var summary = [];
    for (i = 0; i < values.length; i++) {
      if (values[i] < min) min = values[i];
      if (values[i] > max) max = values[i];
    }
    if (max === min) max = min + 1;
    plotH = h - padT - padB;
    plotW = w - padL - padR;
    bw = (plotW - gap * Math.max(0, labels.length - 1)) / Math.max(1, labels.length);
    function y(v) {
      return padT + (max - v) / (max - min) * plotH;
    }
    zero = y(0);
    parts.push('<line x1="' + padL + '" x2="' + (w - padR) + '" y1="' + zero.toFixed(1) + '" y2="' + zero.toFixed(1) + '" stroke="#ddd4c6"/>');
    for (i = 0; i < labels.length; i++) {
      var x = padL + i * (bw + gap);
      var yv = y(values[i]);
      var top = Math.min(yv, zero);
      var height = Math.max(1.5, Math.abs(zero - yv));
      var lx = x + bw / 2;
      parts.push('<rect x="' + x.toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + Math.max(1, bw).toFixed(1) + '" height="' + height.toFixed(1) + '" fill="' + color + '"/>');
      if (labels.length > 4) {
        parts.push('<text transform="rotate(-40 ' + lx.toFixed(1) + ' ' + (h - 8) + ')" x="' + lx.toFixed(1) + '" y="' + (h - 8) + '" text-anchor="end" font-size="10" fill="#5c564e">' + esc(labels[i]) + '</text>');
      } else {
        parts.push('<text x="' + lx.toFixed(1) + '" y="' + (h - 10) + '" text-anchor="middle" font-size="11" fill="#5c564e">' + esc(labels[i]) + '</text>');
      }
      summary.push(labels[i] + " " + chartValue(q, values[i]));
    }
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(summary.join(", ")) + '">' + parts.join("") + "</svg>";
  }

  function resultTable(q, view, kind) {
    var wrap = el("div", { class: "table-wrap" });
    var table = document.createElement("table");
    var thead = document.createElement("thead");
    var head = document.createElement("tr");
    var tbody = document.createElement("tbody");
    q.columns.forEach(function (column) {
      var th = document.createElement("th");
      th.textContent = column.label;
      th.scope = "col";
      if (column.numeric) th.className = "num";
      head.appendChild(th);
    });
    thead.appendChild(head);
    view.display.forEach(function (row) {
      var tr = document.createElement("tr");
      if (kind === "raw" && row.mark) tr.className = "drift";
      row.cells.forEach(function (cell) {
        var td = document.createElement("td");
        td.textContent = cell.text;
        if (cell.numeric) td.className = "num";
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(thead);
    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }

  function tallyLine(label, part, tone) {
    var row = el("div", { class: "tally-row" });
    var top = el("div", { class: "tally-top" });
    var pct = part.percent == null ? "No answer yet" : Math.round(part.percent * 100) + "%";
    var detail;
    top.appendChild(el("span", { class: "tally-label", text: label }));
    top.appendChild(el("span", { class: "tally-pct", text: pct }));
    row.appendChild(top);
    if (part.answers) {
      detail = part.governed + " of " + part.answers + (part.answers === 1 ? " answer" : " answers") + " governed";
      if (part.refused) detail += ", " + part.refused + " refused";
    } else if (part.refused) {
      detail = part.refused + " refused";
    } else {
      detail = "Try a question";
    }
    row.appendChild(el("p", { class: "hint", text: detail }));
    var track = el("div", { class: "track " + tone });
    var fill = document.createElement("span");
    fill.style.width = (part.percent == null ? 0 : part.percent * 100) + "%";
    track.appendChild(fill);
    row.appendChild(track);
    return row;
  }

  function paintTally() {
    var box = $("tally-bars");
    var stats = model.tally(tried);
    clear(box);
    box.appendChild(tallyLine("Semantic layer only", stats.semantic, "good"));
    box.appendChild(tallyLine("Raw SQL", stats.raw, "bad"));
    box.appendChild(tallyLine("Governed query + DuckDB", stats.post, "good"));
    $("tally-live").textContent = stats.tried
      ? "Tried " + stats.tried + ". Semantic " + (stats.semantic.percent == null ? "no answer" : Math.round(stats.semantic.percent * 100) + "%") + ", raw " + Math.round(stats.raw.percent * 100) + "%, DuckDB " + Math.round(stats.post.percent * 100) + "%."
      : "No question tried yet.";
  }

  function paintPresets() {
    var box = $("presets");
    clear(box);
    model.QUESTIONS.forEach(function (item) {
      var button = el("button", { type: "button", text: item.label });
      button.setAttribute("aria-pressed", item.id === activeId ? "true" : "false");
      button.addEventListener("click", function () {
        activeId = item.id;
        if (tried.indexOf(item.id) === -1) tried.push(item.id);
        render();
        ensureSql(item.id);
      });
      box.appendChild(button);
    });
  }

  function paintTabs() {
    ["semantic", "raw", "post"].forEach(function (kind) {
      var button = $("tab-" + kind);
      var selected = path === kind;
      button.setAttribute("aria-selected", selected ? "true" : "false");
      button.tabIndex = selected ? 0 : -1;
    });
  }

  function codeBlock(className, text) {
    var pre = el("pre", { class: className });
    var code = document.createElement("code");
    code.textContent = text;
    pre.appendChild(code);
    return pre;
  }

  function paintPath(q, kind) {
    var section = el("section", {
      class: "path" + (path === kind ? " active" : ""),
      id: "panel-" + kind
    });
    var view;
    var title = kind === "semantic" ? "Semantic layer only" : kind === "raw" ? "Raw SQL" : "Governed query + DuckDB";
    section.setAttribute("role", "tabpanel");
    section.setAttribute("aria-labelledby", "tab-" + kind);
    section.appendChild(el("h3", { text: title }));
    if (kind === "semantic" && !q.expressible) {
      section.appendChild(el("p", { class: "badge warn", text: "Can't express this" }));
      section.appendChild(el("p", { text: q.refusal }));
      return section;
    }
    if (kind === "semantic") {
      section.appendChild(el("p", { class: "badge good", text: "Governed definition" }));
      section.appendChild(el("p", { text: q.semanticNote }));
      section.appendChild(codeBlock("sql", JSON.stringify(q.request, null, 2)));
    } else if (kind === "raw") {
      section.appendChild(el("p", { class: "badge bad", text: "Ungoverned definition" }));
      section.appendChild(el("p", { text: q.rawNote }));
      section.appendChild(codeBlock("sql", q.rawSql));
    } else {
      section.appendChild(el("p", { class: "badge good", text: "Governed definition" }));
      section.appendChild(el("p", { text: q.postNote }));
      section.appendChild(el("p", { class: "hint", text: "Metric request" }));
      section.appendChild(codeBlock("sql", JSON.stringify(q.request, null, 2)));
      section.appendChild(el("p", { class: "hint", text: "DuckDB, on that result. " + q.grain }));
      section.appendChild(codeBlock("sql", q.postSql));
    }
    view = viewFor(q, kind);
    section.appendChild(resultTable(q, view, kind));
    if (kind === "raw" && view.display.some(function (row) { return row.mark; })) {
      section.appendChild(el("p", { class: "hint", text: "Shaded rows are where this number moves off the governed definition." }));
    }
    var chart = el("div", { class: "chart" });
    chart.innerHTML = chartSvg(q, view.chart, COLORS[kind]);
    section.appendChild(chart);
    if (view.chartCaption) section.appendChild(el("p", { class: "hint", text: view.chartCaption }));
    return section;
  }

  function render() {
    var q = question();
    var paths = $("paths");
    paintPresets();
    paintTally();
    paintTabs();
    $("engine").textContent = engineText(q);
    $("blurb").textContent = q ? q.blurb : "Pick a question. Each one runs three ways.";
    clear(paths);
    if (!q) {
      paths.appendChild(el("p", { class: "empty", text: "The semantic layer, raw SQL, and DuckDB show up here." }));
      return;
    }
    paths.appendChild(paintPath(q, "semantic"));
    paths.appendChild(paintPath(q, "raw"));
    paths.appendChild(paintPath(q, "post"));
  }

  ["semantic", "raw", "post"].forEach(function (kind) {
    $("tab-" + kind).addEventListener("click", function () {
      path = kind;
      render();
    });
  });

  render();
  boot().then(function () {
    render();
  }).catch(function () {
    render();
  });
})();
