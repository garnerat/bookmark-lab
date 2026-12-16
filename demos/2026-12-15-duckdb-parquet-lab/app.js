// Example data only. Copper Kettle Kitchen is fictional.
// DuckDB-WASM from jsDelivr writes Parquet in this tab and runs the queries.

const CDN = "https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.32.0/+esm";
const READ =
  "read_parquet('pos/**/*.parquet', hive_partitioning = true, hive_types = {'location': VARCHAR, 'month': VARCHAR})";

const MENUS = {
  maple: [
    { name: "Buttermilk pancakes", price: 1400, cost: 280, weight: 18 },
    { name: "Biscuit sandwich", price: 1200, cost: 310, weight: 16 },
    { name: "Shakshuka", price: 1600, cost: 420, weight: 10 },
    { name: "Avocado toast", price: 1500, cost: 480, weight: 12 },
    { name: "Drip coffee", price: 350, cost: 40, weight: 28 },
    { name: "Fresh orange juice", price: 500, cost: 140, weight: 8 }
  ],
  verde: [
    { name: "Carnitas taco", price: 450, cost: 120, weight: 24, multi: true },
    { name: "Al pastor burrito", price: 1300, cost: 340, weight: 16 },
    { name: "Chicken tinga plate", price: 1500, cost: 430, weight: 12 },
    { name: "Quesadilla", price: 1100, cost: 280, weight: 10 },
    { name: "Chips and salsa", price: 400, cost: 70, weight: 18 },
    { name: "Horchata", price: 350, cost: 45, weight: 14 }
  ],
  oven: [
    { name: "Pepperoni slice", price: 450, cost: 90, weight: 26, multi: true },
    { name: "Meatball slice", price: 500, cost: 130, weight: 14, multi: true },
    { name: "Margherita pie", price: 1800, cost: 420, weight: 12 },
    { name: "Four-cheese pie", price: 2000, cost: 510, weight: 8 },
    { name: "Garlic knots", price: 600, cost: 80, weight: 16 },
    { name: "Italian soda", price: 300, cost: 40, weight: 10 }
  ]
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ROW_CAP = 200;
const CHART_CAP = 18;

const checksSql = `WITH checks AS (
  SELECT CASE location
           WHEN 'maple' THEN 'Maple Street'
           WHEN 'verde' THEN 'Verde Room'
           WHEN 'oven' THEN 'Night Oven'
         END AS location,
         month,
         sale_date,
         hour,
         ticket_id,
         item_name,
         qty,
         price_cents,
         cost_cents,
         party_size
  FROM ${READ}
)`;

const locOrder = `CASE location
           WHEN 'Maple Street' THEN 1
           WHEN 'Verde Room' THEN 2
           ELSE 3
         END`;

const PRESETS = [
  {
    id: "margin",
    title: "Top items by margin",
    blurb: "Margin dollars, three items per dining room. A cheap item can sell often and still trail.",
    chartValue: "margin_dollars",
    chartLabel: ["location", "item_name"],
    sql: `${checksSql}
SELECT location,
       item_name,
       ROUND(SUM(qty * (price_cents - cost_cents)) / 100.0, 2)::DOUBLE AS margin_dollars,
       SUM(qty)::INTEGER AS units_sold
FROM checks
GROUP BY location, item_name
QUALIFY ROW_NUMBER() OVER (
         PARTITION BY location
         ORDER BY SUM(qty * (price_cents - cost_cents)) DESC
       ) <= 3
ORDER BY ${locOrder}, margin_dollars DESC`
  },
  {
    id: "covers",
    title: "Weekday vs weekend covers",
    blurb: "Party size, counted once per check. Covers per day keeps a Saturday beside Monday through Friday.",
    chartValue: "covers_per_day",
    chartLabel: ["location", "day_type"],
    sql: `${checksSql},
tickets AS (
  SELECT location,
         sale_date,
         ticket_id,
         MAX(party_size)::INTEGER AS covers,
         CASE WHEN EXTRACT('dow' FROM sale_date) IN (0, 6)
              THEN 'weekend'
              ELSE 'weekday'
         END AS day_type
  FROM checks
  GROUP BY location, sale_date, ticket_id
)
SELECT location,
       day_type,
       SUM(covers)::INTEGER AS covers,
       ROUND(SUM(covers) * 1.0 / COUNT(DISTINCT sale_date), 1)::DOUBLE AS covers_per_day
FROM tickets
GROUP BY location, day_type
ORDER BY ${locOrder},
         CASE day_type WHEN 'weekday' THEN 1 ELSE 2 END`
  },
  {
    id: "mom",
    title: "Month-over-month sales",
    blurb: "Menu dollars each month, and the change from the month before. January has no prior month.",
    chartValue: "sales_dollars",
    chartLabel: ["month"],
    sql: `${checksSql},
monthly AS (
  SELECT month,
         SUM(qty * price_cents) / 100.0 AS sales
  FROM checks
  GROUP BY month
)
SELECT month,
       ROUND(sales, 2)::DOUBLE AS sales_dollars,
       ROUND(sales - LAG(sales) OVER (ORDER BY month), 2)::DOUBLE AS vs_prior_dollars
FROM monthly
ORDER BY month`
  },
  {
    id: "late",
    title: "Do the late hours pay off?",
    blurb: "9pm through 1am, margin dollars. Maple Street is closed by then.",
    chartValue: "margin_dollars",
    chartLabel: ["location", "daypart"],
    sql: `${checksSql},
parts AS (
  SELECT * FROM (VALUES
    ('Maple Street', 'earlier hours', 1),
    ('Maple Street', 'late night', 2),
    ('Verde Room', 'earlier hours', 1),
    ('Verde Room', 'late night', 2),
    ('Night Oven', 'earlier hours', 1),
    ('Night Oven', 'late night', 2)
  ) v(location, daypart, ord)
),
actual AS (
  SELECT location,
         CASE WHEN hour >= 21 OR hour <= 1 THEN 'late night' ELSE 'earlier hours' END AS daypart,
         SUM(qty * price_cents) / 100.0 AS sales,
         SUM(qty * (price_cents - cost_cents)) / 100.0 AS margin
  FROM checks
  GROUP BY 1, 2
)
SELECT p.location,
       p.daypart,
       ROUND(COALESCE(a.sales, 0), 2)::DOUBLE AS sales_dollars,
       ROUND(COALESCE(a.margin, 0), 2)::DOUBLE AS margin_dollars
FROM parts p
LEFT JOIN actual a USING (location, daypart)
ORDER BY CASE p.location
           WHEN 'Maple Street' THEN 1
           WHEN 'Verde Room' THEN 2
           ELSE 3
         END,
         p.ord`
  },
  {
    id: "cost",
    title: "Food cost by location",
    blurb: "Ingredient cost divided by menu price, on these example checks.",
    chartValue: "food_cost_pct",
    chartLabel: ["location"],
    sql: `${checksSql}
SELECT location,
       ROUND(SUM(qty * price_cents) / 100.0, 2)::DOUBLE AS sales_dollars,
       ROUND(100.0 * SUM(qty * cost_cents) / NULLIF(SUM(qty * price_cents), 0), 1)::DOUBLE AS food_cost_pct
FROM checks
GROUP BY location
ORDER BY ${locOrder}`
  }
];

const $ = (id) => document.getElementById(id);

let db = null;
let conn = null;
let duckReady = false;
let filesReady = false;
let writing = false;
let running = false;
let activePreset = PRESETS[0].id;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedIndex(items, rand) {
  let total = 0;
  for (let i = 0; i < items.length; i++) total += items[i].weight;
  let mark = rand() * total;
  for (let i = 0; i < items.length; i++) {
    mark -= items[i].weight;
    if (mark <= 0) return i;
  }
  return items.length - 1;
}

function ticketCount(id, dow, monthNum, rand) {
  const weekend = dow === 0 || dow === 6;
  const friday = dow === 5;
  let n = id === "maple" ? (weekend ? 8 : 4)
    : id === "verde" ? (weekend ? 7 : 5)
    : (weekend || friday ? 10 : 5);
  if (id === "verde" && monthNum >= 6 && monthNum <= 8) n += 2;
  if (id === "oven" && monthNum >= 10) n += 2;
  if (id === "maple" && monthNum === 1) n -= 1;
  if (rand() < 0.35) n += 1;
  return n;
}

function pickHour(id, dow, rand) {
  const weekend = dow === 0 || dow === 6;
  const friday = dow === 5;
  let hours;
  if (id === "maple") {
    hours = [7, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 12, 13, 14];
  } else if (id === "verde") {
    hours = [11, 12, 12, 13, 13, 14, 17, 18, 18, 19, 19, 20];
    if (weekend || friday) hours = hours.concat([21, 21]);
  } else {
    hours = [16, 17, 17, 18, 18, 18, 19, 19, 20, 20, 21, 21, 22];
    if (weekend || friday) hours = hours.concat([21, 22, 22, 23, 23, 23, 0, 0, 1]);
    else hours = hours.concat([21, 22]);
  }
  return hours[Math.floor(rand() * hours.length)];
}

function pickParty(id, dow, rand) {
  const weekend = dow === 0 || dow === 6;
  if (id === "maple" && weekend) return 2 + Math.floor(rand() * 4);
  const roll = rand();
  if (roll < 0.42) return 1;
  if (roll < 0.78) return 2;
  return 3 + Math.floor(rand() * 3);
}

function pickItems(menu, rand) {
  const n = 1 + (rand() < 0.78 ? 1 : 0) + (rand() < 0.22 ? 1 : 0);
  const pool = menu.slice();
  const chosen = [];
  const count = Math.min(n, pool.length);
  for (let i = 0; i < count; i++) {
    const idx = weightedIndex(pool, rand);
    const item = pool.splice(idx, 1)[0];
    let qty = 1;
    if (item.multi && rand() < 0.55) qty = 2;
    chosen.push({ name: item.name, price: item.price, cost: item.cost, qty: qty });
  }
  return chosen;
}

function buildCsv() {
  const rand = mulberry32(20261215);
  const lines = ["ticket_id,sale_date,hour,location,month,item_name,qty,price_cents,cost_cents,party_size"];
  let ticket = 1;
  const start = Date.UTC(2026, 0, 1);
  const end = Date.UTC(2026, 11, 31);
  for (let t = start; t <= end; t += 86400000) {
    const date = new Date(t);
    const dow = date.getUTCDay();
    const iso = date.toISOString().slice(0, 10);
    const month = iso.slice(0, 7);
    const monthNum = date.getUTCMonth() + 1;
    const ids = ["maple", "verde", "oven"];
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const n = ticketCount(id, dow, monthNum, rand);
      for (let k = 0; k < n; k++) {
        const hour = pickHour(id, dow, rand);
        const party = pickParty(id, dow, rand);
        const items = pickItems(MENUS[id], rand);
        for (let j = 0; j < items.length; j++) {
          const item = items[j];
          lines.push([
            ticket, iso, hour, id, month, item.name, item.qty, item.price, item.cost, party
          ].join(","));
        }
        ticket += 1;
      }
    }
  }
  return lines.join("\n");
}

function paint() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function formatBytes(n) {
  if (n < 1024) return n.toLocaleString("en-US") + " B";
  if (n < 1024 * 1024) return (n / 1024).toLocaleString("en-US", { maximumFractionDigits: 1 }) + " KB";
  return (n / (1024 * 1024)).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " MB";
}

function numeric(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "bigint") {
    const n = Number(value);
    return Number.isSafeInteger(n) ? n : null;
  }
  if (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  return null;
}

function cellValue(value) {
  if (value == null) return null;
  if (typeof value === "bigint") {
    const n = Number(value);
    return Number.isSafeInteger(n) ? n : value.toString();
  }
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") {
    if (typeof value.toString === "function" && value.toString !== Object.prototype.toString) {
      const text = value.toString();
      if (text && text !== "[object Object]") return text;
    }
    try { return JSON.stringify(value); } catch (err) { return String(value); }
  }
  return value;
}

function formatCell(name, value) {
  if (value == null || value === "") return "—";
  const n = numeric(value);
  if (n == null) return String(value);
  if (/dollar/.test(name)) {
    return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
  }
  if (/pct/.test(name)) {
    return n.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
  }
  if (/per_day/.test(name)) {
    return n.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }
  if (Number.isInteger(n)) return n.toLocaleString("en-US");
  return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

function headerLabel(name) {
  const labels = {
    item_name: "item",
    margin_dollars: "margin",
    units_sold: "units",
    day_type: "day",
    covers_per_day: "covers per day",
    sales_dollars: "sales",
    vs_prior_dollars: "vs prior month",
    food_cost_pct: "food cost",
    line_items: "line items"
  };
  return labels[name] || String(name).replace(/_/g, " ");
}

function shortLabel(value) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(value));
  if (!match) return String(value);
  return MONTHS[Number(match[2]) - 1] + " " + match[1].slice(2);
}

function errorText(err) {
  const msg = err && err.message ? err.message : String(err);
  return msg.length > 2000 ? msg.slice(0, 2000) + "…" : msg;
}

function rowsFrom(table) {
  const fields = table.schema.fields.map((field) => field.name);
  const cols = fields.map((name) => table.getChild(name));
  const out = [];
  for (let i = 0; i < table.numRows; i++) {
    const row = {};
    for (let j = 0; j < fields.length; j++) row[fields[j]] = cellValue(cols[j].get(i));
    out.push(row);
  }
  return { fields: fields, rows: out };
}

function showError(message) {
  const box = $("query-error");
  box.hidden = !message;
  box.textContent = message || "";
}

function clearResult() {
  $("timing").textContent = "";
  $("result-title").textContent = "";
  $("chart").replaceChildren();
  $("table-wrap").replaceChildren();
  showError("");
}

function drawChart(fields, rows, preset) {
  const host = $("chart");
  host.replaceChildren();
  if (!rows.length || rows.length > CHART_CAP) return;
  const valueName = preset && fields.indexOf(preset.chartValue) >= 0
    ? preset.chartValue
    : fields.filter((name) => rows.some((row) => numeric(row[name]) != null))[0];
  if (!valueName) return;
  const labelNames = preset && preset.chartLabel
    ? preset.chartLabel.filter((name) => fields.indexOf(name) >= 0)
    : fields.filter((name) => name !== valueName && rows.some((row) => numeric(row[name]) == null)).slice(0, 2);
  if (!labelNames.length) return;
  const nums = rows.map((row) => numeric(row[valueName])).filter((n) => n != null);
  const max = Math.max.apply(null, nums.map((n) => Math.abs(n)).concat([0]));
  const wrap = document.createElement("div");
  wrap.className = "chart";
  wrap.setAttribute("role", "list");
  wrap.setAttribute("aria-label", headerLabel(valueName));
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const n = numeric(row[valueName]);
    if (n == null) continue;
    const item = document.createElement("div");
    item.className = "bar";
    item.setAttribute("role", "listitem");
    const name = document.createElement("span");
    name.className = "bar-name";
    name.textContent = labelNames.map((label) => {
      const text = row[label] == null ? "—" : String(row[label]);
      return label === "month" ? shortLabel(text) : text;
    }).join(" · ");
    const track = document.createElement("span");
    track.className = "track";
    track.setAttribute("aria-hidden", "true");
    const fill = document.createElement("span");
    const width = max === 0 ? 0 : Math.round(Math.abs(n) / max * 1000) / 10;
    fill.style.width = width + "%";
    if (n < 0) fill.className = "neg";
    track.appendChild(fill);
    const val = document.createElement("span");
    val.className = "bar-val";
    val.textContent = formatCell(valueName, n);
    item.append(name, track, val);
    wrap.appendChild(item);
  }
  if (wrap.childElementCount) host.appendChild(wrap);
}

function drawTable(fields, rows, total, title) {
  const wrap = $("table-wrap");
  wrap.replaceChildren();
  if (!rows.length) {
    const p = document.createElement("p");
    p.textContent = "The query returned no rows.";
    wrap.appendChild(p);
    return;
  }
  const table = document.createElement("table");
  const caption = document.createElement("caption");
  caption.textContent = title || "Query result";
  table.appendChild(caption);
  const thead = document.createElement("thead");
  const head = document.createElement("tr");
  const numericCols = {};
  for (let c = 0; c < fields.length; c++) {
    numericCols[fields[c]] = rows.some((row) => numeric(row[fields[c]]) != null)
      && rows.every((row) => row[fields[c]] == null || numeric(row[fields[c]]) != null);
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = headerLabel(fields[c]);
    if (numericCols[fields[c]]) th.className = "num";
    head.appendChild(th);
  }
  thead.appendChild(head);
  table.appendChild(thead);
  const tbody = document.createElement("tbody");
  for (let i = 0; i < rows.length; i++) {
    const tr = document.createElement("tr");
    for (let c = 0; c < fields.length; c++) {
      const td = document.createElement("td");
      td.textContent = formatCell(fields[c], rows[i][fields[c]]);
      if (numericCols[fields[c]]) td.className = "num";
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  wrap.appendChild(table);
  if (total > rows.length) {
    const note = document.createElement("p");
    note.className = "hint";
    note.textContent = "Showing " + rows.length.toLocaleString("en-US") + " of " + total.toLocaleString("en-US") + " rows.";
    wrap.appendChild(note);
  }
}

function presetBySql(sql) {
  const trimmed = sql.trim();
  for (let i = 0; i < PRESETS.length; i++) {
    if (PRESETS[i].sql.trim() === trimmed) return PRESETS[i];
  }
  return null;
}

function setPressed(id) {
  const buttons = $("presets").querySelectorAll("button");
  for (let i = 0; i < buttons.length; i++) {
    buttons[i].setAttribute("aria-pressed", buttons[i].dataset.preset === id ? "true" : "false");
  }
}

function renderPresets() {
  const host = $("presets");
  for (let i = 0; i < PRESETS.length; i++) {
    const preset = PRESETS[i];
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.preset = preset.id;
    button.setAttribute("aria-pressed", preset.id === activePreset ? "true" : "false");
    const title = document.createElement("span");
    title.className = "preset-title";
    title.textContent = preset.title;
    const blurb = document.createElement("span");
    blurb.className = "preset-blurb";
    blurb.textContent = preset.blurb;
    button.append(title, blurb);
    button.addEventListener("click", () => {
      activePreset = preset.id;
      $("sql").value = preset.sql;
      setPressed(preset.id);
      if (filesReady) runQuery();
      else $("status").textContent = "Generate the example year first. The query is ready when the files are.";
    });
    host.appendChild(button);
  }
  $("sql").value = PRESETS[0].sql;
}

async function openDb() {
  const duckdb = await import(CDN);
  const bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
  const workerUrl = URL.createObjectURL(new Blob([
    'importScripts("' + bundle.mainWorker + '");'
  ], { type: "text/javascript" }));
  const worker = new Worker(workerUrl);
  const database = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker);
  await database.instantiate(bundle.mainModule, bundle.pthreadWorker);
  URL.revokeObjectURL(workerUrl);
  const connection = await database.connect();
  return { db: database, conn: connection };
}

async function dropIfExists(name) {
  try { await db.dropFile(name); } catch (err) { /* absent on the first write */ }
}

async function clearParquet() {
  let files = [];
  try { files = await db.globFiles("pos/**/*.parquet"); } catch (err) { files = []; }
  for (let i = 0; i < files.length; i++) await db.dropFile(files[i].fileName);
}

async function writeYear() {
  if (!duckReady || writing) return;
  writing = true;
  filesReady = false;
  $("generate").disabled = true;
  $("run").disabled = true;
  $("stats").hidden = true;
  clearResult();
  $("status").textContent = "Building a fictional year of checks…";
  await paint();
  try {
    const csv = buildCsv();
    const csvBytes = new TextEncoder().encode(csv).length;
    $("status").textContent = "DuckDB is writing Parquet, partitioned by location and month…";
    await paint();
    await clearParquet();
    await dropIfExists("lines.csv");
    await db.registerFileText("lines.csv", csv);
    await conn.query("DROP TABLE IF EXISTS staging");
    await conn.query(`
      CREATE TABLE staging AS
      SELECT
        ticket_id::INTEGER AS ticket_id,
        sale_date::DATE AS sale_date,
        hour::SMALLINT AS hour,
        location::VARCHAR AS location,
        month::VARCHAR AS month,
        item_name::VARCHAR AS item_name,
        qty::SMALLINT AS qty,
        price_cents::INTEGER AS price_cents,
        cost_cents::INTEGER AS cost_cents,
        party_size::SMALLINT AS party_size
      FROM read_csv('lines.csv', header = true, auto_detect = false, columns = {
        'ticket_id': 'INTEGER',
        'sale_date': 'DATE',
        'hour': 'SMALLINT',
        'location': 'VARCHAR',
        'month': 'VARCHAR',
        'item_name': 'VARCHAR',
        'qty': 'SMALLINT',
        'price_cents': 'INTEGER',
        'cost_cents': 'INTEGER',
        'party_size': 'SMALLINT'
      })
    `);
    await dropIfExists("lines.csv");
    await conn.query("COPY staging TO 'pos' (FORMAT PARQUET, PARTITION_BY (location, month))");
    await conn.query("DROP TABLE staging");

    const listed = await db.globFiles("pos/**/*.parquet");
    listed.sort((a, b) => a.fileName.localeCompare(b.fileName));
    if (!listed.length) throw new Error("DuckDB did not write any Parquet files.");
    const sample = await db.copyFileToBuffer(listed[0].fileName);
    const magic = String.fromCharCode(sample[0], sample[1], sample[2], sample[3]);
    if (magic !== "PAR1") throw new Error("The first partition is not a Parquet file.");

    let parquetBytes = 0;
    for (let i = 0; i < listed.length; i++) parquetBytes += Number(listed[i].fileSize) || 0;

    const tally = await conn.query(`
      SELECT count(*)::INTEGER AS rows,
             count(DISTINCT location)::INTEGER AS locations,
             count(DISTINCT month)::INTEGER AS months
      FROM ${READ}
    `);
    const rows = Number(tally.getChild("rows").get(0));
    const locations = Number(tally.getChild("locations").get(0));
    const months = Number(tally.getChild("months").get(0));

    $("stat-rows").textContent = rows.toLocaleString("en-US");
    $("stat-files").textContent = String(listed.length);
    $("stat-parquet").textContent = formatBytes(parquetBytes);
    $("stat-csv").textContent = formatBytes(csvBytes);
    const stats = $("stats");
    stats.hidden = false;
    stats.dataset.rows = String(rows);
    stats.dataset.files = String(listed.length);
    stats.dataset.parquet = String(parquetBytes);
    stats.dataset.csv = String(csvBytes);
    stats.dataset.locations = String(locations);
    stats.dataset.months = String(months);

    let note = locations + " locations and " + months + " months, read back from the folder names with hive_partitioning.";
    if (listed.length === locations * months) {
      note = listed.length + " files, one per location per month. " + note;
    } else {
      note = listed.length + " files across " + locations + " locations and " + months + " months. " + note;
    }
    note += " Same rows as a headered CSV: " + formatBytes(csvBytes) + ".";
    if (parquetBytes > 0 && parquetBytes < csvBytes) {
      note += " Parquet is " + (csvBytes / parquetBytes).toFixed(1) + "× smaller.";
    }
    note += " Example data, seeded, so writing again produces the same year.";
    $("stat-note").textContent = note;

    const list = $("file-list");
    list.replaceChildren();
    for (let i = 0; i < listed.length; i++) {
      const li = document.createElement("li");
      li.textContent = listed[i].fileName + " · " + formatBytes(Number(listed[i].fileSize) || 0);
      list.appendChild(li);
    }

    filesReady = true;
    $("status").textContent = "Parquet is in this tab. Ask a question, or edit the SQL.";
    $("generate").textContent = "Generate example year again";
    const current = presetBySql($("sql").value) || PRESETS[0];
    if (!$("sql").value.trim()) $("sql").value = current.sql;
    writing = false;
    $("run").disabled = false;
    await runQuery();
  } catch (err) {
    filesReady = false;
    $("status").textContent = "The write failed. " + errorText(err);
    showError(errorText(err));
  } finally {
    writing = false;
    $("generate").disabled = false;
    $("run").disabled = !duckReady;
  }
}

async function runQuery() {
  if (!duckReady || writing || running) return;
  const sql = $("sql").value.trim();
  if (!sql) {
    showError("Write a query first.");
    return;
  }
  if (!filesReady && sql.indexOf("pos/") !== -1) {
    showError("Generate the example year first. The Parquet files are not written yet.");
    $("status").textContent = "Generate the example year first. The query is ready when the files are.";
    return;
  }
  running = true;
  $("run").disabled = true;
  showError("");
  $("timing").textContent = "Running…";
  const preset = presetBySql(sql);
  activePreset = preset ? preset.id : "";
  setPressed(activePreset);
  try {
    const started = performance.now();
    const table = await conn.query(sql);
    const ms = Math.max(0, Math.round(performance.now() - started));
    const parsed = rowsFrom(table);
    const shown = parsed.rows.slice(0, ROW_CAP);
    const title = preset ? preset.title : "Custom query";
    $("result-title").textContent = title;
    let timing = parsed.rows.length.toLocaleString("en-US") + " rows in " + ms.toLocaleString("en-US") + " ms.";
    if (parsed.rows.length > shown.length) {
      timing = "Showing " + shown.length.toLocaleString("en-US") + " of " + parsed.rows.length.toLocaleString("en-US") + " rows. Ran in " + ms.toLocaleString("en-US") + " ms.";
    }
    $("timing").textContent = timing;
    drawChart(parsed.fields, shown, preset);
    drawTable(parsed.fields, shown, parsed.rows.length, title);
  } catch (err) {
    $("timing").textContent = "";
    $("result-title").textContent = "";
    $("chart").replaceChildren();
    $("table-wrap").replaceChildren();
    showError(errorText(err));
  } finally {
    running = false;
    $("run").disabled = !duckReady || writing;
  }
}

async function main() {
  renderPresets();
  $("generate").addEventListener("click", writeYear);
  $("run").addEventListener("click", runQuery);
  $("sql").addEventListener("input", () => {
    const match = presetBySql($("sql").value);
    activePreset = match ? match.id : "";
    setPressed(activePreset);
  });
  try {
    const opened = await openDb();
    db = opened.db;
    conn = opened.conn;
    duckReady = true;
    $("engine").textContent = "DuckDB is ready in this tab. It loaded from jsDelivr, and the checks stay on this page.";
    $("generate").disabled = false;
    $("run").disabled = false;
  } catch (err) {
    $("engine").textContent = "DuckDB did not load. " + errorText(err);
  }
}

main();
