// Larder & Vine, a fictional 60-seat neighborhood restaurant.
// Rows are generated in the browser from seed 20261205. Nothing here is a real sale.
// Source post: https://x.com/_heyglassy/status/2128914821802533374
(function () {
  "use strict";

  var SOURCE = "https://x.com/_heyglassy/status/2128914821802533374";
  var SHOP = "Larder & Vine";
  var SEED = 20261205;
  var START = "2026-10-11";
  var END = "2026-12-05";
  var ROW_CAP = 200;
  var TIMEOUT_MS = 2000;

  var MAYA = "Maya Chen";
  var OWEN = "Owen Park";
  var PRIYA = "Priya Shah";
  var LUIS = "Luis Ortega";

  var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  var ROTATION = {
    0: [MAYA, LUIS],
    2: [MAYA, OWEN],
    3: [PRIYA, LUIS],
    4: [MAYA, PRIYA],
    5: [OWEN, LUIS, MAYA],
    6: [PRIYA, OWEN, LUIS]
  };
  var HOURS = { 0: 5.5, 2: 6, 3: 6, 4: 6.5, 5: 7.5, 6: 7.5 };
  var DINE_BASE = { 0: 7, 2: 6, 3: 7, 4: 7, 5: 9, 6: 10 };
  var DESSERT_RATE = {};
  DESSERT_RATE[MAYA] = 0.30;
  DESSERT_RATE[OWEN] = 0.20;
  DESSERT_RATE[PRIYA] = 0.74;
  DESSERT_RATE[LUIS] = 0.08;

  var CHICKEN_COMP = 0.40;
  var OTHER_COMP = 0.025;
  var TUESDAY_DELIVERIES = 8;
  var TUESDAY_COMP = 0.80;

  var MENU = [
    [1, "Warm olives", "starter", 900, 180],
    [2, "Beet salad", "starter", 1400, 350],
    [3, "Chicken liver toast", "starter", 1600, 420],
    [4, "Soup of the day", "starter", 1100, 240],
    [5, "Roast chicken", "main", 2800, 840],
    [6, "Mushroom ragout", "main", 2400, 550],
    [7, "Pork chop", "main", 3200, 1120],
    [8, "Pan-roasted trout", "main", 3000, 1260],
    [9, "Steak frites", "main", 3800, 1400],
    [10, "Shoestring fries", "side", 700, 120],
    [11, "Market greens", "side", 800, 180],
    [12, "Olive oil cake", "dessert", 1200, 240],
    [13, "Chocolate pot", "dessert", 1100, 280],
    [14, "Cheese plate", "dessert", 1600, 640],
    [15, "House red", "drink", 1200, 360],
    [16, "House white", "drink", 1200, 340],
    [17, "Negroni", "drink", 1400, 320],
    [18, "Sparkling water", "drink", 400, 60]
  ];

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function addDays(iso, n) {
    var parts = iso.split("-");
    var utc = Date.UTC(+parts[0], +parts[1] - 1, +parts[2]) + n * 86400000;
    var d = new Date(utc);
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }

  function dow(iso) {
    var parts = iso.split("-");
    return new Date(Date.UTC(+parts[0], +parts[1] - 1, +parts[2])).getUTCDay();
  }

  function prettyDay(iso) {
    var parts = iso.split("-");
    return WEEKDAYS[dow(iso)] + " " + (+parts[2]) + " " + MONTHS[+parts[1] - 1];
  }

  function money(cents) {
    var n = Math.round(Number(cents));
    var sign = n < 0 ? "-" : "";
    var abs = Math.abs(n);
    var dollars = String(Math.floor(abs / 100));
    var rem = abs % 100;
    dollars = dollars.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return sign + "$" + dollars + "." + (rem < 10 ? "0" : "") + rem;
  }

  function pct(part, whole) {
    if (!whole) return "0.0%";
    return (Math.round(part * 1000 / whole) / 10).toFixed(1) + "%";
  }

  function perCover(qty, covers) {
    return (Math.round(qty * 100 / covers) / 100).toFixed(2);
  }

  function formatHours(n) {
    var r = Math.round(Number(n) * 10) / 10;
    return r % 1 === 0 ? String(r) : r.toFixed(1);
  }

  function sqlString(value) {
    return "'" + String(value).replace(/'/g, "''") + "'";
  }

  function pick(rng, pairs) {
    var roll = rng();
    var upto = 0;
    var i;
    for (i = 0; i < pairs.length; i++) {
      upto += pairs[i][1];
      if (roll < upto) return pairs[i][0];
    }
    return pairs[pairs.length - 1][0];
  }

  function allDates() {
    var out = [];
    var i;
    for (i = 0; i < 56; i++) out.push(addDays(START, i));
    return out;
  }

  var rng = mulberry32(SEED);
  var menuItems = MENU.map(function (row) {
    return { id: row[0], name: row[1], category: row[2], price: row[3], cost: row[4] };
  });
  var orders = [];
  var orderItems = [];
  var shifts = [];
  var waste = [];
  var nextOrderId = 1;

  function addItem(orderId, itemId, qty, comped) {
    orderItems.push({
      order_id: orderId,
      item_id: itemId,
      qty: qty,
      comped: comped ? 1 : 0
    });
  }

  function addOrder(date, server, covers, channel, tableNo) {
    var minute = 17 * 60 + Math.floor(rng() * 270);
    var id = nextOrderId++;
    orders.push({
      id: id,
      opened_at: date + " " + pad(Math.floor(minute / 60)) + ":" + pad(minute % 60) + ":00",
      table_no: tableNo,
      server: server,
      covers: covers,
      channel: channel
    });
    return id;
  }

  function addMains(orderId, covers) {
    var i;
    var item;
    var comp;
    for (i = 0; i < covers; i++) {
      item = pick(rng, [[5, 0.30], [6, 0.18], [7, 0.16], [8, 0.14], [9, 0.22]]);
      comp = item === 5 ? (rng() < CHICKEN_COMP ? 1 : 0) : (rng() < OTHER_COMP ? 1 : 0);
      addItem(orderId, item, 1, comp);
    }
  }

  function pickCover(day) {
    var pool = day === 5 || day === 6
      ? [2, 3, 3, 4, 4, 4, 5, 5, 6, 6]
      : [2, 2, 2, 3, 3, 3, 4, 4, 5];
    return pool[Math.floor(rng() * pool.length)];
  }

  function addDineIn(date, server, day) {
    var covers = pickCover(day);
    var id = addOrder(date, server, covers, "dine-in", 1 + Math.floor(rng() * 15));
    var c;
    var side;
    if (rng() < 0.60) {
      addItem(id, pick(rng, [[4, 0.40], [1, 0.25], [2, 0.20], [3, 0.15]]), 1, rng() < 0.02 ? 1 : 0);
    }
    addMains(id, covers);
    if (rng() < 0.65) {
      side = rng() < 0.55 ? 10 : 11;
      addItem(id, side, side === 10 && rng() < 0.25 ? 2 : 1, 0);
    }
    for (c = 0; c < covers; c++) {
      if (rng() < 0.70) {
        addItem(id, pick(rng, [[15, 0.30], [16, 0.25], [17, 0.25], [18, 0.20]]), 1, 0);
      }
      if (rng() < DESSERT_RATE[server]) {
        addItem(id, pick(rng, [[12, 0.50], [13, 0.32], [14, 0.18]]), 1, rng() < 0.02 ? 1 : 0);
      }
    }
  }

  function addCounter(date, server, channel) {
    var id = addOrder(date, server, 1, channel, null);
    addMains(id, 1);
    addItem(id, rng() < 0.60 ? 10 : 11, 1, 0);
  }

  function addTuesdayDelivery(date, server) {
    var comp = rng() < TUESDAY_COMP ? 1 : 0;
    var id = addOrder(date, server, 1, "delivery", null);
    addItem(id, 5, 1, comp);
    addItem(id, 10, 1, comp);
  }

  function addWaste(date, day) {
    waste.push({
      date: date,
      item_id: 5,
      qty: day === 5 || day === 6 ? 12 : 8,
      reason: "overcooked"
    });
    waste.push({ date: date, item_id: 11, qty: 2, reason: "wilted" });
    waste.push({ date: date, item_id: 12, qty: 1, reason: "stale" });
    if (day === 6) waste.push({ date: date, item_id: 14, qty: 1, reason: "spoiled" });
  }

  allDates().forEach(function (date) {
    var day = dow(date);
    var crew;
    var s;
    var n;
    var k;
    var t;
    if (day === 1) return;
    crew = ROTATION[day];
    for (s = 0; s < crew.length; s++) {
      shifts.push({ server: crew[s], date: date, hours: HOURS[day] });
    }
    for (s = 0; s < crew.length; s++) {
      n = DINE_BASE[day] + (rng() < 0.40 ? 1 : 0);
      for (k = 0; k < n; k++) addDineIn(date, crew[s], day);
    }
    for (t = 0; t < 4; t++) addCounter(date, crew[t % crew.length], "takeout");
    if (day === 2) {
      for (t = 0; t < TUESDAY_DELIVERIES; t++) addTuesdayDelivery(date, crew[t % crew.length]);
    } else {
      for (t = 0; t < 3; t++) addCounter(date, crew[t % crew.length], "delivery");
    }
    addWaste(date, day);
  });
  // One leftover batch, so a join that forgets to sum waste repeats every trout sale once.
  waste.push({ date: "2026-11-01", item_id: 8, qty: 16, reason: "leftover" });

  var openDateMap = {};
  orders.forEach(function (order) {
    openDateMap[order.opened_at.slice(0, 10)] = true;
  });

  var summary = {
    shop: SHOP,
    seats: 60,
    seed: SEED,
    start: START,
    end: END,
    calendarDays: 56,
    openDays: Object.keys(openDateMap).length,
    orders: orders.length,
    orderItems: orderItems.length,
    shifts: shifts.length,
    wasteRows: waste.length,
    menuItems: menuItems.length
  };

  var SCHEMA_SQL = [
    "-- Larder & Vine. Fictional 60-seat neighborhood restaurant. Every row is made up.",
    "-- Generated from seed 20261205. Service dates run 2026-10-11 through 2026-12-05.",
    "-- The dining room is closed Mondays. A date with no orders is a closed day, not a missing extract.",
    "-- Last month means November 2026: 2026-11-01 through 2026-11-30.",
    "-- Money is integer cents.",
    "-- comped = 1 means the guest was not charged for that row. The kitchen still used the food.",
    "-- Count comped qty in food cost. Leave it out of revenue.",
    "-- waste_log is not an order. Sum qty by item_id before joining to sales,",
    "-- or each sale is repeated once per waste row.",
    "-- Margin after comps and waste = non-comped revenue",
    "--   minus food cost of every portion sold, including comps,",
    "--   minus food_cost_cents times wasted qty.",
    "-- covers is the party size. Takeout and delivery use 1.",
    "-- channel is dine-in, takeout, or delivery.",
    "",
    "CREATE TABLE menu_items (",
    "  id INTEGER PRIMARY KEY,",
    "  name TEXT NOT NULL,",
    "  category TEXT NOT NULL CHECK (category IN ('starter', 'main', 'side', 'dessert', 'drink')),",
    "  price_cents INTEGER NOT NULL,",
    "  food_cost_cents INTEGER NOT NULL",
    ");",
    "",
    "CREATE TABLE orders (",
    "  id INTEGER PRIMARY KEY,",
    "  opened_at TEXT NOT NULL,",
    "  table_no INTEGER,",
    "  server TEXT NOT NULL,",
    "  covers INTEGER NOT NULL CHECK (covers > 0),",
    "  channel TEXT NOT NULL CHECK (channel IN ('dine-in', 'takeout', 'delivery'))",
    ");",
    "",
    "CREATE TABLE order_items (",
    "  order_id INTEGER NOT NULL REFERENCES orders(id),",
    "  item_id INTEGER NOT NULL REFERENCES menu_items(id),",
    "  qty INTEGER NOT NULL CHECK (qty > 0),",
    "  comped INTEGER NOT NULL CHECK (comped IN (0, 1))",
    ");",
    "",
    "CREATE TABLE staff_shifts (",
    "  server TEXT NOT NULL,",
    "  date TEXT NOT NULL,",
    "  hours REAL NOT NULL CHECK (hours > 0)",
    ");",
    "",
    "CREATE TABLE waste_log (",
    "  date TEXT NOT NULL,",
    "  item_id INTEGER NOT NULL REFERENCES menu_items(id),",
    "  qty INTEGER NOT NULL CHECK (qty > 0),",
    "  reason TEXT NOT NULL",
    ");"
  ].join("\n");

  var SCHEMA_READING = "Read the schema. Five tables, money in cents. comped = 1 still incurs food cost. Sum waste_log by item before joining it to sales, or each sale is repeated once per waste row. Last month is November 2026. Closed Mondays have no orders.";

  function statementGroups() {
    var groups = [SCHEMA_SQL];
    var buf = [];
    function push(sql) {
      buf.push(sql);
      if (buf.length === 400) {
        groups.push(buf.join("\n"));
        buf = [];
      }
    }
    menuItems.forEach(function (row) {
      push("INSERT INTO menu_items (id, name, category, price_cents, food_cost_cents) VALUES (" +
        [row.id, sqlString(row.name), sqlString(row.category), row.price, row.cost].join(", ") + ");");
    });
    orders.forEach(function (row) {
      push("INSERT INTO orders (id, opened_at, table_no, server, covers, channel) VALUES (" +
        [row.id, sqlString(row.opened_at), row.table_no == null ? "NULL" : row.table_no, sqlString(row.server), row.covers, sqlString(row.channel)].join(", ") + ");");
    });
    orderItems.forEach(function (row) {
      push("INSERT INTO order_items (order_id, item_id, qty, comped) VALUES (" +
        [row.order_id, row.item_id, row.qty, row.comped].join(", ") + ");");
    });
    shifts.forEach(function (row) {
      push("INSERT INTO staff_shifts (server, date, hours) VALUES (" +
        [sqlString(row.server), sqlString(row.date), row.hours].join(", ") + ");");
    });
    waste.forEach(function (row) {
      push("INSERT INTO waste_log (date, item_id, qty, reason) VALUES (" +
        [sqlString(row.date), row.item_id, row.qty, sqlString(row.reason)].join(", ") + ");");
    });
    if (buf.length) groups.push(buf.join("\n"));
    return groups;
  }

  function stripComments(sql) {
    return sql.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\n]*/g, " ");
  }

  function maskStrings(sql) {
    return sql.replace(/'(?:''|[^'])*'/g, "''");
  }

  function guard(raw) {
    var stripped;
    var masked;
    var core;
    var banned;
    var executable;
    if (typeof raw !== "string" || raw.trim() === "") {
      return { ok: false, reason: "Write a single SELECT or WITH statement." };
    }
    stripped = stripComments(raw).trim();
    if (!stripped) {
      return { ok: false, reason: "Write a single SELECT or WITH statement." };
    }
    masked = maskStrings(stripped);
    core = masked.replace(/;\s*$/, "").trim();
    if (core.indexOf(";") !== -1) {
      return {
        ok: false,
        reason: "Only one statement is allowed. A semicolon in the middle was rejected, so a stacked DROP or DELETE cannot ride along."
      };
    }
    banned = core.match(/\b(insert|update|delete|drop|alter|attach|detach|create|vacuum|reindex|pragma|grant|revoke|truncate|begin|commit|rollback|analyze|load_extension)\b/i);
    if (!/^(select|with)\b/i.test(core)) {
      if (banned && new RegExp("^" + banned[1] + "\\b", "i").test(core)) {
        return {
          ok: false,
          reason: "Rejected " + banned[1].toUpperCase() + ". This tool is read-only: no INSERT, UPDATE, DELETE, DROP, ATTACH, or PRAGMA."
        };
      }
      return {
        ok: false,
        reason: "Only a single SELECT or WITH statement is allowed. The SQL tool does not run writes."
      };
    }
    if (banned) {
      return {
        ok: false,
        reason: "Rejected " + banned[1].toUpperCase() + ". This tool is read-only: no INSERT, UPDATE, DELETE, DROP, ATTACH, or PRAGMA."
      };
    }
    executable = stripped.replace(/;\s*$/, "").trim();
    return {
      ok: true,
      sql: applyCap(executable),
      cap: ROW_CAP,
      timeoutMs: TIMEOUT_MS
    };
  }

  function applyCap(sql) {
    var masked = maskStrings(sql).trim();
    var match = masked.match(/\blimit\s+(\d+)\s*(?:offset\s+\d+\s*)?$/i);
    if (!match) return sql + "\nLIMIT " + ROW_CAP;
    if (Number(match[1]) <= ROW_CAP) return sql;
    return sql.replace(/\blimit\s+\d+(\s+offset\s+\d+)?\s*$/i, "LIMIT " + ROW_CAP);
  }

  function dailySalesSql(args) {
    return [
      "WITH RECURSIVE days(day) AS (",
      "  SELECT " + sqlString(args.start),
      "  UNION ALL",
      "  SELECT date(day, '+1 day') FROM days WHERE day < " + sqlString(args.end),
      ")",
      "SELECT days.day AS day,",
      "  COALESCE(SUM(CASE WHEN oi.comped = 0 THEN oi.qty * m.price_cents ELSE 0 END), 0) AS sales_cents",
      "FROM days",
      "LEFT JOIN orders o ON date(o.opened_at) = days.day",
      "LEFT JOIN order_items oi ON oi.order_id = o.id",
      "LEFT JOIN menu_items m ON m.id = oi.item_id",
      "GROUP BY days.day",
      "ORDER BY days.day"
    ].join("\n");
  }

  function topItemsSql(args) {
    return [
      "SELECT m.name AS name, m.category AS category,",
      "  SUM(CASE WHEN oi.comped = 0 THEN oi.qty ELSE 0 END) AS qty,",
      "  SUM(CASE WHEN oi.comped = 0 THEN oi.qty * m.price_cents ELSE 0 END) AS sales_cents",
      "FROM order_items oi",
      "JOIN menu_items m ON m.id = oi.item_id",
      "JOIN orders o ON o.id = oi.order_id",
      "WHERE date(o.opened_at) BETWEEN " + sqlString(args.start) + " AND " + sqlString(args.end),
      "GROUP BY m.id, m.name, m.category",
      "ORDER BY qty DESC, sales_cents DESC",
      "LIMIT " + args.limit
    ].join("\n");
  }

  function laborSql(args) {
    return [
      "SELECT server, SUM(hours) AS hours",
      "FROM staff_shifts",
      "WHERE date BETWEEN " + sqlString(args.start) + " AND " + sqlString(args.end),
      "GROUP BY server",
      "ORDER BY hours DESC, server"
    ].join("\n");
  }

  function sortByDay(rows) {
    return rows.slice().sort(function (a, b) {
      if (a.day < b.day) return -1;
      if (a.day > b.day) return 1;
      return 0;
    });
  }

  function sortByQty(rows) {
    return rows.slice().sort(function (a, b) {
      return b.qty - a.qty || b.sales_cents - a.sales_cents;
    });
  }

  function sortByHours(rows) {
    return rows.slice().sort(function (a, b) {
      return b.hours - a.hours || (a.server < b.server ? -1 : 1);
    });
  }

  function sortMargin(rows) {
    return rows.slice().sort(function (a, b) {
      var pa = a.revenue_cents ? a.margin_cents / a.revenue_cents : 99;
      var pb = b.revenue_cents ? b.margin_cents / b.revenue_cents : 99;
      return pa - pb;
    });
  }

  function sortDow(rows) {
    return rows.slice().sort(function (a, b) { return a.dow - b.dow; });
  }

  function sortDessert(rows) {
    return rows.slice().sort(function (a, b) {
      return (b.dessert_qty / b.covers) - (a.dessert_qty / a.covers);
    });
  }

  function sortCost(rows) {
    return rows.slice().sort(function (a, b) { return b.cost_cents - a.cost_cents; });
  }

  function sortChannel(rows) {
    return rows.slice().sort(function (a, b) {
      return (b.sales_cents / b.orders) - (a.sales_cents / a.orders);
    });
  }

  var tools = {
    get_daily_sales: {
      signature: "get_daily_sales(start_date, end_date)",
      blurb: "Non-comped sales for each day. Columns: day, sales_cents. No channel and no server.",
      sql: dailySalesSql,
      sort: sortByDay
    },
    get_top_items: {
      signature: "get_top_items(start_date, end_date, limit)",
      blurb: "Best sellers by quantity. Columns: name, category, qty, sales_cents. No food cost, comps, or waste.",
      sql: topItemsSql,
      sort: sortByQty
    },
    get_labor_hours: {
      signature: "get_labor_hours(start_date, end_date)",
      blurb: "Hours on the schedule. Columns: server, hours. No sales.",
      sql: laborSql,
      sort: sortByHours
    }
  };

  var MARGIN_BAD = [
    "SELECT",
    "  m.name,",
    "  SUM(CASE WHEN oi.comped = 0 THEN oi.qty * m.price_cents ELSE 0 END) AS revenue_cents,",
    "  SUM(oi.qty * m.food_cost_cents) AS sold_cost_cents,",
    "  SUM(w.qty * m.food_cost_cents) AS waste_cost_cents,",
    "  SUM(CASE WHEN oi.comped = 0 THEN oi.qty * m.price_cents ELSE 0 END)",
    "    - SUM(oi.qty * m.food_cost_cents)",
    "    - SUM(w.qty * m.food_cost_cents) AS margin_cents",
    "FROM menu_items m",
    "JOIN order_items oi ON oi.item_id = m.id",
    "JOIN waste_log w ON w.item_id = m.id",
    "GROUP BY m.id, m.name",
    "ORDER BY margin_cents * 1.0 / NULLIF(revenue_cents, 0)"
  ].join("\n");

  var MARGIN_GOOD = [
    "WITH sales AS (",
    "  SELECT",
    "    oi.item_id AS item_id,",
    "    SUM(CASE WHEN oi.comped = 1 THEN oi.qty ELSE 0 END) AS comp_qty,",
    "    SUM(CASE WHEN oi.comped = 0 THEN oi.qty * m.price_cents ELSE 0 END) AS revenue_cents,",
    "    SUM(oi.qty * m.food_cost_cents) AS sold_cost_cents",
    "  FROM order_items oi",
    "  JOIN menu_items m ON m.id = oi.item_id",
    "  GROUP BY oi.item_id",
    "),",
    "waste AS (",
    "  SELECT item_id, SUM(qty) AS waste_qty",
    "  FROM waste_log",
    "  GROUP BY item_id",
    ")",
    "SELECT",
    "  m.name AS name,",
    "  m.category AS category,",
    "  COALESCE(s.revenue_cents, 0) AS revenue_cents,",
    "  COALESCE(s.sold_cost_cents, 0) + COALESCE(w.waste_qty, 0) * m.food_cost_cents AS cost_cents,",
    "  COALESCE(s.revenue_cents, 0)",
    "    - (COALESCE(s.sold_cost_cents, 0) + COALESCE(w.waste_qty, 0) * m.food_cost_cents) AS margin_cents,",
    "  COALESCE(s.comp_qty, 0) AS comp_qty,",
    "  COALESCE(w.waste_qty, 0) AS waste_qty",
    "FROM menu_items m",
    "LEFT JOIN sales s ON s.item_id = m.id",
    "LEFT JOIN waste w ON w.item_id = m.id",
    "WHERE COALESCE(s.revenue_cents, 0) > 0"
  ].join("\n");

  var TUESDAY_BAD = [
    "SELECT",
    "  EXTRACT(DOW FROM o.opened_at) AS dow,",
    "  COUNT(DISTINCT o.id) AS orders,",
    "  SUM(CASE WHEN oi.comped = 0 THEN oi.qty * m.price_cents ELSE 0 END) AS revenue_cents",
    "FROM orders o",
    "JOIN order_items oi ON oi.order_id = o.id",
    "JOIN menu_items m ON m.id = oi.item_id",
    "WHERE o.channel = 'delivery'",
    "GROUP BY EXTRACT(DOW FROM o.opened_at)"
  ].join("\n");

  var TUESDAY_GOOD = [
    "SELECT",
    "  CAST(strftime('%w', o.opened_at) AS INTEGER) AS dow,",
    "  CASE CAST(strftime('%w', o.opened_at) AS INTEGER)",
    "    WHEN 0 THEN 'Sunday'",
    "    WHEN 1 THEN 'Monday'",
    "    WHEN 2 THEN 'Tuesday'",
    "    WHEN 3 THEN 'Wednesday'",
    "    WHEN 4 THEN 'Thursday'",
    "    WHEN 5 THEN 'Friday'",
    "    WHEN 6 THEN 'Saturday'",
    "  END AS weekday,",
    "  COUNT(DISTINCT o.id) AS orders,",
    "  SUM(CASE WHEN oi.comped = 0 THEN oi.qty * m.price_cents ELSE 0 END) AS revenue_cents,",
    "  SUM(oi.qty * m.food_cost_cents) AS food_cost_cents,",
    "  SUM(CASE WHEN oi.comped = 1 THEN oi.qty * m.price_cents ELSE 0 END) AS comped_cents",
    "FROM orders o",
    "JOIN order_items oi ON oi.order_id = o.id",
    "JOIN menu_items m ON m.id = oi.item_id",
    "WHERE o.channel = 'delivery'",
    "GROUP BY strftime('%w', o.opened_at)",
    "ORDER BY dow"
  ].join("\n");

  var DESSERT_SQL = [
    "WITH dessert AS (",
    "  SELECT o.server AS server, SUM(oi.qty) AS dessert_qty",
    "  FROM orders o",
    "  JOIN order_items oi ON oi.order_id = o.id",
    "  JOIN menu_items m ON m.id = oi.item_id",
    "  WHERE o.channel = 'dine-in'",
    "    AND m.category = 'dessert'",
    "    AND oi.comped = 0",
    "  GROUP BY o.server",
    "),",
    "covers AS (",
    "  SELECT server, SUM(covers) AS covers",
    "  FROM orders",
    "  WHERE channel = 'dine-in'",
    "  GROUP BY server",
    ")",
    "SELECT",
    "  covers.server AS server,",
    "  covers.covers AS covers,",
    "  COALESCE(dessert.dessert_qty, 0) AS dessert_qty",
    "FROM covers",
    "LEFT JOIN dessert ON dessert.server = covers.server"
  ].join("\n");

  var WASTE_SQL = [
    "SELECT",
    "  m.name AS item,",
    "  w.reason AS reason,",
    "  SUM(w.qty) AS qty,",
    "  SUM(w.qty * m.food_cost_cents) AS cost_cents",
    "FROM waste_log w",
    "JOIN menu_items m ON m.id = w.item_id",
    "WHERE w.date >= '2026-11-01' AND w.date <= '2026-11-30'",
    "GROUP BY m.id, m.name, w.reason"
  ].join("\n");

  var CHANNEL_SQL = [
    "WITH ticket AS (",
    "  SELECT",
    "    o.id AS id,",
    "    o.channel AS channel,",
    "    SUM(CASE WHEN oi.comped = 0 THEN oi.qty * m.price_cents ELSE 0 END) AS sales_cents",
    "  FROM orders o",
    "  JOIN order_items oi ON oi.order_id = o.id",
    "  JOIN menu_items m ON m.id = oi.item_id",
    "  GROUP BY o.id, o.channel",
    ")",
    "SELECT channel, COUNT(*) AS orders, SUM(sales_cents) AS sales_cents",
    "FROM ticket",
    "GROUP BY channel"
  ].join("\n");

  var NAIVE_SQL = [
    "SELECT",
    "  name,",
    "  price_cents,",
    "  food_cost_cents,",
    "  price_cents - food_cost_cents AS margin_cents",
    "FROM menu_items"
  ].join("\n");

  var NOVEMBER_TOTAL_SQL = [
    "SELECT SUM(w.qty) AS qty, SUM(w.qty * m.food_cost_cents) AS cost_cents",
    "FROM waste_log w",
    "JOIN menu_items m ON m.id = w.item_id",
    "WHERE w.date >= '2026-11-01' AND w.date <= '2026-11-30'"
  ].join("\n");

  var TRAILING_TOTAL_SQL = [
    "SELECT SUM(w.qty) AS qty, SUM(w.qty * m.food_cost_cents) AS cost_cents",
    "FROM waste_log w",
    "JOIN menu_items m ON m.id = w.item_id",
    "WHERE w.date >= '2026-11-06' AND w.date <= '2026-12-05'"
  ].join("\n");

  function marginFix(ctx) {
    var bad = sortMargin(ctx.results[0].rows);
    var worst = bad[0];
    var chicken = bad.filter(function (row) { return row.name === "Roast chicken"; })[0];
    var text = "This query ran, and the join is wrong. " + worst.name + " sorts to the worst margin at " + pct(worst.margin_cents, worst.revenue_cents) + ".";
    if (chicken) {
      text += " Roast chicken revenue shows as " + money(chicken.revenue_cents) + ", because every sale was matched to every waste row for that dish.";
    }
    text += " Dishes with no waste row dropped out. The schema comment says to sum waste by item before joining it to sales.";
    return text;
  }

  function answerMargin(rows, ctx) {
    var worst = rows[0];
    var next = rows[1];
    var text = worst.name + " has the worst margin after comps and waste: " + pct(worst.margin_cents, worst.revenue_cents) + " (" + money(worst.margin_cents) + " on " + money(worst.revenue_cents) + " of non-comped sales). " + worst.comp_qty + " portions were comped and " + worst.waste_qty + " were thrown out. Next is " + next.name + " at " + pct(next.margin_cents, next.revenue_cents) + ".";
    var first = ctx && ctx.results && ctx.results[0] && ctx.results[0].rows;
    var chickenBad;
    var chickenGood;
    if (first) {
      chickenBad = first.filter(function (row) { return row.name === "Roast chicken"; })[0];
      chickenGood = rows.filter(function (row) { return row.name === "Roast chicken"; })[0];
      if (chickenBad && chickenGood) {
        text += " The first join counted roast chicken revenue as " + money(chickenBad.revenue_cents) + ". Counted once, it is " + money(chickenGood.revenue_cents) + ".";
      }
    }
    return text;
  }

  function tuesdayFix(ctx) {
    var err = ctx.results[0].error || "the statement failed";
    return "SQLite said: " + err + ". EXTRACT(DOW FROM ...) is Postgres syntax, and SQLite stops at FROM. opened_at is text. strftime('%w', opened_at) returns 0 for Sunday and 2 for Tuesday.";
  }

  function answerTuesday(rows) {
    var tue = rows.filter(function (row) { return row.weekday === "Tuesday"; })[0];
    var others = rows.filter(function (row) { return row.weekday !== "Tuesday"; });
    var otherNet = 0;
    var otherOrders = 0;
    var tueNet = tue.revenue_cents - tue.food_cost_cents;
    var i;
    for (i = 0; i < others.length; i++) {
      otherNet += others[i].revenue_cents - others[i].food_cost_cents;
      otherOrders += others[i].orders;
    }
    return (tueNet < 0 ? "No. " : "Yes. ") +
      "Tuesday delivery was " + money(tueNet) + " after food cost across " + tue.orders + " orders (" + money(Math.round(tueNet / tue.orders)) + " per order). " +
      "Other delivery nights were " + money(otherNet) + " across " + otherOrders + " orders (" + money(Math.round(otherNet / otherOrders)) + " per order). " +
      "Guests were not charged " + money(tue.comped_cents) + " of Tuesday delivery.";
  }

  function answerDessert(rows) {
    var top = rows[0];
    var next = rows[1];
    return top.server + " sells the most dessert per dine-in cover: " + perCover(top.dessert_qty, top.covers) + " (" + top.dessert_qty + " desserts across " + top.covers + " covers). Next is " + next.server + " at " + perCover(next.dessert_qty, next.covers) + ".";
  }

  function answerWaste(rows) {
    var qty = 0;
    var cost = 0;
    var i;
    for (i = 0; i < rows.length; i++) {
      qty += rows[i].qty;
      cost += rows[i].cost_cents;
    }
    return "In November 2026 the kitchen threw out " + qty + " portions, costing " + money(cost) + " at food cost. The largest line is " + rows[0].item + " (" + rows[0].reason + "), " + rows[0].qty + " portions, " + money(rows[0].cost_cents) + ".";
  }

  function answerChannel(rows) {
    var bits = rows.map(function (row) {
      return row.channel + " " + money(Math.round(row.sales_cents / row.orders)) + " across " + row.orders + " orders";
    });
    return "The highest average check is " + rows[0].channel + " at " + money(Math.round(rows[0].sales_cents / rows[0].orders)) + ". " + bits.join(". ") + ".";
  }

  function answerDaily(rows) {
    var total = 0;
    var best = rows[0];
    var monday = null;
    var i;
    for (i = 0; i < rows.length; i++) {
      total += rows[i].sales_cents;
      if (rows[i].sales_cents > best.sales_cents) best = rows[i];
      if (rows[i].day === "2026-11-30") monday = rows[i];
    }
    return "Sales from 29 Nov through 5 Dec were " + money(total) + ". The strongest day was " + prettyDay(best.day) + " at " + money(best.sales_cents) + ". Monday 30 Nov is " + money(monday.sales_cents) + ", a closed day with no orders.";
  }

  function explainTop(rows) {
    return "No tool for that. get_top_items ranks " + rows[0].name + " first by quantity sold (" + rows[0].qty + ", " + money(rows[0].sales_cents) + "). It does not return food cost, comps, or waste, so it cannot compute a margin.";
  }

  function explainTuesdayTool(rows) {
    var total = 0;
    var i;
    for (i = 0; i < rows.length; i++) total += rows[i].sales_cents;
    return "No tool for that. get_daily_sales can total a date, and these " + rows.length + " Tuesdays add up to " + money(total) + ". Each figure mixes dine-in, takeout, and delivery. The tool has no channel argument, so it cannot say whether Tuesday delivery is worth it.";
  }

  function explainLabor(rows) {
    return "No tool for that. get_labor_hours says " + rows[0].server + " worked " + formatHours(rows[0].hours) + " hours, the most on the schedule. Hours are not dessert sales. None of the tools have covers or a dessert category.";
  }

  function explainOneDay(rows) {
    return "No tool for that. get_daily_sales('" + rows[0].day + "') returns " + money(rows[0].sales_cents) + " with columns day and sales_cents. Average check by channel needs a channel and an order count. Neither column is there.";
  }

  function explainWasteTool() {
    return "No tool for that. get_daily_sales, get_top_items, and get_labor_hours do not read waste_log.";
  }

  function isTuesday(row) {
    return dow(row.day) === 2;
  }

  var questions = [
    {
      id: "margin",
      ask: "Which dish has the worst margin after comps and waste?",
      detail: "Revenue leaves out comps. Food cost includes comps, plus wasted portions at food cost.",
      fixed: {
        tool: "get_top_items",
        args: { start: START, end: END, limit: 5 },
        status: "none",
        explain: explainTop
      },
      steps: [
        { op: "read", text: SCHEMA_READING + " This question needs menu price, food cost, comps, and waste." },
        { op: "sql", label: "First query", note: "Join each sale to the waste log on item_id, then subtract.", sql: MARGIN_BAD, expect: "rows", sortRows: sortMargin },
        { op: "fix", note: marginFix },
        { op: "sql", label: "Revised query", note: "Sum sales and waste separately, then join the two aggregates.", sql: MARGIN_GOOD, expect: "rows", sortRows: sortMargin },
        { op: "answer", build: answerMargin }
      ]
    },
    {
      id: "tuesday",
      ask: "Are Tuesday delivery orders worth it?",
      detail: "Worth it means delivery on Tuesday still clears food cost, next to delivery on other nights.",
      fixed: {
        tool: "get_daily_sales",
        args: { start: START, end: END },
        status: "none",
        filter: function (rows) { return rows.filter(isTuesday); },
        explain: explainTuesdayTool
      },
      steps: [
        { op: "read", text: SCHEMA_READING + " Delivery is a channel. The weekday comes from opened_at." },
        { op: "sql", label: "First query", note: "Group delivery sales by weekday with EXTRACT.", sql: TUESDAY_BAD, expect: "error" },
        { op: "fix", note: tuesdayFix },
        { op: "sql", label: "Revised query", note: "strftime('%w') is the SQLite weekday. Net is non-comped revenue minus food cost of every portion, including comps.", sql: TUESDAY_GOOD, expect: "rows", sortRows: sortDow },
        { op: "answer", build: answerTuesday }
      ]
    },
    {
      id: "dessert",
      ask: "Which server sells the most dessert per cover?",
      detail: "Dine-in desserts that were paid for, divided by dine-in covers. A second dessert on one ticket must not count the covers twice.",
      fixed: {
        tool: "get_labor_hours",
        args: { start: START, end: END },
        status: "none",
        explain: explainLabor
      },
      steps: [
        { op: "read", text: SCHEMA_READING + " Dessert is a category. Per cover uses dine-in covers." },
        { op: "sql", label: "Query", note: "Aggregate desserts and covers separately, then divide.", sql: DESSERT_SQL, expect: "rows", sortRows: sortDessert },
        { op: "answer", build: answerDessert }
      ]
    },
    {
      id: "waste",
      ask: "What did we throw away last month and what did it cost?",
      detail: "Last month is November 2026, from the schema comment. Cost is wasted qty times food cost.",
      fixed: {
        tool: null,
        status: "none",
        explain: explainWasteTool
      },
      steps: [
        { op: "read", text: SCHEMA_READING + " The comment pins last month to 2026-11-01 through 2026-11-30, which is a different window from the trailing 30 days." },
        { op: "sql", label: "Query", note: "November waste, joined to food cost, grouped by dish and reason.", sql: WASTE_SQL, expect: "rows", sortRows: sortCost },
        { op: "answer", build: answerWaste }
      ]
    },
    {
      id: "channel",
      ask: "What's the average check by channel?",
      detail: "A check is one order. The average uses non-comped sales.",
      fixed: {
        tool: "get_daily_sales",
        args: { start: END, end: END },
        status: "none",
        explain: explainOneDay
      },
      steps: [
        { op: "read", text: SCHEMA_READING + " Average check is non-comped sales per order, grouped by channel." },
        { op: "sql", label: "Query", note: "One row per order, then average by channel.", sql: CHANNEL_SQL, expect: "rows", sortRows: sortChannel },
        { op: "answer", build: answerChannel }
      ]
    },
    {
      id: "daily",
      ask: "What were sales each day last week?",
      detail: "Last week is 29 Nov through 5 Dec. This is the question get_daily_sales was built for.",
      fixed: {
        tool: "get_daily_sales",
        args: { start: "2026-11-29", end: "2026-12-05" },
        status: "answered",
        explain: answerDaily
      },
      steps: [
        { op: "read", text: SCHEMA_READING + " Non-comped sales per day. A closed Monday is $0, not a missing row." },
        { op: "sql", label: "Query", note: "The same definition get_daily_sales uses, written out as SQL.", sql: dailySalesSql({ start: "2026-11-29", end: "2026-12-05" }), expect: "rows", sortRows: sortByDay },
        { op: "answer", build: answerDaily }
      ]
    }
  ];

  function checkReport(naiveRows, marginRows, novemberRows, trailingRows) {
    var naive = naiveRows.slice().sort(function (a, b) {
      return (a.margin_cents / a.price_cents) - (b.margin_cents / b.price_cents);
    })[0];
    var ranked = sortMargin(marginRows);
    var real = ranked[0];
    var trout = marginRows.filter(function (row) { return row.name === "Pan-roasted trout"; })[0];
    var nov = novemberRows[0];
    var trail = trailingRows[0];
    return {
      naiveName: naive.name,
      naivePct: pct(naive.margin_cents, naive.price_cents),
      realName: real.name,
      realPct: pct(real.margin_cents, real.revenue_cents),
      troutName: trout.name,
      troutPct: pct(trout.margin_cents, trout.revenue_cents),
      novemberCost: nov.cost_cents,
      novemberQty: nov.qty,
      trailingCost: trail.cost_cents,
      trailingQty: trail.qty,
      paragraphs: [
        "Wrong question. Lowest menu margin is " + naive.name + " at " + pct(naive.margin_cents, naive.price_cents) + ". That query reads menu_items only. It never sees a comp or a waste row, and it still returns a ranking.",
        "The question that was asked uses comps and waste. " + real.name + " is worst, at " + pct(real.margin_cents, real.revenue_cents) + " (" + money(real.margin_cents) + " on " + money(real.revenue_cents) + " of non-comped sales). " + trout.name + " is " + pct(trout.margin_cents, trout.revenue_cents) + " once those costs are in.",
        "Wrong window. November waste cost " + money(nov.cost_cents) + " (" + nov.qty + " portions). The trailing 30 days, 6 Nov through 5 Dec, cost " + money(trail.cost_cents) + " (" + trail.qty + " portions). Both queries are valid. The schema comment is what pins last month to November."
      ]
    };
  }

  var examples = {
    writeSql: "DELETE FROM waste_log WHERE date >= '2026-11-01' AND date <= '2026-11-30'",
    stackedSql: "SELECT COUNT(*) AS n FROM waste_log;\nDROP TABLE waste_log",
    wideSql: "SELECT order_id, item_id, qty, comped FROM order_items",
    compTotalSql: "SELECT SUM(comped) AS comped_rows, COUNT(*) AS n FROM order_items",
    countWasteSql: "SELECT COUNT(*) AS n FROM waste_log",
    sampleSql: "SELECT name, category, price_cents, food_cost_cents\nFROM menu_items\nORDER BY category, name"
  };

  var checks = {
    naiveSql: NAIVE_SQL,
    marginSql: MARGIN_GOOD,
    novemberSql: NOVEMBER_TOTAL_SQL,
    trailingSql: TRAILING_TOTAL_SQL,
    report: checkReport
  };

  globalThis.SqlToolLab = {
    SOURCE: SOURCE,
    SHOP: SHOP,
    SEED: SEED,
    ROW_CAP: ROW_CAP,
    TIMEOUT_MS: TIMEOUT_MS,
    summary: summary,
    schemaSql: SCHEMA_SQL,
    statementGroups: statementGroups,
    allDates: allDates(),
    data: {
      menuItems: menuItems,
      orders: orders,
      orderItems: orderItems,
      shifts: shifts,
      waste: waste
    },
    guard: guard,
    tools: tools,
    questions: questions,
    checks: checks,
    examples: examples,
    money: money,
    pct: pct,
    prettyDay: prettyDay,
    formatHours: formatHours,
    dow: dow,
    sortMargin: sortMargin
  };
})();
