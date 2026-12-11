(function () {
  "use strict";

  var lab = globalThis.AgentGovernanceLab;
  var defaults = lab.defaults();
  var state = { mode: defaults.mode, intervention: defaults.intervention };

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function readHash() {
    var raw = String(location.hash || "").replace(/^#/, "");
    var parts = raw.split("/");
    if (parts.length !== 2) return;
    var mode = parts[0];
    var intervention = parts[1];
    var known = lab.INTERVENTIONS[mode];
    if (!known) return;
    var i;
    for (i = 0; i < known.length; i++) {
      if (known[i].id === intervention) {
        state.mode = mode;
        state.intervention = intervention;
        return;
      }
    }
  }

  function writeHash() {
    var next = "#" + state.mode + "/" + state.intervention;
    if (location.hash !== next) history.replaceState(null, "", next);
  }

  function interventionAllowed(mode, id) {
    var list = lab.INTERVENTIONS[mode];
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].id === id) return true;
    }
    return false;
  }

  function setMode(mode) {
    if (!lab.INTERVENTIONS[mode]) return;
    state.mode = mode;
    if (!interventionAllowed(mode, state.intervention)) state.intervention = lab.INTERVENTIONS[mode][0].id;
    render();
  }

  function setIntervention(id) {
    if (!interventionAllowed(state.mode, id)) return;
    state.intervention = id;
    render();
  }

  function renderModes() {
    var buttons = document.querySelectorAll("#modes button");
    var i;
    for (i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute("data-mode") === state.mode;
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
    var blurbs = document.querySelectorAll("[data-blurb]");
    for (i = 0; i < blurbs.length; i++) {
      blurbs[i].classList.toggle("is-on", blurbs[i].getAttribute("data-blurb") === state.mode);
    }
    var cited = document.querySelectorAll("[data-cited]");
    for (i = 0; i < cited.length; i++) {
      cited[i].classList.toggle("is-on", cited[i].getAttribute("data-cited") === state.mode);
    }
  }

  function sameButtons(root, ids) {
    var buttons = root.querySelectorAll("button");
    if (buttons.length !== ids.length) return false;
    var i;
    for (i = 0; i < ids.length; i++) {
      if (buttons[i].getAttribute("data-intervention") !== ids[i]) return false;
    }
    return true;
  }

  function paintIntervention(root) {
    var buttons = root.querySelectorAll("button");
    var i;
    for (i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute("data-intervention") === state.intervention;
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function renderInterventions() {
    var list = lab.INTERVENTIONS[state.mode];
    var root = document.getElementById("interventions");
    var ids = [];
    var i;
    for (i = 0; i < list.length; i++) ids.push(list[i].id);
    if (sameButtons(root, ids)) {
      paintIntervention(root);
      return;
    }
    var html = "";
    for (i = 0; i < list.length; i++) {
      var item = list[i];
      var pressed = item.id === state.intervention ? "true" : "false";
      var span = list.length % 2 === 1 && i === list.length - 1 ? " span-2" : "";
      html += '<button type="button" class="' + span.trim() + '" data-intervention="' + esc(item.id) + '" aria-pressed="' + pressed + '">' + esc(item.label) + "</button>";
    }
    root.innerHTML = html;
  }

  function stat(entry) {
    return '<article class="stat"><span>' + esc(entry.label) + '</span><strong>' + esc(entry.value) + "</strong><p>" + esc(entry.note) + "</p></article>";
  }

  function renderMeters(result) {
    var html = "";
    var i;
    for (i = 0; i < result.meters.length; i++) {
      var meter = result.meters[i];
      html += '<div class="meter-block"><p><strong>' + esc(meter.label) + "</strong></p>";
      var width = Math.max(0, Math.min(100, meter.pct));
      html += '<div class="meter ' + esc(meter.tone) + '" role="img" aria-label="' + esc(meter.text) + '"><div class="meter-fill" style="width:' + width + '%"></div>' + (width === 0 ? '<span class="meter-zero">0</span>' : "") + "</div>";
      html += '<p class="hint">' + esc(meter.text) + " <span class=\"tag sim\">Simulated</span></p></div>";
    }
    document.getElementById("meters").innerHTML = html;
  }

  function renderBars(result) {
    if (!result.bars) {
      document.getElementById("bars").innerHTML = "";
      return;
    }
    var html = '<div class="bars" role="img" aria-label="' + esc(result.bars.caption) + '">';
    var i;
    for (i = 0; i < result.bars.items.length; i++) {
      var bar = result.bars.items[i];
      html += '<div class="bar ' + esc(bar.tone) + '">';
      html += '<span class="bar-n">' + esc(bar.value) + "</span>";
      html += '<span class="bar-track"><span class="bar-fill" style="height:' + Math.max(0, Math.min(100, bar.heightPct)) + '%"></span></span>';
      html += '<span class="bar-d">' + esc(bar.short) + "</span>";
      html += "</div>";
    }
    html += "</div><p class=\"hint\">" + esc(result.bars.caption) + "</p>";
    document.getElementById("bars").innerHTML = html;
  }

  function renderCompare(result) {
    var root = document.getElementById("compare");
    var ids = [];
    var i;
    for (i = 0; i < result.comparison.length; i++) ids.push(result.comparison[i].id);
    if (!sameButtons(root, ids)) {
      var html = "";
      for (i = 0; i < result.comparison.length; i++) {
        var item = result.comparison[i];
        html += '<button type="button" data-intervention="' + esc(item.id) + '" aria-pressed="false"><span>' + esc(item.label) + '</span><strong>' + esc(item.stat) + "</strong></button>";
      }
      root.innerHTML = html;
    } else {
      for (i = 0; i < result.comparison.length; i++) {
        var strong = root.querySelectorAll("button")[i].querySelector("strong");
        if (strong) strong.textContent = result.comparison[i].stat;
      }
    }
    paintIntervention(root);
  }

  function lineHtml(line) {
    return '<div class="line ' + esc(line.tone) + '"><p>' + esc(line.text) + "</p></div>";
  }

  function renderDays(result) {
    if (!result.days.length) {
      document.getElementById("days").innerHTML = "";
      return;
    }
    var html = "";
    var i;
    var j;
    for (i = 0; i < result.days.length; i++) {
      var day = result.days[i];
      html += '<details class="day ' + esc(day.barTone || "neutral") + '" id="day-' + esc(day.name) + '"' + (day.open ? " open" : "") + ">";
      html += "<summary><strong>" + esc(day.name) + '</strong><span class="kicker">' + esc(day.summary) + "</span></summary>";
      html += '<div class="body">';
      for (j = 0; j < day.lines.length; j++) html += lineHtml(day.lines[j]);
      html += "</div></details>";
    }
    document.getElementById("days").innerHTML = html;
  }

  function renderList(result) {
    if (!result.list) {
      document.getElementById("list").innerHTML = "";
      return;
    }
    var html = "<h3>" + esc(result.list.caption) + "</h3>";
    var i;
    var j;
    for (i = 0; i < result.list.items.length; i++) {
      var item = result.list.items[i];
      var nested = item.lines && item.lines.length;
      if (nested) {
        html += '<details class="item ' + esc(item.tone) + '" open>';
        html += "<summary><strong>" + esc(item.title) + '</strong><span class="kicker">' + esc(item.meta) + "</span></summary>";
        html += '<div class="body">';
        for (j = 0; j < item.lines.length; j++) html += lineHtml(item.lines[j]);
        html += "</div></details>";
      } else {
        html += '<article class="item ' + esc(item.tone) + '"><div class="body">';
        html += "<p><strong>" + esc(item.title) + "</strong></p>";
        html += '<p class="kicker">' + esc(item.meta) + "</p>";
        if (item.text) html += "<p>" + esc(item.text) + "</p>";
        html += "</div></article>";
      }
    }
    document.getElementById("list").innerHTML = html;
  }

  function render() {
    var result = lab.run(state.mode, state.intervention);
    writeHash();
    renderModes();
    renderInterventions();
    var bar = document.getElementById("livebar");
    bar.className = "livebar " + result.tone;
    document.getElementById("live-headline").textContent = result.headline;
    document.getElementById("live-detail").textContent = result.detail;
    document.getElementById("seed-line").textContent = "Seed " + result.seed + ". A simulated week at " + lab.COMPANY + " It is not Anthropic’s data.";
    var html = "";
    var i;
    for (i = 0; i < result.stats.length; i++) html += stat(result.stats[i]);
    document.getElementById("stats").innerHTML = html;
    renderMeters(result);
    renderBars(result);
    renderCompare(result);
    renderDays(result);
    renderList(result);
    document.getElementById("arithmetic").textContent = result.arithmetic;
    if (!firstPaint || openedFromHash) {
      document.getElementById("live-headline").scrollIntoView({ block: "start" });
    }
    firstPaint = false;
    openedFromHash = false;
  }

  var openedFromHash = /^#[a-z]+\/[a-z0-9-]+$/.test(location.hash);
  var firstPaint = true;

  document.body.classList.add("js");
  document.getElementById("modes").addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    setMode(button.getAttribute("data-mode"));
  });
  document.getElementById("interventions").addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    setIntervention(button.getAttribute("data-intervention"));
  });
  document.getElementById("compare").addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    setIntervention(button.getAttribute("data-intervention"));
  });

  readHash();
  render();
})();
