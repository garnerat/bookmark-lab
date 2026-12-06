// Renders the two agents. Query text and answer sentences live in model.js.
(function () {
  "use strict";

  var lab = globalThis.SqlToolLab;
  if (!lab || !document.getElementById("questions")) return;

  var CDN = "https://cdn.jsdelivr.net/npm/sql.js@1.13.0/dist/";
  var db = null;
  var active = null;

  var LABELS = {
    day: "Day",
    sales_cents: "Sales",
    name: "Dish",
    category: "Category",
    qty: "Qty",
    server: "Server",
    hours: "Hours",
    revenue_cents: "Revenue",
    cost_cents: "Cost",
    margin_cents: "Margin",
    sold_cost_cents: "Food cost of sales",
    waste_cost_cents: "Waste cost",
    comp_qty: "Comped portions",
    waste_qty: "Waste portions",
    weekday: "Weekday",
    orders: "Orders",
    food_cost_cents: "Food cost",
    comped_cents: "Comped value",
    covers: "Covers",
    dessert_qty: "Desserts",
    channel: "Channel",
    item: "Item",
    reason: "Reason",
    price_cents: "Price",
    order_id: "Order",
    item_id: "Item id",
    comped: "Comped",
    comped_rows: "Comped rows",
    n: "Rows",
    margin_pct: "Margin",
    net_cents: "After food cost",
    per_cover: "Per cover",
    avg_cents: "Average check"
  };

  function $(id) { return document.getElementById(id); }

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    var key;
    if (attrs) {
      for (key in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, key)) {
          if (key === "class") node.className = attrs[key];
          else node.setAttribute(key, attrs[key]);
        }
      }
    }
    if (text != null) node.textContent = text;
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function commas(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function label(col) {
    return LABELS[col] || col;
  }

  function formatCell(col, value) {
    if (value == null) return "";
    if (/_cents$/.test(col)) return lab.money(value);
    if (col === "hours") return lab.formatHours(value);
    if (col === "day") return lab.prettyDay(value);
    return String(value);
  }

  function execute(sql) {
    var guarded = lab.guard(sql);
    var t0;
    var result;
    var columns;
    var rows;
    if (!guarded.ok) return { rejected: true, error: guarded.reason };
    if (!db) return { error: "The database is not open yet." };
    t0 = performance.now();
    try {
      result = db.exec(guarded.sql);
      if (!result.length) {
        return { rows: [], columns: [], ms: performance.now() - t0, capped: false };
      }
      columns = result[0].columns;
      rows = result[0].values.map(function (vals) {
        var row = {};
        columns.forEach(function (col, i) { row[col] = vals[i]; });
        return row;
      });
      return {
        rows: rows,
        columns: columns,
        ms: performance.now() - t0,
        capped: rows.length >= lab.ROW_CAP
      };
    } catch (err) {
      return {
        error: String(err && err.message ? err.message : err),
        ms: performance.now() - t0,
        rows: null
      };
    }
  }

  function timing(out) {
    var took = out.ms < 1 ? "under 1 ms" : Math.round(out.ms) + " ms";
    var text = "Ran in " + took + ". ";
    if (out.capped) text += "Showing " + out.rows.length + " rows, the cap. More rows may exist. ";
    else text += out.rows.length + (out.rows.length === 1 ? " row. " : " rows. ");
    text += "Policy timeout is 2 seconds.";
    return text;
  }

  function decorate(columns, rows) {
    var cols = columns.filter(function (col) { return col !== "dow"; });
    var copy = rows.map(function (row) {
      var next = {};
      cols.forEach(function (col) { next[col] = row[col]; });
      return next;
    });
    if (cols.indexOf("margin_cents") !== -1 && cols.indexOf("revenue_cents") !== -1) {
      cols = cols.concat(["margin_pct"]);
      copy.forEach(function (row) {
        row.margin_pct = row.revenue_cents ? (Math.round(row.margin_cents * 1000 / row.revenue_cents) / 10).toFixed(1) + "%" : "";
      });
    }
    if (cols.indexOf("revenue_cents") !== -1 && cols.indexOf("food_cost_cents") !== -1) {
      cols = cols.concat(["net_cents"]);
      copy.forEach(function (row) {
        row.net_cents = row.revenue_cents - row.food_cost_cents;
      });
    }
    if (cols.indexOf("dessert_qty") !== -1 && cols.indexOf("covers") !== -1) {
      cols = cols.concat(["per_cover"]);
      copy.forEach(function (row) {
        row.per_cover = (Math.round(row.dessert_qty * 100 / row.covers) / 100).toFixed(2);
      });
    }
    if (cols.indexOf("channel") !== -1 && cols.indexOf("sales_cents") !== -1 && cols.indexOf("orders") !== -1) {
      cols = cols.concat(["avg_cents"]);
      copy.forEach(function (row) {
        row.avg_cents = Math.round(row.sales_cents / row.orders);
      });
    }
    return { columns: cols, rows: copy };
  }

  function buildTable(columns, rows) {
    var wrap = el("div", { class: "scroll" });
    var table = el("table");
    var thead = el("thead");
    var hr = el("tr");
    var body = el("tbody");
    columns.forEach(function (col) {
      hr.appendChild(el("th", { scope: "col" }, label(col)));
    });
    thead.appendChild(hr);
    rows.forEach(function (row) {
      var tr = el("tr");
      columns.forEach(function (col) {
        tr.appendChild(el("td", null, formatCell(col, row[col])));
      });
      body.appendChild(tr);
    });
    table.appendChild(thead);
    table.appendChild(body);
    wrap.appendChild(table);
    return wrap;
  }

  function toCsv(columns, rows) {
    function cell(value) {
      var text;
      if (value == null) return "";
      text = String(value);
      if (/[",\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
      return text;
    }
    var lines = [columns.join(",")];
    rows.forEach(function (row) {
      lines.push(columns.map(function (col) { return cell(row[col]); }).join(","));
    });
    return lines.join("\n");
  }

  function csvDetails(columns, rows) {
    var details = el("details");
    details.appendChild(el("summary", null, "CSV, which is what an agent would read"));
    details.appendChild(el("pre", { class: "csv" }, toCsv(columns, rows)));
    return details;
  }

  function resultBlock(out) {
    var frag = document.createDocumentFragment();
    var view;
    if (out.rejected) {
      frag.appendChild(el("p", { class: "err", role: "alert" }, out.error));
      return frag;
    }
    if (out.error) {
      frag.appendChild(el("p", { class: "err", role: "alert" }, "SQLite error: " + out.error));
      return frag;
    }
    frag.appendChild(el("p", { class: "meta" }, timing(out)));
    if (!out.rows.length) {
      frag.appendChild(el("p", null, "The query returned no rows."));
      return frag;
    }
    view = decorate(out.columns, out.rows);
    frag.appendChild(buildTable(view.columns, view.rows));
    frag.appendChild(csvDetails(out.columns, out.rows));
    return frag;
  }

  function callText(name, args) {
    var bits = ['"' + args.start + '"', '"' + args.end + '"'];
    if (args.limit) bits.push(String(args.limit));
    return name + "(" + bits.join(", ") + ")";
  }

  function renderFixed(q) {
    var article = el("article", { class: "agent" + (q.fixed.status === "answered" ? " ok" : " none") });
    var tool = q.fixed.tool ? lab.tools[q.fixed.tool] : null;
    var out;
    var rows;
    article.appendChild(el("h3", null, "Fixed tools"));
    article.appendChild(el("p", {
      class: "badge " + (q.fixed.status === "answered" ? "ok" : "none"),
      id: "fixed-verdict"
    }, q.fixed.status === "answered" ? "Answered" : "No tool for that"));
    if (tool) {
      out = execute(tool.sql(q.fixed.args));
      rows = out.rows ? tool.sort(out.rows) : [];
      if (q.fixed.filter) rows = q.fixed.filter(rows);
      article.appendChild(el("p", { class: "call" }, callText(q.fixed.tool, q.fixed.args)));
      if (out.rows) {
        article.appendChild(resultBlock({
          rows: rows,
          columns: out.columns,
          ms: out.ms,
          capped: false
        }));
      } else {
        article.appendChild(resultBlock(out));
      }
      article.appendChild(el("p", { class: "answer", id: "fixed-answer" }, q.fixed.explain(rows)));
    } else {
      article.appendChild(el("p", { class: "answer", id: "fixed-answer" }, q.fixed.explain()));
    }
    return article;
  }

  function renderSql(q) {
    var article = el("article", { class: "agent" });
    var list = el("ol", { class: "trace" });
    var ctx = { results: [] };
    var number = 0;
    article.appendChild(el("h3", null, "Schema + SQL tool"));
    q.steps.forEach(function (step) {
      var li;
      var out;
      number += 1;
      li = el("li");
      if (step.op === "read") {
        li.appendChild(el("h3", null, number + ". Read the schema"));
        li.appendChild(el("p", null, step.text));
      } else if (step.op === "sql") {
        li.appendChild(el("h3", null, number + ". " + step.label));
        if (step.note) li.appendChild(el("p", { class: "hint" }, step.note));
        li.appendChild(el("pre", { class: "sql" }, step.sql));
        out = execute(step.sql);
        if (out.rows && step.sortRows) out.rows = step.sortRows(out.rows);
        ctx.results.push(out);
        li.appendChild(resultBlock(out));
      } else if (step.op === "fix") {
        li.appendChild(el("h3", null, number + ". Revise"));
        li.appendChild(el("p", null, step.note(ctx)));
      } else if (step.op === "answer") {
        li.appendChild(el("h3", null, number + ". Answer"));
        li.appendChild(el("p", { class: "answer", id: "sql-answer" }, step.build(ctx.results[ctx.results.length - 1].rows, ctx)));
      }
      list.appendChild(li);
    });
    article.appendChild(list);
    return article;
  }

  function renderCompare(q) {
    var mount = $("compare");
    var columns = el("div", { class: "columns" });
    clear(mount);
    columns.appendChild(renderFixed(q));
    columns.appendChild(renderSql(q));
    mount.appendChild(columns);
  }

  function select(id, fromClick) {
    var buttons = $("questions").querySelectorAll("button");
    var i;
    var q;
    active = id;
    for (i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-question") === id ? "true" : "false");
    }
    q = lab.questions.filter(function (item) { return item.id === id; })[0];
    $("detail").textContent = q.detail;
    renderCompare(q);
    if (fromClick && $("compare").scrollIntoView) {
      $("compare").scrollIntoView({ block: "nearest" });
    }
  }

  function renderStatic() {
    var catalog = $("catalog");
    var questions = $("questions");
    var names = ["get_daily_sales", "get_top_items", "get_labor_hours"];
    $("census").textContent = "Seed " + lab.summary.seed + ". " + commas(lab.summary.orders) + " orders, " + commas(lab.summary.orderItems) + " item rows, " + lab.summary.shifts + " shifts, " + lab.summary.wasteRows + " waste rows, " + lab.summary.openDays + " open days.";
    $("schema").textContent = lab.schemaSql;
    names.forEach(function (name) {
      var tool = lab.tools[name];
      var card = el("div", { class: "tool" });
      card.appendChild(el("strong", null, tool.signature));
      card.appendChild(el("p", null, tool.blurb));
      catalog.appendChild(card);
    });
    lab.questions.forEach(function (q) {
      var button = el("button", { type: "button", "data-question": q.id, "aria-pressed": "false" }, q.ask);
      button.disabled = true;
      button.addEventListener("click", function () { select(q.id, true); });
      questions.appendChild(button);
    });
    $("sql-box").value = lab.examples.sampleSql;
  }

  function wasteCount() {
    return execute(lab.examples.countWasteSql).rows[0].n;
  }

  function showStatement(sql) {
    var mount = $("guard-out");
    var before;
    var after;
    var out;
    clear(mount);
    mount.appendChild(el("pre", { class: "sql" }, sql));
    before = wasteCount();
    out = execute(sql);
    mount.appendChild(resultBlock(out));
    if (out.rejected) {
      after = wasteCount();
      mount.appendChild(el("p", null, "Waste log rows before the attempt: " + before + ". Waste log rows after: " + after + ". The statement never reached SQLite."));
    }
  }

  function showCap() {
    var mount = $("guard-out");
    var wide = execute(lab.examples.wideSql);
    var full = execute(lab.examples.compTotalSql);
    var sum = 0;
    var details;
    clear(mount);
    wide.rows.forEach(function (row) { sum += row.comped; });
    mount.appendChild(el("pre", { class: "sql" }, lab.examples.wideSql));
    mount.appendChild(el("p", null, "The tool returned " + wide.rows.length + " rows. order_items has " + commas(full.rows[0].n) + " rows. Comped flags in the returned rows add up to " + commas(sum) + ". The real total is " + commas(full.rows[0].comped_rows) + ". A cap changes the answer when the query forgets to aggregate."));
    details = el("details");
    details.appendChild(el("summary", null, "Show the " + wide.rows.length + " returned rows"));
    details.appendChild(buildTable(wide.columns, wide.rows));
    mount.appendChild(details);
  }

  function wireGuard() {
    var box = $("guard-actions");
    var write = el("button", { type: "button" }, "Try a write: delete November waste");
    var stacked = el("button", { type: "button" }, "Try two statements: a count, then DROP");
    var cap = el("button", { type: "button" }, "Read every item row");
    write.addEventListener("click", function () { showStatement(lab.examples.writeSql); });
    stacked.addEventListener("click", function () { showStatement(lab.examples.stackedSql); });
    cap.addEventListener("click", showCap);
    box.appendChild(write);
    box.appendChild(stacked);
    box.appendChild(cap);
  }

  function runTry() {
    var mount = $("try-out");
    clear(mount);
    mount.appendChild(resultBlock(execute($("sql-box").value)));
  }

  function renderCheck() {
    var mount = $("check");
    var report = lab.checks.report(
      execute(lab.checks.naiveSql).rows,
      execute(lab.checks.marginSql).rows,
      execute(lab.checks.novemberSql).rows,
      execute(lab.checks.trailingSql).rows
    );
    clear(mount);
    report.paragraphs.forEach(function (text) {
      mount.appendChild(el("p", { class: "check-card" }, text));
    });
  }

  function ready() {
    var buttons = $("questions").querySelectorAll("button");
    var i;
    for (i = 0; i < buttons.length; i++) buttons[i].disabled = false;
    $("run-sql").disabled = false;
    $("run-sql").addEventListener("click", runTry);
    wireGuard();
    renderCheck();
    select("margin", false);
  }

  function fail(message) {
    var loading = $("loading");
    if (loading) loading.textContent = "SQLite did not open. " + message;
    var check = $("check");
    if (check && !check.firstChild) {
      check.appendChild(el("p", { class: "err" }, "The checks need the database. " + message));
    }
  }

  renderStatic();

  if (typeof initSqlJs !== "function") {
    fail("sql.js did not load from jsDelivr.");
  } else {
    initSqlJs({
      locateFile: function (file) { return CDN + file; }
    }).then(function (SQL) {
      db = new SQL.Database();
      lab.statementGroups().forEach(function (sql) { db.exec(sql); });
      ready();
    }).catch(function (err) {
      fail(err && err.message ? err.message : String(err));
    });
  }
})();
