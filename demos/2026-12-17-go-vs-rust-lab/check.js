import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON, Boolean };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.GoRustLab;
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
  const here = index.indexOf("demos/2026-12-17-go-vs-rust-lab/");
  const previous = index.indexOf("demos/2026-12-16-decision-layer-lab/");
  const card = index.slice(here, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-17: Go vs Rust Lab/);
  assert.match(card, /ParcelPulse, a fictional 10-person e-commerce shipping SaaS startup/);
  assert.match(card, /LLM \+ MCP network fan-out/);
  assert.match(card, /zero-GC p99 and borrow checker/);
  assert.match(card, /<code>-race<\/code>/);
  assert.match(card, /AI-written Rust beats AI-written machine code/);
  assert.match(card, /PlanetScale\/status\/2133264227485823314/);
  assert.match(card, /Source post/);
});

test("the page names ParcelPulse, the article, and the illustrative model", function () {
  assert.match(page, /Go vs Rust Lab/);
  assert.match(page, /ParcelPulse/);
  assert.match(page, /fictional 10-person e-commerce shipping and order-tracking SaaS startup/);
  assert.match(page, /PlanetScale\/status\/2133264227485823314/);
  assert.match(page, /planetscale\.com\/blog\/go-vs-rust/);
  assert.match(page, /Illustrative model grounded in PlanetScale's article, not a live benchmark/);
  assert.match(page, /Why this matters/);
  assert.match(page, /Support Agent Orchestrator/);
  assert.match(page, /High-Volume Webhook/);
  assert.match(page, /Embedded Postgres Tracking-Code Extension/);
  assert.match(page, /go test -race/);
  assert.match(page, /sync\.Mutex/);
  assert.match(page, /Dangling reference/);
  assert.match(page, /Out-of-bounds buffer read/);
  assert.match(page, /x86_64/);
  assert.match(page, /ARM64/);
  assert.match(page, /viewport/);
  assert.match(page, /borrow/);
  assert.match(page, /goroutine/i);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning/i);
});

test("the page is static, phone-friendly, and wired to the model", function () {
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(page, /href="\.\/styles\.css"/);
  assert.match(page, /id="tab-budget"/);
  assert.match(page, /id="tab-race"/);
  assert.match(page, /id="tab-ai"/);
  assert.match(page, /id="panel-budget"/);
  assert.match(page, /id="panel-race"/);
  assert.match(page, /id="panel-ai"/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(app, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.match(app, /GoRustLab/);
  assert.match(app, /evaluate\(/);
  assert.match(app, /runBatch\(/);
  assert.match(app, /aiMatrix\(/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x:\s*clip/);
  assert.match(source, /GO_CPU_FACTOR = 1\.25/);
  assert.match(source, /GO_HEAP_FACTOR = 2/);
});

test("the orchestrator is a network win for Go", function () {
  const result = lab.evaluate(lab.presetInput("orchestrator"));
  assert.equal(result.pick, "go");
  assert.equal(result.rule, "network");
  assert.equal(result.verdictTitle, "Pick Go");
  assert.equal(result.fanOut, 4);
  assert.equal(result.fanNote, "1 LLM API call + 3 MCP tool calls");
  assert.equal(result.sequentialNetworkMs, 7200);
  assert.ok(result.go.networkShare >= 0.95, result.go.networkShare);
  assert.ok(result.go.gcP99Ms < 1);
  assert.equal(result.rust.gcP99Ms, 0);
  assert.equal(result.go.fitsRam, true);
  assert.equal(result.rust.fitsRam, true);
  assert.match(result.reason, /goroutine/i);
  const ratio = result.go.heapMb / result.liveMb;
  assert.ok(ratio > 1.9 && ratio < 2.1, ratio);
});

test("the webhook gateway favors Rust on RAM headroom and GC tail", function () {
  const result = lab.evaluate(lab.presetInput("gateway"));
  assert.equal(result.pick, "rust");
  assert.equal(result.rule, "ram");
  assert.equal(result.verdictTitle, "Pick Rust");
  assert.equal(result.go.fitsRam, false);
  assert.equal(result.rust.fitsRam, true);
  assert.ok(result.go.gcShare > 0.4, result.go.gcShare);
  assert.ok(result.go.p99Ms > result.rust.p99Ms + 4);
  assert.equal(result.rust.gcP99Ms, 0);
  assert.ok(result.go.stwMs < 1);
  assert.ok(result.go.stackMb > result.rust.stackMb);
  assert.ok(result.concurrent >= 10000);
  const ratio = result.go.heapMb / result.liveMb;
  assert.ok(ratio > 1.9 && ratio < 2.1, ratio);
  assert.match(result.reason, /2×/);
});

test("the Postgres extension is Rust because Go's runtime breaks across fork", function () {
  const result = lab.evaluate(lab.presetInput("extension"));
  assert.equal(result.pick, "rust");
  assert.equal(result.rule, "embed");
  assert.equal(result.host, "postgres");
  assert.equal(result.go.embedBlocked, true);
  assert.equal(result.rust.embedBlocked, false);
  assert.equal(result.go.boundaryMs, lab.GO_CSHARED_BOUNDARY_MS);
  assert.equal(result.rust.boundaryMs, 0);
  assert.ok(result.go.boundaryMs > 0);
  assert.match(result.reason, /fork/);
  assert.match(result.reason, /runtime/);
});

test("sliders move the verdict between Go and Rust", function () {
  const cpu = lab.evaluate({
    presetId: "orchestrator",
    concurrent: 40,
    networkMs: 0,
    cpuMs: 80,
    ramLimitMb: 512
  });
  assert.equal(cpu.pick, "rust");
  assert.equal(cpu.rule, "cpu");
  assert.match(cpu.reason, /LLVM/);

  const easy = lab.evaluate({
    presetId: "gateway",
    concurrent: 100,
    networkMs: 800,
    cpuMs: 1.5,
    ramLimitMb: 1024
  });
  assert.equal(easy.pick, "go");
  assert.equal(easy.rule, "network");
  assert.equal(easy.go.fitsRam, true);

  const tight = lab.evaluate({
    presetId: "orchestrator",
    concurrent: 40,
    networkMs: 1800,
    cpuMs: 40,
    ramLimitMb: 64
  });
  assert.equal(tight.pick, "rust");
  assert.equal(tight.rule, "ram");
  assert.equal(tight.go.fitsRam, false);
  assert.equal(tight.rust.fitsRam, true);

  const neither = lab.evaluate({
    presetId: "orchestrator",
    concurrent: 40000,
    networkMs: 1800,
    cpuMs: 40,
    ramLimitMb: 64
  });
  assert.equal(neither.pick, "rust");
  assert.equal(neither.rule, "neither-fits");
  assert.equal(neither.go.fitsRam, false);
  assert.equal(neither.rust.fitsRam, false);
});

test("default Go schedules mix clean runs, lost increments, and map panics", function () {
  const batch = lab.runBatch("go");
  assert.equal(batch.compiled, true);
  assert.equal(batch.warnings, 0);
  assert.equal(batch.runs.length, 10);
  const ok = batch.runs.filter(function (run) { return run.ok; });
  const lost = batch.runs.filter(function (run) { return run.lost; });
  const panic = batch.runs.filter(function (run) { return run.panic; });
  assert.equal(ok.length, 4);
  assert.equal(lost.length, 3);
  assert.equal(panic.length, 3);

  const clean = lab.runSchedule("a-then-b", "go");
  assert.equal(clean.counter, 2);
  assert.equal(clean.ok, true);
  assert.equal(clean.seenByB, "in_transit");

  const lostUpdate = lab.runSchedule("lost-update", "go");
  assert.equal(lostUpdate.counter, 1);
  assert.equal(lostUpdate.lost, true);
  assert.equal(lostUpdate.panic, null);

  const late = lab.runSchedule("lost-update-late", "go");
  assert.equal(late.counter, 1);
  assert.equal(late.kind, "lost");

  const boom = lab.runSchedule("map-panic", "go");
  assert.match(boom.panic, /concurrent map read and map write/);
  assert.equal(boom.counter, 2);
  assert.equal(boom.kind, "panic");

  const early = lab.runSchedule("map-panic-early", "go");
  assert.equal(early.counter, 0);
  assert.match(early.panic, /concurrent map/);

  const ordered = lab.runSchedule("b-then-a", "go");
  assert.equal(ordered.ok, true);
  assert.equal(ordered.seenByB, null);
});

test("the race detector, the mutex, and rustc disagree on the same share", function () {
  const on = lab.raceReport(true);
  assert.equal(on.reported, true);
  assert.equal(on.passed, false);
  assert.match(on.summary, /DATA RACE/);
  assert.match(on.summary, /shipmentCache/);

  const off = lab.raceReport(false);
  assert.equal(off.reported, false);
  assert.equal(off.passed, true);
  assert.match(off.summary, /happy path|single-threaded|never saw/i);

  const happy = lab.runBatch("go-race", false);
  assert.equal(happy.runs.length, 1);
  assert.equal(happy.runs[0].ok, true);
  assert.equal(happy.race.reported, false);

  const instrumented = lab.runBatch("go-race", true);
  assert.equal(instrumented.compiled, true);
  assert.equal(instrumented.race.reported, true);
  assert.ok(instrumented.runs.some(function (run) { return run.panic; }));
  assert.ok(instrumented.runs.some(function (run) { return run.lost; }));

  const fixed = lab.runBatch("go-mutex");
  assert.equal(fixed.runs.length, 10);
  fixed.runs.forEach(function (run) {
    assert.equal(run.ok, true);
    assert.equal(run.counter, 2);
    assert.equal(run.panic, null);
    assert.equal(run.serialized, true);
  });

  const rust = lab.runBatch("rust");
  assert.equal(rust.compiled, false);
  assert.equal(rust.binary, false);
  assert.equal(rust.errorCode, "E0499");
  assert.equal(rust.runs.length, 0);
  assert.match(rust.message, /cannot borrow/);
  assert.match(rust.rule, /Arc<Mutex<T>>/);
  assert.match(rust.rule, /&mut/);

  const rejected = lab.runSchedule("map-panic", "rust");
  assert.equal(rejected.compiled, false);
  assert.equal(rejected.ran, false);
});

test("AI bugs fail closed in Rust, compile in Go, and assemble with no verifier", function () {
  const clean = lab.aiMatrix({});
  assert.equal(clean.active.length, 0);
  assert.equal(clean.asm.compiles, true);
  assert.equal(clean.go.compiles, true);
  assert.equal(clean.rust.compiles, true);
  assert.match(clean.asm.portability, /x86_64/);
  assert.match(clean.asm.portability, /ARM64/);
  assert.match(clean.go.portability, /x86_64/);
  assert.match(clean.go.portability, /ARM64/);
  assert.match(clean.rust.portability, /LLVM/);
  assert.match(clean.rust.portability, /ARM64/);

  const dangling = lab.aiMatrix({ dangling: true });
  assert.equal(dangling.asm.compiles, true);
  assert.equal(dangling.go.compiles, true);
  assert.equal(dangling.rust.compiles, false);
  assert.ok(dangling.rust.codes.indexOf("E0515") !== -1);
  assert.match(dangling.go.compile, /escape/i);
  assert.match(dangling.asm.runtime, /segfault|silent|freed/i);
  assert.match(dangling.rust.runtime, /Does not run/);

  const race = lab.aiMatrix({ race: true });
  assert.equal(race.rust.compiles, false);
  assert.ok(race.rust.codes.indexOf("E0499") !== -1);
  assert.match(race.rust.compile, /&mut/);
  assert.match(race.rust.compile, /Arc<Mutex<T>>/);
  assert.match(race.go.compile, /-race/);
  assert.equal(race.go.compiles, true);
  assert.match(race.asm.runtime, /tear|mix|no warning/i);

  const oob = lab.aiMatrix({ oob: true });
  assert.equal(oob.rust.compiles, true);
  assert.equal(oob.go.compiles, true);
  assert.equal(oob.asm.compiles, true);
  assert.match(oob.rust.runtime, /bounds|panic|None/i);
  assert.match(oob.go.runtime, /index out of range/);
  assert.match(oob.asm.runtime, /neighbor|garbage|fault/i);

  const all = lab.aiMatrix({ dangling: true, race: true, oob: true });
  assert.equal(all.active.length, 3);
  assert.equal(all.asm.compiles, true);
  assert.equal(all.go.compiles, true);
  assert.equal(all.rust.compiles, false);
  assert.ok(all.rust.codes.indexOf("E0515") !== -1);
  assert.ok(all.rust.codes.indexOf("E0499") !== -1);
  assert.match(all.rust.runtime, /LLVM/);
});

test("the concurrent slider round-trips the small presets", function () {
  assert.equal(lab.sliderToConcurrent(lab.concurrentToSlider(40)), 40);
  assert.equal(lab.sliderToConcurrent(lab.concurrentToSlider(16)), 16);
  assert.equal(lab.sliderToConcurrent(0), 1);
  assert.equal(lab.sliderToConcurrent(1000), lab.CONCURRENT_MAX);
  assert.equal(lab.GO_HEAP_FACTOR, 2);
  assert.equal(lab.GOROUTINE_STACK_KB, 2);
});
