// Governed metrics + DuckDB post-processing for Fernway Goods.
// A fictional online home-goods shop. Orders, customers, and prices are made up.
// Net revenue is completed orders after the line discount.
// Cancelled, refunded, and test orders stay out of that definition.
// Source post: https://x.com/datumnite/status/2128498195009290534
(function () {
  "use strict";

  var SHOP = "Fernway Goods";
  var SOURCE = "https://x.com/datumnite/status/2128498195009290534";
  var NET_DEFINITION = "Sum of quantity * unit price - line discount on completed orders. Cancelled, refunded, and test orders are excluded.";
  var ORDERS_DEFINITION = "Count of distinct completed orders.";

  var CHANNELS = ["site", "marketplace", "wholesale"];
  var CATEGORIES = ["Kitchen", "Textiles", "Table", "Storage", "Lighting"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  var PRODUCTS = [
    { name: "Oak cutting board", category: "Kitchen", price: 4800 },
    { name: "Stoneware mug", category: "Kitchen", price: 2200 },
    { name: "Linen tea towel", category: "Kitchen", price: 1600 },
    { name: "Cast iron trivet", category: "Kitchen", price: 3400 },
    { name: "Wool throw", category: "Textiles", price: 8900 },
    { name: "Cotton duvet cover", category: "Textiles", price: 12800 },
    { name: "Linen napkin set", category: "Textiles", price: 3600 },
    { name: "Quilted coverlet", category: "Textiles", price: 7400 },
    { name: "Ceramic dinner plate", category: "Table", price: 2800 },
    { name: "Glass carafe", category: "Table", price: 4200 },
    { name: "Beeswax candle", category: "Table", price: 1800 },
    { name: "Oak serving tray", category: "Table", price: 5200 },
    { name: "Woven basket", category: "Storage", price: 3200 },
    { name: "Cedar box", category: "Storage", price: 5400 },
    { name: "Canvas bin", category: "Storage", price: 2600 },
    { name: "Oak crate", category: "Storage", price: 4400 },
    { name: "Brass table lamp", category: "Lighting", price: 9600 },
    { name: "Paper shade pendant", category: "Lighting", price: 6400 },
    { name: "Linen shade", category: "Lighting", price: 3800 },
    { name: "Ceramic lamp base", category: "Lighting", price: 7200 }
  ];

  var ROTATION = PRODUCTS.filter(function (product) {
    return product.name !== "Cast iron trivet" && product.name !== "Brass table lamp";
  });

  var TRIVET = PRODUCTS.filter(function (product) { return product.name === "Cast iron trivet"; })[0];
  var LAMP = PRODUCTS.filter(function (product) { return product.name === "Brass table lamp"; })[0];
  var DUVET = PRODUCTS.filter(function (product) { return product.name === "Cotton duvet cover"; })[0];
  var CANDLE = PRODUCTS.filter(function (product) { return product.name === "Beeswax candle"; })[0];

  var CHANNEL_ORDER_SQL = "CASE channel WHEN 'site' THEN 1 WHEN 'marketplace' THEN 2 ELSE 3 END";
  var CATEGORY_ORDER_SQL = "CASE category WHEN 'Kitchen' THEN 1 WHEN 'Textiles' THEN 2 WHEN 'Table' THEN 3 WHEN 'Storage' THEN 4 ELSE 5 END";

  function productByName(name) {
    var i;
    for (i = 0; i < PRODUCTS.length; i++) {
      if (PRODUCTS[i].name === name) return PRODUCTS[i];
    }
    return null;
  }

  function addDays(iso, n) {
    var parts = iso.split("-");
    var d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])) + n * 86400000);
    var y = d.getUTCFullYear();
    var m = d.getUTCMonth() + 1;
    var day = d.getUTCDate();
    return y + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
  }

  function addMonths(iso) {
    var y = Number(iso.slice(0, 4));
    var m = Number(iso.slice(5, 7)) + 1;
    if (m === 13) {
      m = 1;
      y += 1;
    }
    return y + "-" + (m < 10 ? "0" : "") + m + "-01";
  }

  function weekStart(iso) {
    var parts = iso.split("-");
    var d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    var delta = (d.getUTCDay() + 6) % 7;
    return addDays(iso, -delta);
  }

  function monthStart(iso) {
    return iso.slice(0, 7) + "-01";
  }

  function weekList(start, end) {
    var out = [];
    var d = start;
    while (d <= end) {
      out.push(d);
      d = addDays(d, 7);
    }
    return out;
  }

  function monthList() {
    var out = [];
    var d = "2026-01-01";
    while (d <= "2026-11-01") {
      out.push(d);
      d = addMonths(d);
    }
    return out;
  }

  function inRange(iso, start, endExclusive) {
    return iso >= start && iso < endExclusive;
  }

  function channelFor(customer, seq) {
    var x = (customer * 3 + seq * 5) % 10;
    if (x < 5) return "site";
    if (x < 8) return "marketplace";
    return "wholesale";
  }

  function dayIndex(customer, seq, status) {
    var week = status === "cancelled"
      ? (customer * 5 + seq * 3) % 47
      : (customer + seq * 13) % 47;
    var offset = (customer * 3 + seq) % 7;
    return week * 7 + offset;
  }

  function discountCents(channel, qty, price, customer, seq, lineIndex, status) {
    var gross;
    if (status === "test" || status === "refunded") return 0;
    gross = qty * price;
    if (channel === "wholesale") return Math.floor(gross * 20 / 100);
    if (channel === "site" && ((customer + seq + lineIndex) % 3 === 0)) return Math.floor(gross * 10 / 100);
    return 0;
  }

  function grossCents(line) {
    return line.quantity * line.unit_price_cents;
  }

  function netCents(line) {
    return line.quantity * line.unit_price_cents - line.discount_cents;
  }

  function buildLines() {
    var lines = [];
    var nextId = 1;

    function pushLines(spec, count) {
      var orderId = nextId++;
      var i;
      var product;
      var qty;
      var discount;
      var lineCount = count;
      for (i = 0; i < lineCount; i++) {
        product = ROTATION[(spec.customer * 5 + spec.seq * 3 + i * 7) % ROTATION.length];
        qty = spec.channel === "wholesale"
          ? 2 + ((spec.customer + i) % 4)
          : 1 + ((spec.customer + spec.seq + i) % 3);
        discount = discountCents(spec.channel, qty, product.price, spec.customer, spec.seq, i, spec.status);
        lines.push({
          order_id: orderId,
          order_date: spec.date,
          channel: spec.channel,
          customer_id: spec.customer,
          status: spec.status,
          product_name: product.name,
          category: product.category,
          quantity: qty,
          unit_price_cents: product.price,
          discount_cents: discount
        });
      }
    }

    function pushBase(customer, seq, status) {
      var channel = channelFor(customer, seq);
      pushLines({
        customer: customer,
        seq: seq,
        status: status,
        channel: channel,
        date: addDays("2026-01-05", dayIndex(customer, seq, status))
      }, 1 + ((customer + seq) % 3));
    }

    function pushFixed(spec) {
      var orderId = nextId++;
      lines.push({
        order_id: orderId,
        order_date: spec.date,
        channel: spec.channel,
        customer_id: spec.customer,
        status: spec.status,
        product_name: spec.product.name,
        category: spec.product.category,
        quantity: spec.qty,
        unit_price_cents: spec.product.price,
        discount_cents: 0
      });
    }

    var c;
    var i;
    for (c = 1; c <= 200; c++) {
      for (i = 0; i < 4; i++) pushBase(c, i, "completed");
    }
    for (c = 201; c <= 550; c++) pushBase(c, 0, "completed");
    for (c = 201; c <= 270; c++) pushBase(c, 1, "cancelled");
    for (c = 551; c <= 630; c++) {
      pushBase(c, 0, "completed");
      pushBase(c, 1, "cancelled");
    }
    for (i = 0; i < 40; i++) {
      pushFixed({
        customer: 631 + i,
        date: addDays("2026-08-01", (i * 3) % 31),
        channel: "site",
        status: "refunded",
        product: TRIVET,
        qty: 3
      });
    }
    for (i = 0; i < 24; i++) {
      pushFixed({
        customer: 671 + i,
        date: addDays("2026-08-03", (i * 4) % 28),
        channel: "marketplace",
        status: "refunded",
        product: LAMP,
        qty: 3
      });
    }
    for (i = 0; i < 6; i++) pushBase(695 + i, 0, "refunded");
    for (c = 731; c <= 756; c++) pushBase(c, 0, "completed");
    for (i = 0; i < 12; i++) {
      pushFixed({
        customer: 9001 + (i % 10),
        date: addDays("2026-11-16", i % 7),
        channel: "site",
        status: "test",
        product: DUVET,
        qty: 5
      });
    }
    for (i = 0; i < 12; i++) {
      pushFixed({
        customer: 9011 + (i % 10),
        date: addDays("2026-10-06", (i * 3) % 36),
        channel: "marketplace",
        status: "test",
        product: CANDLE,
        qty: 1
      });
    }
    fillEmptyWeeks();
    return lines;

    function fillEmptyWeeks() {
      var weeks = weekList("2026-01-05", "2026-11-23");
      var seen = {};
      var n = 0;
      var w;
      var cIndex;
      lines.forEach(function (line) {
        if (line.status !== "completed") return;
        seen[weekStart(line.order_date) + "|" + line.channel] = true;
      });
      for (w = 0; w < weeks.length; w++) {
        for (cIndex = 0; cIndex < CHANNELS.length; cIndex++) {
          if (seen[weeks[w] + "|" + CHANNELS[cIndex]]) continue;
          pushFixed({
            customer: 8100 + n,
            date: weeks[w],
            channel: CHANNELS[cIndex],
            status: "completed",
            product: productByName("Stoneware mug"),
            qty: 2
          });
          n += 1;
        }
      }
    }
  }

  var LINES = buildLines();

  function orderCount(lines) {
    var seen = {};
    var n = 0;
    var i;
    for (i = 0; i < lines.length; i++) {
      if (!seen[lines[i].order_id]) {
        seen[lines[i].order_id] = true;
        n += 1;
      }
    }
    return n;
  }

  function statusCounts(lines) {
    var seen = {};
    var counts = {};
    var i;
    var line;
    for (i = 0; i < lines.length; i++) {
      line = lines[i];
      if (seen[line.order_id]) continue;
      seen[line.order_id] = true;
      counts[line.status] = (counts[line.status] || 0) + 1;
    }
    return counts;
  }

  function csv(rows, columns) {
    var out = [columns.join(",")];
    var i;
    var j;
    var cells;
    for (i = 0; i < rows.length; i++) {
      cells = [];
      for (j = 0; j < columns.length; j++) cells.push(String(rows[i][columns[j]]));
      out.push(cells.join(","));
    }
    return out.join("\n");
  }

  function linesCsv() {
    return csv(LINES, [
      "order_id",
      "order_date",
      "channel",
      "customer_id",
      "status",
      "product_name",
      "category",
      "quantity",
      "unit_price_cents",
      "discount_cents"
    ]);
  }

  function channelLabel(channel) {
    if (channel === "site") return "Site";
    if (channel === "marketplace") return "Marketplace";
    return "Wholesale";
  }

  function shortDate(iso) {
    return String(Number(iso.slice(8, 10))) + " " + MONTHS[Number(iso.slice(5, 7)) - 1];
  }

  function shortMonth(iso) {
    return MONTHS[Number(iso.slice(5, 7)) - 1];
  }

  function formatMoney(cents) {
    var neg = cents < 0;
    var abs = Math.abs(Math.round(cents));
    var dollars = Math.floor(abs / 100);
    var rem = abs % 100;
    var body = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (neg ? "-" : "") + "$" + body + "." + (rem < 10 ? "0" : "") + rem;
  }

  function formatPct(ratio) {
    var n = Math.round(ratio * 1000) / 10;
    var text = n.toFixed(1);
    if (text === "-0.0") text = "0.0";
    return text + "%";
  }

  function moneyMetric(time, groupBy) {
    return {
      metric: "net_revenue",
      definition: NET_DEFINITION,
      time: time,
      group_by: groupBy,
      aggregate: "sum"
    };
  }

  function q1Rows(lines, mode) {
    var map = { site: 0, marketplace: 0, wholesale: 0 };
    var i;
    var line;
    for (i = 0; i < lines.length; i++) {
      line = lines[i];
      if (!inRange(line.order_date, "2026-07-01", "2026-10-01")) continue;
      if (mode === "net" && line.status !== "completed") continue;
      map[line.channel] += mode === "net" ? netCents(line) : grossCents(line);
    }
    return CHANNELS.map(function (channel) {
      return { channel: channel, revenue_cents: map[channel] };
    });
  }

  function q2Rows(lines, mode) {
    var weeks = weekList("2026-09-28", "2026-11-23");
    var map = {};
    var i;
    var w;
    var line;
    var key;
    var rows = [];
    var prior = {};
    for (i = 0; i < weeks.length; i++) {
      for (w = 0; w < CHANNELS.length; w++) map[weeks[i] + "|" + CHANNELS[w]] = 0;
    }
    for (i = 0; i < lines.length; i++) {
      line = lines[i];
      if (!inRange(line.order_date, "2026-09-28", "2026-11-30")) continue;
      if (mode === "net" && line.status !== "completed") continue;
      key = weekStart(line.order_date) + "|" + line.channel;
      if (!Object.prototype.hasOwnProperty.call(map, key)) continue;
      map[key] += mode === "net" ? netCents(line) : grossCents(line);
    }
    for (w = 0; w < CHANNELS.length; w++) prior[CHANNELS[w]] = null;
    for (i = 0; i < weeks.length; i++) {
      for (w = 0; w < CHANNELS.length; w++) {
        key = weeks[i] + "|" + CHANNELS[w];
        if (weeks[i] >= "2026-10-05") {
          rows.push({
            week_start: weeks[i],
            channel: CHANNELS[w],
            revenue_cents: map[key],
            prior_cents: prior[CHANNELS[w]],
            wow_growth: prior[CHANNELS[w]] ? (map[key] - prior[CHANNELS[w]]) / prior[CHANNELS[w]] : null
          });
        }
        prior[CHANNELS[w]] = map[key];
      }
    }
    return rows;
  }

  function q3Rows(lines, mode) {
    var map = {};
    var i;
    var line;
    var key;
    var byCat = {};
    var rows = [];
    for (i = 0; i < lines.length; i++) {
      line = lines[i];
      if (!inRange(line.order_date, "2026-07-01", "2026-10-01")) continue;
      if (mode === "net" && line.status !== "completed") continue;
      key = line.category + "|" + line.product_name;
      map[key] = (map[key] || 0) + (mode === "net" ? netCents(line) : grossCents(line));
    }
    Object.keys(map).forEach(function (pair) {
      var parts = pair.split("|");
      var category = parts[0];
      var name = parts.slice(1).join("|");
      if (!byCat[category]) byCat[category] = [];
      byCat[category].push({ name: name, cents: map[pair] });
    });
    CATEGORIES.forEach(function (category) {
      var items = (byCat[category] || []).slice().sort(function (a, b) {
        if (b.cents !== a.cents) return b.cents - a.cents;
        if (a.name < b.name) return -1;
        if (a.name > b.name) return 1;
        return 0;
      });
      items.slice(0, 3).forEach(function (item, index) {
        rows.push({
          category: category,
          rank: index + 1,
          product_name: item.name,
          revenue_cents: item.cents
        });
      });
    });
    return rows;
  }

  function orderRollup(lines, mode) {
    var byId = {};
    var i;
    var line;
    var row;
    for (i = 0; i < lines.length; i++) {
      line = lines[i];
      if (mode === "net" && line.status !== "completed") continue;
      row = byId[line.order_id];
      if (!row) {
        row = {
          order_id: line.order_id,
          customer_id: line.customer_id,
          month_start: monthStart(line.order_date),
          cents: 0
        };
        byId[line.order_id] = row;
      }
      row.cents += mode === "net" ? netCents(line) : grossCents(line);
    }
    return Object.keys(byId).map(function (id) { return byId[id]; });
  }

  function q4Rows(lines, mode) {
    var orders = orderRollup(lines, mode);
    var counts = {};
    var byMonth = {};
    var months = monthList();
    var i;
    orders.forEach(function (order) {
      counts[order.customer_id] = (counts[order.customer_id] || 0) + 1;
    });
    months.forEach(function (month) {
      byMonth[month] = { revenue_cents: 0, repeat_cents: 0 };
    });
    orders.forEach(function (order) {
      var bucket = byMonth[order.month_start];
      if (!bucket) return;
      bucket.revenue_cents += order.cents;
      if (counts[order.customer_id] >= 2) bucket.repeat_cents += order.cents;
    });
    return months.map(function (month) {
      var bucket = byMonth[month];
      return {
        month_start: month,
        revenue_cents: bucket.revenue_cents,
        repeat_cents: bucket.repeat_cents,
        repeat_share: bucket.revenue_cents ? bucket.repeat_cents / bucket.revenue_cents : null
      };
    });
  }

  function q5Rows(lines, mode) {
    var weeks = weekList("2026-01-05", "2026-11-23");
    var revenue = {};
    var orders = {};
    var i;
    var line;
    var week;
    var rows = [];
    weeks.forEach(function (item) {
      revenue[item] = 0;
      orders[item] = {};
    });
    for (i = 0; i < lines.length; i++) {
      line = lines[i];
      if (mode === "net" && line.status !== "completed") continue;
      week = weekStart(line.order_date);
      if (!Object.prototype.hasOwnProperty.call(revenue, week)) continue;
      revenue[week] += mode === "net" ? netCents(line) : grossCents(line);
      orders[week][line.order_id] = true;
    }
    for (i = 0; i < weeks.length; i++) {
      var from = i - 3;
      var rollRevenue = 0;
      var rollOrders = 0;
      var j;
      var weekOrders;
      if (from < 0) continue;
      if (weeks[i] < "2026-10-05") continue;
      for (j = from; j <= i; j++) {
        rollRevenue += revenue[weeks[j]];
        rollOrders += Object.keys(orders[weeks[j]]).length;
      }
      weekOrders = Object.keys(orders[weeks[i]]).length;
      rows.push({
        week_start: weeks[i],
        revenue_cents: revenue[weeks[i]],
        orders: weekOrders,
        roll_revenue_cents: rollRevenue,
        roll_orders: rollOrders,
        rolling_aov_cents: rollRevenue / rollOrders
      });
    }
    return rows;
  }

  function q2GovernedInput(lines) {
    var weeks = weekList("2026-09-28", "2026-11-23");
    var map = {};
    var i;
    var c;
    var line;
    var key;
    var rows = [];
    for (i = 0; i < weeks.length; i++) {
      for (c = 0; c < CHANNELS.length; c++) map[weeks[i] + "|" + CHANNELS[c]] = 0;
    }
    for (i = 0; i < lines.length; i++) {
      line = lines[i];
      if (line.status !== "completed") continue;
      if (!inRange(line.order_date, "2026-09-28", "2026-11-30")) continue;
      key = weekStart(line.order_date) + "|" + line.channel;
      map[key] += netCents(line);
    }
    for (i = 0; i < weeks.length; i++) {
      for (c = 0; c < CHANNELS.length; c++) {
        rows.push({
          week_start: weeks[i],
          channel: CHANNELS[c],
          net_revenue_cents: map[weeks[i] + "|" + CHANNELS[c]]
        });
      }
    }
    return rows;
  }

  function q3GovernedInput(lines) {
    var map = {};
    var i;
    var line;
    var key;
    var rows = [];
    for (i = 0; i < lines.length; i++) {
      line = lines[i];
      if (line.status !== "completed") continue;
      if (!inRange(line.order_date, "2026-07-01", "2026-10-01")) continue;
      key = line.category + "|" + line.product_name;
      map[key] = (map[key] || 0) + netCents(line);
    }
    Object.keys(map).sort().forEach(function (pair) {
      var parts = pair.split("|");
      rows.push({
        category: parts[0],
        product_name: parts.slice(1).join("|"),
        net_revenue_cents: map[pair]
      });
    });
    return rows;
  }

  function q4GovernedInput(lines) {
    return orderRollup(lines, "net").map(function (order) {
      return {
        order_id: order.order_id,
        customer_id: order.customer_id,
        month_start: order.month_start,
        net_revenue_cents: order.cents
      };
    }).sort(function (a, b) { return a.order_id - b.order_id; });
  }

  function q5GovernedInput(lines) {
    var weeks = weekList("2026-01-05", "2026-11-23");
    var revenue = {};
    var orders = {};
    var i;
    var line;
    var week;
    weeks.forEach(function (item) {
      revenue[item] = 0;
      orders[item] = {};
    });
    for (i = 0; i < lines.length; i++) {
      line = lines[i];
      if (line.status !== "completed") continue;
      week = weekStart(line.order_date);
      if (!Object.prototype.hasOwnProperty.call(revenue, week)) continue;
      revenue[week] += netCents(line);
      orders[week][line.order_id] = true;
    }
    return weeks.map(function (item) {
      return {
        week_start: item,
        net_revenue_cents: revenue[item],
        orders: Object.keys(orders[item]).length
      };
    });
  }

  function chartFrom(labels, values) {
    return { labels: labels, values: values };
  }

  function findRow(rows, pred) {
    var i;
    for (i = 0; i < rows.length; i++) if (pred(rows[i])) return rows[i];
    return null;
  }

  var Q1_RAW_SQL = [
    "WITH channels AS (",
    "  SELECT * FROM (VALUES ('site'), ('marketplace'), ('wholesale')) AS v(channel)",
    "),",
    "agg AS (",
    "  SELECT channel,",
    "         SUM(quantity * unit_price_cents)::BIGINT AS revenue_cents",
    "  FROM order_lines",
    "  WHERE order_date >= DATE '2026-07-01'",
    "    AND order_date < DATE '2026-10-01'",
    "  GROUP BY channel",
    ")",
    "SELECT c.channel,",
    "       COALESCE(a.revenue_cents, 0)::BIGINT AS revenue_cents",
    "FROM channels c",
    "LEFT JOIN agg a USING (channel)",
    "ORDER BY " + CHANNEL_ORDER_SQL.replace(/channel/g, "c.channel")
  ].join("\n");

  var Q1_POST_SQL = [
    "SELECT channel, revenue_cents",
    "FROM governed",
    "ORDER BY " + CHANNEL_ORDER_SQL
  ].join("\n");

  var Q2_RAW_SQL = [
    "WITH weeks AS (",
    "  SELECT CAST(d AS DATE) AS week_start",
    "  FROM generate_series(DATE '2026-09-28', DATE '2026-11-23', INTERVAL 7 DAY) AS t(d)",
    "),",
    "channels AS (",
    "  SELECT * FROM (VALUES ('site'), ('marketplace'), ('wholesale')) AS v(channel)",
    "),",
    "grid AS (",
    "  SELECT w.week_start, c.channel",
    "  FROM weeks w CROSS JOIN channels c",
    "),",
    "agg AS (",
    "  SELECT CAST(date_trunc('week', order_date) AS DATE) AS week_start,",
    "         channel,",
    "         SUM(quantity * unit_price_cents)::BIGINT AS revenue_cents",
    "  FROM order_lines",
    "  WHERE order_date >= DATE '2026-09-28'",
    "    AND order_date < DATE '2026-11-30'",
    "  GROUP BY 1, 2",
    "),",
    "stepped AS (",
    "  SELECT g.week_start,",
    "         g.channel,",
    "         COALESCE(a.revenue_cents, 0)::BIGINT AS revenue_cents,",
    "         LAG(COALESCE(a.revenue_cents, 0)::BIGINT) OVER (",
    "           PARTITION BY g.channel ORDER BY g.week_start",
    "         ) AS prior_cents",
    "  FROM grid g",
    "  LEFT JOIN agg a USING (week_start, channel)",
    ")",
    "SELECT CAST(week_start AS VARCHAR) AS week_start,",
    "       channel,",
    "       revenue_cents,",
    "       prior_cents,",
    "       CASE",
    "         WHEN prior_cents IS NULL OR prior_cents = 0 THEN NULL",
    "         ELSE (revenue_cents - prior_cents) * 1.0 / prior_cents",
    "       END AS wow_growth",
    "FROM stepped",
    "WHERE week_start >= DATE '2026-10-05'",
    "ORDER BY week_start, " + CHANNEL_ORDER_SQL
  ].join("\n");

  var Q2_POST_SQL = [
    "WITH stepped AS (",
    "  SELECT week_start,",
    "         channel,",
    "         net_revenue_cents AS revenue_cents,",
    "         LAG(net_revenue_cents) OVER (",
    "           PARTITION BY channel ORDER BY week_start",
    "         ) AS prior_cents",
    "  FROM governed",
    ")",
    "SELECT CAST(week_start AS VARCHAR) AS week_start,",
    "       channel,",
    "       revenue_cents,",
    "       prior_cents,",
    "       CASE",
    "         WHEN prior_cents IS NULL OR prior_cents = 0 THEN NULL",
    "         ELSE (revenue_cents - prior_cents) * 1.0 / prior_cents",
    "       END AS wow_growth",
    "FROM stepped",
    "WHERE week_start >= DATE '2026-10-05'",
    "ORDER BY week_start, " + CHANNEL_ORDER_SQL
  ].join("\n");

  var Q3_RAW_SQL = [
    "WITH agg AS (",
    "  SELECT category,",
    "         product_name,",
    "         SUM(quantity * unit_price_cents)::BIGINT AS revenue_cents",
    "  FROM order_lines",
    "  WHERE order_date >= DATE '2026-07-01'",
    "    AND order_date < DATE '2026-10-01'",
    "  GROUP BY category, product_name",
    "),",
    "ranked AS (",
    "  SELECT category,",
    "         product_name,",
    "         revenue_cents,",
    "         ROW_NUMBER() OVER (",
    "           PARTITION BY category",
    "           ORDER BY revenue_cents DESC, product_name",
    "         ) AS rank",
    "  FROM agg",
    ")",
    "SELECT category, rank, product_name, revenue_cents",
    "FROM ranked",
    "WHERE rank <= 3",
    "ORDER BY " + CATEGORY_ORDER_SQL + ", rank"
  ].join("\n");

  var Q3_POST_SQL = [
    "WITH ranked AS (",
    "  SELECT category,",
    "         product_name,",
    "         net_revenue_cents AS revenue_cents,",
    "         ROW_NUMBER() OVER (",
    "           PARTITION BY category",
    "           ORDER BY net_revenue_cents DESC, product_name",
    "         ) AS rank",
    "  FROM governed",
    ")",
    "SELECT category, rank, product_name, revenue_cents",
    "FROM ranked",
    "WHERE rank <= 3",
    "ORDER BY " + CATEGORY_ORDER_SQL + ", rank"
  ].join("\n");

  var Q4_RAW_SQL = [
    "WITH orders AS (",
    "  SELECT order_id,",
    "         customer_id,",
    "         CAST(date_trunc('month', order_date) AS DATE) AS month_start,",
    "         SUM(quantity * unit_price_cents)::BIGINT AS revenue_cents",
    "  FROM order_lines",
    "  GROUP BY 1, 2, 3",
    "),",
    "repeat_customers AS (",
    "  SELECT customer_id",
    "  FROM orders",
    "  GROUP BY customer_id",
    "  HAVING COUNT(*) >= 2",
    "),",
    "months AS (",
    "  SELECT CAST(d AS DATE) AS month_start",
    "  FROM generate_series(DATE '2026-01-01', DATE '2026-11-01', INTERVAL 1 MONTH) AS t(d)",
    ")",
    "SELECT CAST(m.month_start AS VARCHAR) AS month_start,",
    "       COALESCE(SUM(o.revenue_cents), 0)::BIGINT AS revenue_cents,",
    "       COALESCE(SUM(CASE WHEN r.customer_id IS NOT NULL THEN o.revenue_cents ELSE 0 END), 0)::BIGINT AS repeat_cents,",
    "       CASE",
    "         WHEN COALESCE(SUM(o.revenue_cents), 0) = 0 THEN NULL",
    "         ELSE SUM(CASE WHEN r.customer_id IS NOT NULL THEN o.revenue_cents ELSE 0 END) * 1.0",
    "              / SUM(o.revenue_cents)",
    "       END AS repeat_share",
    "FROM months m",
    "LEFT JOIN orders o USING (month_start)",
    "LEFT JOIN repeat_customers r ON r.customer_id = o.customer_id",
    "GROUP BY m.month_start",
    "ORDER BY m.month_start"
  ].join("\n");

  var Q4_POST_SQL = [
    "WITH repeat_customers AS (",
    "  SELECT customer_id",
    "  FROM governed",
    "  GROUP BY customer_id",
    "  HAVING COUNT(*) >= 2",
    "),",
    "months AS (",
    "  SELECT CAST(d AS DATE) AS month_start",
    "  FROM generate_series(DATE '2026-01-01', DATE '2026-11-01', INTERVAL 1 MONTH) AS t(d)",
    ")",
    "SELECT CAST(m.month_start AS VARCHAR) AS month_start,",
    "       COALESCE(SUM(g.net_revenue_cents), 0)::BIGINT AS revenue_cents,",
    "       COALESCE(SUM(CASE WHEN r.customer_id IS NOT NULL THEN g.net_revenue_cents ELSE 0 END), 0)::BIGINT AS repeat_cents,",
    "       CASE",
    "         WHEN COALESCE(SUM(g.net_revenue_cents), 0) = 0 THEN NULL",
    "         ELSE SUM(CASE WHEN r.customer_id IS NOT NULL THEN g.net_revenue_cents ELSE 0 END) * 1.0",
    "              / SUM(g.net_revenue_cents)",
    "       END AS repeat_share",
    "FROM months m",
    "LEFT JOIN governed g ON g.month_start = m.month_start",
    "LEFT JOIN repeat_customers r ON r.customer_id = g.customer_id",
    "GROUP BY m.month_start",
    "ORDER BY m.month_start"
  ].join("\n");

  var Q5_RAW_SQL = [
    "WITH weeks AS (",
    "  SELECT CAST(d AS DATE) AS week_start",
    "  FROM generate_series(DATE '2026-01-05', DATE '2026-11-23', INTERVAL 7 DAY) AS t(d)",
    "),",
    "agg AS (",
    "  SELECT CAST(date_trunc('week', order_date) AS DATE) AS week_start,",
    "         SUM(quantity * unit_price_cents)::BIGINT AS revenue_cents,",
    "         COUNT(DISTINCT order_id)::BIGINT AS orders",
    "  FROM order_lines",
    "  GROUP BY 1",
    "),",
    "rolled AS (",
    "  SELECT w.week_start,",
    "         COALESCE(a.revenue_cents, 0)::BIGINT AS revenue_cents,",
    "         COALESCE(a.orders, 0)::BIGINT AS orders,",
    "         SUM(COALESCE(a.revenue_cents, 0)) OVER (",
    "           ORDER BY w.week_start",
    "           ROWS BETWEEN 3 PRECEDING AND CURRENT ROW",
    "         ) AS roll_revenue_cents,",
    "         SUM(COALESCE(a.orders, 0)) OVER (",
    "           ORDER BY w.week_start",
    "           ROWS BETWEEN 3 PRECEDING AND CURRENT ROW",
    "         ) AS roll_orders,",
    "         ROW_NUMBER() OVER (ORDER BY w.week_start) AS week_index",
    "  FROM weeks w",
    "  LEFT JOIN agg a USING (week_start)",
    ")",
    "SELECT CAST(week_start AS VARCHAR) AS week_start,",
    "       revenue_cents,",
    "       orders,",
    "       roll_revenue_cents,",
    "       roll_orders,",
    "       roll_revenue_cents * 1.0 / roll_orders AS rolling_aov_cents",
    "FROM rolled",
    "WHERE week_index >= 4",
    "  AND week_start >= DATE '2026-10-05'",
    "ORDER BY week_start"
  ].join("\n");

  var Q5_POST_SQL = [
    "WITH rolled AS (",
    "  SELECT week_start,",
    "         net_revenue_cents AS revenue_cents,",
    "         orders,",
    "         SUM(net_revenue_cents) OVER (",
    "           ORDER BY week_start",
    "           ROWS BETWEEN 3 PRECEDING AND CURRENT ROW",
    "         ) AS roll_revenue_cents,",
    "         SUM(orders) OVER (",
    "           ORDER BY week_start",
    "           ROWS BETWEEN 3 PRECEDING AND CURRENT ROW",
    "         ) AS roll_orders,",
    "         ROW_NUMBER() OVER (ORDER BY week_start) AS week_index",
    "  FROM governed",
    ")",
    "SELECT CAST(week_start AS VARCHAR) AS week_start,",
    "       revenue_cents,",
    "       orders,",
    "       roll_revenue_cents,",
    "       roll_orders,",
    "       roll_revenue_cents * 1.0 / roll_orders AS rolling_aov_cents",
    "FROM rolled",
    "WHERE week_index >= 4",
    "  AND week_start >= DATE '2026-10-05'",
    "ORDER BY week_start"
  ].join("\n");

  function cols() {
    return {
      channelMoney: [
        { key: "channel", label: "Channel", format: "channel" },
        { key: "revenue_cents", label: "Revenue", format: "money", numeric: true }
      ],
      wow: [
        { key: "week_start", label: "Week", format: "week" },
        { key: "channel", label: "Channel", format: "channel" },
        { key: "revenue_cents", label: "Revenue", format: "money", numeric: true },
        { key: "wow_growth", label: "Growth", format: "pct", numeric: true }
      ],
      top: [
        { key: "category", label: "Category", format: "text" },
        { key: "rank", label: "Rank", format: "int", numeric: true },
        { key: "product_name", label: "Product", format: "text" },
        { key: "revenue_cents", label: "Revenue", format: "money", numeric: true }
      ],
      share: [
        { key: "month_start", label: "Month", format: "month" },
        { key: "repeat_cents", label: "Repeat", format: "money", numeric: true },
        { key: "revenue_cents", label: "All revenue", format: "money", numeric: true },
        { key: "repeat_share", label: "Share", format: "pct", numeric: true }
      ],
      rolling: [
        { key: "week_start", label: "Week", format: "week" },
        { key: "orders", label: "Orders", format: "int", numeric: true },
        { key: "rolling_aov_cents", label: "4-week AOV", format: "money", numeric: true }
      ]
    };
  }

  var COLUMNS = cols();

  function buildQuestions() {
    var net1 = q1Rows(LINES, "net");
    var raw1 = q1Rows(LINES, "gross");
    var net2 = q2Rows(LINES, "net");
    var raw2 = q2Rows(LINES, "gross");
    var net3 = q3Rows(LINES, "net");
    var raw3 = q3Rows(LINES, "gross");
    var net4 = q4Rows(LINES, "net");
    var raw4 = q4Rows(LINES, "gross");
    var net5 = q5Rows(LINES, "net");
    var raw5 = q5Rows(LINES, "gross");
    var gov2 = q2GovernedInput(LINES);
    var gov3 = q3GovernedInput(LINES);
    var gov4 = q4GovernedInput(LINES);
    var gov5 = q5GovernedInput(LINES);
    var siteRaw = findRow(raw2, function (row) { return row.week_start === "2026-11-23" && row.channel === "site"; });
    var siteNet = findRow(net2, function (row) { return row.week_start === "2026-11-23" && row.channel === "site"; });
    var siteGap = findRow(raw1, function (row) { return row.channel === "site"; });
    var siteGov = findRow(net1, function (row) { return row.channel === "site"; });
    var widestShare = { gap: -1 };
    net4.forEach(function (row, index) {
      var gap = Math.abs(raw4[index].repeat_share - row.repeat_share);
      if (gap > widestShare.gap) {
        widestShare = { gap: gap, net: row, raw: raw4[index] };
      }
    });
    var lastRaw = raw5[raw5.length - 1];
    var lastNet = net5[net5.length - 1];

    return [
      {
        id: "channel",
        label: "Revenue by channel last quarter",
        question: "Revenue by channel last quarter",
        blurb: "Last quarter is 1 Jul 2026 through 30 Sep 2026.",
        expressible: true,
        semanticNote: "This is a sum grouped by channel. The layer can express it, so the figure is net revenue.",
        refusal: "",
        rawNote: "Ungoverned definition. This sums list price and keeps cancelled, refunded, and test orders. Site is " + formatMoney(siteGap.revenue_cents) + " here and " + formatMoney(siteGov.revenue_cents) + " on net revenue.",
        postNote: "The layer already grouped net revenue by channel. DuckDB only reads that result back, so the figures match.",
        rawSql: Q1_RAW_SQL,
        postSql: Q1_POST_SQL,
        request: moneyMetric({ start: "2026-07-01", end: "2026-09-30" }, ["channel"]),
        columns: COLUMNS.channelMoney,
        semanticRows: net1,
        rawRows: raw1,
        postRows: net1,
        governed: {
          columns: [
            { name: "channel", type: "VARCHAR" },
            { name: "revenue_cents", type: "BIGINT" }
          ],
          rows: net1
        },
        grain: "3 rows, one per channel.",
        chart: function (rows) {
          return chartFrom(
            rows.map(function (row) { return channelLabel(row.channel); }),
            rows.map(function (row) { return row.revenue_cents / 100; })
          );
        },
        markRaw: function (row) {
          var peer = findRow(net1, function (item) { return item.channel === row.channel; });
          return peer.revenue_cents !== row.revenue_cents;
        }
      },
      {
        id: "wow",
        label: "Week-over-week revenue growth by channel",
        question: "Week-over-week revenue growth by channel",
        blurb: "Eight weeks, 5 Oct 2026 through 23 Nov 2026. Growth is against the prior week.",
        expressible: false,
        semanticNote: "",
        refusal: "Can't express this. The layer can sum net revenue by channel and week. It cannot read the prior week or divide the two. That is a window, not a group-by.",
        rawNote: "Ungoverned definition. The week of 16 Nov includes test orders for cotton duvet covers, at list price. Site growth for the week of 23 Nov is " + formatPct(siteRaw.wow_growth) + " here and " + formatPct(siteNet.wow_growth) + " on net revenue.",
        postNote: "The layer returns net revenue by week and channel, including the week of 28 Sep so the first growth figure has a prior week. DuckDB applies LAG. It does not touch cancelled, refunded, or test orders.",
        rawSql: Q2_RAW_SQL,
        postSql: Q2_POST_SQL,
        request: moneyMetric({ start: "2026-09-28", end: "2026-11-29" }, ["week", "channel"]),
        columns: COLUMNS.wow,
        semanticRows: null,
        rawRows: raw2,
        postRows: net2,
        governed: {
          columns: [
            { name: "week_start", type: "DATE" },
            { name: "channel", type: "VARCHAR" },
            { name: "net_revenue_cents", type: "BIGINT" }
          ],
          rows: gov2
        },
        grain: gov2.length + " rows, one per week and channel, from 28 Sep through 23 Nov.",
        chart: function (rows) {
          var site = rows.filter(function (row) { return row.channel === "site"; });
          return chartFrom(
            site.map(function (row) { return shortDate(row.week_start); }),
            site.map(function (row) { return row.wow_growth * 100; })
          );
        },
        chartCaption: "Site growth by week. The test orders sit in the week of 16 Nov.",
        markRaw: function (row) {
          var peer = findRow(net2, function (item) {
            return item.week_start === row.week_start && item.channel === row.channel;
          });
          return Math.abs(peer.wow_growth - row.wow_growth) > 0.005;
        }
      },
      {
        id: "top",
        label: "Top 3 products per category by net revenue",
        question: "Top 3 products per category by net revenue",
        blurb: "Last quarter, ranked inside each category.",
        expressible: false,
        semanticNote: "",
        refusal: "Can't express this. The layer can sum net revenue by category and product. It cannot keep only the first three products inside each category.",
        rawNote: "Ungoverned definition. Rank uses list price and keeps refunded orders. Cast iron trivet is in this Kitchen top three and out of the governed one. Brass table lamp does the same in Lighting. Those orders were refunded.",
        postNote: "The layer returns one row per product that has completed sales, with net revenue already summed. DuckDB ranks inside the category and keeps three. Refunded trivets are not in the result set.",
        rawSql: Q3_RAW_SQL,
        postSql: Q3_POST_SQL,
        request: moneyMetric({ start: "2026-07-01", end: "2026-09-30" }, ["category", "product"]),
        columns: COLUMNS.top,
        semanticRows: null,
        rawRows: raw3,
        postRows: net3,
        governed: {
          columns: [
            { name: "category", type: "VARCHAR" },
            { name: "product_name", type: "VARCHAR" },
            { name: "net_revenue_cents", type: "BIGINT" }
          ],
          rows: gov3
        },
        grain: gov3.length + " rows, one per product with completed sales last quarter.",
        chart: function (rows) {
          var kitchen = rows.filter(function (row) { return row.category === "Kitchen"; });
          return chartFrom(
            kitchen.map(function (row) { return row.product_name.replace("Cast iron ", "").replace("Oak ", "").replace("Linen ", "").replace("Stoneware ", ""); }),
            kitchen.map(function (row) { return row.revenue_cents / 100; })
          );
        },
        chartCaption: "Kitchen, the category where refunds change the rank.",
        markRaw: function (row) {
          if (row.category !== "Kitchen" && row.category !== "Lighting") return false;
          var peers = net3.filter(function (item) { return item.category === row.category; });
          return !peers.some(function (item) { return item.product_name === row.product_name; });
        }
      },
      {
        id: "repeat",
        label: "Share of revenue from repeat customers by month",
        question: "Share of revenue from repeat customers by month",
        blurb: "A repeat customer has at least two completed orders between 5 Jan and 29 Nov 2026. The share is that group's net revenue divided by the month.",
        expressible: false,
        semanticNote: "",
        refusal: "Can't express this. The layer can sum net revenue by month. It cannot mark customers with two or more orders and then divide that group by the month.",
        rawNote: "Ungoverned definition. Repeat here means two or more orders of any status, so one cancelled order is enough. Revenue is list price, and refunded and test orders stay in the month. " + shortMonth(widestShare.net.month_start) + " is " + formatPct(widestShare.raw.repeat_share) + " here and " + formatPct(widestShare.net.repeat_share) + " on net revenue.",
        postNote: "The layer returns one row per completed order: customer, month, and net revenue. DuckDB finds customers with two or more of those orders, then divides. A cancelled order never makes someone a repeat customer.",
        rawSql: Q4_RAW_SQL,
        postSql: Q4_POST_SQL,
        request: moneyMetric({ start: "2026-01-05", end: "2026-11-29" }, ["order_id", "customer_id", "month"]),
        columns: COLUMNS.share,
        semanticRows: null,
        rawRows: raw4,
        postRows: net4,
        governed: {
          columns: [
            { name: "order_id", type: "INTEGER" },
            { name: "customer_id", type: "INTEGER" },
            { name: "month_start", type: "DATE" },
            { name: "net_revenue_cents", type: "BIGINT" }
          ],
          rows: gov4
        },
        grain: gov4.length + " rows, one per completed order.",
        chart: function (rows) {
          return chartFrom(
            rows.map(function (row) { return shortMonth(row.month_start); }),
            rows.map(function (row) { return row.repeat_share * 100; })
          );
        },
        chartCaption: "Repeat share, January through November.",
        markRaw: function (row) {
          var peer = findRow(net4, function (item) { return item.month_start === row.month_start; });
          return Math.abs(peer.repeat_share - row.repeat_share) > 0.005;
        }
      },
      {
        id: "rolling",
        label: "Rolling 4-week average order value",
        question: "Rolling 4-week average order value",
        blurb: "Average order value is net revenue divided by completed orders. The rolling figure sums four weeks, then divides.",
        expressible: false,
        semanticNote: "",
        refusal: "Can't express this. The layer can sum net revenue and count orders by week. It cannot total a four-week frame and divide.",
        rawNote: "Ungoverned definition. Order value here is list price divided by every order, including cancelled, refunded, and test orders. The week of 23 Nov rolls to " + formatMoney(lastRaw.rolling_aov_cents) + " here and " + formatMoney(lastNet.rolling_aov_cents) + " on net revenue.",
        postNote: "The layer returns net revenue and the completed-order count for every week from 5 Jan. DuckDB sums the four-week frame and divides. Test duvet orders in the week of 16 Nov are not in those rows.",
        rawSql: Q5_RAW_SQL,
        postSql: Q5_POST_SQL,
        request: {
          metrics: [
            { name: "net_revenue", definition: NET_DEFINITION },
            { name: "orders", definition: ORDERS_DEFINITION }
          ],
          time: { start: "2026-01-05", end: "2026-11-29" },
          group_by: ["week"]
        },
        columns: COLUMNS.rolling,
        semanticRows: null,
        rawRows: raw5,
        postRows: net5,
        governed: {
          columns: [
            { name: "week_start", type: "DATE" },
            { name: "net_revenue_cents", type: "BIGINT" },
            { name: "orders", type: "BIGINT" }
          ],
          rows: gov5
        },
        grain: gov5.length + " rows, one per week from 5 Jan through 23 Nov.",
        chart: function (rows) {
          return chartFrom(
            rows.map(function (row) { return shortDate(row.week_start); }),
            rows.map(function (row) { return row.rolling_aov_cents / 100; })
          );
        },
        chartCaption: "Rolling 4-week average order value.",
        markRaw: function (row) {
          var peer = findRow(net5, function (item) { return item.week_start === row.week_start; });
          return Math.abs(peer.rolling_aov_cents - row.rolling_aov_cents) > 50;
        }
      }
    ];
  }

  var QUESTIONS = buildQuestions();

  function questionById(id) {
    var i;
    for (i = 0; i < QUESTIONS.length; i++) {
      if (QUESTIONS[i].id === id) return QUESTIONS[i];
    }
    return null;
  }

  function formatCell(value, format) {
    if (value == null) return "n/a";
    if (format === "money") return formatMoney(value);
    if (format === "pct") return formatPct(value);
    if (format === "channel") return channelLabel(value);
    if (format === "week") return shortDate(value);
    if (format === "month") return MONTHS[Number(String(value).slice(5, 7)) - 1] + " 2026";
    if (format === "int") return String(value);
    return String(value);
  }

  function displayRows(question, rows) {
    return rows.map(function (row) {
      var cells = question.columns.map(function (column) {
        return {
          text: formatCell(row[column.key], column.format),
          numeric: !!column.numeric
        };
      });
      return {
        cells: cells,
        mark: question.markRaw ? question.markRaw(row) : false
      };
    });
  }

  function showRows(question, rows) {
    return {
      columns: question.columns,
      display: displayRows(question, rows),
      chart: question.chart(rows),
      chartCaption: question.chartCaption || ""
    };
  }

  function present(question, kind) {
    var rows = kind === "semantic" ? question.semanticRows : kind === "raw" ? question.rawRows : question.postRows;
    if (kind === "semantic" && !question.expressible) {
      return {
        ok: false,
        refusal: question.refusal
      };
    }
    return {
      ok: true,
      columns: question.columns,
      rows: rows,
      display: displayRows(question, rows),
      chart: question.chart(rows),
      chartCaption: question.chartCaption || ""
    };
  }

  function tally(ids) {
    var seen = {};
    var semanticAnswers = 0;
    var semanticGoverned = 0;
    var semanticRefused = 0;
    var rawAnswers = 0;
    var postAnswers = 0;
    var postGoverned = 0;
    var i;
    var question;
    for (i = 0; i < ids.length; i++) {
      if (seen[ids[i]]) continue;
      question = questionById(ids[i]);
      if (!question) continue;
      seen[ids[i]] = true;
      if (question.expressible) {
        semanticAnswers += 1;
        semanticGoverned += 1;
      } else {
        semanticRefused += 1;
      }
      rawAnswers += 1;
      postAnswers += 1;
      postGoverned += 1;
    }
    function part(answers, governed, refused) {
      return {
        answers: answers,
        governed: governed,
        refused: refused,
        percent: answers ? governed / answers : null
      };
    }
    return {
      tried: Object.keys(seen).length,
      semantic: part(semanticAnswers, semanticGoverned, semanticRefused),
      raw: part(rawAnswers, 0, 0),
      post: part(postAnswers, postGoverned, 0)
    };
  }

  function governedCsv(question) {
    var names = question.governed.columns.map(function (column) { return column.name; });
    return csv(question.governed.rows, names);
  }

  globalThis.GovernedLab = {
    SHOP: SHOP,
    SOURCE: SOURCE,
    NET_DEFINITION: NET_DEFINITION,
    ORDERS_DEFINITION: ORDERS_DEFINITION,
    LINES: LINES,
    QUESTIONS: QUESTIONS,
    questionById: questionById,
    orderCount: orderCount(LINES),
    statusCounts: statusCounts(LINES),
    linesCsv: linesCsv,
    governedCsv: governedCsv,
    present: present,
    showRows: showRows,
    tally: tally,
    formatMoney: formatMoney,
    formatPct: formatPct,
    formatCell: formatCell,
    channelLabel: channelLabel,
    shortDate: shortDate,
    productByName: productByName,
    weekStart: weekStart
  };
})();
