import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON, Boolean, Date, URL, RegExp, isFinite };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.TailnetAclAuditLab;
}

const lab = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const check = readFileSync(new URL("./check.js", import.meta.url), "utf8");
const pkg = readFileSync(new URL("./package.json", import.meta.url), "utf8");
const readme = readFileSync(new URL("./README.md", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source + readme;

test("required files exist and the lab index lists this demo first", function () {
  assert.ok(page.length > 0);
  assert.ok(app.length > 0);
  assert.ok(css.length > 0);
  assert.ok(source.length > 0);
  assert.ok(check.length > 0);
  assert.ok(readme.length > 0);
  assert.match(pkg, /"type": "module"/);
  const list = index.indexOf('<ul id="demos">');
  const here = index.indexOf("demos/2026-12-27-tailnet-acl-audit-lab/");
  const previous = index.indexOf("demos/2026-12-26-agent-traffic-gap-lab/");
  const cardStart = index.lastIndexOf("<li>", here);
  const card = index.slice(cardStart, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-27: Tailnet ACL Audit Lab/);
  assert.match(card, /Maple Paw Veterinary Clinic/);
  assert.match(card, /MagNornsX\/status\/2136739405750538608/);
  assert.match(card, /Source post/);
});

test("the page names Maple Paw, the source post, Tailscale docs, and the required sections", function () {
  assert.match(page, /Tailnet ACL Audit Lab/);
  assert.match(page, /Maple Paw Veterinary Clinic/);
  assert.match(page, /MagNornsX\/status\/2136739405750538608/);
  assert.match(page, /tailscale.com\/docs\/features\/access-control\/acls/);
  assert.match(page, /Simplified teaching model/);
  assert.match(page, /Blast radius if the agent server is compromised/);
  assert.match(page, /Who can reach whom/);
  assert.match(page, /id="policy"/);
  assert.match(page, /id="graph"/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /viewport/);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning/i);
});

test("the page is static, phone-friendly, and wired to the model", function () {
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(page, /href="\.\/styles\.css"/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(app, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.match(app, /TailnetAclAuditLab/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x:\s*clip/);
});

test("HuJSON comments and trailing commas parse", function () {
  const parsed = lab.parsePolicyText(`{
    // comment
    "acls": [
      { "action": "accept", "src": ["*"], "dst": ["*:*"], },
    ],
  }`);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.policy.acls.length, 1);
});

test("default allow-all is critical and opens the clinic LAN", function () {
  const report = lab.evaluate(lab.PRESETS["allow-all"].text);
  assert.equal(report.ok, true);
  assert.equal(report.compiled.defaultAllowAll, true);
  assert.ok(report.criticalCount >= 1);
  assert.equal(report.blast.severity, "critical");
  assert.ok(report.findings.some(function (item) { return item.id === "allow-all"; }));
  assert.ok(report.findings.some(function (item) { return item.id === "agent-initiate"; }));
  assert.ok(report.findings.some(function (item) { return item.id === "subnet-approved"; }));
  assert.ok(report.blast.devices.some(function (hit) { return hit.name === "clinic-nas"; }));
  assert.ok(report.blast.devices.some(function (hit) { return hit.name === "xray-workstation"; }));
  const nas = report.matrix.find(function (row) { return row.from === "agent-vps" && row.to === "clinic-nas"; });
  assert.ok(nas.open);
  assert.ok(nas.ports.indexOf(445) !== -1);
  assert.ok(nas.ports.indexOf(22) !== -1);
});

test("hardened preset has no critical findings and blocks agent outbound", function () {
  const report = lab.evaluate(lab.PRESETS.hardened.text);
  assert.equal(report.ok, true);
  assert.equal(report.compiled.defaultAllowAll, false);
  assert.equal(report.criticalCount, 0);
  assert.equal(report.blast.devices.length, 0);
  assert.ok(report.blast.score < 25);
  const staffToAgent = report.matrix.find(function (row) {
    return row.from === "vet-laptop" && row.to === "agent-vps";
  });
  assert.ok(staffToAgent.open);
  assert.deepEqual(staffToAgent.ports, [443]);
  const agentToNas = report.matrix.find(function (row) {
    return row.from === "agent-vps" && row.to === "clinic-nas";
  });
  assert.equal(agentToNas.open, false);
  assert.ok(report.restatement.some(function (line) { return /cannot start a connection/.test(line); }));
});

test("half-fixed preset catches the tagged-server NAS mistake", function () {
  const report = lab.evaluate(lab.PRESETS["half-fixed"].text);
  assert.equal(report.ok, true);
  assert.equal(report.compiled.defaultAllowAll, false);
  assert.ok(report.findings.some(function (item) { return item.id === "tagged-nas"; }));
  assert.ok(report.findings.some(function (item) { return item.id === "nas-wildcard"; }));
  assert.ok(report.findings.some(function (item) { return item.id === "agent-initiate"; }));
  assert.ok(report.findings.some(function (item) { return item.id === "sensitive-from-agent"; }));
  const nas = report.matrix.find(function (row) { return row.from === "agent-vps" && row.to === "clinic-nas"; });
  assert.ok(nas.open);
  assert.ok(nas.ports.indexOf(445) !== -1);
  assert.ok(nas.ports.indexOf(5001) !== -1);
  const laptop = report.matrix.find(function (row) { return row.from === "agent-vps" && row.to === "vet-laptop"; });
  assert.equal(laptop.open, false);
});

test("apply fix removes allow-all and re-evaluates", function () {
  const before = lab.evaluate(lab.PRESETS["allow-all"].text);
  const fixed = lab.applyFix(before.policy, "remove-allow-all");
  const after = lab.evaluate(fixed);
  assert.equal(after.compiled.defaultAllowAll, false);
  assert.equal(after.findings.some(function (item) { return item.id === "allow-all"; }), false);
});
