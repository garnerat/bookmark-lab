import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

function load() {
  const context = { console, Math, Object, String, Array, Number, JSON, Boolean, Date, URL, RegExp, isFinite };
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("./model.js", import.meta.url), "utf8"), context, { filename: "model.js" });
  return context.AgentTrafficGapLab;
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
  const here = index.indexOf("demos/2026-12-26-agent-traffic-gap-lab/");
  const previous = index.indexOf("demos/2026-12-25-delegation-review-lab/");
  const cardStart = index.lastIndexOf("<li>", here);
  const card = index.slice(cardStart, index.indexOf("</li>", here));
  assert.ok(list !== -1 && here > list && here < previous);
  assert.match(card, /2026-12-26: Agent Traffic Gap Lab/);
  assert.match(card, /Hollow Oak Inn/);
  assert.match(card, /DaveRichardsP\/status\/2136113800046854644/);
  assert.match(card, /Source post/);
});

test("the page names Hollow Oak Inn, both source posts, and the required sections", function () {
  assert.match(page, /Agent Traffic Gap Lab/);
  assert.match(page, /Hollow Oak Inn/);
  assert.match(page, /12-room boutique bed-and-breakfast/);
  assert.match(page, /Asheville, NC/);
  assert.match(page, /DaveRichardsP\/status\/2136113800046854644/);
  assert.match(page, /marclou\/status\/2136066614290436407/);
  assert.match(page, /will not trigger your pixel/);
  assert.match(page, /27× as much referral traffic as Claude/);
  assert.match(page, /8M vs 297K pageviews/);
  assert.match(page, /about 80% more revenue/);
  assert.match(page, /href="\.\.\/\.\.\/index\.html"/);
  assert.match(page, /Pixel view vs CDN view/);
  assert.match(page, /What to do with this/);
  assert.match(page, /llms\.txt/);
  assert.match(page, /robots\.txt/);
  assert.match(page, /reverse DNS/);
  assert.match(page, /viewport/);
  assert.match(page, /Synthetic example data/);
  assert.doesNotMatch(bundle, /HVAC|furnace|air conditioning|dental|law firm|auto repair|landscap|salon|coffee/i);
});

test("the page is static, phone-friendly, and wired to the model", function () {
  assert.match(page, /src="\.\/model\.js"/);
  assert.match(page, /src="\.\/app\.js"/);
  assert.match(page, /href="\.\/styles\.css"/);
  assert.match(page, /id="log"/);
  assert.match(page, /id="drop"/);
  assert.match(page, /id="rules-table"/);
  assert.match(page, /id="results"/);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/);
  assert.doesNotMatch(app, /fetch\s*\(|XMLHttpRequest|sendBeacon|gtag|google-analytics|cdn\./);
  assert.match(app, /AgentTrafficGapLab/);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /safe-area-inset/);
  assert.match(css, /overflow-x:\s*clip/);
});

test("the sample log is deterministic, labeled synthetic, and mixed", function () {
  const a = lab.generateSampleLog();
  const b = lab.generateSampleLog();
  assert.equal(a, b);
  assert.match(a, /SYNTHETIC EXAMPLE DATA/);
  const parsed = lab.parseLog(a);
  assert.ok(parsed.rows.length >= 1000 && parsed.rows.length <= 2000);
  assert.equal(parsed.rows.length, lab.SAMPLE_COUNT);
  const report = lab.analyze(a);
  assert.ok(report.categoryCounts.human > 100);
  assert.ok(report.categoryCounts.search > 20);
  assert.ok(report.categoryCounts["ai-crawler"] > 20);
  assert.ok(report.categoryCounts["ai-fetch"] > 20);
  assert.ok(report.categoryCounts["agent-browser"] > 5);
  assert.ok(report.pixelTotal < report.cdnTotal);
  assert.ok(report.invisiblePct > 20);
  assert.ok(report.agentPages.some(function (row) { return row.key === "/rates" || row.key === "/faq"; }));
  assert.ok(report.sessions.referredSessions > 0);
  assert.ok(report.sessions.bySource.ChatGPT > 0);
});

test("the classifier sorts pasted lines and AI referrers", function () {
  const lines = [
    '198.51.100.10 - - [26/Dec/2026:09:14:12 -0500] "GET /rates HTTP/1.1" 200 8420 "https://chatgpt.com/" "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"',
    '203.0.113.20 - - [26/Dec/2026:09:15:12 -0500] "GET /faq HTTP/1.1" 200 4200 "-" "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.4; +https://openai.com/gptbot"',
    '203.0.113.21 - - [26/Dec/2026:09:16:12 -0500] "GET /rates HTTP/1.1" 200 4200 "-" "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot"',
    '192.0.2.30 - - [26/Dec/2026:09:17:12 -0500] "GET /book HTTP/1.1" 200 4200 "-" "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.6778.85 Safari/537.36"',
    '192.0.2.31 - - [26/Dec/2026:09:18:12 -0500] "GET /rooms HTTP/1.1" 200 4200 "-" "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"',
    '198.51.100.40 - - [26/Dec/2026:09:19:12 -0500] "GET /about HTTP/1.1" 200 1200 "-" "curl/8.7.1"'
  ].join("\n");
  const report = lab.analyze(lines);
  assert.equal(report.cdnTotal, 6);
  assert.equal(report.rows[0].category, "human");
  assert.equal(report.rows[0].aiSource, "ChatGPT");
  assert.equal(report.rows[1].category, "ai-crawler");
  assert.equal(report.rows[2].category, "ai-fetch");
  assert.equal(report.rows[3].category, "agent-browser");
  assert.equal(report.rows[4].category, "search");
  assert.equal(report.rows[5].category, "unknown");
  assert.equal(report.pixelTotal, 1);
  assert.equal(report.sessions.bySource.ChatGPT, 1);
});

test("edited rules change classification", function () {
  const line = '203.0.113.20 - - [26/Dec/2026:09:15:12 -0500] "GET /faq HTTP/1.1" 200 4200 "-" "Mozilla/5.0 (compatible; GPTBot/1.4)"';
  const custom = [{ id: "gpt-as-search", pattern: "GPTBot", category: "search", note: "moved" }];
  const report = lab.analyze(line, custom);
  assert.equal(report.rows[0].category, "search");
  assert.equal(lab.aiSourceFromReferrer("https://claude.ai/chat"), "Claude");
  assert.equal(lab.aiSourceFromReferrer("https://www.perplexity.ai/search"), "Perplexity");
});
