// Velvet & Vine Salon OpenHawk Swap Lab. Simulation lives in OpenHawkSwapLab.
(function () {
  "use strict";

  var lab = globalThis.OpenHawkSwapLab;
  var sample = lab.generateSample(lab.SEED);
  var visibleCount = sample.events.length;
  var timer = null;
  var playing = false;

  function el(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function currentLocation() {
    return el("location-filter").value;
  }

  function visibleEvents() {
    return sample.events.slice(0, visibleCount);
  }

  function stopStream() {
    playing = false;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    el("play").textContent = "Play stream";
  }

  function renderSwap() {
    var snippets = lab.swapSnippets();
    el("swap-before").textContent = snippets.before;
    el("swap-after").textContent = snippets.after;
  }

  function renderFeatures() {
    el("feature-list").innerHTML = lab.README_FEATURES.map(function (name) {
      return "<li>" + escapeHtml(name) + "</li>";
    }).join("");
  }

  function drawFunnel(funnel) {
    var svg = el("funnel-chart");
    var width = 640;
    var height = 280;
    var padL = 118;
    var padR = 16;
    var padT = 16;
    var padB = 28;
    var max = Math.max.apply(null, funnel.steps.map(function (step) { return step.sessions; }).concat([1]));
    var barW = (width - padL - padR) / funnel.steps.length;
    var parts = [];
    parts.push('<rect x="0" y="0" width="' + width + '" height="' + height + '" fill="#fffdf8"/>');
    funnel.steps.forEach(function (step, index) {
      var h = ((height - padT - padB) * step.sessions) / max;
      var x = padL + index * barW + 10;
      var y = height - padB - h;
      var w = barW - 20;
      parts.push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#6b3a4a" rx="4"/>');
      parts.push('<text x="' + (x + w / 2) + '" y="' + (y - 6) + '" text-anchor="middle" font-size="12" fill="#1b2420">' + step.sessions + "</text>");
      parts.push('<text x="' + (x + w / 2) + '" y="' + (height - 8) + '" text-anchor="middle" font-size="11" fill="#5b675f">' + escapeHtml(step.label) + "</text>");
    });
    svg.setAttribute("viewBox", "0 0 " + width + " " + height);
    svg.innerHTML = parts.join("");
  }

  function renderFunnel() {
    var events = visibleEvents();
    var funnel = lab.funnelFromEvents(events, currentLocation());
    drawFunnel(funnel);
    var html = '<div class="table-wrap"><table class="metrics"><thead><tr><th>Step</th><th>Sessions</th><th>Drop from previous</th><th>Share of page views</th></tr></thead><tbody>';
    funnel.steps.forEach(function (step) {
      html += "<tr><td data-label=\"Step\">" + escapeHtml(step.label) + "</td><td data-label=\"Sessions\">" + step.sessions +
        "</td><td data-label=\"Drop from previous\">" + lab.formatPct(step.dropFromPrevious) +
        "</td><td data-label=\"Share of page views\">" + lab.formatPct(step.shareOfStart) + "</td></tr>";
    });
    html += "</tbody></table></div>";
    el("funnel-table").innerHTML = html;
    el("stream-count").textContent = events.length + " of " + sample.events.length + " sample events";
    var last = events.slice(-8).reverse();
    el("event-log").innerHTML = last.map(function (ev) {
      return "<li><code>" + escapeHtml(ev.event) + "</code> · " + escapeHtml(ev.location) +
        (ev.service ? " · " + escapeHtml(ev.service) : "") +
        (ev.stylist ? " · " + escapeHtml(ev.stylist) : "") +
        (ev.slot ? " · " + escapeHtml(ev.slot) : "") + "</li>";
    }).join("") || "<li>No events yet. Play the stream or jump to the full sample.</li>";
  }

  function tick() {
    visibleCount = Math.min(sample.events.length, visibleCount + 6);
    renderFunnel();
    if (visibleCount >= sample.events.length) stopStream();
  }

  function playStream() {
    if (playing) {
      stopStream();
      return;
    }
    visibleCount = 0;
    renderFunnel();
    playing = true;
    el("play").textContent = "Pause stream";
    timer = setInterval(tick, 80);
  }

  function showAll() {
    stopStream();
    visibleCount = sample.events.length;
    renderFunnel();
  }

  function resetStream() {
    stopStream();
    sample = lab.generateSample(lab.SEED);
    visibleCount = 0;
    renderFunnel();
    renderAgent();
  }

  function readCostParams() {
    return {
      events: Number(el("events").value) * 1000000,
      hostedBill: el("hosted-bill").value,
      selfHostBill: el("self-bill").value
    };
  }

  function renderCost() {
    var params = readCostParams();
    var result = lab.costCompare(params);
    el("events-out").textContent = lab.formatEvents(result.events) + " events / month";
    var hostedNote = result.hostedIsOverride ? "your edited hosted bill" :
      (result.posthogExact ? "README PostHog Cloud estimate" : "illustrative interpolation of the README table");
    var selfNote = result.selfHostIsOverride ? "your edited self-host estimate" :
      (result.openhawkExact ? "README OpenHawk estimate" : "illustrative interpolation of the README table");
    el("cost-stats").innerHTML =
      '<div class="stat"><span>Hosted SaaS (PostHog Cloud)</span><strong>' + lab.formatMoney(result.hosted) +
      "</strong><span>" + escapeHtml(hostedNote) + "</span></div>" +
      '<div class="stat"><span>Your Cloudflare account (OpenHawk)</span><strong>' + lab.formatMoney(result.selfHost) +
      "</strong><span>" + escapeHtml(selfNote) + "</span></div>" +
      '<div class="stat"><span>Difference</span><strong>' + lab.formatMoney(result.savings) +
      "</strong><span>hosted minus self-host</span></div>" +
      '<div class="stat"><span>Hosted / self-host</span><strong>' +
      (result.ratio == null ? "—" : result.ratio.toFixed(1) + "×") +
      "</strong><span>illustrative ratio</span></div>";

    var table = '<div class="table-wrap"><table class="metrics"><thead><tr><th>Events a month</th><th>OpenHawk</th><th>PostHog Cloud</th></tr></thead><tbody>';
    result.table.forEach(function (row) {
      table += "<tr><td data-label=\"Events a month\">" + lab.formatEvents(row.events) +
        "</td><td data-label=\"OpenHawk\">" + lab.formatMoney(row.openhawk) +
        "</td><td data-label=\"PostHog Cloud\">" + lab.formatMoney(row.posthog) + "</td></tr>";
    });
    table += "</tbody></table></div>";
    el("cost-table").innerHTML = table;
  }

  function renderAgent() {
    var answer = lab.answerStylistQuestion(sample);
    el("agent-sql").textContent = answer.sql;
    el("agent-http").textContent = lab.documentedQueryExample();
    var html = '<div class="verdict good"><p><strong>' + escapeHtml(answer.location) +
      "</strong> loses the most bookings at the stylist step in this sample: " +
      answer.lost_at_stylist + " sessions picked a service and never picked a stylist (" +
      lab.formatPct(answer.drop_rate) + " drop at that step).</p></div>";
    html += '<div class="table-wrap"><table class="metrics"><thead><tr><th>Location</th><th>Service picked</th><th>Stylist picked</th><th>Lost at stylist</th><th>Drop rate</th></tr></thead><tbody>';
    answer.rows.forEach(function (row) {
      html += "<tr><td data-label=\"Location\">" + escapeHtml(row.location) +
        "</td><td data-label=\"Service picked\">" + row.picked_service +
        "</td><td data-label=\"Stylist picked\">" + row.picked_stylist +
        "</td><td data-label=\"Lost at stylist\">" + row.lost_at_stylist +
        "</td><td data-label=\"Drop rate\">" + lab.formatPct(row.drop_rate) + "</td></tr>";
    });
    html += "</tbody></table></div>";
    el("agent-answer").innerHTML = html;
  }

  function bind() {
    renderSwap();
    renderFeatures();
    renderFunnel();
    renderCost();
    renderAgent();

    el("play").addEventListener("click", playStream);
    el("show-all").addEventListener("click", showAll);
    el("reset-stream").addEventListener("click", resetStream);
    el("location-filter").addEventListener("change", renderFunnel);
    el("events").addEventListener("input", renderCost);
    el("hosted-bill").addEventListener("input", renderCost);
    el("self-bill").addEventListener("input", renderCost);
    el("reset-cost").addEventListener("click", function () {
      el("events").value = "5";
      el("hosted-bill").value = "";
      el("self-bill").value = "";
      renderCost();
    });
    el("use-ben-bill").addEventListener("click", function () {
      el("hosted-bill").value = "3000";
      el("self-bill").value = "200";
      renderCost();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bind);
  } else {
    bind();
  }
})();
