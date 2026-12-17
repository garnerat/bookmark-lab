// Maplewood Family Dental decision desk. All scoring is DecisionLab in model.js.
(function () {
  "use strict";

  var lab = globalThis.DecisionLab;
  var state = {
    tab: "route",
    routeText: lab.routeMessages[0].text,
    routeSample: lab.routeMessages[0].id,
    routeOptions: lab.cloneOptions(lab.routeOptions),
    routeThreshold: lab.ROUTE_THRESHOLD,
    actionText: lab.actionMessages[0].text,
    actionSample: lab.actionMessages[0].id,
    actionThreshold: lab.ACTION_THRESHOLD,
    queueThreshold: lab.PRIORITY_THRESHOLD,
    nextCustom: 1
  };

  // Illustrative sketches of a decision-model response. Not computed, not NVIDIA's output.
  var SKETCH = {
    route: {
      model: "nvidia/nemotron-3.5-decision-8b",
      answers: {
        route: {
          type: "choice",
          choice: "urgent",
          probabilities: {
            reschedule: 0.05,
            billing: 0.04,
            urgent: 0.78,
            records: 0.04,
            new_patient: 0.04,
            complaint: 0.05
          },
          confidence: 0.78
        }
      }
    },
    action: {
      model: "nvidia/nemotron-3.5-decision-8b",
      answers: {
        action_check: {
          type: "choice",
          choice: "needs_approval",
          probabilities: {
            allow: 0.11,
            needs_approval: 0.74,
            block: 0.15
          },
          confidence: 0.74
        }
      }
    },
    queue: {
      model: "nvidia/nemotron-3.5-decision-8b",
      answers: {
        urgent: {
          type: "choice",
          choice: "urgent",
          probabilities: {
            urgent: 0.81,
            not_urgent: 0.19
          },
          confidence: 0.81
        }
      }
    }
  };

  function el(id) { return document.getElementById(id); }

  function pct(value) {
    var n = Math.round(value * 1000) / 10;
    var text = n.toFixed(1);
    if (text.endsWith(".0")) text = text.slice(0, -2);
    return text + "%";
  }

  function round3(value) {
    return Math.round(value * 1000) / 1000;
  }

  function findById(list, id) {
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function exampleCount(examples, id) {
    var n = 0;
    examples.forEach(function (row) {
      if (row.label === id) n += 1;
    });
    return n;
  }

  function setPressed(container, id) {
    var buttons = container.querySelectorAll("button");
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].setAttribute("aria-pressed", buttons[i].dataset.id === id ? "true" : "false");
    }
  }

  function fillSamples(container, messages, onPick) {
    container.replaceChildren();
    messages.forEach(function (message) {
      var button = document.createElement("button");
      button.type = "button";
      button.dataset.id = message.id;
      button.textContent = message.title;
      button.addEventListener("click", function () { onPick(message); });
      container.appendChild(button);
    });
  }

  function renderBars(container, rows, topId, mark) {
    container.replaceChildren();
    rows.forEach(function (row) {
      var block = document.createElement("div");
      block.className = "bar" + (row.id === topId ? " top" : "");
      var name = document.createElement("span");
      name.className = "bar-name";
      name.textContent = row.label || row.id;
      var value = document.createElement("span");
      value.className = "bar-pct";
      value.textContent = pct(row.p);
      var track = document.createElement("div");
      track.className = "track";
      var fill = document.createElement("span");
      fill.className = "fill";
      fill.style.width = Math.max(0, Math.min(100, row.p * 100)) + "%";
      track.appendChild(fill);
      if (mark != null) {
        var line = document.createElement("span");
        line.className = "mark";
        line.style.left = Math.max(0, Math.min(100, mark * 100)) + "%";
        track.appendChild(line);
      }
      block.append(name, value, track);
      container.appendChild(block);
    });
  }

  function renderWords(container, words, topLabel) {
    container.replaceChildren();
    if (!words.length) {
      var empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = topLabel
        ? "No single word separated the top two options."
        : "Add an option to see which words moved the score.";
      container.appendChild(empty);
      return;
    }
    var lead = document.createElement("p");
    lead.className = "hint";
    lead.textContent = "Words that pushed " + topLabel + " ahead of the runner-up. The count is how many of that option's examples contain the word. A new label with no examples counts its own words as " + lab.LABEL_HITS + ".";
    var list = document.createElement("ul");
    words.forEach(function (word) {
      var item = document.createElement("li");
      item.textContent = word.word + " — " + word.count + " in " + topLabel + ", " + word.other + " in " + word.otherLabel;
      list.appendChild(item);
    });
    container.append(lead, list);
  }

  function sumText(rows) {
    if (!rows.length) return "";
    var sum = 0;
    rows.forEach(function (row) { sum += row.p; });
    return "These " + rows.length + " probabilities sum to " + pct(sum) + ".";
  }

  function outcomeBox(node, kind, text) {
    node.className = "outcome " + kind;
    node.textContent = text;
  }

  function renderRouteOptions() {
    var list = el("route-options");
    list.replaceChildren();
    state.routeOptions.forEach(function (option, index) {
      var item = document.createElement("li");
      item.className = "option";
      var input = document.createElement("input");
      input.type = "text";
      input.value = option.label;
      input.autocomplete = "off";
      input.setAttribute("aria-label", "Option " + (index + 1) + " label");
      input.addEventListener("input", function () {
        option.label = input.value;
        updateRoute();
      });
      var meta = document.createElement("span");
      meta.className = "meta";
      var count = exampleCount(lab.routeExamples, option.id);
      meta.textContent = count ? count + " labeled examples" : "No examples. Score uses the words in the label.";
      var remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Remove";
      remove.disabled = state.routeOptions.length < 2;
      remove.addEventListener("click", function () {
        state.routeOptions.splice(index, 1);
        renderRouteOptions();
        updateRoute();
      });
      item.append(input, remove, meta);
      list.appendChild(item);
    });
  }

  function updateRoute() {
    var decision = lab.decideRoute(state.routeText, state.routeOptions, state.routeThreshold);
    var top = decision.top;
    el("route-threshold-out").textContent = pct(state.routeThreshold);
    if (!top) {
      outcomeBox(el("route-outcome"), "warn", "Add an option before this message can be scored.");
      el("route-bars").replaceChildren();
      el("route-sum").textContent = "";
      el("route-words").replaceChildren();
      el("route-log").textContent = "";
      renderCall();
      return;
    }
    if (decision.outcome === "auto") {
      outcomeBox(el("route-outcome"), "good", "Auto-route to " + (top.label || top.id) + ". " + pct(top.p) + " is at or above the " + pct(state.routeThreshold) + " line.");
    } else {
      outcomeBox(el("route-outcome"), "warn", "Send to the front desk. " + (top.label || top.id) + " leads at " + pct(top.p) + ", under the " + pct(state.routeThreshold) + " line.");
    }
    renderBars(el("route-bars"), decision.scored.rows, top.id, state.routeThreshold);
    el("route-sum").textContent = sumText(decision.scored.rows);
    renderWords(el("route-words"), decision.words, top.label || top.id);
    el("route-log").textContent = JSON.stringify({
      office: lab.office,
      sample: state.routeSample || "typed",
      choice: top.id,
      label: top.label,
      p: round3(top.p),
      threshold: state.routeThreshold,
      outcome: decision.outcome === "auto" ? "auto-route" : "front-desk"
    }, null, 2);
    renderCall();
  }

  function updateAction() {
    var options = lab.actionOptions;
    var decision = lab.decideAction(state.actionText, options, state.actionThreshold);
    var top = decision.top;
    var allow = findById(decision.scored.rows, "allow");
    var block = findById(decision.scored.rows, "block");
    el("action-threshold-out").textContent = pct(state.actionThreshold);
    if (decision.hits.length) {
      el("action-risk").textContent = "Risky: " + decision.hits.join(", ") + ". Allow needs " + pct(decision.strict) + " instead of " + pct(decision.threshold) + ".";
    } else {
      el("action-risk").textContent = "No risky words in this action. The routine line is " + pct(decision.threshold) + ".";
    }
    if (decision.outcome === "allow") {
      outcomeBox(el("action-outcome"), "good", "Allow. The agent may do this. Allow is " + pct(allow.p) + ", at or above the " + pct(decision.bar) + " line.");
    } else if (decision.outcome === "block") {
      outcomeBox(el("action-outcome"), "bad", "Block. Do not do this. Block leads at " + pct(block.p) + ", at or above the " + pct(lab.BLOCK_FLOOR) + " floor.");
    } else if (top && top.id === "allow" && decision.risky) {
      outcomeBox(el("action-outcome"), "warn", "Needs approval. Allow is " + pct(allow.p) + ", which clears the routine line of " + pct(decision.threshold) + ". This action is risky, so the line is " + pct(decision.strict) + ".");
    } else if (top && top.id === "allow") {
      outcomeBox(el("action-outcome"), "warn", "Needs approval. Allow leads at " + pct(allow.p) + ", under the " + pct(decision.bar) + " line.");
    } else {
      outcomeBox(el("action-outcome"), "warn", "Needs approval. " + (top ? top.label + " leads at " + pct(top.p) + ". " : "") + "A person at the front desk confirms it before it goes out.");
    }
    renderBars(el("action-bars"), decision.scored.rows, top ? top.id : "", decision.bar);
    el("action-sum").textContent = sumText(decision.scored.rows);
    renderWords(el("action-words"), decision.words, top ? top.label : "");
    el("action-log").textContent = JSON.stringify({
      office: lab.office,
      sample: state.actionSample || "typed",
      choice: top ? top.id : null,
      p: top ? round3(top.p) : null,
      risky: decision.risky,
      threshold: decision.bar,
      outcome: decision.outcome
    }, null, 2);
    renderCall();
  }

  function updateQueue() {
    var ranked = lab.rankTickets(lab.tickets);
    var line = state.queueThreshold;
    var paging = 0;
    el("queue-threshold-out").textContent = pct(line);
    var list = el("queue-list");
    list.replaceChildren();
    ranked.forEach(function (ticket, index) {
      var page = ticket.pUrgent + 1e-12 >= line;
      if (page) paging += 1;
      var article = document.createElement("article");
      article.className = "ticket " + (page ? "page" : "wait");
      var tag = document.createElement("p");
      tag.className = "tag " + (page ? "page" : "wait");
      tag.textContent = page ? "Page the on-call dentist" : "Front-desk queue";
      var title = document.createElement("h3");
      title.textContent = (index + 1) + ". " + ticket.title;
      var body = document.createElement("p");
      body.textContent = ticket.text;
      var meta = document.createElement("p");
      meta.className = "hint";
      meta.textContent = "P(urgent) " + pct(ticket.pUrgent) + ". Top desk is " + ticket.top.label + " at " + pct(ticket.top.p) + ".";
      var track = document.createElement("div");
      track.className = "track";
      var fill = document.createElement("span");
      fill.className = "fill";
      fill.style.width = Math.max(0, Math.min(100, ticket.pUrgent * 100)) + "%";
      var mark = document.createElement("span");
      mark.className = "mark";
      mark.style.left = Math.max(0, Math.min(100, line * 100)) + "%";
      track.append(fill, mark);
      article.append(tag, title, body, meta, track);
      list.appendChild(article);
    });
    outcomeBox(
      el("queue-summary"),
      paging ? "warn" : "good",
      paging
        ? paging + " of " + ranked.length + " tickets are at or above " + pct(line) + " and would page the on-call dentist."
        : "None of the " + ranked.length + " tickets reach " + pct(line) + ". The queue stays with the front desk."
    );
    renderCall();
  }

  function criterionFor(option, presets) {
    var preset = findById(presets, option.id);
    if (preset && preset.label === option.label && preset.criterion) return preset.criterion;
    return option.label || option.id;
  }

  function criteriaMap(options, presets) {
    var used = Object.create(null);
    var map = {};
    options.forEach(function (option) {
      var key = option.id;
      if (!/^[a-z][a-z0-9_]{0,40}$/.test(key)) {
        key = String(option.label || "option").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "option";
      }
      var base = key;
      var n = 2;
      while (used[key]) {
        key = base + "_" + n;
        n += 1;
      }
      used[key] = 1;
      map[key] = criterionFor(option, presets);
    });
    return map;
  }

  function renderCall() {
    var request;
    var sketch = SKETCH[state.tab];
    if (state.tab === "action") {
      request = {
        model: "nvidia/nemotron-3.5-decision-8b",
        state: state.actionText,
        questions: {
          action_check: {
            type: "choice",
            criteria: criteriaMap(lab.actionOptions, lab.actionOptions)
          }
        }
      };
    } else if (state.tab === "queue") {
      var topTicket = lab.rankTickets(lab.tickets)[0];
      request = {
        model: "nvidia/nemotron-3.5-decision-8b",
        state: topTicket.text,
        questions: {
          urgent: {
            type: "choice",
            criteria: {
              urgent: "Pain, swelling, bleeding, fever, or a tooth that needs a person today.",
              not_urgent: "Scheduling, billing, records, a new patient, or a complaint that can wait."
            }
          }
        }
      };
    } else {
      request = {
        model: "nvidia/nemotron-3.5-decision-8b",
        state: state.routeText,
        questions: {
          route: {
            type: "choice",
            criteria: criteriaMap(state.routeOptions, lab.routeOptions)
          }
        }
      };
    }
    el("request-json").textContent = JSON.stringify(request, null, 2);
    el("response-json").textContent = JSON.stringify(sketch, null, 2);
  }

  function renderExampleGroups(container, examples, options) {
    container.replaceChildren();
    options.forEach(function (option) {
      var group = document.createElement("div");
      group.className = "example-group";
      var title = document.createElement("h3");
      var rows = examples.filter(function (row) { return row.label === option.id; });
      title.textContent = option.label + " (" + rows.length + ")";
      var list = document.createElement("ul");
      rows.forEach(function (row) {
        var item = document.createElement("li");
        item.textContent = row.text;
        list.appendChild(item);
      });
      group.append(title, list);
      container.appendChild(group);
    });
  }

  function showTab(name) {
    state.tab = name;
    ["route", "action", "queue"].forEach(function (tab) {
      var on = tab === name;
      el("tab-" + tab).setAttribute("aria-selected", on ? "true" : "false");
      el("panel-" + tab).hidden = !on;
    });
    renderCall();
  }

  fillSamples(el("route-samples"), lab.routeMessages, function (message) {
    state.routeText = message.text;
    state.routeSample = message.id;
    el("route-text").value = message.text;
    setPressed(el("route-samples"), message.id);
    updateRoute();
  });
  fillSamples(el("action-samples"), lab.actionMessages, function (message) {
    state.actionText = message.text;
    state.actionSample = message.id;
    el("action-text").value = message.text;
    setPressed(el("action-samples"), message.id);
    updateAction();
  });

  el("route-text").value = state.routeText;
  el("action-text").value = state.actionText;
  el("route-threshold").value = String(state.routeThreshold);
  el("action-threshold").value = String(state.actionThreshold);
  el("queue-threshold").value = String(state.queueThreshold);
  setPressed(el("route-samples"), state.routeSample);
  setPressed(el("action-samples"), state.actionSample);

  el("route-text").addEventListener("input", function () {
    state.routeText = el("route-text").value;
    var match = null;
    lab.routeMessages.forEach(function (message) {
      if (message.text === state.routeText) match = message.id;
    });
    state.routeSample = match;
    setPressed(el("route-samples"), match);
    updateRoute();
  });
  el("action-text").addEventListener("input", function () {
    state.actionText = el("action-text").value;
    var match = null;
    lab.actionMessages.forEach(function (message) {
      if (message.text === state.actionText) match = message.id;
    });
    state.actionSample = match;
    setPressed(el("action-samples"), match);
    updateAction();
  });
  el("route-threshold").addEventListener("input", function () {
    state.routeThreshold = Number(el("route-threshold").value);
    updateRoute();
  });
  el("action-threshold").addEventListener("input", function () {
    state.actionThreshold = Number(el("action-threshold").value);
    updateAction();
  });
  el("queue-threshold").addEventListener("input", function () {
    state.queueThreshold = Number(el("queue-threshold").value);
    updateQueue();
  });
  el("add-option").addEventListener("click", function () {
    var created = "custom-" + state.nextCustom;
    state.nextCustom += 1;
    state.routeOptions.push({ id: created, label: "Referral", criterion: "Referral" });
    renderRouteOptions();
    var inputs = el("route-options").querySelectorAll("input");
    var last = inputs[inputs.length - 1];
    if (last) {
      last.focus();
      last.select();
    }
    updateRoute();
  });
  el("reset-options").addEventListener("click", function () {
    state.routeOptions = lab.cloneOptions(lab.routeOptions);
    renderRouteOptions();
    updateRoute();
  });
  el("tab-route").addEventListener("click", function () { showTab("route"); });
  el("tab-action").addEventListener("click", function () { showTab("action"); });
  el("tab-queue").addEventListener("click", function () { showTab("queue"); });

  el("route-count").textContent = String(lab.routeExamples.length);
  el("action-count").textContent = String(lab.actionExamples.length);
  renderExampleGroups(el("route-example-list"), lab.routeExamples, lab.routeOptions);
  renderExampleGroups(el("action-example-list"), lab.actionExamples, lab.actionOptions);
  renderRouteOptions();
  updateRoute();
  updateAction();
  updateQueue();
  showTab("route");
})();
