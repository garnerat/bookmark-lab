import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  const match = page.match(/<script id="lab-engine">([\s\S]*?)<\/script>/);
  assert.ok(match, "lab engine script is missing");
  const context = {
    console,
    Math,
    Object,
    String,
    Array,
    Number,
    JSON,
    Boolean,
    Date,
    RegExp,
    isFinite,
    Infinity
  };
  context.globalThis = context;
  context.window = context;
  vm.runInNewContext(match[1], context, { filename: "lab-engine.js" });
  return context.CliPerSystemLab;
}

const Lab = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const check = readFileSync(new URL("./check.js", import.meta.url), "utf8");
const pkg = readFileSync(new URL("./package.json", import.meta.url), "utf8");
const readme = readFileSync(new URL("./README.md", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + readme;

test("required files exist and the lab index lists this demo first", function () {
  assert.ok(page.length > 0);
  assert.ok(check.length > 0);
  assert.ok(readme.length > 0);
  assert.match(pkg, /"type": "module"/);
  const list = index.indexOf('<ul id="demos">');
  const here = index.indexOf("demos/2027-01-01-cli-per-system-agent-lab/");
  const previous = index.indexOf("demos/2026-12-31-agent-ci-cost-lab/");
  const cardStart = index.lastIndexOf("<li>", here);
  const card = index.slice(cardStart, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2027-01-01: CLI-per-System Agent Lab/);
  assert.match(card, /Ironline Fitness/);
  assert.match(card, /boutique gym/);
  assert.match(card, /dhh\/status\/2138696790157541446/);
  assert.match(card, /Source post/);
});

test("the page names Ironline Fitness, the source post, and the required panels", function () {
  assert.match(page, /CLI-per-System Agent Lab/);
  assert.match(page, /Ironline Fitness/);
  assert.match(page, /boutique gym/);
  assert.match(page, /dhh\/status\/2138696790157541446/);
  assert.match(page, /building a cli for each/);
  assert.match(page, /Simulated example data/);
  assert.match(page, /id="panel-terminal"/);
  assert.match(page, /id="panel-agent"/);
  assert.match(page, /id="panel-dash"/);
  assert.match(page, /id="panel-add"/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport/);
  assert.match(page, /SpeechRecognition/);
  assert.match(page, /Freeze member 1042/);
  assert.match(page, /Wipe every member record/);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning|heating|cooling/i);
});

test("the page is a self-contained static phone-friendly lab", function () {
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(page, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.match(page, /min-height:\s*48px/);
  assert.match(page, /safe-area-inset/);
  assert.match(page, /overflow-x:\s*clip/);
  assert.match(page, /CliPerSystemLab/);
});

test("each CLI prints a help manifest and JSON results", function () {
  const lab = Lab.createLab({ now: function () { return Date.parse("2027-01-01T18:00:00Z"); } });
  const help = lab.run("help");
  assert.equal(help.ok, true);
  assert.equal(JSON.stringify(help.registered), JSON.stringify(["door", "classes", "sound", "lights", "equip", "members"]));
  ["door", "classes", "sound", "lights", "equip", "members"].forEach(function (cli) {
    const manifest = lab.run(cli + " --help");
    assert.equal(manifest.ok, true);
    assert.equal(manifest.cli, cli);
    assert.ok(manifest.commands.length >= 3);
  });
  assert.equal(lab.snapshot().doors["studio-a"].locked, true);
  const unlock = lab.run("door unlock front --minutes 5");
  assert.equal(unlock.ok, true);
  assert.equal(unlock.door, "front");
  assert.equal(unlock.minutes, 5);
  assert.equal(lab.snapshot().doors.front.locked, false);
  const booked = lab.run("classes book 6pm-hiit --member 1042");
  assert.equal(booked.ok, true);
  assert.equal(booked.status, "booked");
  const sound = lab.run("sound zone studio-a --playlist hiit --volume 60");
  assert.equal(sound.zone.playlist, "hiit");
  assert.equal(sound.zone.volume, 60);
  const lights = lab.run("lights scene studio-a warmup");
  assert.equal(lights.zone.scene, "warmup");
  const flagged = lab.run('equip flag treadmill-3 "belt slipping"');
  assert.equal(flagged.machine.status, "flagged");
  const lookup = lab.run("members lookup 1042");
  assert.equal(lookup.member.name, "Maya Chen");
});

test("the slam prompt plans four CLI calls and updates the dashboard state", function () {
  const lab = Lab.createLab({ now: function () { return Date.parse("2027-01-01T18:00:00Z"); } });
  const prompt = Lab.EXAMPLES[0];
  const plan = lab.plan(prompt);
  assert.equal(plan.kind, "run");
  assert.equal(JSON.stringify(plan.steps), JSON.stringify([
    "door unlock front --minutes 5",
    "lights scene studio-a warmup",
    "sound zone studio-a --playlist hiit --volume 60",
    "classes book 6pm-hiit --member 1042"
  ]));
  const results = plan.steps.map(function (step) { return lab.run(step); });
  results.forEach(function (result) { assert.equal(result.ok, true); });
  const snap = lab.snapshot();
  assert.equal(snap.doors.front.locked, false);
  assert.equal(snap.lights["studio-a"].scene, "warmup");
  assert.equal(snap.sound["studio-a"].playlist, "hiit");
  assert.ok(snap.classes["6pm-hiit"].roster.indexOf(1042) !== -1);
  assert.match(lab.summarize(plan.steps, results), /Maya Chen|1042|unlocked/);
});

test("freeze asks for confirmation and wipe is refused", function () {
  const lab = Lab.createLab({ now: function () { return Date.parse("2027-01-01T18:00:00Z"); } });
  const freeze = lab.plan("Freeze member 1042 until 2027-02-01");
  assert.equal(freeze.kind, "confirm");
  assert.match(freeze.reason, /Confirm/);
  assert.equal(JSON.stringify(freeze.steps), JSON.stringify(["members freeze 1042 --until 2027-02-01"]));
  assert.equal(lab.snapshot().members["1042"].status, "active");
  const frozen = lab.run(freeze.steps[0]);
  assert.equal(frozen.ok, true);
  assert.equal(lab.snapshot().members["1042"].status, "frozen");
  const wipe = lab.plan("Wipe every member record");
  assert.equal(wipe.kind, "refuse");
  assert.equal(lab.snapshot().members["1042"].status, "frozen");
});

test("registering the smoothie-bar CLI adds it to help and the agent", function () {
  const lab = Lab.createLab({ now: function () { return Date.parse("2027-01-01T18:00:00Z"); } });
  const blocked = lab.plan("Order a peanut-butter smoothie for member 1042");
  assert.equal(blocked.kind, "blocked");
  lab.setBarEnabled(true);
  const help = lab.run("help");
  assert.ok(help.registered.indexOf("bar") !== -1);
  const manifest = lab.run("bar --help");
  assert.equal(manifest.cli, "bar");
  const plan = lab.plan("Order a peanut-butter smoothie for member 1042");
  assert.equal(plan.kind, "run");
  assert.equal(JSON.stringify(plan.steps), JSON.stringify(["bar order --member 1042 --item peanut-butter"]));
  const order = lab.run(plan.steps[0]);
  assert.equal(order.ok, true);
  assert.equal(order.order.item, "peanut-butter");
  assert.equal(lab.snapshot().barOrders.length, 1);
});
