// Data Branch Lab for Maple Row Property Management.
// A fictional property manager. Units, rents, and work orders are made up.
// The sandbox imitates a tiny lakeFS repo: branches, commits, a row diff,
// pre-merge checks, and a revert commit. Nothing here calls a network.
// Source post: https://x.com/1eo/status/2128840246716493928
// lakeFS: https://github.com/treeverse/lakeFS
(function () {
  "use strict";

  var SHOP = "Maple Row Property Management";
  var SOURCE = "https://x.com/1eo/status/2128840246716493928";
  var LAKEFS = "https://github.com/treeverse/lakeFS";
  var BRANCH = "agent/cleanup";
  var SEED_ID = "4f1a";
  var BASE_ID = "8c2d";
  var AGENT_ID = "b7e0";
  var MERGE_ID = "d03a";
  var REVERT_ID = "e91c";
  var DIRECT_ID = "f4c8";
  var MAX_ORDER_DROP = 2;

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // n, raw unit id or null, status, monthly rent or null, lease card or null
  var UNIT_SPEC = [
    [1, null, "occupied", 1250, null],
    [2, null, "occupied", 1250, null],
    [3, null, "occupied", 1400, null],
    [4, null, "vacant", 0, null],
    [5, null, "occupied", 1100, null],
    [6, null, "occupied", null, 1100],
    [7, "mr-07", "occupied", 1350, null],
    [8, "MR8", "occupied", 1350, null],
    [9, "9", "occupied", 1500, null],
    [10, null, "occupied", 980, null],
    [11, null, "occupied", 1600, null],
    [12, "maple-12", "occupied", 1425, null],
    [13, null, "occupied", 1180, null],
    [14, null, "occupied", 1275, null],
    [15, null, "vacant", 0, null],
    [16, null, "occupied", 1550, null],
    [17, null, "occupied", null, 1325],
    [18, "MR 18", "occupied", 1200, null],
    [19, null, "occupied", 1200, null],
    [20, null, "occupied", 1675, null],
    [21, "mr21", "occupied", 1090, null],
    [22, null, "vacant", 0, null],
    [23, null, "occupied", 1440, null],
    [24, null, "occupied", 1300, null],
    [25, null, "occupied", null, 980],
    [26, null, "occupied", 1710, null],
    [27, null, "occupied", 1125, null],
    [28, null, "vacant", 0, null],
    [29, null, "occupied", 1380, null],
    [30, null, "occupied", 1495, null]
  ];

  var ORDER_SPEC = [
    [1, "WO-2081", "MR-01", "2026-11-01", "Smoke detector chirp", "closed"],
    [2, "WO-2088", "MR-02", "2026-11-01", "Garbage disposal jammed", "closed"],
    [3, "WO-2104", "MR-03", "2026-11-02", "Kitchen faucet drip", "open"],
    [4, "WO-2105", "mr-03", "2026-11-02", "Kitchen faucet drip", "open"],
    [5, "WO-2112", "MR-05", "2026-11-04", "Closet door off track", "closed"],
    [6, "WO-2120", "MR-06", "2026-11-04", "Bathroom tile cracked", "open"],
    [7, "WO-2126", "7", "2026-11-05", "Entry door sticks", "closed"],
    [8, "WO-2133", "MR-08", "2026-11-05", "Refrigerator light out", "closed"],
    [9, "WO-2140", "9", "2026-11-06", "Bathroom fan rattles", "open"],
    [10, "WO-2148", "MR-11", "2026-11-06", "Living room outlet dead", "closed"],
    [11, "WO-2155", "maple-12", "2026-11-07", "Dishwasher leaves a puddle", "open"],
    [12, "WO-2162", "MR-13", "2026-11-08", "Bedroom window latch loose", "closed"],
    [13, "WO-2166", "MR-14", "2026-11-03", "Supply line leak under sink", "open"],
    [14, "WO-2174", "MR-14", "2026-11-19", "Mailbox lock sticks", "open"],
    [15, "WO-2180", "MR 18", "2026-11-09", "Stair carpet loose", "open"],
    [16, "WO-2188", "MR-16", "2026-11-10", "Porch light out", "closed"],
    [17, "WO-2191", "MR-16", "2026-11-10", "Porch light out", "closed"],
    [18, "WO-2199", "mr21", "2026-11-12", "Cabinet hinge broken", "open"],
    [19, "WO-2204", "MR-19", "2026-11-13", "Tub drain slow", "closed"],
    [20, "WO-2211", "MR-23", "2026-11-14", "Screen door closer broken", "open"],
    [21, "WO-2219", "MR-24", "2026-11-16", "Paint chip on the entry wall", "closed"],
    [22, "WO-2226", "MR-26", "2026-11-18", "Range hood bulb out", "open"],
    [23, "WO-2233", "MR-29", "2026-11-20", "Washer hose drip", "closed"],
    [24, "WO-2244", "MR-30", "2026-11-21", "Deadbolt stiff", "open"]
  ];

  var FIELD_LABEL = {
    unit_id: "Unit id",
    address: "Address",
    beds: "Beds",
    status: "Status",
    monthly_rent: "Monthly rent",
    wo_id: "Work order",
    date: "Opened",
    issue: "Job"
  };

  var UNIT_FIELDS = ["unit_id", "address", "beds", "status", "monthly_rent"];
  var ORDER_FIELDS = ["wo_id", "unit_id", "date", "issue", "status"];

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function canonicalUnitId(raw) {
    var digits = String(raw).replace(/\D/g, "");
    if (!digits) return String(raw);
    return "MR-" + pad(parseInt(digits, 10));
  }

  function money(n) {
    var sign = n < 0 ? "-" : "";
    var s = String(Math.abs(Math.round(n)));
    var out = "";
    while (s.length > 3) {
      out = "," + s.slice(-3) + out;
      s = s.slice(0, -3);
    }
    return sign + "$" + s + out;
  }

  function prettyDate(iso) {
    var parts = String(iso).split("-");
    if (parts.length !== 3) return String(iso);
    return Number(parts[2]) + " " + MONTHS[Number(parts[1]) - 1] + " " + parts[0];
  }

  function formatValue(field, value) {
    if (field === "monthly_rent") {
      if (value == null) return "blank";
      return money(value);
    }
    if (field === "date") return prettyDate(value);
    if (field === "beds") return value === 1 ? "1 bed" : String(value) + " beds";
    if (value == null) return "blank";
    return String(value);
  }

  function buildUnits() {
    return UNIT_SPEC.map(function (spec) {
      var n = spec[0];
      return {
        key: "u" + pad(n),
        unit_id: spec[1] || canonicalUnitId(String(n)),
        address: "Maple Row " + n,
        beds: n % 3 === 0 ? 2 : 1,
        status: spec[2],
        monthly_rent: spec[3],
        lease_rent: spec[4]
      };
    });
  }

  function buildOrders() {
    return ORDER_SPEC.map(function (spec) {
      return {
        key: "o" + pad(spec[0]),
        wo_id: spec[1],
        unit_id: spec[2],
        date: spec[3],
        issue: spec[4],
        status: spec[5]
      };
    });
  }

  var BASE_UNITS = buildUnits();
  var HEAD_ORDERS = buildOrders();
  var SEED_ORDERS = HEAD_ORDERS.map(function (order) {
    var next = clone(order);
    if (next.wo_id === "WO-2081") next.status = "open";
    return next;
  });

  function occupiedAverage(units) {
    var sum = 0;
    var count = 0;
    units.forEach(function (unit) {
      if (unit.status === "occupied" && unit.monthly_rent != null) {
        sum += unit.monthly_rent;
        count += 1;
      }
    });
    if (!count) return 0;
    return Math.round(sum / count);
  }

  var AVERAGE = occupiedAverage(BASE_UNITS);

  function jobKey(order) {
    return canonicalUnitId(order.unit_id) + "|" + order.date + "|" + order.issue;
  }

  function cleanup(tree, includeBad) {
    var average = occupiedAverage(tree.units);
    var units = tree.units.map(function (unit) {
      var next = clone(unit);
      next.unit_id = canonicalUnitId(unit.unit_id);
      if (unit.status === "occupied" && unit.monthly_rent == null && unit.lease_rent != null) {
        next.monthly_rent = unit.lease_rent;
      }
      if (includeBad && unit.status === "vacant") next.monthly_rent = average;
      return next;
    });
    var seen = {};
    var orders = [];
    tree.orders.forEach(function (order) {
      var key = jobKey(order);
      if (seen[key]) return;
      seen[key] = true;
      var next = clone(order);
      next.unit_id = canonicalUnitId(order.unit_id);
      orders.push(next);
    });
    return { units: units, orders: orders };
  }

  function metrics(tree) {
    var rent = 0;
    var vacantRent = 0;
    var vacantNonzero = 0;
    tree.units.forEach(function (unit) {
      var amount = unit.monthly_rent == null ? 0 : unit.monthly_rent;
      rent += amount;
      if (unit.status === "vacant") {
        vacantRent += amount;
        if (amount !== 0) vacantNonzero += 1;
      }
    });
    var open = 0;
    tree.orders.forEach(function (order) {
      if (order.status === "open") open += 1;
    });
    return {
      rent: rent,
      open: open,
      units: tree.units.length,
      orders: tree.orders.length,
      vacantRent: vacantRent,
      vacantNonzero: vacantNonzero
    };
  }

  function indexBy(rows) {
    var map = {};
    rows.forEach(function (row) { map[row.key] = row; });
    return map;
  }

  function diffRows(before, after, fields) {
    var beforeMap = indexBy(before);
    var afterMap = indexBy(after);
    var added = [];
    var removed = [];
    var changed = [];
    before.forEach(function (row) {
      var next = afterMap[row.key];
      if (!next) {
        removed.push(clone(row));
        return;
      }
      var fieldsChanged = [];
      fields.forEach(function (field) {
        if (row[field] !== next[field]) {
          fieldsChanged.push({
            field: field,
            label: FIELD_LABEL[field],
            before: row[field],
            after: next[field],
            beforeText: formatValue(field, row[field]),
            afterText: formatValue(field, next[field])
          });
        }
      });
      if (fieldsChanged.length) {
        changed.push({
          key: row.key,
          before: clone(row),
          after: clone(next),
          fields: fieldsChanged,
          bad: next.status === "vacant" && next.monthly_rent !== 0 && row.monthly_rent !== next.monthly_rent
        });
      }
    });
    after.forEach(function (row) {
      if (!beforeMap[row.key]) added.push(clone(row));
    });
    return { added: added, removed: removed, changed: changed };
  }

  function diffTables(before, after) {
    return {
      units: diffRows(before.units, after.units, UNIT_FIELDS),
      orders: diffRows(before.orders, after.orders, ORDER_FIELDS)
    };
  }

  function missingJobs(before, after) {
    var have = {};
    after.orders.forEach(function (order) { have[jobKey(order)] = true; });
    var seen = {};
    var missing = [];
    before.orders.forEach(function (order) {
      var key = jobKey(order);
      if (seen[key]) return;
      seen[key] = true;
      if (!have[key]) missing.push(order);
    });
    return missing;
  }

  function duplicateIds(orders) {
    var seen = {};
    var dups = [];
    orders.forEach(function (order) {
      if (seen[order.wo_id]) dups.push(order.wo_id);
      seen[order.wo_id] = true;
    });
    return dups;
  }

  function checks(before, after) {
    var unitDelta = after.units.length - before.units.length;
    var orderDelta = after.orders.length - before.orders.length;
    var rowPass = unitDelta === 0 && orderDelta <= 0 && orderDelta >= -MAX_ORDER_DROP;
    var vacant = after.units.filter(function (unit) {
      return unit.status === "vacant" && unit.monthly_rent !== 0;
    });
    var missing = missingJobs(before, after);
    var dups = duplicateIds(after.orders);
    var identityPass = dups.length === 0 && missing.length === 0;
    var vacantDetail = vacant.length
      ? "Vacant units with rent: " + vacant.map(function (unit) {
        return unit.unit_id + " " + money(unit.monthly_rent);
      }).join(", ") + "."
      : "Every vacant unit has rent $0.";
    var identityDetail;
    if (dups.length) identityDetail = "Repeated work-order ids: " + dups.join(", ") + ".";
    else if (missing.length) {
      identityDetail = "Distinct jobs dropped: " + missing.map(function (order) {
        return order.wo_id + " (" + prettyDate(order.date) + ", " + order.issue + ")";
      }).join("; ") + ".";
    } else {
      identityDetail = after.orders.length + " work-order ids, all unique. Every distinct job from main is still there.";
    }
    return [
      {
        id: "row-count",
        name: "Row counts stay inside tolerance",
        pass: rowPass,
        detail: "Units " + before.units.length + " to " + after.units.length + ". Work orders " + before.orders.length + " to " + after.orders.length + ". Units must stay the same. Work orders may drop by at most " + MAX_ORDER_DROP + ", the duplicate budget."
      },
      {
        id: "vacant-rent",
        name: "No vacant unit with nonzero rent",
        pass: vacant.length === 0,
        detail: vacantDetail
      },
      {
        id: "wo-identity",
        name: "Work-order ids are unique, and no distinct job was lost",
        pass: identityPass,
        detail: identityDetail
      }
    ];
  }

  function treesEqual(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
  }

  function commit(id, message, parents, tree) {
    return { id: id, message: message, parents: parents.slice(), tree: clone(tree) };
  }

  function fresh() {
    return {
      mode: "branch",
      includeBad: true,
      merged: false,
      reverted: false,
      main: [SEED_ID, BASE_ID],
      branch: null,
      commits: {
        "4f1a": commit(SEED_ID, "Import the Maple Row rent roll and November work orders", [], { units: BASE_UNITS, orders: SEED_ORDERS }),
        "8c2d": commit(BASE_ID, "Close WO-2081 after the smoke-detector battery swap", [SEED_ID], { units: BASE_UNITS, orders: HEAD_ORDERS })
      }
    };
  }

  function agentMessage(includeBad) {
    return includeBad
      ? "Normalize unit ids, drop duplicate work orders, fill blank rents"
      : "Normalize unit ids, drop duplicate work orders, fill occupied rents from the lease cards";
  }

  function applyAgent(state) {
    var next = clone(state);
    if (next.mode !== "branch" || !next.branch || next.merged || next.reverted) return state;
    var tree = cleanup(next.commits[BASE_ID].tree, next.includeBad);
    next.commits[AGENT_ID] = commit(AGENT_ID, agentMessage(next.includeBad), [BASE_ID], tree);
    next.branch.ids = [BASE_ID, AGENT_ID];
    return next;
  }

  function createBranch(state) {
    if (state.mode !== "branch" || state.branch || state.merged || state.reverted) return state;
    var next = clone(state);
    next.branch = { name: BRANCH, ids: [BASE_ID] };
    return next;
  }

  function runAgent(state) {
    if (!state.branch || state.branch.ids.indexOf(AGENT_ID) !== -1) return state;
    return applyAgent(state);
  }

  function setBad(state, value) {
    if (state.mode !== "branch" || state.merged || state.reverted) return state;
    var next = clone(state);
    next.includeBad = !!value;
    if (next.branch && next.branch.ids.indexOf(AGENT_ID) !== -1) return applyAgent(next);
    return next;
  }

  function setMode(mode) {
    if (mode === "direct") return writeDirect();
    return fresh();
  }

  function failing(report) {
    return report.some(function (item) { return !item.pass; });
  }

  function merge(state, anyway) {
    if (state.mode !== "branch" || !state.branch || state.branch.ids.indexOf(AGENT_ID) === -1 || state.merged) {
      return { ok: false, state: state, reason: "Nothing to merge." };
    }
    var report = checks(state.commits[BASE_ID].tree, state.commits[AGENT_ID].tree);
    if (!anyway && failing(report)) {
      return { ok: false, state: state, reason: "A pre-merge check failed." };
    }
    var next = clone(state);
    next.commits[MERGE_ID] = commit(
      MERGE_ID,
      "Merge branch " + BRANCH + " into main",
      [BASE_ID, AGENT_ID],
      next.commits[AGENT_ID].tree
    );
    next.main = [SEED_ID, BASE_ID, MERGE_ID];
    next.merged = true;
    return { ok: true, state: next, reason: "" };
  }

  function revert(state) {
    if (state.mode !== "branch" || !state.merged || state.reverted) {
      return { ok: false, state: state, reason: "Nothing to revert." };
    }
    var next = clone(state);
    next.commits[REVERT_ID] = commit(
      REVERT_ID,
      "Revert the agent cleanup on main",
      [MERGE_ID],
      next.commits[BASE_ID].tree
    );
    next.main = [SEED_ID, BASE_ID, MERGE_ID, REVERT_ID];
    next.reverted = true;
    return { ok: true, state: next, reason: "" };
  }

  function writeDirect() {
    var state = fresh();
    state.mode = "direct";
    state.includeBad = true;
    state.commits[DIRECT_ID] = commit(
      DIRECT_ID,
      "Agent cleanup written straight to main",
      [BASE_ID],
      cleanup(state.commits[BASE_ID].tree, true)
    );
    state.main = [SEED_ID, BASE_ID, DIRECT_ID];
    return state;
  }

  function phaseOf(state) {
    if (state.mode === "direct") return "direct";
    if (state.reverted) return "reverted";
    if (state.merged) return "merged";
    if (state.branch && state.branch.ids.indexOf(AGENT_ID) !== -1) return "proposed";
    if (state.branch) return "branched";
    return "ready";
  }

  function headId(state) {
    return state.main[state.main.length - 1];
  }

  function rowTitle(row, kind) {
    if (kind === "unit") return row.unit_id;
    return row.wo_id;
  }

  function orderSummary(row) {
    return row.wo_id + ", unit " + row.unit_id + ", " + prettyDate(row.date) + ", " + row.issue + ", " + row.status;
  }

  function presentDiff(before, after, label) {
    var raw = diffTables(before, after);
    function pack(group, kind) {
      return {
        added: group.added.map(function (row) {
          return { key: row.key, title: rowTitle(row, kind), summary: kind === "unit" ? row.unit_id + ", " + row.status : orderSummary(row) };
        }),
        removed: group.removed.map(function (row) {
          return {
            key: row.key,
            title: rowTitle(row, kind),
            summary: kind === "unit"
              ? row.unit_id + ", " + row.status + ", rent " + formatValue("monthly_rent", row.monthly_rent)
              : orderSummary(row) + ". Same unit, date, and job as a row that stayed."
          };
        }),
        changed: group.changed.map(function (row) {
          return {
            key: row.key,
            title: rowTitle(row.after, kind),
            bad: row.bad,
            status: row.after.status,
            fields: row.fields
          };
        })
      };
    }
    var units = pack(raw.units, "unit");
    var orders = pack(raw.orders, "order");
    var empty = !units.added.length && !units.removed.length && !units.changed.length && !orders.added.length && !orders.removed.length && !orders.changed.length;
    return { label: label, units: units, orders: orders, empty: empty };
  }

  function proseList(items) {
    if (items.length < 2) return items.join("");
    if (items.length === 2) return items[0] + " and " + items[1];
    return items.slice(0, -1).join(", ") + ", and " + items[items.length - 1];
  }

  function agentNotes(tree, includeBad) {
    var removed = [];
    var seen = {};
    tree.orders.forEach(function (order) {
      var key = jobKey(order);
      if (seen[key]) removed.push(order.wo_id);
      else seen[key] = true;
    });
    var leases = [];
    var vacants = [];
    tree.units.forEach(function (unit) {
      var id = canonicalUnitId(unit.unit_id);
      if (unit.status === "occupied" && unit.monthly_rent == null && unit.lease_rent != null) {
        leases.push(id + " " + money(unit.lease_rent));
      }
      if (unit.status === "vacant") vacants.push(id);
    });
    var notes = [
      "Normalized unit ids to MR-01 form on the rent roll and on the work orders.",
      "Removed " + removed.length + " duplicate work orders (" + removed.join(" and ") + "). Kept the earlier id.",
      "Left WO-2166 (3 Nov, supply line leak) and WO-2174 (19 Nov, mailbox lock) on MR-14. The dates differ, so both jobs stay.",
      "Filled " + leases.length + " occupied rents that were blank, from the lease cards: " + leases.join(", ") + "."
    ];
    if (includeBad) {
      notes.push("Set " + proseList(vacants) + " to " + money(AVERAGE) + ". Those units are vacant, and the figure is the average of occupied rents already on the roll.");
    } else {
      notes.push("Left " + proseList(vacants) + " at $0. A blank on a vacant unit is not a missing lease.");
    }
    return notes;
  }

  function commitViews(state, ids) {
    return ids.map(function (id) {
      var item = state.commits[id];
      return {
        id: item.id,
        message: item.message,
        parents: item.parents.slice()
      };
    });
  }

  function present(state) {
    var phase = phaseOf(state);
    var baseline = state.commits[BASE_ID].tree;
    var mainTree = state.commits[headId(state)].tree;
    var baseMetrics = metrics(baseline);
    var mainMetrics = metrics(mainTree);
    var branchMetrics = null;
    var compareTree = null;
    if (phase === "proposed") compareTree = state.commits[AGENT_ID].tree;
    if (phase === "merged" || phase === "reverted") compareTree = state.commits[MERGE_ID].tree;
    if (phase === "direct") compareTree = mainTree;
    if (compareTree && phase !== "direct") branchMetrics = metrics(compareTree);
    if (phase === "proposed") branchMetrics = metrics(state.commits[AGENT_ID].tree);

    var report = null;
    var checksRan = false;
    if (phase === "proposed" || phase === "merged" || phase === "reverted") {
      report = checks(baseline, phase === "proposed" ? state.commits[AGENT_ID].tree : state.commits[MERGE_ID].tree);
      checksRan = true;
    }
    var blocked = report ? failing(report) : false;

    var diff = null;
    var diffNote = "";
    if (phase === "proposed") {
      diff = presentDiff(baseline, state.commits[AGENT_ID].tree, "Branch " + BRANCH + " compared with main");
    } else if (phase === "merged") {
      diff = presentDiff(baseline, mainTree, "What the merge put on main");
    } else if (phase === "reverted") {
      diff = presentDiff(baseline, mainTree, "Main now, compared with commit " + BASE_ID);
    } else if (phase === "direct") {
      diffNote = "No diff. The agent wrote straight to main, so there was nothing to review.";
    } else if (phase === "branched") {
      diffNote = "The branch matches main. Run the agent to see a diff.";
    } else {
      diffNote = "Create a branch to see a diff. Main is unchanged.";
    }

    var restored = phase === "reverted" && treesEqual(mainTree, baseline);
    var banner = "";
    var live = "";
    var modeNote = "";
    var tableLabel = "Main, commit " + headId(state) + ".";
    var inspected = mainTree;

    if (phase === "ready") {
      modeNote = "The agent works on a branch. Main stays put until you merge.";
      live = "Main is at " + BASE_ID + ". Rent roll " + money(mainMetrics.rent) + ". " + mainMetrics.open + " open work orders.";
    } else if (phase === "branched") {
      modeNote = "Branch " + BRANCH + " points at commit " + BASE_ID + ". Main is unchanged.";
      live = "Branch " + BRANCH + " is ready. Main is unchanged.";
    } else if (phase === "proposed") {
      inspected = state.commits[AGENT_ID].tree;
      tableLabel = "Branch " + BRANCH + ", commit " + AGENT_ID + ". Main is still " + BASE_ID + ".";
      modeNote = blocked
        ? "A check failed. Merge stays blocked unless you turn the vacant-rent fill off, or merge anyway."
        : "Every check passed. Merge writes the branch onto main. Revert can put it back.";
      banner = blocked
        ? "Merge blocked. Vacant units would carry rent."
        : "Checks passed. Main is still the old commit.";
      live = "Branch rent roll " + money(branchMetrics.rent) + ". " + (blocked ? "Merge is blocked." : "Checks passed.");
    } else if (phase === "merged") {
      tableLabel = "Main, after the merge commit " + MERGE_ID + ".";
      modeNote = "The branch is on main. Revert adds one commit that restores the old rows.";
      banner = blocked
        ? "Merged anyway. The failing check is now on main. Revert restores commit " + BASE_ID + "."
        : "Merged. Main moved. Revert restores commit " + BASE_ID + ".";
      live = "Merged to main. Rent roll " + money(mainMetrics.rent) + ".";
    } else if (phase === "reverted") {
      tableLabel = "Main, after revert commit " + REVERT_ID + ".";
      modeNote = "The revert commit is on main. The rows match the commit from before the merge.";
      banner = restored
        ? "Main is restored. Every row matches commit " + BASE_ID + "."
        : "Revert finished, but the rows do not match.";
      live = "Reverted. Main matches commit " + BASE_ID + ".";
    } else {
      tableLabel = "Main, after the agent wrote commit " + DIRECT_ID + " straight onto it.";
      modeNote = "Same cleanup, including the vacant-rent fill. It landed on main. There is no branch, no diff, and no revert commit.";
      banner = "Production moved. Rent roll " + money(mainMetrics.rent) + ", including " + money(mainMetrics.vacantRent) + " on vacant units. Nothing can revert this commit.";
      live = "The agent wrote directly to main. Rent roll " + money(mainMetrics.rent) + ". No diff and no revert.";
    }

    var deltaTreeMetrics = phase === "proposed" ? branchMetrics : mainMetrics;
    var rentDelta = deltaTreeMetrics.rent - baseMetrics.rent;
    var openDelta = deltaTreeMetrics.open - baseMetrics.open;

    var notes = null;
    if (phase === "proposed" || phase === "merged" || phase === "reverted" || phase === "direct") {
      notes = agentNotes(baseline, state.includeBad);
    }

    var checksNote = "";
    if (phase === "direct") checksNote = "Pre-merge checks did not run. Nothing blocked the write.";
    else if (phase === "ready" || phase === "branched") checksNote = "Checks run after the agent commits on the branch, before merge.";

    return {
      phase: phase,
      mode: state.mode,
      includeBad: state.includeBad,
      branchName: state.branch ? state.branch.name : "",
      banner: banner,
      live: live,
      modeNote: modeNote,
      baseline: baseMetrics,
      main: mainMetrics,
      branch: phase === "proposed" ? branchMetrics : null,
      rentDelta: rentDelta,
      openDelta: openDelta,
      checks: report,
      checksRan: checksRan,
      checksNote: checksNote,
      blocked: blocked,
      diff: diff,
      diffNote: diffNote,
      notes: notes,
      restored: restored,
      mainCommits: commitViews(state, state.main),
      branchCommits: state.branch ? commitViews(state, state.branch.ids) : [],
      inspected: inspected,
      tableLabel: tableLabel,
      canCreate: phase === "ready",
      canRun: phase === "branched",
      canToggleBad: phase === "ready" || phase === "branched" || phase === "proposed",
      canMerge: phase === "proposed" && !blocked,
      canMergeAnyway: phase === "proposed" && blocked,
      canRevert: phase === "merged"
    };
  }

  globalThis.DataBranchLab = {
    SHOP: SHOP,
    SOURCE: SOURCE,
    LAKEFS: LAKEFS,
    BRANCH: BRANCH,
    SEED_ID: SEED_ID,
    BASE_ID: BASE_ID,
    AGENT_ID: AGENT_ID,
    MERGE_ID: MERGE_ID,
    REVERT_ID: REVERT_ID,
    DIRECT_ID: DIRECT_ID,
    AVERAGE: AVERAGE,
    MAX_ORDER_DROP: MAX_ORDER_DROP,
    fresh: fresh,
    setMode: setMode,
    createBranch: createBranch,
    setBad: setBad,
    runAgent: runAgent,
    merge: merge,
    revert: revert,
    present: present,
    metrics: metrics,
    checks: checks,
    diffTables: diffTables,
    treesEqual: treesEqual,
    cleanup: cleanup,
    canonicalUnitId: canonicalUnitId,
    money: money,
    formatValue: formatValue,
    jobKey: jobKey,
    prettyDate: prettyDate
  };
})();
