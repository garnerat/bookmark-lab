// Hollow Oak Inn Agent Traffic Gap Lab.
// Classifier, combined-log parser, and a seeded synthetic CDN log.
// All inn traffic on this page is made up. Nothing is uploaded.
(function (root) {
  "use strict";

  var SOURCE_REPLY = "https://x.com/DaveRichardsP/status/2136113800046854644";
  var SOURCE_QUOTED = "https://x.com/marclou/status/2136066614290436407";
  var SAMPLE_SEED = 20261226;
  var SAMPLE_COUNT = 1600;
  var SESSION_GAP_MS = 30 * 60 * 1000;

  var CATEGORIES = [
    { id: "human", label: "Human", pixel: true, agent: false },
    { id: "search", label: "Search bot", pixel: false, agent: false },
    { id: "ai-crawler", label: "AI crawler (training)", pixel: false, agent: true },
    { id: "ai-fetch", label: "AI assistant fetch (live user)", pixel: false, agent: true },
    { id: "agent-browser", label: "Agent browser", pixel: false, agent: true },
    { id: "unknown", label: "Unknown", pixel: false, agent: false }
  ];

  var CATEGORY_BY_ID = {};
  CATEGORIES.forEach(function (cat) { CATEGORY_BY_ID[cat.id] = cat; });

  var DEFAULT_RULES = [
    { id: "chatgpt-user", pattern: "ChatGPT-User", category: "ai-fetch", note: "OpenAI live user fetch" },
    { id: "claude-user", pattern: "Claude-User", category: "ai-fetch", note: "Anthropic live user fetch" },
    { id: "perplexity-user", pattern: "Perplexity-User", category: "ai-fetch", note: "Perplexity live user fetch" },
    { id: "oai-searchbot", pattern: "OAI-SearchBot", category: "ai-fetch", note: "ChatGPT search fetch" },
    { id: "gptbot", pattern: "GPTBot", category: "ai-crawler", note: "OpenAI training crawler" },
    { id: "claudebot", pattern: "ClaudeBot", category: "ai-crawler", note: "Anthropic training crawler" },
    { id: "perplexitybot", pattern: "PerplexityBot", category: "ai-crawler", note: "Perplexity crawler" },
    { id: "google-extended", pattern: "Google-Extended", category: "ai-crawler", note: "Google training token" },
    { id: "ccbot", pattern: "CCBot", category: "ai-crawler", note: "Common Crawl" },
    { id: "bytespider", pattern: "Bytespider", category: "ai-crawler", note: "ByteDance crawler" },
    { id: "applebot-extended", pattern: "Applebot-Extended", category: "ai-crawler", note: "Apple training token" },
    { id: "headless", pattern: "HeadlessChrome|Playwright|Puppeteer|PhantomJS", category: "agent-browser", note: "Headless agent browser" },
    { id: "googlebot", pattern: "Googlebot", category: "search", note: "Google Search crawler" },
    { id: "bingbot", pattern: "bingbot", category: "search", note: "Bing crawler" },
    { id: "duckduckbot", pattern: "DuckDuckBot", category: "search", note: "DuckDuckGo crawler" },
    { id: "applebot", pattern: "Applebot", category: "search", note: "Apple search crawler" },
    { id: "human-browser", pattern: "Mozilla/5\\.0.+(Chrome|CriOS|Firefox|FxiOS|Safari|Edg)", category: "human", note: "Ordinary browser" }
  ];

  var AI_REFERRERS = [
    { host: "chatgpt.com", source: "ChatGPT" },
    { host: "chat.openai.com", source: "ChatGPT" },
    { host: "claude.ai", source: "Claude" },
    { host: "perplexity.ai", source: "Perplexity" }
  ];

  var PAGES = ["/", "/rooms", "/rates", "/packages/fall-foliage", "/faq", "/book", "/about"];
  var ASSET_PAGES = ["/css/inn.css", "/js/pixel.js", "/favicon.ico"];
  var META_PAGES = ["/robots.txt", "/llms.txt", "/sitemap.xml"];

  var HUMAN_UAS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0"
  ];

  var SEARCH_UAS = [
    { name: "Googlebot", ua: "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.69 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" },
    { name: "Bingbot", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/131.0.0.0 Safari/537.36" },
    { name: "Applebot", ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)" },
    { name: "DuckDuckBot", ua: "DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)" }
  ];

  var CRAWLER_UAS = [
    { name: "GPTBot", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.4; +https://openai.com/gptbot" },
    { name: "ClaudeBot", ua: "Mozilla/5.0 (compatible; ClaudeBot/1.0; +https://www.anthropic.com)" },
    { name: "PerplexityBot", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)" },
    { name: "Google-Extended", ua: "Mozilla/5.0 (compatible; Google-Extended/1.0)" },
    { name: "CCBot", ua: "CCBot/2.0 (https://commoncrawl.org/faq/)" },
    { name: "Bytespider", ua: "Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; https://zhanzhang.toutiao.com/)" },
    { name: "Applebot-Extended", ua: "Mozilla/5.0 (compatible; Applebot-Extended/1.0)" }
  ];

  var FETCH_UAS = [
    { name: "ChatGPT-User", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot" },
    { name: "Claude-User", ua: "Mozilla/5.0 (compatible; Claude-User/1.0; +https://www.anthropic.com)" },
    { name: "Perplexity-User", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)" },
    { name: "OAI-SearchBot", ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36; compatible; OAI-SearchBot/1.4; +https://openai.com/searchbot" }
  ];

  var AGENT_UAS = [
    { name: "HeadlessChrome", ua: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.6778.85 Safari/537.36" },
    { name: "Playwright", ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Playwright/1.49.0" },
    { name: "Puppeteer", ua: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Puppeteer" }
  ];

  var UNKNOWN_UAS = [
    { name: "curl", ua: "curl/8.7.1" },
    { name: "python-requests", ua: "python-requests/2.32.3" },
    { name: "empty", ua: "-" }
  ];

  var HUMAN_REFS = [
    { ref: "-", weight: 38 },
    { ref: "https://www.google.com/", weight: 28 },
    { ref: "https://www.bing.com/", weight: 6 },
    { ref: "https://hollowoakinn.example/rooms", weight: 8 },
    { ref: "https://chatgpt.com/", weight: 10 },
    { ref: "https://claude.ai/", weight: 5 },
    { ref: "https://www.perplexity.ai/", weight: 5 }
  ];

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function pick(rng, list) {
    return list[Math.floor(rng() * list.length)];
  }

  function pickWeighted(rng, rows) {
    var total = 0;
    var i;
    for (i = 0; i < rows.length; i++) total += rows[i].weight;
    var n = rng() * total;
    for (i = 0; i < rows.length; i++) {
      n -= rows[i].weight;
      if (n <= 0) return rows[i];
    }
    return rows[rows.length - 1];
  }

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function formatTime(date) {
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return pad(date.getUTCDate()) + "/" + months[date.getUTCMonth()] + "/" + date.getUTCFullYear() +
      ":" + pad(date.getUTCHours()) + ":" + pad(date.getUTCMinutes()) + ":" + pad(date.getUTCSeconds()) + " -0500";
  }

  function docIp(rng, pool) {
    return pool + "." + (1 + Math.floor(rng() * 250));
  }

  function cloneRules(rules) {
    return (rules || DEFAULT_RULES).map(function (rule) {
      return {
        id: rule.id,
        pattern: rule.pattern,
        category: rule.category,
        note: rule.note || ""
      };
    });
  }

  function compileRules(rules) {
    var compiled = [];
    var errors = [];
    (rules || []).forEach(function (rule, index) {
      var pattern = String(rule.pattern || "").trim();
      if (!pattern) {
        errors.push({ index: index, message: "Empty pattern" });
        return;
      }
      try {
        compiled.push({
          id: rule.id || ("rule-" + index),
          pattern: pattern,
          category: CATEGORY_BY_ID[rule.category] ? rule.category : "unknown",
          note: rule.note || "",
          regex: new RegExp(pattern, "i")
        });
      } catch (err) {
        errors.push({ index: index, message: err.message || "Invalid regex" });
      }
    });
    return { rules: compiled, errors: errors };
  }

  function classifyUa(ua, compiledRules) {
    var raw = ua == null ? "" : String(ua);
    var i;
    for (i = 0; i < compiledRules.length; i++) {
      if (compiledRules[i].regex.test(raw)) {
        return {
          category: compiledRules[i].category,
          ruleId: compiledRules[i].id,
          bot: botName(raw, compiledRules[i])
        };
      }
    }
    return { category: "unknown", ruleId: "", bot: raw && raw !== "-" ? shortenUa(raw) : "No user agent" };
  }

  function botName(ua, rule) {
    var known = CRAWLER_UAS.concat(FETCH_UAS, AGENT_UAS, SEARCH_UAS, UNKNOWN_UAS);
    var i;
    for (i = 0; i < known.length; i++) {
      if (ua.toLowerCase().indexOf(known[i].name.toLowerCase()) !== -1) return known[i].name;
    }
    if (rule.category === "human") return "Browser";
    return rule.note || rule.pattern;
  }

  function shortenUa(ua) {
    var text = String(ua);
    return text.length > 42 ? text.slice(0, 39) + "..." : text;
  }

  var COMBINED = /^(\S+)\s+(\S+)\s+(\S+)\s+\[([^\]]*)\]\s+"([^"]*)"\s+(\S+)\s+(\S+)\s+"([^"]*)"\s+"([^"]*)"(?:\s.*)?$/;
  var CLF = /^(\S+)\s+(\S+)\s+(\S+)\s+\[([^\]]*)\]\s+"([^"]*)"\s+(\S+)\s+(\S+)\s*$/;

  function parseRequest(request) {
    var parts = String(request || "").split(" ");
    var path = parts[1] || "/";
    var q = path.indexOf("?");
    if (q !== -1) path = path.slice(0, q);
    if (!path) path = "/";
    return { method: parts[0] || "GET", path: path };
  }

  function parseTime(value) {
    var match = /^(\d{2})\/([A-Za-z]{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2})/.exec(String(value || "").trim());
    if (!match) return null;
    var months = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
    var month = months[match[2].toLowerCase()];
    if (month == null) return null;
    return Date.UTC(Number(match[3]), month, Number(match[1]), Number(match[4]), Number(match[5]), Number(match[6]));
  }

  function parseLog(text) {
    var lines = String(text || "").split(/\r?\n/);
    var rows = [];
    var skipped = 0;
    lines.forEach(function (line, index) {
      var trimmed = line.trim();
      if (!trimmed || trimmed.charAt(0) === "#") return;
      var match = COMBINED.exec(trimmed) || CLF.exec(trimmed);
      if (!match) {
        skipped += 1;
        return;
      }
      var req = parseRequest(match[5]);
      rows.push({
        line: index + 1,
        raw: trimmed,
        ip: match[1],
        time: match[4],
        ts: parseTime(match[4]),
        method: req.method,
        path: req.path,
        status: match[6],
        bytes: match[7],
        referrer: match[8] != null ? match[8] : "-",
        ua: match[9] != null ? match[9] : "-"
      });
    });
    return { rows: rows, skipped: skipped, inputLines: lines.length };
  }

  function isHtmlPage(path) {
    if (!path) return false;
    if (/\.(css|js|mjs|png|jpe?g|gif|svg|ico|webp|woff2?|map|txt|xml)$/i.test(path)) return false;
    return true;
  }

  function referrerHost(referrer) {
    var value = String(referrer || "").trim();
    if (!value || value === "-") return "";
    try {
      var url = new URL(value);
      return url.hostname.replace(/^www\./, "").toLowerCase();
    } catch (err) {
      return "";
    }
  }

  function aiSourceFromReferrer(referrer) {
    var host = referrerHost(referrer);
    if (!host) return "";
    var i;
    for (i = 0; i < AI_REFERRERS.length; i++) {
      if (host === AI_REFERRERS[i].host || host.slice(-(AI_REFERRERS[i].host.length + 1)) === "." + AI_REFERRERS[i].host) {
        return AI_REFERRERS[i].source;
      }
    }
    return "";
  }

  function increment(map, key, amount) {
    map[key] = (map[key] || 0) + (amount == null ? 1 : amount);
  }

  function sortedEntries(map) {
    return Object.keys(map).map(function (key) {
      return { key: key, count: map[key] };
    }).sort(function (a, b) {
      return b.count - a.count || a.key.localeCompare(b.key);
    });
  }

  function analyze(text, rules) {
    var parsed = parseLog(text);
    var compiled = compileRules(rules || DEFAULT_RULES);
    var categoryCounts = {};
    var botCounts = {};
    var agentPages = {};
    var pixelPages = {};
    CATEGORIES.forEach(function (cat) { categoryCounts[cat.id] = 0; });

    var classified = parsed.rows.map(function (row) {
      var hit = classifyUa(row.ua, compiled.rules);
      var pixel = CATEGORY_BY_ID[hit.category].pixel && isHtmlPage(row.path);
      increment(categoryCounts, hit.category);
      if (hit.category !== "human") increment(botCounts, hit.bot);
      if (CATEGORY_BY_ID[hit.category].agent) increment(agentPages, row.path);
      if (pixel) increment(pixelPages, row.path);
      return {
        ip: row.ip,
        time: row.time,
        ts: row.ts,
        path: row.path,
        referrer: row.referrer,
        ua: row.ua,
        category: hit.category,
        bot: hit.bot,
        ruleId: hit.ruleId,
        pixel: pixel,
        aiSource: hit.category === "human" ? aiSourceFromReferrer(row.referrer) : ""
      };
    });

    var cdnTotal = classified.length;
    var pixelTotal = classified.filter(function (row) { return row.pixel; }).length;
    var invisible = cdnTotal - pixelTotal;
    var sessions = buildSessions(classified);

    return {
      parsed: parsed.rows.length,
      skipped: parsed.skipped,
      ruleErrors: compiled.errors,
      cdnTotal: cdnTotal,
      pixelTotal: pixelTotal,
      invisible: invisible,
      invisiblePct: cdnTotal ? (invisible / cdnTotal) * 100 : 0,
      categoryCounts: categoryCounts,
      botCounts: sortedEntries(botCounts),
      agentPages: sortedEntries(agentPages).slice(0, 8),
      pixelPages: sortedEntries(pixelPages).slice(0, 8),
      sessions: sessions,
      rows: classified
    };
  }

  function buildSessions(rows) {
    var humans = rows.filter(function (row) { return row.category === "human" && isHtmlPage(row.path); });
    humans.sort(function (a, b) {
      return (a.ts || 0) - (b.ts || 0) || a.ip.localeCompare(b.ip);
    });
    var open = {};
    var sessions = [];
    humans.forEach(function (row) {
      var key = row.ip + "|" + row.ua;
      var current = open[key];
      if (!current || (row.ts != null && current.lastTs != null && row.ts - current.lastTs > SESSION_GAP_MS)) {
        current = {
          ip: row.ip,
          ua: row.ua,
          source: row.aiSource || "",
          landing: row.path,
          hits: 0,
          lastTs: row.ts
        };
        sessions.push(current);
        open[key] = current;
      }
      current.hits += 1;
      current.lastTs = row.ts;
      if (!current.source && row.aiSource) current.source = row.aiSource;
    });
    var bySource = { ChatGPT: 0, Claude: 0, Perplexity: 0 };
    var referred = 0;
    sessions.forEach(function (session) {
      if (session.source) {
        referred += 1;
        increment(bySource, session.source);
      }
    });
    return {
      humanSessions: sessions.length,
      referredSessions: referred,
      bySource: bySource,
      samples: sessions.filter(function (session) { return session.source; }).slice(0, 8)
    };
  }

  function weightedPath(rng, rows) {
    return pickWeighted(rng, rows).path;
  }

  function generateSampleLog(seed, count) {
    var rng = mulberry32(seed == null ? SAMPLE_SEED : seed);
    var n = count == null ? SAMPLE_COUNT : count;
    var start = Date.UTC(2026, 11, 20, 5, 0, 0);
    var lines = [
      "# SYNTHETIC EXAMPLE DATA for Hollow Oak Inn, a fictional 12-room boutique bed-and-breakfast in Asheville, NC.",
      "# Combined CDN/origin access log generated in the browser with seed " + (seed == null ? SAMPLE_SEED : seed) + ". Not captured from a real server."
    ];
    var i;
    for (i = 0; i < n; i++) {
      var roll = rng();
      var kind;
      if (roll < 0.46) kind = "human";
      else if (roll < 0.61) kind = "search";
      else if (roll < 0.80) kind = "crawler";
      else if (roll < 0.91) kind = "fetch";
      else if (roll < 0.96) kind = "agent";
      else kind = "unknown";

      var ip;
      var ua;
      var path;
      var ref = "-";
      var status = "200";
      var bytes = 4000 + Math.floor(rng() * 9000);

      if (kind === "human") {
        ip = docIp(rng, "198.51.100");
        ua = pick(rng, HUMAN_UAS);
        path = weightedPath(rng, [
          { path: "/", weight: 18 },
          { path: "/rooms", weight: 16 },
          { path: "/rates", weight: 14 },
          { path: "/packages/fall-foliage", weight: 12 },
          { path: "/faq", weight: 8 },
          { path: "/book", weight: 10 },
          { path: "/about", weight: 6 },
          { path: "/css/inn.css", weight: 8 },
          { path: "/js/pixel.js", weight: 8 }
        ]);
        ref = pickWeighted(rng, HUMAN_REFS).ref;
      } else if (kind === "search") {
        ip = docIp(rng, "192.0.2");
        ua = pick(rng, SEARCH_UAS).ua;
        path = pick(rng, PAGES.concat(META_PAGES));
      } else if (kind === "crawler") {
        ip = docIp(rng, "203.0.113");
        ua = pick(rng, CRAWLER_UAS).ua;
        path = weightedPath(rng, [
          { path: "/rates", weight: 22 },
          { path: "/faq", weight: 20 },
          { path: "/rooms", weight: 14 },
          { path: "/packages/fall-foliage", weight: 12 },
          { path: "/", weight: 8 },
          { path: "/book", weight: 6 },
          { path: "/llms.txt", weight: 8 },
          { path: "/robots.txt", weight: 6 },
          { path: "/about", weight: 4 }
        ]);
      } else if (kind === "fetch") {
        ip = docIp(rng, "203.0.113");
        ua = pick(rng, FETCH_UAS).ua;
        path = weightedPath(rng, [
          { path: "/rates", weight: 26 },
          { path: "/faq", weight: 24 },
          { path: "/rooms", weight: 16 },
          { path: "/packages/fall-foliage", weight: 14 },
          { path: "/book", weight: 10 },
          { path: "/", weight: 6 },
          { path: "/about", weight: 4 }
        ]);
      } else if (kind === "agent") {
        ip = docIp(rng, "192.0.2");
        ua = pick(rng, AGENT_UAS).ua;
        path = weightedPath(rng, [
          { path: "/book", weight: 28 },
          { path: "/rates", weight: 24 },
          { path: "/rooms", weight: 18 },
          { path: "/faq", weight: 14 },
          { path: "/packages/fall-foliage", weight: 10 },
          { path: "/", weight: 6 }
        ]);
      } else {
        ip = docIp(rng, "198.51.100");
        ua = pick(rng, UNKNOWN_UAS).ua;
        path = pick(rng, PAGES.concat(ASSET_PAGES));
        if (rng() < 0.08) status = "404";
      }

      var when = new Date(start + Math.floor(rng() * 6 * 24 * 60 * 60 * 1000) + i * 17000);
      lines.push(
        ip + " - - [" + formatTime(when) + '] "GET ' + path + ' HTTP/1.1" ' +
        status + " " + bytes + ' "' + ref + '" "' + ua + '"'
      );
    }
    return lines.join("\n") + "\n";
  }

  function categoryLabel(id) {
    return CATEGORY_BY_ID[id] ? CATEGORY_BY_ID[id].label : id;
  }

  var api = {
    SOURCE_REPLY: SOURCE_REPLY,
    SOURCE_QUOTED: SOURCE_QUOTED,
    SAMPLE_SEED: SAMPLE_SEED,
    SAMPLE_COUNT: SAMPLE_COUNT,
    CATEGORIES: CATEGORIES,
    DEFAULT_RULES: DEFAULT_RULES,
    cloneRules: cloneRules,
    compileRules: compileRules,
    classifyUa: classifyUa,
    parseLog: parseLog,
    analyze: analyze,
    generateSampleLog: generateSampleLog,
    aiSourceFromReferrer: aiSourceFromReferrer,
    categoryLabel: categoryLabel,
    isHtmlPage: isHtmlPage
  };

  root.AgentTrafficGapLab = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
