// DuckDB-WASM from jsDelivr. The page still has an answer if this fails to load.
(function () {
  "use strict";

  var CDN = "https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.32.0/+esm";

  function asCell(name, value) {
    if (value == null) return null;
    if (typeof value === "bigint") value = Number(value);
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
    if (typeof value === "number" && /start$/.test(name) && value > 10000 && value < 200000) {
      return new Date(value * 86400000).toISOString().slice(0, 10);
    }
    return value;
  }

  function rowsFrom(table) {
    var fields = table.schema.fields.map(function (field) { return field.name; });
    var cols = fields.map(function (name) { return table.getChild(name); });
    var out = [];
    var i;
    var j;
    var row;
    for (i = 0; i < table.numRows; i++) {
      row = {};
      for (j = 0; j < fields.length; j++) row[fields[j]] = asCell(fields[j], cols[j].get(i));
      out.push(row);
    }
    return out;
  }

  function columnMap(columns) {
    return columns.map(function (column) {
      return "'" + column.name + "':'" + column.type + "'";
    }).join(",");
  }

  async function open() {
    var duckdb = await import(CDN);
    var bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
    var workerUrl = URL.createObjectURL(new Blob([
      'importScripts("' + bundle.mainWorker + '");'
    ], { type: "text/javascript" }));
    var worker = new Worker(workerUrl);
    var db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker);
    await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
    URL.revokeObjectURL(workerUrl);
    var conn = await db.connect();
    var spec = columnMap([
      { name: "order_id", type: "INTEGER" },
      { name: "order_date", type: "DATE" },
      { name: "channel", type: "VARCHAR" },
      { name: "customer_id", type: "INTEGER" },
      { name: "status", type: "VARCHAR" },
      { name: "product_name", type: "VARCHAR" },
      { name: "category", type: "VARCHAR" },
      { name: "quantity", type: "INTEGER" },
      { name: "unit_price_cents", type: "INTEGER" },
      { name: "discount_cents", type: "INTEGER" }
    ]);
    await db.registerFileText("order_lines.csv", globalThis.GovernedLab.linesCsv());
    await conn.query(
      "CREATE TABLE order_lines AS SELECT * FROM read_csv('order_lines.csv', header=true, columns={" + spec + "})"
    );
    return { db: db, conn: conn };
  }

  async function runQuestion(session, question) {
    var rawTable = await session.conn.query(question.rawSql);
    var file = "governed_" + question.id + ".csv";
    await session.db.registerFileText(file, globalThis.GovernedLab.governedCsv(question));
    await session.conn.query("DROP TABLE IF EXISTS governed");
    await session.conn.query(
      "CREATE TABLE governed AS SELECT * FROM read_csv('" + file + "', header=true, columns={" + columnMap(question.governed.columns) + "})"
    );
    var postTable = await session.conn.query(question.postSql);
    return {
      raw: rowsFrom(rawTable),
      post: rowsFrom(postTable)
    };
  }

  globalThis.GovernedDuck = {
    CDN: CDN,
    open: open,
    runQuestion: runQuestion
  };
})();
