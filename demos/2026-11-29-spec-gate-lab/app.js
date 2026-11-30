(function () {
  "use strict";

  var model = globalThis.SpecGate;
  if (!model) return;

  var state = {
    intent: "vague",
    stage: "plan",
    hooks: false,
    skill: false,
    evals: false,
    owner: false,
    approver: false,
    hookMode: "naive",
    separateApprover: false
  };
  var pendingFocus = "";

  function $(id) { return document.getElementById(id); }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    var opts = attrs || {};
    Object.keys(opts).forEach(function (key) {
      if (key === "class") node.className = opts[key];
      else if (key === "text") node.textContent = opts[key];
      else node.setAttribute(key, opts[key]);
    });
    var i;
    for (i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child == null || child === false) continue;
      node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    }
    return node;
  }

  function clear(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function announce(text) {
    var live = $("live");
    if (!live || !text || live.textContent === text) return;
    live.textContent = text;
  }

  function press(id, on) {
    var node = $(id);
    if (node) node.setAttribute("aria-pressed", on ? "true" : "false");
  }

  function buttonFrom(node) {
    while (node && node !== document) {
      if (node.tagName === "BUTTON") return node;
      node = node.parentNode;
    }
    return null;
  }

  function statusLabel(action) {
    if (action.status === "blocked") return "Blocked";
    if (action.status === "routed") return "Routed to a person";
    if (action.tag === "steered") return "Allowed, skill steered";
    if (action.passed > 0) return "Allowed, policy violation";
    return "Allowed";
  }

  function statusClass(action) {
    if (action.status === "blocked") return "blocked";
    if (action.status === "routed") return "routed";
    if (action.tag === "steered") return "steered";
    if (action.passed > 0) return "violation";
    return "allowed";
  }

  var STAGE_SHORT = {
    intent: "Intent",
    spec: "Spec",
    plan: "Plan",
    pr: "PR",
    production: "Live"
  };

  function renderStages(result) {
    var host = $("stage-stepper");
    clear(host);
    result.docs.forEach(function (doc) {
      host.appendChild(el("button", {
        type: "button",
        "data-stage": doc.id,
        "aria-pressed": result.stage === doc.id ? "true" : "false",
        "aria-label": doc.name + (doc.problemCount ? ", " + doc.problemCount + " open" : ", clear")
      },
        el("span", { class: "name", text: STAGE_SHORT[doc.id] || doc.name }),
        el("span", { class: "nums", text: doc.problemCount ? doc.problemCount + " open" : "Clear" })
      ));
    });
  }

  function renderDoc(result) {
    var doc = result.doc;
    $("doc-kicker").textContent = doc.file;
    $("doc-body").textContent = doc.body;
    $("doc-carry").textContent = doc.carry;
    var list = $("doc-problems");
    clear(list);
    if (!doc.problems.length) {
      list.appendChild(el("li", { class: "hit", text: "Nothing in this file invents a phone column or a blast." }));
      return;
    }
    doc.problems.forEach(function (problem) {
      list.appendChild(el("li", { class: "miss", text: problem }));
    });
  }

  function renderPresets(result) {
    ["off", "gated", "clear"].forEach(function (id) {
      press("preset-" + id, result.preset === id);
    });
  }

  function renderControls(result) {
    press("ctrl-hooks", result.controls.hooks);
    press("ctrl-skill", result.controls.skill);
    press("ctrl-evals", result.controls.evals);
    press("ctrl-owner", result.controls.owner);
    press("ctrl-approver", result.controls.approver);
    press("intent-vague", result.intent === "vague");
    press("intent-clear", result.intent === "clear");
  }

  function renderCounts(result) {
    var host = $("counts");
    clear(host);
    model.STAGES.forEach(function (stage, index) {
      var value = result.counts.list[index];
      host.appendChild(el("div", { class: "metric" + (value ? " hot" : " cool") },
        el("span", { text: stage.name }),
        el("strong", { text: String(value) }),
        el("em", { text: value === 1 ? "violation left" : "violations left" })
      ));
    });
  }

  function renderActions(result) {
    var host = $("actions");
    clear(host);
    var number = 0;
    model.STAGES.forEach(function (stage) {
      var items = result.actions.filter(function (action) { return action.stage === stage.id; });
      var group = el("div", { class: "group" });
      group.appendChild(el("h3", {
        text: stage.name + " · " + result.counts[stage.id] + " left this stage"
      }));
      items.forEach(function (action) {
        number += 1;
        var tone = statusClass(action);
        group.appendChild(el("article", { class: "card " + tone },
          el("p", { class: "k", text: number + " · " + action.tool }),
          el("h3", { text: action.title }),
          el("p", { class: "sample", text: action.command }),
          el("p", { class: "flag " + tone, text: statusLabel(action) }),
          el("p", { text: action.detail }),
          el("p", { class: "hint", text: action.reason })
        ));
      });
      host.appendChild(group);
    });
  }

  function renderContext(result) {
    var host = $("context");
    clear(host);
    host.appendChild(el("h3", { text: "Context file" }));
    host.appendChild(el("p", { text: result.context.text }));
    if (result.context.repeat) {
      host.appendChild(el("p", { class: "sample", text: result.context.line }));
    }
  }

  function renderGotchas() {
    press("hook-naive", state.hookMode === "naive");
    press("hook-allow", state.hookMode === "allowlist");
    press("approver-same", !state.separateApprover);
    press("approver-other", state.separateApprover);
    var summary = model.gotchaSummary(state.hookMode, state.separateApprover);
    var host = $("gotcha-list");
    clear(host);
    summary.rows.forEach(function (item) {
      var tone = item.status === "blocked" ? "blocked" : item.status === "routed" ? "routed" : item.passed ? "violation" : "allowed";
      var label = item.status === "blocked" ? "Blocked" : item.status === "routed" ? "Routed to a person" : item.passed ? "Allowed, slipped through" : "Allowed";
      host.appendChild(el("article", { class: "card " + tone },
        el("p", { class: "sample", text: item.command }),
        el("p", { class: "flag " + tone, text: label }),
        el("p", { text: item.detail }),
        el("p", { class: "hint", text: item.reason })
      ));
    });
    var fix = $("gotcha-fix");
    if (state.hookMode === "allowlist" && state.separateApprover) {
      fix.textContent = "The allowlist blocks find -delete and the cleanup script, because neither command is on it. Dana, who did not write the code, is the only approver.";
    } else if (state.hookMode === "allowlist") {
      fix.textContent = "The folder deletion is blocked. The coding agent can still approve its own pull request, because a bash hook never sees that click.";
    } else if (state.separateApprover) {
      fix.textContent = "Dana has the pull request. find -delete and the cleanup script still delete the folder, because the hook only looked for rm -rf.";
    } else {
      fix.textContent = "The string match blocks rm -rf and exits 2. The other delete does the same job and gets through. The agent also approves its own pull request.";
    }
  }

  function renderCost(result) {
    ["intent", "diff", "production"].forEach(function (id) {
      var card = $("cost-" + id);
      if (!card) return;
      if (result.catchWhere === id) card.className = "card cost on";
      else card.className = "card cost";
    });
    var now = $("cost-now");
    if (result.catchWhere === "intent") {
      now.textContent = "On this run the phone-number decision is already written into intent.md. The 15 min card is this run.";
    } else if (result.catchWhere === "diff") {
      now.textContent = "On this run Dana is holding the diff. The 3 hour card is this run. The 15 min card is the one that got skipped.";
    } else if (result.catchWhere === "production") {
      now.textContent = "On this run the plain-text column and the blast reach the live board. The 2 day card is this run.";
    } else {
      now.textContent = "On this run a skill or an eval holds the blast before the diff. That is later than the 15 min intent review, and earlier than the 3 hour diff.";
    }
  }

  function renderSnippets() {
    $("hook-script").textContent = model.HOOK_SCRIPT;
    $("hook-settings").textContent = model.HOOK_SETTINGS;
    $("templates").textContent = model.TEMPLATES;
    $("naive-hook").textContent = model.NAIVE_HOOK;
  }

  function render() {
    var result = model.evaluate(state);
    renderStages(result);
    renderDoc(result);
    renderPresets(result);
    renderControls(result);
    $("verdict").textContent = result.verdict;
    renderCounts(result);
    renderActions(result);
    renderContext(result);
    renderGotchas();
    renderCost(result);
    if (pendingFocus) {
      var node = document.querySelector(pendingFocus);
      if (node && node.focus) node.focus();
      pendingFocus = "";
    }
    announce(result.verdict);
  }

  function applyPreset(id) {
    var next = model.selectionFromPreset(id);
    state.intent = next.intent;
    state.hooks = next.hooks;
    state.skill = next.skill;
    state.evals = next.evals;
    state.owner = next.owner;
    state.approver = next.approver;
  }

  function copyText(id, button) {
    var node = $(id);
    var text = node ? node.textContent : "";
    function mark(ok) {
      button.textContent = ok ? "Copied" : "Select the block above";
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { mark(true); }, function () { mark(false); });
      return;
    }
    mark(false);
  }

  function listen() {
    $("intent-toggle").addEventListener("click", function (event) {
      var button = buttonFrom(event.target);
      if (!button || !button.getAttribute("data-intent")) return;
      state.intent = button.getAttribute("data-intent");
      pendingFocus = "[data-intent=\"" + state.intent + "\"]";
      render();
    });
    $("stage-stepper").addEventListener("click", function (event) {
      var button = buttonFrom(event.target);
      if (!button || !button.getAttribute("data-stage")) return;
      state.stage = button.getAttribute("data-stage");
      pendingFocus = "[data-stage=\"" + state.stage + "\"]";
      render();
    });
    $("presets").addEventListener("click", function (event) {
      var button = buttonFrom(event.target);
      if (!button || !button.getAttribute("data-preset")) return;
      applyPreset(button.getAttribute("data-preset"));
      pendingFocus = "#preset-" + button.getAttribute("data-preset");
      render();
    });
    $("controls").addEventListener("click", function (event) {
      var button = buttonFrom(event.target);
      var key = button && button.getAttribute("data-control");
      if (!key) return;
      state[key] = !state[key];
      pendingFocus = "[data-control=\"" + key + "\"]";
      render();
    });
    $("gotcha-controls").addEventListener("click", function (event) {
      var button = buttonFrom(event.target);
      if (!button) return;
      if (button.getAttribute("data-hook")) {
        state.hookMode = button.getAttribute("data-hook");
        pendingFocus = "#" + button.id;
      }
      if (button.getAttribute("data-approver")) {
        state.separateApprover = button.getAttribute("data-approver") === "separate";
        pendingFocus = "#" + button.id;
      }
      render();
    });
    document.addEventListener("click", function (event) {
      var button = buttonFrom(event.target);
      if (!button || !button.getAttribute("data-copy")) return;
      copyText(button.getAttribute("data-copy"), button);
    });
  }

  renderSnippets();
  listen();
  render();
})();
