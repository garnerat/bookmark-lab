import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON, Boolean };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.PteTuningLab;
}

const lab = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const check = readFileSync(new URL("./check.js", import.meta.url), "utf8");
const pkg = readFileSync(new URL("./package.json", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;

test("required files exist and the lab index lists this demo first", function () {
  assert.ok(page.length > 0);
  assert.ok(app.length > 0);
  assert.ok(css.length > 0);
  assert.ok(source.length > 0);
  assert.ok(check.length > 0);
  assert.match(pkg, /"type": "module"/);
  const list = index.indexOf('<ul id="demos">');
  const here = index.indexOf("demos/2026-12-19-pte-tuning-lab/");
  const previous = index.indexOf("demos/2026-12-18-trajectory-eval-lab/");
  const card = index.slice(here, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-19: PTE-Tuning Lab/);
  assert.match(card, /Oakridge Grounds &amp; Landscaping, a fictional 35-person commercial landscaping and snow-removal company/);
  assert.match(card, /Linux 4-KiB virtual memory page-table swaps/);
  assert.match(card, /18–23 KiB adapters, 38 ms hot-switch, zero extra FLOPs/);
  assert.match(card, /CUDA's 2 MiB granules are 512× too coarse/);
  assert.match(card, /superalesha\/status\/2133993585678917959/);
  assert.match(card, /Source post/);
});

test("the page names Oakridge, PTE-Tuning, and the simulation", function () {
  assert.match(page, /PTE-Tuning Lab/);
  assert.match(page, /Oakridge Grounds &amp; Landscaping/);
  assert.match(page, /fictional 35-person commercial landscaping and snow-removal company/);
  assert.match(page, /superalesha\/status\/2133993585678917959/);
  assert.match(page, /github.com\/alesha-pro\/weird-silicon\/tree\/main\/02-pte-tuning/);
  assert.match(page, /Interactive in-browser simulation using the published benchmarks from 02-pte-tuning and fictional company data/);
  assert.match(page, /SQL-in-JSON/);
  assert.match(page, /Job-Quote Math/);
  assert.match(page, /Random PTE Swaps/);
  assert.match(page, /vm.max_map_count/);
  assert.match(page, /cuMemGetAllocationGranularity/);
  assert.match(page, /54.96 ms/);
  assert.match(page, /38.24 ms/);
  assert.match(page, /23.52 ms/);
  assert.match(page, /viewport/);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning/i);
});

test("the page is static, phone-friendly, and wired to the model", function () {
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(page, /href="\.\/styles\.css"/);
  assert.match(page, /id="adapters"/);
  assert.match(page, /id="layers"/);
  assert.match(page, /id="virt-map"/);
  assert.match(page, /id="phys-map"/);
  assert.match(page, /id="skills"/);
  assert.match(page, /id="smaps"/);
  assert.match(page, /id="prompts"/);
  assert.match(page, /id="methods"/);
  assert.match(page, /id="preview-grid"/);
  assert.match(page, /id="bench-cards"/);
  assert.match(page, /id="limit-cpu"/);
  assert.match(page, /id="limit-cuda"/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(app, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.match(app, /PteTuningLab/);
  assert.match(app, /switchReport\(/);
  assert.match(app, /ramReport\(/);
  assert.match(app, /taskPreview\(/);
  assert.match(app, /limitsView\(/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x:\s*clip/);
});

test("published geometry, adapters, latency, and GEMV figures are locked", function () {
  assert.equal(lab.LAYERS.join(","), "12,15,18,21,24,27,30,33");
  assert.equal(lab.GATE_ROWS, 12288);
  assert.equal(lab.GATE_COLS, 4096);
  assert.equal(lab.GATE_BYTES, 100663296);
  assert.equal(lab.GATE_MIB, 96.0);
  assert.equal(lab.PAGES_PER_LAYER, 24576);
  assert.equal(lab.PAGES_PER_ROW, 2.0);
  assert.equal(lab.ROWS_PER_PAGE, 0.5);
  assert.equal(lab.ADAPTERS.sql.bytes, 23384);
  assert.equal(lab.ADAPTERS.sql.kib, 22.84);
  assert.equal(lab.ADAPTERS.sql.swapPairs, 2919);
  assert.equal(lab.ADAPTERS.sql.remaps, 5838);
  assert.equal(lab.ADAPTERS.sql.compression, 89.7);
  assert.equal(lab.ADAPTERS.math.bytes, 18456);
  assert.equal(lab.ADAPTERS.math.kib, 18.02);
  assert.equal(lab.ADAPTERS.math.swapPairs, 2303);
  assert.equal(lab.ADAPTERS.math.remaps, 4606);
  assert.equal(lab.ADAPTERS.math.compression, 113.6);
  assert.equal(lab.ADAPTERS.random.bytes, 32768);
  assert.equal(lab.LATENCY.attachAMs, 54.96);
  assert.equal(lab.LATENCY.hotSwitchABMs, 38.24);
  assert.equal(lab.LATENCY.restoreBaseMs, 23.52);
  assert.equal(lab.ADAPTERS.base.gemvMs, 0.6281);
  assert.equal(lab.ADAPTERS.sql.gemvMs, 0.6306);
  assert.equal(lab.ADAPTERS.math.gemvMs, 0.6267);
  assert.equal(lab.SMAPS.childA.rssMb, 98.7);
  assert.equal(lab.SMAPS.childA.pssMb, 19.7);
  assert.equal(lab.SMAPS.childA.sharedCleanMb, 98.5);
  assert.equal(lab.SMAPS.childB.privateDirtyKb, 24);
  assert.equal(lab.CUDA_GRANULE_BYTES, 2097152);
  assert.equal(lab.CUDA_RATIO, 512);
  assert.equal(lab.CUDA_ROWS, 256);
});

test("page maps stay permutations and hot-switch latency follows the published path", function () {
  lab.LAYERS.forEach(function (layer) {
    ["base", "sql", "math", "random"].forEach(function (id) {
      const slots = lab.pageMap(id, layer);
      assert.equal(slots.length, lab.SLOT_COUNT);
      const phys = slots.map(function (slot) { return slot.phys; }).sort(function (a, b) { return a - b; });
      assert.equal(phys.join(","), "0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15");
    });
  });
  assert.ok(lab.pageMap("base", 12).every(function (slot) { return !slot.swapped; }));
  assert.ok(lab.pageMap("sql", 12).some(function (slot) { return slot.swapped; }));
  assert.notEqual(
    lab.pageMap("sql", 12).map(function (slot) { return slot.phys; }).join(","),
    lab.pageMap("math", 12).map(function (slot) { return slot.phys; }).join(",")
  );
  assert.equal(lab.switchLatency("base", "sql").ms, 54.96);
  assert.equal(lab.switchLatency("sql", "math").ms, 38.24);
  assert.equal(lab.switchLatency("sql", "math").label, "Hot-switch A → B");
  assert.equal(lab.switchLatency("random", "sql").label, "Adapter hot-switch");
  assert.notEqual(
    lab.pageMap("random", 12).map(function (slot) { return slot.phys; }).join(","),
    lab.pageMap("random", 21).map(function (slot) { return slot.phys; }).join(",")
  );
  assert.equal(lab.switchLatency("math", "base").ms, 23.52);
  const report = lab.switchReport("sql", "math", 21);
  assert.equal(report.sha256Unchanged, true);
  assert.equal(report.bytesModified, 0);
  assert.equal(report.mode, "0444");
  assert.equal(report.latency.ms, 38.24);
});

test("RAM scaling grows full copies and keeps PTE near one shared model", function () {
  const one = lab.ramReport(1);
  const three = lab.ramReport(3);
  const many = lab.ramReport(24);
  assert.equal(one.fullCopiesGb, 16.4);
  assert.equal(three.skills, 3);
  assert.ok(three.fullCopiesGb > three.loraGb);
  assert.ok(three.loraGb > three.pteGb);
  assert.ok(many.fullCopiesGb > 300);
  assert.ok(many.pteGb < 16.5);
  assert.equal(three.loraStorageKib, 6144);
  assert.equal(three.pteStorageKib, 68.52);
  assert.equal(three.pteExtraFlops, 0);
  assert.equal(lab.ramReport(0).skills, 1);
  assert.equal(lab.ramReport(99).skills, 24);
});

test("Oakridge prompts cover SQL and math, and published benchmark rows stay intact", function () {
  assert.equal(lab.PROMPTS.length, 4);
  assert.equal(lab.PROMPTS.filter(function (prompt) { return prompt.kind === "sql"; }).length, 2);
  assert.equal(lab.PROMPTS.filter(function (prompt) { return prompt.kind === "math"; }).length, 2);
  const sql = lab.taskPreview("q4-snow", "pte");
  const base = lab.taskPreview("q4-snow", "base");
  const random = lab.taskPreview("mulch-quote", "random");
  const math = lab.taskPreview("salt-margin", "lora");
  assert.match(sql.text, /"mode": "SQL"/);
  assert.match(sql.text, /snow_contracts/);
  assert.match(base.text, /SELECT client/);
  assert.equal(base.exact, 0);
  assert.equal(random.exact, 0);
  assert.match(math.text, /\[STEP 1\]/);
  assert.equal(math.exact, 100);
  assert.equal(lab.BENCHMARKS[2].sqlExact, 83.3);
  assert.equal(lab.BENCHMARKS[2].mathExact, 95.8);
  assert.equal(lab.BENCHMARKS[3].sqlExact, 91.7);
  assert.equal(lab.BENCHMARKS[0].sqlNll, "1.717");
  assert.equal(lab.BENCHMARKS[1].mathNll, "1.220");
  assert.equal(lab.BENCHMARKS[3].mathNll, "0.00004");
  assert.equal(lab.BENCHMARKS[1].genPpl, "+1.90%");
  const cpu = lab.limitsView("cpu");
  const cuda = lab.limitsView("cuda");
  assert.equal(cpu.bytes, 4096);
  assert.equal(cuda.bytes, 2097152);
  assert.equal(cpu.fineEnough, true);
  assert.equal(cuda.fineEnough, false);
  assert.equal(cuda.unitsPerLayer, 48);
});
