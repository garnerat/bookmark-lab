// ParcelPulse Go vs Rust lab. Numbers come from GoRustLab in model.js.
(function () {
  "use strict";

  var lab = globalThis.GoRustLab;
  var state = {
    tab: "budget",
    presetId: "orchestrator",
    concurrent: lab.PRESETS.orchestrator.concurrent,
    networkMs: lab.PRESETS.orchestrator.networkMs,
    cpuMs: lab.PRESETS.orchestrator.cpuMs,
    ramLimitMb: lab.PRESETS.orchestrator.ramLimitMb,
    raceMode: "go",
    hitsConcurrent: true,
    batch: null,
    selected: 0,
    step: 0,
    bugs: { dangling: false, race: false, oob: false }
  };
  var sliderLock = false;

  var BLURB = {
    orchestrator: "Fans out 1 LLM API call and 3 MCP tool calls. On the default sliders the CPU is waiting, so goroutines and a fast build carry the request.",
    gateway: "Tens of thousands of carrier webhooks and streams, a tight p99, and a tight RAM ceiling. Go's collector wants about 2× the live heap and a GC pause in the tail. Rust drops memory with the owner, so p99 stays flat. The Rust stack here is a few hundred bytes per task, a stand-in for an async runtime.",
    extension: "Heavy CPU parsing loaded inside Postgres. The host calls fork() per connection. Go's bundled runtime breaks across that fork, and a c-shared build pays a boundary on every call. Rust ships a bare native library."
  };

  var RACE_CODE = {
    go: "var shipmentCache = map[string]string{}\nvar tracked int\n\ngo func() { // worker A, carrier event\n    tracked++\n    shipmentCache[\"PP-1042\"] = \"in_transit\"\n}()\ngo func() { // worker B, status page\n    tracked++\n    _ = shipmentCache[\"PP-1042\"]\n}()\n\n// go build: success, 0 warnings",
    "go-race": "Same source as the default build.\n\n// go test -race ./...\n// The detector instruments the binary.\n// It reports a race only if this test\n// actually starts both workers.",
    "go-mutex": "var (\n    mu            sync.Mutex\n    shipmentCache = map[string]string{}\n    tracked       int\n)\n\ngo func() {\n    mu.Lock()\n    defer mu.Unlock()\n    tracked++\n    shipmentCache[\"PP-1042\"] = \"in_transit\"\n}()\ngo func() {\n    mu.Lock()\n    defer mu.Unlock()\n    tracked++\n    _ = shipmentCache[\"PP-1042\"]\n}()\n\n// A channel that owns the cache is the other fix:\n// only one goroutine touches the map.",
    rust: "let mut shipment_cache = HashMap::new();\nlet mut tracked = 0;\nthread::scope(|s| {\n    s.spawn(|| {\n        tracked += 1;\n        shipment_cache.insert(\"PP-1042\", \"in_transit\");\n    });\n    s.spawn(|| {\n        tracked += 1;\n        shipment_cache.get(\"PP-1042\");\n    });\n});\n\n// error[E0499]: cannot borrow `shipment_cache`\n// as mutable more than once at a time\n// one &mut OR many &, or Arc<Mutex<T>>"
  };

  function el(id) { return document.getElementById(id); }

  function ms(n) {
    if (n >= 100) return String(Math.round(n));
    if (n >= 10) return String(Math.round(n * 10) / 10);
    return String(Math.round(n * 100) / 100);
  }

  function mb(n) {
    if (n >= 100) return String(Math.round(n));
    return String(Math.round(n * 10) / 10);
  }

  function showTab(name) {
    state.tab = name;
    ["budget", "race", "ai"].forEach(function (tab) {
      var on = tab === name;
      el("tab-" + tab).setAttribute("aria-selected", on ? "true" : "false");
      el("panel-" + tab).hidden = !on;
    });
  }

  function setPressed(container, attr, value) {
    var buttons = container.querySelectorAll("button");
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute(attr) === value ? "true" : "false");
    }
  }

  function budgetInput() {
    return {
      presetId: state.presetId,
      concurrent: state.concurrent,
      networkMs: state.networkMs,
      cpuMs: state.cpuMs,
      ramLimitMb: state.ramLimitMb
    };
  }

  function applyPreset(id) {
    var preset = lab.PRESETS[id];
    sliderLock = true;
    state.presetId = preset.id;
    state.concurrent = preset.concurrent;
    state.networkMs = preset.networkMs;
    state.cpuMs = preset.cpuMs;
    state.ramLimitMb = preset.ramLimitMb;
    el("concurrent").value = String(lab.concurrentToSlider(preset.concurrent));
    el("network").value = String(preset.networkMs);
    el("cpu").value = String(preset.cpuMs);
    el("ram").value = String(preset.ramLimitMb);
    sliderLock = false;
    renderBudget();
  }

  function stackColumn(container, title, profile, scale) {
    container.replaceChildren();
    var name = document.createElement("div");
    name.className = "stack-name";
    name.textContent = title;
    var track = document.createElement("div");
    track.className = "stack";
    track.setAttribute("role", "img");
    track.setAttribute("aria-label", title + " p99 " + ms(profile.p99Ms) + " milliseconds");
    var inner = document.createElement("div");
    inner.className = "stack-fill";
    var width = scale > 0 ? (profile.p99Ms / scale) * 100 : 0;
    inner.style.width = Math.max(0, Math.min(100, width)) + "%";
    var parts = [
      ["net", profile.networkMs],
      ["cpu", profile.cpuMs],
      ["gc", profile.gcP99Ms],
      ["boundary", profile.boundaryMs]
    ];
    parts.forEach(function (part) {
      if (!(part[1] > 0) || !(profile.p99Ms > 0)) return;
      var seg = document.createElement("span");
      seg.className = "seg " + part[0];
      seg.style.width = (part[1] / profile.p99Ms) * 100 + "%";
      inner.appendChild(seg);
    });
    track.appendChild(inner);
    var caption = document.createElement("p");
    caption.className = "hint";
    var text = "Network " + ms(profile.networkMs) + " ms · CPU " + ms(profile.cpuMs) + " ms · GC pause " + ms(profile.gcP99Ms) + " ms";
    if (profile.boundaryMs > 0) text += " · c-shared boundary " + ms(profile.boundaryMs) + " ms";
    text += " · p99 " + ms(profile.p99Ms) + " ms";
    caption.textContent = text;
    container.append(name, track, caption);
  }

  function stat(label, goText, rustText) {
    var card = document.createElement("div");
    card.className = "stat";
    var name = document.createElement("span");
    name.textContent = label;
    var go = document.createElement("strong");
    go.textContent = "Go " + goText;
    var rust = document.createElement("strong");
    rust.textContent = "Rust " + rustText;
    card.append(name, go, rust);
    return card;
  }

  function ramStat(result) {
    function side(profile) {
      var mark = document.createElement("em");
      mark.className = profile.fitsRam ? "fit" : "over";
      mark.textContent = profile.fitsRam ? "fits" : "over";
      return mark;
    }
    var card = document.createElement("div");
    card.className = "stat";
    var name = document.createElement("span");
    name.textContent = "RAM vs " + result.ramLimitMb + " MB ceiling";
    var goLine = document.createElement("strong");
    goLine.append(document.createTextNode("Go " + mb(result.go.totalMb) + " MB "), side(result.go));
    var rustLine = document.createElement("strong");
    rustLine.append(document.createTextNode("Rust " + mb(result.rust.totalMb) + " MB "), side(result.rust));
    card.append(name, goLine, rustLine);
    return card;
  }

  function renderBudget() {
    var result = lab.evaluate(budgetInput());
    var preset = lab.PRESETS[state.presetId];
    setPressed(el("presets"), "data-preset", state.presetId);
    el("preset-blurb").textContent = BLURB[state.presetId];
    var edited = state.concurrent !== preset.concurrent
      || state.networkMs !== preset.networkMs
      || state.cpuMs !== preset.cpuMs
      || state.ramLimitMb !== preset.ramLimitMb;
    el("preset-edited").textContent = edited
      ? "Numbers edited. The workload shape is still " + preset.title + "."
      : "";
    el("concurrent-out").textContent = String(state.concurrent);
    el("network-out").textContent = ms(state.networkMs);
    el("cpu-out").textContent = ms(state.cpuMs);
    el("ram-out").textContent = String(state.ramLimitMb);

    var pinText = {
      network: result.verdictTitle + " · " + Math.round(result.go.networkShare * 100) + "% of p99 is network wait",
      ram: result.verdictTitle + " · Go's 2× heap is over the ceiling",
      "gc-tail": result.verdictTitle + " · GC delay is " + Math.round(result.go.gcShare * 100) + "% of p99",
      cpu: result.verdictTitle + " · CPU work dominates this budget",
      embed: result.verdictTitle + " · Go's runtime breaks across fork()",
      "neither-fits": result.verdictTitle + " · neither total fits this ceiling",
      "go-default": result.verdictTitle + " · the p99 gap is small under this ceiling"
    };
    var pin = el("verdict-pin");
    pin.className = "pin " + result.pick;
    pin.textContent = pinText[result.rule] || result.verdictTitle;
    var verdict = el("verdict");
    verdict.className = "outcome " + result.pick;
    verdict.replaceChildren();
    var title = document.createElement("strong");
    title.textContent = result.verdictTitle;
    var why = document.createElement("span");
    why.textContent = result.reason;
    verdict.append(title, why);

    stackColumn(el("bar-go"), "Go", result.go, result.scaleMs);
    stackColumn(el("bar-rust"), "Rust", result.rust, result.scaleMs);

    var stats = el("stats");
    stats.replaceChildren();
    stats.append(
      stat("p50 latency", ms(result.go.p50Ms) + " ms", ms(result.rust.p50Ms) + " ms"),
      stat("p99 latency", ms(result.go.p99Ms) + " ms", ms(result.rust.p99Ms) + " ms"),
      stat("Live data", mb(result.liveMb) + " MB", mb(result.liveMb) + " MB"),
      stat("Heap reserved", mb(result.go.heapMb) + " MB", mb(result.rust.heapMb) + " MB"),
      stat("Task stacks", mb(result.go.stackMb) + " MB", mb(result.rust.stackMb) + " MB"),
      ramStat(result)
    );

    var fan = el("fanout");
    if (result.fanOut > 1) {
      fan.textContent = result.fanNote + " overlap. The slider wait is " + ms(result.networkMs) + " ms. One after another, the same calls would be about " + ms(result.sequentialNetworkMs) + " ms. Both languages can overlap I/O. Go makes that overlap a keyword, with no async runtime to thread through the support agent.";
    } else {
      fan.textContent = "";
    }

    var embed = el("embed-note");
    if (result.host === "postgres") {
      embed.textContent = result.go.embedBlocked
        ? "Go column: unfit for this host. fork() copies the calling thread and leaves the collector and the scheduler behind. The boundary slice is an illustrative c-shared tax, " + ms(result.go.boundaryMs) + " ms, not a measured Postgres benchmark. Rust column: a bare library, no runtime, so the child process still has the parser."
        : "";
    } else {
      embed.textContent = "";
    }

    var gc = el("gc-note");
    if (result.go.gcP99Ms > 0) {
      gc.textContent = "Go's modeled stop-the-world piece is " + ms(result.go.stwMs) + " ms, kept under 1 ms. p50 GC delay is " + ms(result.go.gcP50Ms) + " ms and p99 GC delay is " + ms(result.go.gcP99Ms) + " ms. Rust's GC delay is 0 ms on both.";
    } else {
      gc.textContent = "Rust's GC delay is 0 ms. Go's GC delay is 0 ms on this setting.";
    }
  }

  function raceBanner(batch) {
    var node = el("race-banner");
    if (batch.mode === "rust") {
      node.className = "outcome rust";
      node.textContent = "Pick the borrow checker. rustc refused to compile. " + batch.message + ". " + batch.rule + " There is no binary to run, so none of the ten schedules exist.";
      return;
    }
    if (batch.mode === "go" ) {
      node.className = "outcome warn";
      node.textContent = "go build finished with 0 warnings. The race is in the binary. Some of the ten schedules look fine. Others lose an increment or panic on a concurrent map write.";
      return;
    }
    if (batch.mode === "go-mutex") {
      node.className = "outcome good";
      node.textContent = "The mutex serializes both workers. Every schedule behaves as A-then-B, tracked ends at 2, and the map write happens before the map read. A channel that owns shipmentCache is the other way to get the same single owner. A race detector run of this source stays quiet.";
      return;
    }
    if (batch.race && batch.race.reported) {
      node.className = "outcome bad";
      node.textContent = batch.race.summary;
      return;
    }
    node.className = "outcome warn";
    node.textContent = batch.race ? batch.race.summary : "";
  }

  function renderRaceLog(batch) {
    var list = el("race-log");
    list.replaceChildren();
    batch.runs.forEach(function (run, index) {
      var item = document.createElement("li");
      var button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-current", index === state.selected ? "true" : "false");
      var tag = document.createElement("span");
      tag.className = "tag " + run.kind;
      tag.textContent = run.kind === "ok" ? "OK" : run.kind === "lost" ? "Lost" : "Panic";
      button.append(tag, document.createTextNode(" " + run.label + ". tracked ends at " + run.counter + "."));
      button.addEventListener("click", function () {
        state.selected = index;
        state.step = 0;
        renderRace();
      });
      item.appendChild(button);
      list.appendChild(item);
    });
  }

  function renderFrame(batch) {
    var run = batch.runs[state.selected];
    var frame = run && run.frames[state.step] ? run.frames[state.step] : null;
    el("worker-a").className = "worker" + (frame && (frame.active === "A" || frame.active === "map") ? " active" : "");
    el("worker-b").className = "worker" + (frame && (frame.active === "B" || frame.active === "map") ? " active" : "");
    if (!frame) {
      el("worker-a-op").textContent = "No binary.";
      el("worker-b-op").textContent = "No binary.";
      el("race-counter").textContent = "—";
      el("race-cache").textContent = "—";
      el("race-seen").textContent = "";
      el("step-note").textContent = "";
      return;
    }
    var aText = "Idle in this step.";
    var bText = "Idle in this step.";
    if (frame.active === "A") aText = frame.note;
    if (frame.active === "B") bText = frame.note;
    if (frame.active === "map") {
      aText = "Writing the map.";
      bText = "Reading the map.";
    }
    if (frame.op === "ready") {
      aText = "Ready.";
      bText = "Ready.";
    }
    el("worker-a-op").textContent = aText;
    el("worker-b-op").textContent = bText;
    el("race-counter").textContent = String(frame.counter);
    el("race-cache").textContent = frame.panic ? "panic" : (frame.cache || "empty");
    if (frame.bReadCache) {
      el("race-seen").textContent = frame.seenByB
        ? "Worker B's read saw in_transit."
        : "Worker B's read saw an empty map.";
    } else {
      el("race-seen").textContent = "Worker B has not read the map yet.";
    }
    var last = run.frames.length - 1;
    el("step-note").textContent = frame.note + " Frame " + state.step + " of " + last + ".";
    el("step-race").textContent = state.step >= last ? "Replay steps" : "Step";
  }

  function renderRace() {
    if (!state.batch || state.batch.mode !== state.raceMode) {
      state.batch = lab.runBatch(state.raceMode, state.hitsConcurrent);
      state.selected = 0;
      state.step = 0;
    }
    var batch = state.batch;
    setPressed(document.querySelector(".modes"), "data-mode", state.raceMode);
    el("race-path").hidden = state.raceMode !== "go-race";
    el("path-concurrent").setAttribute("aria-pressed", state.hitsConcurrent ? "true" : "false");
    el("path-happy").setAttribute("aria-pressed", state.hitsConcurrent ? "false" : "true");
    el("race-code").textContent = RACE_CODE[state.raceMode];
    raceBanner(batch);
    var runButton = el("run-race");
    var stepButton = el("step-race");
    if (!batch.compiled) {
      runButton.disabled = true;
      stepButton.disabled = true;
      runButton.textContent = "No binary to run";
      el("race-summary").textContent = "rustc stopped at error[E0499]. One &mut or many &. Arc<Mutex<T>> would compile. A channel that owns the cache would too.";
      el("race-log").replaceChildren();
      renderFrame(batch);
      return;
    }
    runButton.disabled = false;
    stepButton.disabled = batch.runs.length === 0;
    runButton.textContent = state.raceMode === "go-race" && !state.hitsConcurrent
      ? "Run the happy path"
      : "Run 10 interleavings";
    var ok = 0;
    var lost = 0;
    var panic = 0;
    batch.runs.forEach(function (run) {
      if (run.ok) ok += 1;
      else if (run.lost) lost += 1;
      else if (run.panic) panic += 1;
    });
    if (state.raceMode === "go-mutex") {
      el("race-summary").textContent = ok + " schedules, each serialized by the mutex. tracked ends at 2. Panics: " + panic + ".";
    } else if (state.raceMode === "go-race" && !state.hitsConcurrent) {
      el("race-summary").textContent = "The test executed 1 schedule, the single-threaded happy path. It looks fine, and the detector agrees. The other nine schedules were not run.";
    } else {
      el("race-summary").textContent = ok + " runs looked fine, " + lost + " lost an increment, " + panic + " panicked.";
    }
    if (state.selected >= batch.runs.length) state.selected = 0;
    var run = batch.runs[state.selected];
    if (run && state.step >= run.frames.length) state.step = run.frames.length - 1;
    renderRaceLog(batch);
    renderFrame(batch);
  }

  function bugSketch() {
    var lines = ["Clean parser: read 4 rate bytes from the carrier payload and return the surcharge."];
    if (state.bugs.dangling) {
      lines.push("");
      lines.push("Dangling: build the rate buffer in a local and return its address.");
      lines.push("Go moves that local to the heap. Rust rejects the reference. Assembly keeps the pointer.");
    }
    if (state.bugs.race) {
      lines.push("");
      lines.push("Race: two threads store surchargeCents with no lock.");
      lines.push("Go compiles it. rustc demands one &mut or Arc<Mutex<T>>. Assembly emits both stores.");
    }
    if (state.bugs.oob) {
      lines.push("");
      lines.push("Bounds: payload length is 4. The model reads index 8.");
      lines.push("Go panics: index out of range. Rust's bounds check panics or returns None. Assembly reads the neighbor.");
    }
    if (!state.bugs.dangling && !state.bugs.race && !state.bugs.oob) {
      lines.push("Turn a bug on. Compile time, runtime, and portability update for assembly, Go, and Rust.");
      lines.push("Targets in play: x86_64 and Apple Silicon ARM64.");
    }
    return lines.join("\n");
  }

  function sectionBlock(card, heading, text) {
    var h = document.createElement("h4");
    h.textContent = heading;
    var p = document.createElement("p");
    p.textContent = text;
    card.append(h, p);
  }

  function renderAi() {
    document.querySelectorAll(".bugs button").forEach(function (button) {
      var id = button.getAttribute("data-bug");
      button.setAttribute("aria-pressed", state.bugs[id] ? "true" : "false");
    });
    var matrix = lab.aiMatrix(state.bugs);
    var names = { dangling: "dangling reference", race: "unsynchronized write", oob: "out-of-bounds read" };
    var injected = matrix.active.map(function (id) { return names[id]; });
    el("bug-injected").textContent = injected.length
      ? "Injected: " + injected.join(", ") + "."
      : "No bug injected. Each column is a clean shipping-rate parser.";
    var cards = el("bug-cards");
    cards.replaceChildren();
    [
      ["asm", "AI → raw assembly / machine code", matrix.asm],
      ["go", "AI → Go", matrix.go],
      ["rust", "AI → Rust (rustc → LLVM → machine code)", matrix.rust]
    ].forEach(function (row) {
      var card = document.createElement("article");
      card.className = "lang-card " + row[0];
      var tag = document.createElement("span");
      tag.className = "tag " + (row[2].compiles ? "ok" : "panic");
      tag.textContent = row[2].compiles ? "Produces a binary" : "No binary";
      var title = document.createElement("h3");
      title.textContent = row[1];
      card.append(tag, title);
      sectionBlock(card, "Compile time", row[2].compile);
      sectionBlock(card, "Runtime", row[2].runtime);
      sectionBlock(card, "Portability (x86_64 vs Apple Silicon ARM64)", row[2].portability);
      cards.appendChild(card);
    });
    el("bug-sketch").textContent = bugSketch();
  }

  function render() {
    renderBudget();
    renderRace();
    renderAi();
  }

  document.querySelectorAll(".tabs button").forEach(function (button) {
    button.addEventListener("click", function () {
      showTab(button.id.replace("tab-", ""));
    });
  });

  el("presets").addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    applyPreset(button.getAttribute("data-preset"));
  });

  el("concurrent").addEventListener("input", function () {
    if (sliderLock) return;
    state.concurrent = lab.sliderToConcurrent(Number(el("concurrent").value));
    renderBudget();
  });
  el("network").addEventListener("input", function () {
    if (sliderLock) return;
    state.networkMs = Number(el("network").value);
    renderBudget();
  });
  el("cpu").addEventListener("input", function () {
    if (sliderLock) return;
    state.cpuMs = Number(el("cpu").value);
    renderBudget();
  });
  el("ram").addEventListener("input", function () {
    if (sliderLock) return;
    state.ramLimitMb = Number(el("ram").value);
    renderBudget();
  });

  document.querySelector(".modes").addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    state.raceMode = button.getAttribute("data-mode");
    state.batch = null;
    state.selected = 0;
    state.step = 0;
    renderRace();
  });

  el("path-concurrent").addEventListener("click", function () {
    state.hitsConcurrent = true;
    state.batch = null;
    state.selected = 0;
    state.step = 0;
    renderRace();
  });
  el("path-happy").addEventListener("click", function () {
    state.hitsConcurrent = false;
    state.batch = null;
    state.selected = 0;
    state.step = 0;
    renderRace();
  });

  el("run-race").addEventListener("click", function () {
    state.batch = lab.runBatch(state.raceMode, state.hitsConcurrent);
    state.selected = 0;
    state.step = 0;
    renderRace();
  });
  el("step-race").addEventListener("click", function () {
    var run = state.batch && state.batch.runs[state.selected];
    if (!run || !run.frames.length) return;
    var last = run.frames.length - 1;
    state.step = state.step >= last ? 0 : state.step + 1;
    renderFrame(state.batch);
    el("step-race").textContent = state.step >= last ? "Replay steps" : "Step";
  });

  document.querySelector(".bugs").addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    var id = button.getAttribute("data-bug");
    state.bugs[id] = !state.bugs[id];
    renderAi();
  });

  applyPreset("orchestrator");
  state.batch = lab.runBatch("go", true);
  renderRace();
  renderAi();
})();
