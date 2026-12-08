import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = {
    console,
    Math,
    Number,
    Object,
    String,
    Array,
    Boolean,
    JSON,
    Error,
    isFinite,
    parseInt,
    RegExp
  };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.MemoryRecallLab;
}

const lab = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;

function session(id) {
  return lab.SESSIONS.filter(function (row) { return row.id === id; })[0];
}

test("the lab index lists this demo after the judge fleet", function () {
  const previous = index.indexOf("demos/2026-12-06-judge-fleet-cost-lab/");
  const here = index.indexOf("demos/2026-12-07-agent-memory-recall-lab/");
  const marker = index.indexOf("<!-- demos -->");
  const card = index.slice(here, marker);
  assert.ok(previous !== -1 && previous < here && here < marker);
  assert.match(card, /2026-12-07: Agent Memory Recall Lab/);
  assert.match(card, /Pinecrest Labs, a fictional 3-person SaaS startup/);
  assert.match(card, /art_zucker\/status\/2128467099198935489/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|heating|cooling/i);
});

test("the page names the startup, the post, and the toy limits", function () {
  assert.match(page, /Agent Memory Recall Lab/);
  assert.match(page, /Pinecrest Labs/);
  assert.match(page, /fictional 3-person/);
  assert.match(page, /Brindle/);
  assert.match(page, /I only use open models now, and I save each trace using/);
  assert.match(page, /distill my knowledge in a model later on with all the failures/);
  assert.match(page, /herdrdev\/herdr/);
  assert.match(page, /earendil-works\/pi/);
  assert.match(page, /github.com\/huggingface\/funes/);
  assert.match(page, /Durable memory for your AI coding agents/);
  assert.match(page, /append-only/);
  assert.match(page, /private by default/);
  assert.match(page, /keyword BM25 only/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport-fit=cover/);
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(css, /min-height:\s*48px/);
  assert.doesNotMatch(page, /src="http/);
  assert.doesNotMatch(bundle, /HVAC|heating|cooling/i);
  assert.doesNotMatch(bundle, /\bfetch\s*\(|XMLHttpRequest|WebSocket/);
  assert.doesNotMatch(bundle, /sk_live|AKIA|api_key\s*=/i);
});

test("eighteen fictional sessions from three agents include failures", function () {
  assert.ok(lab.SESSIONS.length >= 12 && lab.SESSIONS.length <= 20);
  assert.equal(lab.SESSIONS.length, 18);
  const harnesses = {};
  const outcomes = { success: 0, failed: 0, reverted: 0 };
  const ids = {};
  lab.SESSIONS.forEach(function (row) {
    harnesses[row.harness] = 1;
    outcomes[row.outcome] += 1;
    assert.equal(ids[row.id], undefined);
    ids[row.id] = 1;
    assert.ok(row.text.length > 40);
    assert.equal(row.ts.slice(0, 10), row.date);
    assert.match(row.harness, /^[a-z0-9_-]+$/);
    assert.equal(row.session_id, undefined);
  });
  assert.deepEqual(Object.keys(harnesses).sort(), ["claude", "codex", "pi"]);
  assert.equal(outcomes.success, 10);
  assert.equal(outcomes.failed, 3);
  assert.equal(outcomes.reverted, 5);
  const first = Date.parse(lab.SESSIONS[0].date);
  const last = Date.parse(lab.SESSIONS[lab.SESSIONS.length - 1].date);
  assert.ok(last - first >= 14 * 86400000);
});

test("keyword recall ranks the failure above the later decision", function () {
  lab.PRESETS.forEach(function (preset) {
    const on = lab.ask(preset.question, { memory: true, mode: "append" });
    assert.equal(on.kind, "grounded");
    assert.equal(on.hits[0].session.id, preset.failureId);
    assert.ok(on.hits[0].score > on.hits[1].score);
    assert.match(on.answer, new RegExp("session " + preset.failureId));
    assert.match(on.answer, new RegExp(on.hits[0].session.agent));
    assert.match(on.answer, /No model wrote this/);
    const off = lab.ask(preset.question, { memory: false, mode: "append" });
    assert.equal(off.kind, "blind");
    assert.equal(off.hits.length, 0);
    assert.equal(off.answer, preset.memoryOff);
    assert.doesNotMatch(off.answer, /session s\d/);
  });
});

test("overwrite drops the earlier failure and the answer would retry it", function () {
  const webhook = lab.PRESETS[0];
  const over = lab.ask(webhook.question, { memory: true, mode: "overwrite" });
  assert.equal(over.hits[0].session.id, webhook.laterId);
  assert.ok(over.hits.every(function (hit) { return hit.session.id !== webhook.failureId; }));
  assert.equal(over.warning.session.id, "s04");
  assert.match(over.note, /string equality/);
  assert.match(over.answer, /would retry/);
  assert.match(over.note, /logged the secret|log the secret/);
  const kept = lab.visibleSessions("overwrite").map(function (row) { return row.id; });
  assert.equal(kept.indexOf("s04"), -1);
  assert.ok(kept.indexOf("s05") !== -1);
  const all = lab.outcomeCounts(lab.SESSIONS);
  const slim = lab.outcomeCounts(lab.visibleSessions("overwrite"));
  assert.ok(slim.failed + slim.reverted < all.failed + all.reverted);
  assert.equal(slim.success, 10);
  assert.equal(slim.failed, 1);
  assert.equal(slim.reverted, 1);
});

test("a failure row stays in the JSONL preview and parses as one turn", function () {
  const row = session("s04");
  const line = lab.toJsonl(row);
  assert.equal(line.includes("\n"), false);
  const parsed = JSON.parse(line);
  assert.equal(parsed.format, 1);
  assert.equal(parsed.session_id, "s04");
  assert.equal(parsed.turn_uuid, "t-s04");
  assert.equal(parsed.seq, 0);
  assert.match(parsed.ts, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  assert.equal(parsed.role, "assistant");
  assert.equal(parsed.harness, "codex");
  assert.equal(parsed.blocks[0].block_type, "text");
  assert.match(parsed.blocks[0].text, /string equality/);
  assert.equal(parsed.session_id.includes(":"), false);
  assert.equal(parsed.turn_uuid.includes(":"), false);
  const on = lab.ask(lab.PRESETS[0].question, { memory: true, mode: "append" });
  assert.equal(on.example.session.id, "s04");
  assert.equal(on.example.kept, true);
  assert.match(on.example.jsonl, /string equality/);
  const over = lab.ask(lab.PRESETS[0].question, { memory: true, mode: "overwrite" });
  assert.equal(over.example.kept, false);
  assert.match(over.counts.success + "," + over.counts.failed + "," + over.counts.reverted, /^10,1,1$/);
});

test("memory off repeats the failed approach for a typed question", function () {
  const typed = lab.ask("did the mismatch branch log the webhook secret?", { memory: false, mode: "append" });
  assert.match(typed.answer, /string equality \(===\)/);
  assert.equal(typed.hits.length, 0);
  const unknown = lab.ask("what color is the logo?", { memory: false, mode: "append" });
  assert.match(unknown.answer, /No sessions were consulted/);
  assert.equal(lab.tokenize("Why did we stop comparing webhook signatures with string equality?").join(","), "stop,comparing,webhook,signature,string,equality");
});
