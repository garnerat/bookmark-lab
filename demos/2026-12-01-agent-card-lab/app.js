(function () {
  "use strict";

  var model = globalThis.AgentCardLab;
  if (!model) return;

  var state = {
    picks: {},
    ideaId: "car-status",
    presets: {},
    drafts: {},
    evals: {},
    agreed: {}
  };

  model.embeddedIdeas().forEach(function (idea) {
    state.drafts[idea.id] = model.freshDraft(idea.id, "first");
    state.evals[idea.id] = [];
    state.agreed[idea.id] = false;
    state.presets[idea.id] = "first";
  });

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
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function say(text) {
    $("live").textContent = text;
  }

  function current() {
    return state.drafts[state.ideaId];
  }

  function selected() {
    return state.evals[state.ideaId].slice();
  }

  function readForm() {
    var draft = current();
    if (!$("f-slug")) return;
    draft.slug = $("f-slug").value.trim();
    draft.job = $("f-job").value;
    draft.who = $("f-who").value;
    draft.sees = $("f-sees").value;
    draft.never = $("f-never").value;
    draft.limits = $("f-limits").value;
    draft.enforced = $("f-enforced").value;
    draft.asked = $("f-asked").value;
    draft.left = $("f-left").value;
    draft.tools = Array.prototype.map.call(document.querySelectorAll("[data-tool]"), function (row) {
      return {
        name: row.querySelector("[data-name]").value.trim(),
        kind: row.querySelector("[data-kind]").value,
        does: row.querySelector("[data-does]").value
      };
    });
  }

  function field(id, label, value, multiline) {
    var input = multiline
      ? el("textarea", { id: id, rows: multiline })
      : el("input", { id: id, type: "text", value: value });
    if (multiline) input.value = value;
    input.addEventListener("input", onEdit);
    return el("label", null, el("span", { text: label }), input);
  }

  function renderIdeas() {
    var root = $("ideas");
    clear(root);
    model.IDEAS.forEach(function (idea) {
      var pick = state.picks[idea.id];
      var feedback = pick ? model.judgePick(idea, pick) : null;
      var note = feedback
        ? el("p", { class: "feedback " + (feedback.correct ? "good" : "bad"), text: feedback.text })
        : el("p", { class: "feedback", hidden: "hidden" });
      root.appendChild(el("article", { class: "idea" },
        el("h3", { text: idea.title }),
        el("p", { text: idea.blurb }),
        el("div", { class: "choices", role: "group", "aria-label": idea.title },
          choiceButton(idea, "workspace", "Workspace", pick),
          choiceButton(idea, "embedded", "Embedded", pick)
        ),
        note
      ));
    });
    var tally = model.score(state.picks);
    $("score").textContent = tally.matched + " of " + tally.total + " match.";
  }

  function choiceButton(idea, kind, label, pick) {
    var button = el("button", {
      type: "button",
      "aria-pressed": pick === kind ? "true" : "false",
      text: label
    });
    button.addEventListener("click", function () {
      state.picks[idea.id] = kind;
      var result = model.judgePick(idea, kind);
      var group = button.parentNode;
      Array.prototype.forEach.call(group.querySelectorAll("button"), function (node) {
        node.setAttribute("aria-pressed", node === button ? "true" : "false");
      });
      var note = group.parentNode.querySelector(".feedback");
      note.hidden = false;
      note.className = "feedback " + (result.correct ? "good" : "bad");
      note.textContent = result.text;
      var tally = model.score(state.picks);
      $("score").textContent = tally.matched + " of " + tally.total + " match.";
      say(idea.title + ". " + result.text);
    });
    return button;
  }

  function renderPicker() {
    var root = $("picker");
    clear(root);
    model.embeddedIdeas().forEach(function (idea) {
      var button = el("button", {
        type: "button",
        "data-idea": idea.id,
        "aria-pressed": state.ideaId === idea.id ? "true" : "false"
      }, el("strong", { text: idea.title }), el("span", { text: idea.blurb }));
      button.addEventListener("click", function () {
        if (state.ideaId !== idea.id) readForm();
        state.ideaId = idea.id;
        Array.prototype.forEach.call($("picker").querySelectorAll("button"), function (node) {
          node.setAttribute("aria-pressed", node.getAttribute("data-idea") === idea.id ? "true" : "false");
        });
        syncPresets();
        renderEditor();
        paint();
      });
      root.appendChild(button);
    });
  }

  function renderEditor() {
    var draft = current();
    var form = $("editor");
    clear(form);
    form.appendChild(field("f-slug", "Agent directory name", draft.slug, 0));
    form.appendChild(field("f-job", "Job", draft.job, 3));
    form.appendChild(field("f-who", "Who talks to it and where", draft.who, 3));
    form.appendChild(field("f-sees", "What it sees", draft.sees, 3));
    var tools = el("div", { id: "tools" });
    draft.tools.forEach(function (tool, index) { tools.appendChild(toolRow(tool, index)); });
    form.appendChild(tools);
    var add = el("button", { type: "button", class: "copy", text: "Add a tool" });
    add.addEventListener("click", function () {
      readForm();
      current().tools.push({ name: "", kind: "reads", does: "" });
      renderEditor();
      paint();
      var names = document.querySelectorAll("[data-name]");
      if (names.length) names[names.length - 1].focus();
    });
    form.appendChild(add);
    form.appendChild(field("f-never", "Never", draft.never, 3));
    form.appendChild(field("f-limits", "Limits", draft.limits, 3));
    form.appendChild(field("f-enforced", "Enforced in code", draft.enforced, 5));
    form.appendChild(field("f-asked", "Asked in the instructions", draft.asked, 4));
    form.appendChild(field("f-left", "Left to the agent", draft.left, 3));
    renderCases();
  }

  function toolRow(tool, index) {
    var name = el("input", { type: "text", "data-name": "1", value: tool.name });
    var kind = el("select", { "data-kind": "1" });
    model.KINDS.forEach(function (item) {
      var option = el("option", { value: item, text: item });
      if (item === tool.kind) option.selected = true;
      kind.appendChild(option);
    });
    var does = el("textarea", { "data-does": "1", rows: "3" });
    does.value = tool.does;
    [name, kind, does].forEach(function (node) { node.addEventListener("input", onEdit); });
    kind.addEventListener("change", onEdit);
    var remove = el("button", { type: "button", text: "Remove tool" });
    remove.addEventListener("click", function () {
      readForm();
      current().tools.splice(index, 1);
      state.agreed[state.ideaId] = false;
      renderEditor();
      paint();
    });
    return el("div", { class: "tool", "data-tool": String(index) },
      el("h3", { text: "Tool " + (index + 1) }),
      el("label", null, el("span", { text: "Tool name" }), name),
      el("label", null, el("span", { text: "Kind" }), kind),
      el("label", null, el("span", { text: "What it does" }), does),
      el("div", { class: "row-actions" }, remove)
    );
  }

  function activeCases() {
    return model.CASES[state.ideaId] || [];
  }

  function renderCases() {
    var root = $("cases");
    clear(root);
    var cases = activeCases();
    var chosen = {};
    selected().forEach(function (id) { chosen[id] = true; });
    if (!cases.length) {
      root.appendChild(el("p", { class: "hint", text: "No example cases for this directory name. The three shop agents have cases." }));
      return;
    }
    cases.forEach(function (item) {
      var box = el("input", { type: "checkbox", id: "case-" + item.id });
      box.checked = !!chosen[item.id];
      box.addEventListener("change", function () {
        var list = state.evals[state.ideaId];
        var at = list.indexOf(item.id);
        if (box.checked && at === -1) list.push(item.id);
        if (!box.checked && at !== -1) list.splice(at, 1);
        state.agreed[state.ideaId] = false;
        paint();
      });
      root.appendChild(el("label", { class: "case" },
        box,
        el("span", null, el("strong", { text: item.input }), document.createTextNode(" Pass: " + item.expect))
      ));
    });
  }

  function onEdit() {
    readForm();
    state.presets[state.ideaId] = "custom";
    state.agreed[state.ideaId] = false;
    syncPresets();
    paint();
  }

  function syncPresets() {
    var preset = state.presets[state.ideaId];
    $("preset-first").setAttribute("aria-pressed", preset === "first" ? "true" : "false");
    $("preset-reviewed").setAttribute("aria-pressed", preset === "reviewed" ? "true" : "false");
  }

  function paint() {
    var draft = current();
    var ids = selected();
    var flags = model.review(draft, ids, activeCases());
    var list = $("flags");
    clear(list);
    if (!flags.length) {
      list.appendChild(el("li", { class: "flag ok", text: "No gaps on this card. You can say Go." }));
    } else {
      flags.forEach(function (flag) {
        list.appendChild(el("li", { class: "flag", text: flag.text }));
      });
    }
    $("markdown").value = model.renderMarkdown(draft);
    $("eval-copy").value = model.renderEvals(draft.slug, ids);
    var ready = flags.length === 0;
    $("go").disabled = !ready;
    $("go-note").textContent = state.agreed[state.ideaId]
      ? "Go. The owner agreed to this card. Build the agent after this, not before."
      : ready
        ? "The review is clear. Say Go to agree the card."
        : "Fix the flagged gaps, then say Go.";
  }

  function applyPreset(preset) {
    state.presets[state.ideaId] = preset;
    state.drafts[state.ideaId] = model.freshDraft(state.ideaId, preset);
    state.evals[state.ideaId] = preset === "reviewed" ? model.allCaseIds(state.ideaId) : [];
    state.agreed[state.ideaId] = false;
    syncPresets();
    renderEditor();
    paint();
  }

  $("editor").addEventListener("submit", function (event) { event.preventDefault(); });
  $("preset-first").addEventListener("click", function () { applyPreset("first"); });
  $("preset-reviewed").addEventListener("click", function () { applyPreset("reviewed"); });
  $("go").addEventListener("click", function () {
    readForm();
    if (!model.canGo(current(), selected(), activeCases())) return;
    state.agreed[state.ideaId] = true;
    paint();
    say("Go. The owner agreed to this card.");
  });

  function copyText(id, label) {
    var text = $(id).value;
    function done() { say(label); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        $(id).focus();
        $(id).select();
        document.execCommand("copy");
        done();
      });
    } else {
      $(id).focus();
      $(id).select();
      document.execCommand("copy");
      done();
    }
  }

  $("copy-card").addEventListener("click", function () { copyText("markdown", "Copied the markdown card."); });
  $("copy-evals").addEventListener("click", function () { copyText("eval-copy", "Copied the eval cases."); });

  renderIdeas();
  renderPicker();
  renderEditor();
  paint();
})();
