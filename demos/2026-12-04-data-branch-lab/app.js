(function () {
  "use strict";

  var model = globalThis.DataBranchLab;
  if (!model) return;

  var state = model.fresh();

  function $(id) {
    return document.getElementById(id);
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    var opts = attrs || {};
    Object.keys(opts).forEach(function (key) {
      if (key === "class") node.className = opts[key];
      else if (key === "text") node.textContent = opts[key];
      else node.setAttribute(key, opts[key]);
    });
    var i;
    for (i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child == null || child === false) continue;
      node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    }
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function button(action, label, enabled) {
    var attrs = { type: "button", class: "go", "data-action": action };
    if (!enabled) attrs.disabled = "disabled";
    return el("button", attrs, label);
  }

  function moneyLine(label, value) {
    return el("p", { class: "field" }, label + ": " + model.money(value));
  }

  function deltaWords(rentDelta, openDelta) {
    var rent = rentDelta === 0
      ? "Rent roll unchanged"
      : "Rent roll " + (rentDelta > 0 ? "up " : "down ") + model.money(Math.abs(rentDelta));
    var open = openDelta === 0
      ? "open work orders unchanged"
      : "open work orders " + (openDelta > 0 ? "up " : "down ") + Math.abs(openDelta);
    return rent + ", " + open + ".";
  }

  function metricCard(title, numbers, extra) {
    return el(
      "article",
      { class: "metric" },
      el("span", { text: title }),
      el("b", { text: model.money(numbers.rent) }),
      el("p", { class: "field", text: numbers.open + " open work orders" }),
      el("p", { class: "field", text: "Vacant rent inside that roll: " + model.money(numbers.vacantRent) }),
      extra ? el("p", { class: "hint", text: extra }) : null
    );
  }

  function renderMetrics(view) {
    var root = $("metrics");
    clear(root);
    root.appendChild(el("p", {
      class: "hint",
      text: "Before the agent: " + model.money(view.baseline.rent) + " rent roll, " + view.baseline.open + " open work orders."
    }));
    var grid = el("div", { class: "metrics" });
    grid.appendChild(metricCard("Main now", view.main, view.phase === "ready" || view.phase === "branched" ? "Production tables." : ""));
    if (view.branch) {
      grid.appendChild(metricCard("Branch " + view.branchName, view.branch, "Not on main yet."));
    }
    root.appendChild(grid);
    var lead = "";
    if (view.phase === "proposed") lead = "Branch versus main: ";
    else if (view.phase === "merged") lead = "Main versus the pre-merge commit: ";
    else if (view.phase === "direct") lead = "Main versus the pre-agent commit: ";
    root.appendChild(el("p", { text: lead + deltaWords(view.rentDelta, view.openDelta) }));
  }

  function renderActions(view) {
    var root = $("actions");
    clear(root);
    if (view.mode === "branch") {
      root.appendChild(button("create-branch", "Create branch agent/cleanup", view.canCreate));
      root.appendChild(button("run-agent", "Run the agent on the branch", view.canRun));
      var label = el("label", { class: "checkline" });
      var box = el("input", { type: "checkbox", id: "bad-change" });
      if (view.includeBad) box.checked = true;
      if (!view.canToggleBad) box.disabled = true;
      label.appendChild(box);
      label.appendChild(el("span", { text: "Include the vacant-rent fill (the bad change)" }));
      root.appendChild(label);
      root.appendChild(el("p", {
        class: "hint",
        text: "On, vacant units get the average occupied rent. Off, those units stay at $0 and the other edits remain."
      }));
      root.appendChild(button("merge", "Merge into main", view.canMerge));
      if (view.canMergeAnyway) root.appendChild(button("merge-anyway", "Merge anyway", true));
      root.appendChild(button("revert", "Revert the commit on main", view.canRevert));
    }
    root.appendChild(button("reset", "Reset the demo", true));
    if (view.mode === "direct") {
      root.appendChild(el("p", {
        class: "hint",
        text: "Reset only reloads this sandbox. It is not a revert commit, because the direct write never kept one."
      }));
    }
  }

  function renderChecks(view) {
    var root = $("checks");
    clear(root);
    if (!view.checks) {
      root.appendChild(el("p", { text: view.checksNote }));
      return;
    }
    if (view.phase === "merged" || view.phase === "reverted") {
      root.appendChild(el("p", { class: "hint", text: "Results from the checks on the branch that was merged." }));
    }
    view.checks.forEach(function (item) {
      root.appendChild(el(
        "article",
        { class: item.pass ? "check" : "check fail" },
        el("p", { class: "tag", text: item.pass ? "Pass" : "Fail" }),
        el("h3", { text: item.name }),
        el("p", { text: item.detail })
      ));
    });
  }

  function renderGroup(title, group) {
    var block = el("div");
    block.appendChild(el("h3", { text: title }));
    block.appendChild(el("p", {
      class: "hint",
      text: group.added.length + " added, " + group.changed.length + " changed, " + group.removed.length + " removed."
    }));
    if (!group.added.length) block.appendChild(el("p", { text: "No added rows." }));
    group.added.forEach(function (row) {
      block.appendChild(el(
        "article",
        { class: "diff-row add" },
        el("p", { class: "kicker", text: "Added" }),
        el("h3", { text: row.title }),
        el("p", { text: row.summary })
      ));
    });
    group.changed.forEach(function (row) {
      var card = el(
        "article",
        { class: row.bad ? "diff-row bad" : "diff-row" },
        el("p", { class: "kicker", text: row.bad ? "Changed, fails the vacant-rent check" : "Changed" }),
        el("h3", { text: row.title })
      );
      row.fields.forEach(function (field) {
        card.appendChild(el("p", { class: "field", text: field.label + ": " + field.beforeText + " to " + field.afterText }));
      });
      if (row.status) card.appendChild(el("p", { class: "hint", text: "Status: " + row.status }));
      block.appendChild(card);
    });
    group.removed.forEach(function (row) {
      block.appendChild(el(
        "article",
        { class: "diff-row remove" },
        el("p", { class: "kicker", text: "Removed" }),
        el("h3", { text: row.title }),
        el("p", { text: row.summary })
      ));
    });
    if (!group.removed.length) block.appendChild(el("p", { text: "No removed rows." }));
    return block;
  }

  function renderDiff(view) {
    var root = $("diff");
    clear(root);
    if (!view.diff) {
      root.appendChild(el("p", { text: view.diffNote }));
      return;
    }
    root.appendChild(el("p", { text: view.diff.label + "." }));
    if (view.diff.empty) {
      root.appendChild(el("p", { text: "No added, changed, or removed rows. The tables match." }));
    }
    root.appendChild(renderGroup("Rent roll", view.diff.units));
    root.appendChild(renderGroup("Work orders", view.diff.orders));
  }

  function renderLog(view) {
    var root = $("log");
    clear(root);
    if (!view.notes) {
      root.appendChild(el("p", { text: "The agent has not run." }));
      return;
    }
    var list = el("ol", { class: "notes" });
    view.notes.forEach(function (note) {
      list.appendChild(el("li", { text: note }));
    });
    root.appendChild(list);
  }

  function renderCommitList(title, commits) {
    var block = el("div", { class: "panel" });
    block.appendChild(el("h3", { text: title }));
    if (!commits.length) {
      block.appendChild(el("p", { text: "No commits on this branch." }));
      return block;
    }
    var list = el("ul", { class: "commits" });
    commits.forEach(function (item) {
      var parent = item.parents.length ? "Parents " + item.parents.join(", ") + "." : "Root commit.";
      list.appendChild(el(
        "li",
        { class: "commit" },
        el("span", { class: "id", text: item.id + " " }),
        item.message,
        el("span", { class: "parents", text: " " + parent })
      ));
    });
    block.appendChild(list);
    return block;
  }

  function renderCommits(view) {
    var root = $("commits");
    clear(root);
    root.appendChild(renderCommitList("main", view.mainCommits));
    if (view.mode === "branch") {
      root.appendChild(renderCommitList(view.branchName || "agent/cleanup", view.branchCommits));
    }
  }

  function table(columns, rows, badRow) {
    var wrap = el("div", { class: "scroll" });
    var node = el("table");
    var head = el("tr");
    columns.forEach(function (col) {
      head.appendChild(el("th", { scope: "col", text: col.label }));
    });
    node.appendChild(el("thead", {}, head));
    var body = el("tbody");
    rows.forEach(function (row) {
      var tr = el("tr");
      if (badRow(row)) tr.className = "bad";
      columns.forEach(function (col) {
        tr.appendChild(el("td", { text: model.formatValue(col.field, row[col.field]) }));
      });
      body.appendChild(tr);
    });
    node.appendChild(body);
    wrap.appendChild(node);
    return wrap;
  }

  function renderTables(view) {
    $("table-caption").textContent = view.tableLabel;
    var root = $("tables");
    clear(root);
    var rent = el("details");
    if (view.mode === "direct" || view.blocked) rent.setAttribute("open", "open");
    rent.appendChild(el("summary", { text: "Rent roll, " + view.inspected.units.length + " units" }));
    rent.appendChild(table([
      { field: "unit_id", label: "Unit" },
      { field: "address", label: "Address" },
      { field: "beds", label: "Beds" },
      { field: "status", label: "Status" },
      { field: "monthly_rent", label: "Monthly rent" }
    ], view.inspected.units, function (row) {
      return row.status === "vacant" && row.monthly_rent;
    }));
    var orders = el("details");
    orders.appendChild(el("summary", { text: "Work orders, " + view.inspected.orders.length + " rows" }));
    orders.appendChild(table([
      { field: "wo_id", label: "Id" },
      { field: "unit_id", label: "Unit" },
      { field: "date", label: "Opened" },
      { field: "issue", label: "Job" },
      { field: "status", label: "Status" }
    ], view.inspected.orders, function () { return false; }));
    root.appendChild(rent);
    root.appendChild(orders);
  }

  function render() {
    var view = model.present(state);
    $("mode-branch").setAttribute("aria-pressed", view.mode === "branch" ? "true" : "false");
    $("mode-direct").setAttribute("aria-pressed", view.mode === "direct" ? "true" : "false");
    $("mode-note").textContent = view.modeNote;
    var banner = $("banner");
    banner.textContent = view.banner;
    var calm = view.restored || ((view.phase === "proposed" || view.phase === "merged") && !view.blocked);
    banner.className = calm ? "good" : "";
    renderMetrics(view);
    renderActions(view);
    renderChecks(view);
    renderDiff(view);
    renderLog(view);
    renderCommits(view);
    renderTables(view);
  }

  function apply(next) {
    state = next;
    render();
  }

  document.body.addEventListener("click", function (event) {
    var btn = event.target.closest("button");
    if (!btn || btn.disabled) return;
    var action = btn.getAttribute("data-action");
    if (action === "mode-branch") apply(model.setMode("branch"));
    else if (action === "mode-direct") apply(model.setMode("direct"));
    else if (action === "create-branch") apply(model.createBranch(state));
    else if (action === "run-agent") apply(model.runAgent(state));
    else if (action === "merge") apply(model.merge(state, false).state);
    else if (action === "merge-anyway") apply(model.merge(state, true).state);
    else if (action === "revert") apply(model.revert(state).state);
    else if (action === "reset") apply(model.setMode("branch"));
  });

  document.body.addEventListener("change", function (event) {
    if (event.target.id !== "bad-change") return;
    apply(model.setBad(state, event.target.checked));
    var box = $("bad-change");
    if (box) box.focus();
  });

  render();
})();
