(function () {
  "use strict";

  var model = globalThis.EffortDial;
  if (!model) return;

  var start = model.selectionFromPreset("loop");
  var state = { interview: start.interview, effort: start.effort };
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

  function copyEffort(effort) {
    var next = {};
    Object.keys(effort).forEach(function (key) { next[key] = effort[key]; });
    return next;
  }

  function renderCurve(task) {
    var curve = el("div", { class: "curve" });
    task.bars.forEach(function (bar) {
      var fill = el("span", { class: "fill" });
      fill.style.height = bar.pct + "%";
      curve.appendChild(el("div", {
        class: bar.selected ? "col on" : "col"
      },
        el("div", { class: "track", "aria-hidden": "true" }, fill),
        el("span", { text: bar.name }),
        el("span", { class: "tick", text: bar.catchText })
      ));
    });
    return curve;
  }

  function renderChecks(items) {
    var list = el("ul", { class: "checks" });
    items.forEach(function (item) {
      list.appendChild(el("li", { class: item.caught ? "hit" : "miss" },
        el("strong", { text: item.caught ? "Caught" : "Missed" }),
        " ",
        item.name + ". " + item.detail
      ));
    });
    return list;
  }

  function renderTasks(result) {
    var host = $("tasks");
    clear(host);
    result.tasks.forEach(function (task) {
      var levels = el("div", { class: "levels", role: "group", "aria-label": "Effort for " + task.name });
      model.LEVELS.forEach(function (level) {
        levels.appendChild(el("button", {
          type: "button",
          "data-task": task.id,
          "data-effort": level.id,
          "aria-pressed": task.levelId === level.id ? "true" : "false",
          text: level.name
        }));
      });
      var fitLabel = task.cases >= 100 ? " first-pass fit" : " hidden cases";
      var card = el("article", { class: "card" + (task.warn ? " warn" : ""), id: "task-" + task.id },
        el("p", { class: "k", text: task.kind }),
        el("h3", { text: task.name }),
        el("p", { text: task.request }),
        el("p", { class: "hint", text: task.why })
      );
      if (task.id === "sketch") {
        card.appendChild(el("button", {
          type: "button",
          "data-interview": "1",
          "aria-pressed": result.interview ? "true" : "false",
          text: result.interview ? "Interview on" : "Interview off"
        }));
        card.appendChild(el("p", {
          class: "hint",
          text: result.interview
            ? "Nora answered the missing questions: 30 days, home and small commercial, no email, no chart. Higher effort now stays on that list."
            : "The request is still one sentence. Turn the interview on and the sketch stops inventing the rest."
        }));
      }
      card.appendChild(levels);
      card.appendChild(el("p", { class: "stats" },
        el("strong", { text: model.formatMinutes(task.minutes) }),
        " · ",
        el("strong", { text: model.formatUnits(task.units) }),
        " · ",
        el("strong", { text: task.catchText }),
        fitLabel
      ));
      card.appendChild(el("p", {
        class: task.assumptions >= 12 ? "hint warn-text" : "hint",
        text: "Assumptions made for you: " + task.assumptions + ". Expected rework if this pass ships: " + model.formatMinutes(task.rework) + "."
      }));
      card.appendChild(renderCurve(task));
      card.appendChild(el("p", { class: "hint", text: task.caption }));
      card.appendChild(el("p", { text: task.note }));
      if (task.id === "sanitizer") {
        card.appendChild(el("p", {},
          el("a", { href: "#suite", text: "Show the eight vectors" })
        ));
      }
      if (task.id === "review") {
        card.appendChild(renderChecks(result.review.items));
      }
      host.appendChild(card);
    });
  }

  function renderSuite(result) {
    var host = $("suite-list");
    var suite = result.sanitizer;
    clear(host);
    $("suite-now").textContent = "This dial, " + suite.levelName + ", catches " + suite.catchText + ".";
    suite.items.forEach(function (item) {
      var card = el("article", { class: "vector " + (item.caught ? "hit" : "miss") },
        el("p", { class: "k", text: item.caught ? "Caught" : "Missed" }),
        el("h3", { text: item.name }),
        el("p", { class: "sample", text: item.sample }),
        el("p", { text: item.detail }),
        el("p", { class: "hint", text: "This sketch starts catching it at " + item.minName + "." })
      );
      host.appendChild(card);
    });
  }

  function renderBreakdown(result) {
    var host = $("breakdown");
    clear(host);
    result.lines.forEach(function (line) {
      host.appendChild(el("li", { class: line.warn ? "warn" : "" },
        el("span", { text: line.name }),
        el("strong", {
          text: model.formatMinutes(line.minutes) + " · " + model.formatUnits(line.units) + " · " + model.formatMinutes(line.rework) + " rework"
        })
      ));
    });
  }

  function renderFlags(result) {
    var host = $("flags");
    clear(host);
    result.flags.forEach(function (flag) {
      host.appendChild(el("p", { class: "flag " + flag.tone, text: flag.text }));
    });
  }

  function renderPresets(result) {
    ["loop", "low", "max"].forEach(function (id) {
      var evald = model.evaluate(model.selectionFromPreset(id));
      var nums = $( "preset-" + id + "-nums" );
      if (nums) {
        nums.textContent = model.formatMinutes(evald.totals.minutes) + " · " +
          model.formatUnits(evald.totals.units) + " · " +
          model.formatMinutes(evald.totals.rework) + " rework";
      }
      press("preset-" + id, result.preset === id);
    });
  }

  function render() {
    var result = model.evaluate(state);
    renderPresets(result);
    $("total-time").textContent = model.formatMinutes(result.totals.minutes);
    $("total-cost").textContent = model.formatUnits(result.totals.units);
    $("total-rework").textContent = model.formatMinutes(result.totals.rework);
    $("mix-name").textContent = result.preset ? model.PRESETS[result.preset].name : "Custom mix";
    $("verdict").textContent = result.verdict;
    renderFlags(result);
    renderBreakdown(result);
    renderTasks(result);
    renderSuite(result);
    if (pendingFocus) {
      var node = document.querySelector(pendingFocus);
      if (node) node.focus();
      pendingFocus = "";
    }
    announce(
      (result.preset ? model.PRESETS[result.preset].name : "Custom mix") + ". " +
      model.formatMinutes(result.totals.minutes) + ", " +
      model.formatUnits(result.totals.units) + ", " +
      model.formatMinutes(result.totals.rework) + " expected rework. Sanitizer " +
      result.sanitizer.catchText + "."
    );
  }

  function listen() {
    $("presets").addEventListener("click", function (event) {
      var button = buttonFrom(event.target);
      if (!button || !button.getAttribute("data-preset")) return;
      var next = model.selectionFromPreset(button.getAttribute("data-preset"));
      state.interview = next.interview;
      state.effort = next.effort;
      render();
    });
    $("tasks").addEventListener("click", function (event) {
      var button = buttonFrom(event.target);
      var next;
      var taskId;
      var levelId;
      if (!button) return;
      if (button.hasAttribute("data-interview")) {
        state.interview = !state.interview;
        pendingFocus = "[data-interview]";
        render();
        return;
      }
      taskId = button.getAttribute("data-task");
      levelId = button.getAttribute("data-effort");
      if (!taskId || !levelId) return;
      next = copyEffort(state.effort);
      next[taskId] = levelId;
      state.effort = next;
      pendingFocus = "[data-task=\"" + taskId + "\"][data-effort=\"" + levelId + "\"]";
      render();
    });
  }

  listen();
  render();
})();
