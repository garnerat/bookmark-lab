(function () {
  "use strict";

  var model = globalThis.RsaTriage;
  if (!model) return;

  var state = model.defaultState();
  var pendingFocus = "";

  var LEVEL_NAME = { urgent: "Urgent", rotate: "Rotate", safe: "Safe" };
  var SCENARIO_SHORT = { rsa: "Rumor", quantum: "Shor", hndl: "Harvest" };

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

  function buttonFrom(node) {
    while (node && node !== document) {
      if (node.tagName === "BUTTON") return node;
      node = node.parentNode;
    }
    return null;
  }

  function press(selector, on) {
    var node = document.querySelector(selector);
    if (node) node.setAttribute("aria-pressed", on ? "true" : "false");
  }

  function renderSummary(result) {
    $("counter").textContent = result.need + " of " + result.total + " assets need action";
    $("count-urgent").textContent = String(result.counts.urgent);
    $("count-rotate").textContent = String(result.counts.rotate);
    $("count-safe").textContent = String(result.counts.safe);
    $("scenario-note").textContent = result.scenarioNote;
    model.SCENARIOS.forEach(function (item) {
      press("[data-scenario=\"" + item.id + "\"]", item.id === result.scenario);
    });
    press("[data-filter=\"all\"]", state.filter === "all");
    press("[data-filter=\"action\"]", state.filter === "action");
  }

  function renderBoard(result) {
    var host = $("board");
    clear(host);
    var shown = 0;
    result.rows.forEach(function (row) {
      if (state.filter === "action" && row.level === "safe") return;
      shown += 1;
      var choices = el("div", {
        class: "choices",
        role: "group",
        "aria-label": "Algorithm for " + row.name
      });
      row.options.forEach(function (option) {
        choices.appendChild(el("button", {
          type: "button",
          "data-asset": row.id,
          "data-option": option.id,
          "aria-pressed": option.id === row.optionId ? "true" : "false"
        }, option.label));
      });
      host.appendChild(el("article", {
        class: "card asset " + row.level,
        id: "asset-" + row.id
      },
        el("div", { class: "asset-top" },
          el("span", { class: "flag " + row.level, text: LEVEL_NAME[row.level] }),
          el("span", { class: "badge", text: row.badge })
        ),
        el("h3", { text: row.name }),
        el("p", { class: "where", text: row.where }),
        el("p", { class: "kindline" },
          el("span", { class: "kind", text: row.kindLabel }),
          " · " + row.optionLabel
        ),
        el("p", { class: "detail", text: row.detail }),
        el("p", { class: "reason", text: row.reason }),
        choices
      ));
    });
    $("board-empty").hidden = shown !== 0;
  }

  function levelList(levels, scenario) {
    var order = ["rsa", "quantum", "hndl"];
    var list = el("ul", { class: "level-list" });
    order.forEach(function (id) {
      var item = el("li", { class: id === scenario ? "on" : "" },
        el("span", { class: "flag " + levels[id], text: LEVEL_NAME[levels[id]] }),
        el("span", { class: "level-name", text: SCENARIO_SHORT[id] })
      );
      list.appendChild(item);
    });
    return list;
  }

  function renderLesson(lesson, scenario) {
    var rows = el("div", { class: "compare" });
    lesson.rows.forEach(function (row) {
      rows.appendChild(el("article", { class: "card mini" + (row.selected ? " on" : "") },
        el("h3", { text: row.label }),
        row.selected ? el("p", { class: "hint", text: "Current setting" }) : null,
        levelList(row.levels, scenario)
      ));
    });
    return el("section", { class: "lesson" },
      el("h3", { text: lesson.title }),
      el("p", { text: lesson.text }),
      rows,
      el("p", { class: "hint", text: lesson.current })
    );
  }

  function renderLessons(result) {
    var host = $("lessons");
    clear(host);
    ["ecc", "fs", "aes", "sig"].forEach(function (key) {
      host.appendChild(renderLesson(result.lessons[key], result.scenario));
    });
  }

  function renderActions(result) {
    var host = $("actions");
    clear(host);
    if (!result.top.length) {
      host.appendChild(el("p", {
        text: "Nothing in the current inventory needs action under this scenario. The other scenarios may still disagree. Switch to them before you call the firm done."
      }));
    }
    result.top.forEach(function (action, index) {
      host.appendChild(el("article", { class: "card action " + action.level },
        el("p", { class: "k", text: (index + 1) + " · " + LEVEL_NAME[action.level] + " · effort " + action.effort }),
        el("h3", { text: action.title }),
        el("p", { text: action.detail }),
        el("p", { class: "hint", text: action.name })
      ));
    });
    var rest = result.actions.length - result.top.length;
    var more = $("more");
    if (rest > 0) {
      var names = result.actions.slice(5).map(function (action) { return action.name; });
      more.hidden = false;
      more.textContent = rest + " more " + (rest === 1 ? "asset needs" : "assets need") + " action beyond these five: " + names.join(", ") + ".";
    } else {
      more.hidden = true;
      more.textContent = "";
    }
  }

  function render() {
    var result = model.evaluate(state);
    renderSummary(result);
    renderBoard(result);
    renderLessons(result);
    renderActions(result);
    if (pendingFocus) {
      var node = document.querySelector(pendingFocus);
      if (node && node.focus) node.focus();
      pendingFocus = "";
    }
    announce(result.scenarioName + ". " + result.need + " of " + result.total + " assets need action. " + result.counts.urgent + " urgent, " + result.counts.rotate + " rotate, " + result.counts.safe + " safe.");
  }

  function listen() {
    $("scenarios").addEventListener("click", function (event) {
      var button = buttonFrom(event.target);
      var id = button && button.getAttribute("data-scenario");
      if (!id) return;
      state.scenario = id;
      pendingFocus = "[data-scenario=\"" + id + "\"]";
      render();
    });
    $("filters").addEventListener("click", function (event) {
      var button = buttonFrom(event.target);
      var id = button && button.getAttribute("data-filter");
      if (!id) return;
      state.filter = id;
      pendingFocus = "[data-filter=\"" + id + "\"]";
      render();
    });
    $("board").addEventListener("click", function (event) {
      var button = buttonFrom(event.target);
      if (!button) return;
      var asset = button.getAttribute("data-asset");
      var option = button.getAttribute("data-option");
      if (!asset || !option) return;
      state.choices[asset] = option;
      pendingFocus = "[data-asset=\"" + asset + "\"][data-option=\"" + option + "\"]";
      render();
    });
    $("reset").addEventListener("click", function () {
      var scenario = state.scenario;
      state = model.defaultState();
      state.scenario = scenario;
      pendingFocus = "#reset";
      render();
    });
  }

  listen();
  render();
})();
