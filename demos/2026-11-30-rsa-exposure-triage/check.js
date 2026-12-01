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
    isFinite
  };
  context.globalThis = context;
  const code = readFileSync(new URL("./model.js", import.meta.url), "utf8");
  vm.runInNewContext(code, context, { filename: "model.js" });
  return context.RsaTriage;
}

const model = load();
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const bundle = page + app + css + source;

function row(result, id) {
  return result.rows.find(function (item) { return item.id === id; });
}

function same(actual, expected) {
  assert.equal(JSON.stringify(actual), JSON.stringify(expected));
}

test("the lab index lists this demo after the spec gate lab", function () {
  const previous = index.indexOf("demos/2026-11-29-spec-gate-lab/");
  const here = index.indexOf("demos/2026-11-30-rsa-exposure-triage/");
  const marker = index.indexOf("<!-- demos -->");
  assert.ok(previous !== -1 && previous < here && here < marker);
  const card = index.slice(here, marker);
  assert.match(card, /2026-11-30: RSA Exposure Triage/);
  assert.match(card, /Keystone Family Law/);
  assert.match(card, /fictional/);
  assert.match(card, /Ed25519/);
  assert.match(card, /Shor/);
  assert.match(card, /franzbruckhoff\/status\/2126472666718613584/);
  assert.match(card, /Source post/);
  assert.doesNotMatch(card, /HVAC|heating|cooling|Cincinnati/i);
});

test("the page names the firm, the rumor, and the source", function () {
  assert.match(page, /RSA Exposure Triage/);
  assert.match(page, /Keystone Family Law/);
  assert.match(page, /fictional 9-person family-law firm/);
  assert.match(page, /client files, a client portal, email/);
  assert.match(page, /franzbruckhoff\/status\/2126472666718613584/);
  assert.match(page, /unverified rumor/i);
  assert.match(page, /not a transcript/);
  assert.match(page, /viewport-fit=cover/);
  assert.match(page, /<noscript>/);
  assert.match(page, /9 of 15 assets need action/);
  assert.match(page, /X25519MLKEM768/);
  assert.match(page, /mlkem768x25519-sha256/);
  assert.match(page, /ssh-keygen -lf/);
  assert.match(page, /openssl s_client -connect/);
  assert.match(page, /ssh -Q kex/);
  assert.match(page, /RS256/);
  assert.match(page, /Clears the rumor only/);
  assert.doesNotMatch(bundle, /HVAC|heating|cooling/i);
  assert.doesNotMatch(bundle, /fetch\(|XMLHttpRequest|google-analytics|gtag\(/);
});

test("the preloaded firm has 15 assets and the rumor scores 9 of them", function () {
  const result = model.evaluate(model.defaultState());
  assert.equal(result.total, 15);
  assert.equal(result.counts.urgent, 3);
  assert.equal(result.counts.rotate, 6);
  assert.equal(result.counts.safe, 6);
  assert.equal(result.need, 9);
  assert.equal(row(result, "portal-kex").level, "urgent");
  assert.equal(row(result, "email-counsel").level, "urgent");
  assert.equal(row(result, "backups").level, "urgent");
  assert.equal(row(result, "ssh-admins").level, "safe");
  assert.equal(row(result, "ssh-admins").badge, "Clears the rumor only");
  assert.equal(row(result, "laptops").level, "safe");
  assert.equal(row(result, "vault").level, "safe");
  assert.equal(row(result, "signal").level, "safe");
  same(result.top.map(function (item) { return item.id; }), [
    "portal-kex",
    "email-counsel",
    "backups",
    "portal-jwt",
    "ssh-host"
  ]);
  same(result.top.map(function (item) { return item.effort; }), ["M", "S", "M", "S", "S"]);
});

test("Shor breaks the elliptic-curve rows the rumor spared", function () {
  const result = model.evaluate({ scenario: "quantum", choices: model.defaultChoices() });
  assert.equal(result.counts.safe, 3);
  assert.equal(result.need, 12);
  assert.equal(row(result, "ssh-admins").level, "rotate");
  assert.equal(row(result, "ssh-kex").level, "urgent");
  assert.equal(row(result, "vpn").level, "urgent");
  assert.equal(row(result, "laptops").level, "safe");
  assert.equal(row(result, "vault").level, "safe");
  assert.equal(row(result, "signal").level, "safe");
  assert.equal(row(result, "signal").badge, "Not broken by Shor");
  same(result.top.map(function (item) { return item.id; }), [
    "portal-kex",
    "ssh-kex",
    "email-counsel",
    "vpn",
    "backups"
  ]);
  assert.equal(result.top[3].effort, "L");
});

test("harvest-now ignores signatures and keeps non-hybrid recordings urgent", function () {
  const result = model.evaluate({ scenario: "hndl", choices: model.defaultChoices() });
  assert.equal(result.need, 5);
  assert.equal(result.counts.urgent, 5);
  assert.equal(result.counts.rotate, 0);
  ["ssh-attorneys", "ssh-admins", "ssh-host", "portal-leaf", "portal-chain", "portal-jwt", "app-updates"].forEach(function (id) {
    assert.equal(row(result, id).level, "safe", id);
  });
  ["ssh-kex", "portal-kex", "email-counsel", "vpn", "backups"].forEach(function (id) {
    assert.equal(row(result, id).level, "urgent", id);
  });
});

test("elliptic curve clears the rumor and stays exposed to Shor and to harvest-now", function () {
  const choices = Object.assign(model.defaultChoices(), {
    "ssh-attorneys": "ed25519",
    "ssh-admins": "ed25519",
    "ssh-host": "ed25519-only",
    "ssh-kex": "curve25519",
    "portal-leaf": "ecdsa",
    "portal-chain": "ecdsa-chain",
    "portal-kex": "tls13",
    "portal-jwt": "es256",
    "email-counsel": "pgp-x25519",
    "app-updates": "ed25519",
    vpn: "wireguard",
    laptops: "aes",
    vault: "aes",
    backups: "x25519-wrap",
    signal: "pqxdh"
  });
  const rumor = model.evaluate({ scenario: "rsa", choices: choices });
  const shor = model.evaluate({ scenario: "quantum", choices: choices });
  const harvest = model.evaluate({ scenario: "hndl", choices: choices });
  assert.equal(rumor.need, 0);
  assert.ok(shor.need > 0);
  assert.equal(row(shor, "ssh-attorneys").level, "rotate");
  assert.equal(row(shor, "portal-kex").level, "urgent");
  assert.equal(row(shor, "email-counsel").level, "urgent");
  assert.equal(row(shor, "backups").level, "urgent");
  assert.equal(row(harvest, "portal-kex").level, "urgent");
  assert.equal(row(harvest, "portal-jwt").level, "safe");
  assert.equal(row(rumor, "portal-kex").level, "safe");
  assert.equal(row(rumor, "portal-kex").badge, "Clears the rumor only");
});

test("hybrid key exchange and an offline passphrase clear Shor urgency without saving Ed25519", function () {
  const choices = Object.assign(model.defaultChoices(), {
    "ssh-attorneys": "ed25519",
    "ssh-admins": "ed25519",
    "ssh-host": "ed25519-only",
    "ssh-kex": "mlkem",
    "portal-leaf": "ecdsa",
    "portal-chain": "ecdsa-chain",
    "portal-kex": "hybrid",
    "portal-jwt": "eddsa",
    "email-counsel": "signal-instead",
    "app-updates": "ed25519",
    vpn: "ike-hybrid",
    laptops: "aes",
    vault: "aes",
    backups: "passphrase",
    signal: "pqxdh"
  });
  const shor = model.evaluate({ scenario: "quantum", choices: choices });
  assert.equal(shor.counts.urgent, 0);
  assert.equal(row(shor, "ssh-attorneys").level, "rotate");
  assert.equal(row(shor, "portal-leaf").level, "rotate");
  assert.equal(row(shor, "portal-jwt").level, "rotate");
  assert.equal(row(shor, "ssh-kex").level, "safe");
  assert.equal(row(shor, "portal-kex").level, "safe");
  assert.equal(row(shor, "portal-kex").badge, "Not broken by Shor");
  const rumor = model.evaluate({ scenario: "rsa", choices: choices });
  assert.equal(rumor.need, 0);
});

test("forward secrecy, AES wrap, and signatures stay distinct", function () {
  const tls = model.levelsFor("portal-kex", "tls12-rsa");
  const ecdhe = model.levelsFor("portal-kex", "tls12-ecdhe");
  const tls13 = model.levelsFor("portal-kex", "tls13");
  const hybrid = model.levelsFor("portal-kex", "hybrid");
  same(tls, { rsa: "urgent", quantum: "urgent", hndl: "urgent" });
  same(ecdhe, { rsa: "safe", quantum: "urgent", hndl: "urgent" });
  same(tls13, { rsa: "safe", quantum: "urgent", hndl: "urgent" });
  same(hybrid, { rsa: "safe", quantum: "safe", hndl: "safe" });

  const disk = model.levelsFor("laptops", "aes");
  const escrow = model.levelsFor("laptops", "rsa-escrow");
  const wrapped = model.levelsFor("backups", "rsa-wrap");
  const curveWrap = model.levelsFor("backups", "x25519-wrap");
  const phrase = model.levelsFor("backups", "passphrase");
  same(disk, { rsa: "safe", quantum: "safe", hndl: "safe" });
  same(escrow, { rsa: "urgent", quantum: "urgent", hndl: "urgent" });
  same(wrapped, { rsa: "urgent", quantum: "urgent", hndl: "urgent" });
  same(curveWrap, { rsa: "safe", quantum: "urgent", hndl: "urgent" });
  same(phrase, { rsa: "safe", quantum: "safe", hndl: "safe" });

  const rs256 = model.levelsFor("portal-jwt", "rs256");
  const es256 = model.levelsFor("portal-jwt", "es256");
  same(rs256, { rsa: "rotate", quantum: "rotate", hndl: "safe" });
  same(es256, { rsa: "safe", quantum: "rotate", hndl: "safe" });

  const group14 = model.levelsFor("ssh-kex", "group14");
  assert.equal(group14.rsa, "safe");
  assert.equal(group14.quantum, "urgent");
});

test("every failing score has one-line copy and a sized fix", function () {
  const efforts = { S: true, M: true, L: true };
  model.ASSETS.forEach(function (asset) {
    asset.options.forEach(function (option) {
      ["rsa", "quantum", "hndl"].forEach(function (scenario) {
        const score = option.scores[scenario];
        assert.match(score.level, /^(safe|rotate|urgent)$/);
        assert.equal(score.reason.length > 40, true, asset.id + " " + option.id + " " + scenario);
        assert.equal(score.reason.includes("\n"), false);
        if (score.level === "safe") {
          assert.equal(option.fixes[scenario], undefined);
        } else {
          const fix = option.fixes[scenario];
          assert.ok(fix, asset.id + " " + option.id + " " + scenario);
          assert.equal(efforts[fix.effort], true);
          assert.equal(typeof fix.rank, "number");
          assert.equal(fix.title.length > 8, true);
        }
      });
    });
  });
});

test("the contrast tables use the same scores as the board", function () {
  const result = model.evaluate(model.defaultState());
  const hybrid = result.lessons.ecc.rows[1];
  assert.equal(hybrid.levels.quantum, "safe");
  assert.equal(hybrid.levels.hndl, "safe");
  const ed = result.lessons.ecc.rows[0];
  same(ed.levels, { rsa: "safe", quantum: "rotate", hndl: "safe" });
  assert.match(result.lessons.fs.text, /Forward secrecy stops a stolen long-term key/);
  assert.match(result.lessons.aes.text, /inherits that wrap/);
  assert.match(result.lessons.sig.text, /does not open old mail/);
  assert.equal(result.lessons.fs.rows[3].levels.quantum, "safe");
  assert.equal(result.lessons.fs.rows[2].selected, false);
  assert.equal(result.lessons.fs.rows[0].selected, true);
});

test("the layout stays usable at a phone width", function () {
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  assert.match(css, /overflow-x:\s*clip/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /@media \(max-width:\s*420px\)/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(page, /width=device-width/);
});
