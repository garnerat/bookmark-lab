// OpenHawk Swap Lab
// Velvet & Vine Salon is a fictional 4-location hair salon and spa group.
// Every booking event, funnel count, and cost figure on this page is
// generated in the browser. Nothing is sent to PostHog, OpenHawk, or
// Cloudflare.
//
// Cost rows at 1, 5, 10, 25, and 50 million events a month are the
// estimates printed in the OpenHawk README. Values between those rows
// are a straight-line interpolation and are labeled illustrative.
(function (root) {
  "use strict";

  var BUSINESS = "Velvet & Vine Salon";
  var SEED = 20261229;
  var SESSIONS_PER_LOCATION = 120;

  var LOCATIONS = [
    { id: "harbor", name: "Harbor Street", pService: 0.74, pStylist: 0.82, pTime: 0.80, pBook: 0.88 },
    { id: "maple", name: "Maple Court", pService: 0.71, pStylist: 0.38, pTime: 0.81, pBook: 0.86 },
    { id: "riverside", name: "Riverside Walk", pService: 0.69, pStylist: 0.80, pTime: 0.52, pBook: 0.87 },
    { id: "oak", name: "Oak Hill", pService: 0.76, pStylist: 0.84, pTime: 0.83, pBook: 0.91 }
  ];

  var SERVICES = ["Cut and finish", "Color", "Blowout", "Spa facial"];
  var STYLISTS = ["Avery", "Jordan", "Sam", "Riley"];
  var STEPS = [
    { id: "pageview", event: "$pageview", label: "Page view" },
    { id: "service", event: "service_picked", label: "Service picked" },
    { id: "stylist", event: "stylist_picked", label: "Stylist picked" },
    { id: "time", event: "time_picked", label: "Time picked" },
    { id: "booked", event: "booking_completed", label: "Booked" }
  ];

  // README "What it costs" table. PostHog Cloud prices are for identified events.
  var README_COST_ROWS = [
    { events: 1000000, openhawk: 5, posthog: 25 },
    { events: 5000000, openhawk: 14, posthog: 733 },
    { events: 10000000, openhawk: 49, posthog: 1353 },
    { events: 25000000, openhawk: 98, posthog: 2798 },
    { events: 50000000, openhawk: 195, posthog: 4860 }
  ];

  var README_FEATURES = [
    "Custom events",
    "Pageviews",
    "Autocapture (clicks, link clicks, input changes, form submits, rage clicks)",
    "Identifying people",
    "Aliases",
    "Person profiles",
    "Groups",
    "Session replay",
    "Console logs in replays",
    "Error tracking",
    "Exception autocapture",
    "Source maps",
    "AI events with costs",
    "Dashboards",
    "HawkQL on events",
    "HawkQL on sessions",
    "Agent tools (MCP)",
    "Query API",
    "Events API",
    "Persons API",
    "Groups API",
    "Error tracking API",
    "Session recordings API",
    "Dashboards and insights API",
    "Personal API keys"
  ];

  function mulberry32(seed) {
    var t = seed >>> 0;
    return function () {
      t += 0x6D2B79F5;
      var r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(rng, list) {
    return list[Math.floor(rng() * list.length)];
  }

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function isoFromOffset(baseMs, offsetSec) {
    var d = new Date(baseMs + offsetSec * 1000);
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()) +
      "T" + pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + ":" + pad(d.getUTCSeconds()) + "Z";
  }

  function generateSample(seed) {
    var rng = mulberry32(seed == null ? SEED : seed);
    var events = [];
    var sessions = [];
    var baseMs = Date.UTC(2026, 11, 29, 14, 0, 0);
    var clock = 0;
    var sessionIndex = 0;

    for (var locIndex = 0; locIndex < LOCATIONS.length; locIndex++) {
      var location = LOCATIONS[locIndex];
      for (var i = 0; i < SESSIONS_PER_LOCATION; i++) {
        sessionIndex += 1;
        var distinctId = "vv-" + location.id + "-" + pad(i + 1);
        var sessionId = "s-" + sessionIndex;
        var reached = ["pageview"];
        var service = null;
        var stylist = null;
        var slot = null;

        function emit(stepId, extra) {
          var step = STEPS.filter(function (s) { return s.id === stepId; })[0];
          clock += 8 + Math.floor(rng() * 40);
          var row = {
            event: step.event,
            step: step.id,
            timestamp: isoFromOffset(baseMs, clock),
            distinct_id: distinctId,
            session_id: sessionId,
            location: location.name,
            location_id: location.id
          };
          if (extra) {
            Object.keys(extra).forEach(function (key) { row[key] = extra[key]; });
          }
          events.push(row);
        }

        emit("pageview", { path: "/book" });
        if (rng() < location.pService) {
          service = pick(rng, SERVICES);
          reached.push("service");
          emit("service", { service: service });
          if (rng() < location.pStylist) {
            stylist = pick(rng, STYLISTS);
            reached.push("stylist");
            emit("stylist", { service: service, stylist: stylist });
            if (rng() < location.pTime) {
              slot = (9 + Math.floor(rng() * 8)) + ":" + (rng() < 0.5 ? "00" : "30");
              reached.push("time");
              emit("time", { service: service, stylist: stylist, slot: slot });
              if (rng() < location.pBook) {
                reached.push("booked");
                emit("booked", { service: service, stylist: stylist, slot: slot });
              }
            }
          }
        }

        sessions.push({
          session_id: sessionId,
          distinct_id: distinctId,
          location: location.name,
          location_id: location.id,
          reached: reached,
          service: service,
          stylist: stylist,
          slot: slot
        });
      }
    }

    return {
      business: BUSINESS,
      seed: seed == null ? SEED : seed,
      locations: LOCATIONS.map(function (loc) { return { id: loc.id, name: loc.name }; }),
      steps: STEPS.slice(),
      events: events,
      sessions: sessions
    };
  }

  function reachedStep(session, stepId) {
    return session.reached.indexOf(stepId) !== -1;
  }

  function funnelFromSessions(sessions, locationId) {
    var scoped = sessions.filter(function (session) {
      return !locationId || locationId === "all" || session.location_id === locationId;
    });
    var counts = STEPS.map(function (step) {
      var n = 0;
      for (var i = 0; i < scoped.length; i++) {
        if (reachedStep(scoped[i], step.id)) n += 1;
      }
      return { id: step.id, event: step.event, label: step.label, sessions: n };
    });
    var rows = counts.map(function (row, index) {
      var prev = index === 0 ? row.sessions : counts[index - 1].sessions;
      var drop = prev === 0 ? 0 : (prev - row.sessions) / prev;
      var fromStart = counts[0].sessions === 0 ? 0 : row.sessions / counts[0].sessions;
      return {
        id: row.id,
        event: row.event,
        label: row.label,
        sessions: row.sessions,
        dropFromPrevious: drop,
        shareOfStart: fromStart
      };
    });
    return {
      locationId: locationId || "all",
      sessionCount: scoped.length,
      steps: rows
    };
  }

  function funnelFromEvents(events, locationId) {
    var bySession = {};
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (locationId && locationId !== "all" && ev.location_id !== locationId) continue;
      if (!bySession[ev.session_id]) {
        bySession[ev.session_id] = { session_id: ev.session_id, location_id: ev.location_id, reached: [] };
      }
      if (bySession[ev.session_id].reached.indexOf(ev.step) === -1) {
        bySession[ev.session_id].reached.push(ev.step);
      }
    }
    var sessions = Object.keys(bySession).map(function (id) { return bySession[id]; });
    return funnelFromSessions(sessions, "all");
  }

  function stylistDropByLocation(sessions) {
    return LOCATIONS.map(function (location) {
      var scoped = sessions.filter(function (session) { return session.location_id === location.id; });
      var service = 0;
      var stylist = 0;
      for (var i = 0; i < scoped.length; i++) {
        if (reachedStep(scoped[i], "service")) service += 1;
        if (reachedStep(scoped[i], "stylist")) stylist += 1;
      }
      var lost = service - stylist;
      return {
        location_id: location.id,
        location: location.name,
        picked_service: service,
        picked_stylist: stylist,
        lost_at_stylist: lost,
        drop_rate: service === 0 ? 0 : lost / service
      };
    }).sort(function (a, b) {
      if (b.lost_at_stylist !== a.lost_at_stylist) return b.lost_at_stylist - a.lost_at_stylist;
      return b.drop_rate - a.drop_rate;
    });
  }

  function answerStylistQuestion(sample) {
    var rows = stylistDropByLocation(sample.sessions);
    var winner = rows[0];
    return {
      question: "Which salon location loses the most bookings at the stylist step?",
      location: winner.location,
      location_id: winner.location_id,
      lost_at_stylist: winner.lost_at_stylist,
      drop_rate: winner.drop_rate,
      rows: rows,
      sql: hypotheticalStylistSql()
    };
  }

  function hypotheticalStylistSql() {
    return [
      "-- Hypothetical HawkQL-style query. The OpenHawk README says you can",
      "-- query your data with SQL and that HawkQL on events is supported.",
      "-- The README itself does not print a query. This is a teaching example,",
      "-- not a copied OpenHawk snippet.",
      "SELECT",
      "  properties.location AS location,",
      "  countIf(event = 'service_picked') AS picked_service,",
      "  countIf(event = 'stylist_picked') AS picked_stylist,",
      "  picked_service - picked_stylist AS lost_at_stylist",
      "FROM events",
      "WHERE timestamp > now() - INTERVAL 7 DAY",
      "GROUP BY location",
      "ORDER BY lost_at_stylist DESC"
    ].join("\n");
  }

  function documentedQueryExample() {
    // From OpenHawk docs/api.md, linked from the README as "Use the API".
    // Placeholders only.
    return [
      "curl -X POST https://openhawk.apps.yourcompany.com/api/projects/<your project ID>/query/ \\",
      "  -H \"Authorization: Bearer <your API key>\" \\",
      "  -H \"Content-Type: application/json\" \\",
      "  -d '{\"query\": {\"kind\": \"HogQLQuery\", \"query\": \"SELECT event, count() AS total FROM events WHERE timestamp > now() - INTERVAL 7 DAY GROUP BY event ORDER BY total DESC LIMIT 10\"}}'"
    ].join("\n");
  }

  function swapSnippets() {
    return {
      before: [
        "posthog.init(\"phc_<your PostHog token>\", {",
        "  api_host: \"https://us.i.posthog.com\",",
        "  defaults: \"2025-11-30\",",
        "});"
      ].join("\n"),
      after: [
        "posthog.init(\"phc_<your OpenHawk token>\", {",
        "  api_host: \"https://openhawk.apps.yourcompany.com\",",
        "  defaults: \"2025-11-30\",",
        "});"
      ].join("\n"),
      changedLines: ["token", "api_host"]
    };
  }

  function clampEvents(n) {
    var value = Number(n);
    if (!isFinite(value)) value = README_COST_ROWS[1].events;
    if (value < README_COST_ROWS[0].events) value = README_COST_ROWS[0].events;
    if (value > README_COST_ROWS[README_COST_ROWS.length - 1].events) {
      value = README_COST_ROWS[README_COST_ROWS.length - 1].events;
    }
    return Math.round(value);
  }

  function interpolate(events, key) {
    var rows = README_COST_ROWS;
    if (events <= rows[0].events) return { value: rows[0][key], exact: true };
    for (var i = 1; i < rows.length; i++) {
      if (events === rows[i].events) return { value: rows[i][key], exact: true };
      if (events < rows[i].events) {
        var left = rows[i - 1];
        var right = rows[i];
        var t = (events - left.events) / (right.events - left.events);
        return { value: left[key] + t * (right[key] - left[key]), exact: false };
      }
    }
    return { value: rows[rows.length - 1][key], exact: true };
  }

  function parseMoney(value) {
    if (value === "" || value == null) return null;
    var n = Number(value);
    if (!isFinite(n) || n < 0) return null;
    return n;
  }

  function costCompare(params) {
    var events = clampEvents(params && params.events);
    var openhawk = interpolate(events, "openhawk");
    var posthog = interpolate(events, "posthog");
    var hostedOverride = parseMoney(params && params.hostedBill);
    var selfOverride = parseMoney(params && params.selfHostBill);
    var hosted = hostedOverride == null ? posthog.value : hostedOverride;
    var selfHost = selfOverride == null ? openhawk.value : selfOverride;
    var ratio = selfHost === 0 ? null : hosted / selfHost;
    return {
      events: events,
      openhawkReadme: openhawk.value,
      posthogReadme: posthog.value,
      openhawkExact: openhawk.exact && selfOverride == null,
      posthogExact: posthog.exact && hostedOverride == null,
      hosted: hosted,
      selfHost: selfHost,
      hostedIsOverride: hostedOverride != null,
      selfHostIsOverride: selfOverride != null,
      savings: hosted - selfHost,
      ratio: ratio,
      table: README_COST_ROWS.slice()
    };
  }

  function formatMoney(n) {
    if (n == null || !isFinite(n)) return "—";
    if (Math.abs(n) >= 100) return "$" + Math.round(n).toLocaleString("en-US");
    return "$" + n.toFixed(n % 1 === 0 ? 0 : 2);
  }

  function formatEvents(n) {
    if (n >= 1000000) {
      var millions = n / 1000000;
      return (millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(1)) + " million";
    }
    return String(n);
  }

  function formatPct(n) {
    return (n * 100).toFixed(1) + "%";
  }

  var api = {
    BUSINESS: BUSINESS,
    SEED: SEED,
    SESSIONS_PER_LOCATION: SESSIONS_PER_LOCATION,
    LOCATIONS: LOCATIONS,
    STEPS: STEPS,
    README_COST_ROWS: README_COST_ROWS,
    README_FEATURES: README_FEATURES,
    generateSample: generateSample,
    funnelFromSessions: funnelFromSessions,
    funnelFromEvents: funnelFromEvents,
    stylistDropByLocation: stylistDropByLocation,
    answerStylistQuestion: answerStylistQuestion,
    hypotheticalStylistSql: hypotheticalStylistSql,
    documentedQueryExample: documentedQueryExample,
    swapSnippets: swapSnippets,
    costCompare: costCompare,
    formatMoney: formatMoney,
    formatEvents: formatEvents,
    formatPct: formatPct
  };

  root.OpenHawkSwapLab = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
