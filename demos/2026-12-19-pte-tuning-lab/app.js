// Oakridge PTE-Tuning lab. Numbers come from PteTuningLab in model.js.
(function () {
  "use strict";

  var lab = globalThis.PteTuningLab;
  var state = {
    adapterId: "base",
    previousAdapterId: "base",
    layer: 12,
    skills: 3,
    promptId: "q4-snow",
    methodId: "pte",
    limitKind: "cpu"
  };

  function el(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function renderAdapters() {
    var host = el("adapters");
    host.innerHTML = ["base", "sql", "math", "random"].map(function (id) {
      var adapter = lab.adapterById(id);
      var pressed = id === state.adapterId ? "true" : "false";
      var size = adapter.bytes ? adapter.kib.toFixed(2) + " KiB" : "0 KiB";
      return '<button type="button" data-adapter="' + id + '" aria-pressed="' + pressed + '"><strong>' +
        escapeHtml(adapter.label) + "</strong><span>" + escapeHtml(size) +
        (adapter.remaps ? " · " + adapter.remaps.toLocaleString("en-US") + " remaps" : " · identity map") +
        "</span></button>";
    }).join("");
    el("adapter-blurb").textContent = lab.adapterById(state.adapterId).blurb;
  }

  function renderLayers() {
    el("layers").innerHTML = lab.LAYERS.map(function (layer) {
      var pressed = layer === state.layer ? "true" : "false";
      return '<button type="button" data-layer="' + layer + '" aria-pressed="' + pressed + '">Layer ' + layer + "</button>";
    }).join("");
  }

  function renderMap() {
    var report = lab.switchReport(state.previousAdapterId, state.adapterId, state.layer);
    var live = el("livebar");
    live.className = "livebar " + (state.adapterId === "random" ? "warn" : "good");
    el("live").textContent = report.to.label + " on layer " + state.layer +
      " · SHA-256 UNCHANGED · 0 B modified · " + report.latency.label +
      (report.latency.ms ? " " + report.latency.ms.toFixed(2) + " ms" : "");

    el("integrity").innerHTML =
      '<span class="badge">weights.bin 0444</span>' +
      '<span class="badge">SHA-256 UNCHANGED</span>' +
      '<span class="badge">0 B modified</span>' +
      '<span class="badge">' + lab.PAGES_PER_LAYER.toLocaleString("en-US") + " pages / layer</span>";

    el("virt-map").innerHTML = report.slots.map(function (slot) {
      return '<div class="page' + (slot.swapped ? " swapped" : "") + '"><strong>V' + slot.virt +
        "</strong><span>→ P" + slot.phys + "</span></div>";
    }).join("");

    var phys = [];
    for (var i = 0; i < lab.SLOT_COUNT; i++) phys.push(i);
    el("phys-map").innerHTML = phys.map(function (page) {
      var used = report.slots.filter(function (slot) { return slot.phys === page; })[0];
      var swapped = used && used.swapped;
      return '<div class="page' + (swapped ? " swapped" : "") + '"><strong>P' + page +
        "</strong><span>V" + used.virt + "</span></div>";
    }).join("");

    var gemv = report.gemvMs == null
      ? "same GEMV path, no published median"
      : report.gemvMs.toFixed(4) + " ms (" + (report.gemvDeltaPct > 0 ? "+" : "") +
        report.gemvDeltaPct.toFixed(2) + "%)";
    el("map-stats").innerHTML =
      stat("Hot-switch", report.latency.ms.toFixed(2) + " ms") +
      stat("Swap pairs", report.to.swapPairs.toLocaleString("en-US")) +
      stat("Live remaps", report.to.remaps.toLocaleString("en-US")) +
      stat("Adapter size", report.to.bytes ? report.to.kib.toFixed(2) + " KiB" : "0 KiB") +
      stat("GEMV median", report.gemvMs == null ? "n/a" : report.gemvMs.toFixed(4) + " ms") +
      stat("Zero-FLOP GEMV", report.to.id === "base" ? "Base 0.6281 ms" : gemv);

    var note = el("map-note");
    if (state.adapterId === "random") {
      note.className = "outcome warn";
      note.textContent = "Random remaps still leave weights.bin frozen. The published SQL and math exact-match rates stay at 0.0%, and general perplexity rises 1.90%.";
    } else if (state.adapterId === "base") {
      note.className = "outcome good";
      note.textContent = "Base is the identity map. Restore is bit-exact: max abs diff vs the original Base logits is 0.0. Backing file SHA-256 " +
        lab.SHA256_8LAYER.slice(0, 12) + "… is unchanged.";
    } else {
      note.className = "outcome good";
      note.textContent = report.to.label + " remaps pages with mmap MAP_FIXED | MAP_SHARED. GEMV still runs the frozen BF16 matrix. Published overhead is " +
        (report.gemvDeltaPct > 0 ? "+" : "") + report.gemvDeltaPct.toFixed(2) +
        "% versus Base, inside the 5% parity gate. Compression versus rank-8 LoRA is " +
        report.to.compression.toFixed(1) + "×.";
    }
  }

  function stat(label, value) {
    return '<div class="stat"><span>' + escapeHtml(label) + "</span><strong>" + escapeHtml(value) + "</strong></div>";
  }

  function renderRam() {
    var report = lab.ramReport(state.skills);
    el("skills-out").textContent = String(report.skills);
    var maxGb = Math.max(report.fullCopiesGb, report.loraGb, report.pteGb);
    el("ram-bars").innerHTML =
      bar("Full fine-tuned copies", report.fullCopiesGb, maxGb, "full", lab.formatGb(report.fullCopiesGb) + " weight RAM") +
      bar("LoRA rank=8", report.loraGb, maxGb, "lora", lab.formatGb(report.loraGb) + " + A×B compute") +
      bar("PTE-Tuning (.pte)", report.pteGb, maxGb, "", lab.formatGb(report.pteGb) + " shared weights");
    el("ram-stats").innerHTML =
      stat("Full-copy storage", lab.formatGb(report.fullStorageGb)) +
      stat("LoRA adapter storage", lab.formatKib(report.loraStorageKib)) +
      stat("PTE adapter storage", lab.formatKib(report.pteStorageKib)) +
      stat("PTE extra FLOPs", "0") +
      stat("Shared_Clean pages", "yes, one frozen file") +
      stat("LoRA extra compute", "+A×B each token");
    var note = el("ram-note");
    note.className = "outcome good";
    note.textContent = report.skills + " skill" + (report.skills === 1 ? "" : "s") +
      ": full copies need " + lab.formatGb(report.fullCopiesGb) +
      ". PTE-Tuning stays near one " + lab.formatGb(lab.FULL_MODEL_GB) +
      " copy plus " + lab.formatKib(report.pteStorageKib) +
      " of adapters. Rank-8 LoRA stays near that same shared copy, then spends 2,048 KiB and extra multiply work per skill.";
    el("smaps").innerHTML =
      smapCard("Parent, 3 maps", lab.SMAPS.parent) +
      smapCard("Child A · SQL Contracts", lab.SMAPS.childA) +
      smapCard("Child B · Job-Quote Math", lab.SMAPS.childB);
  }

  function bar(label, value, max, kind, caption) {
    var pct = value <= 0 ? 0 : Math.max(2, Math.round((value / max) * 100));
    return '<div class="bar-row"><p><strong>' + escapeHtml(label) + "</strong> · " + escapeHtml(caption) +
      '</p><div class="track"><div class="fill ' + kind + '" style="width:' + pct + '%"></div></div></div>';
  }

  function smapCard(title, row) {
    return "<article><h3>" + escapeHtml(title) + "</h3><p>RSS " + row.rssMb.toFixed(1) +
      " MB · PSS " + row.pssMb.toFixed(1) + " MB<br>Shared_Clean " + row.sharedCleanMb.toFixed(1) +
      " MB · Private_Dirty " + row.privateDirtyKb + " KB</p></article>";
  }

  function renderPrompts() {
    el("prompts").innerHTML = lab.PROMPTS.map(function (prompt) {
      var pressed = prompt.id === state.promptId ? "true" : "false";
      return '<button type="button" data-prompt="' + prompt.id + '" aria-pressed="' + pressed + '"><strong>' +
        escapeHtml(prompt.title) + "</strong><span>" + escapeHtml(prompt.kind === "sql" ? "SQL-in-JSON" : "Job-quote math") +
        "</span></button>";
    }).join("");
    el("prompt-text").textContent = lab.promptById(state.promptId).prompt;
  }

  function renderMethods() {
    var methods = [
      { id: "base", label: "Base" },
      { id: "random", label: "Random PTE Swaps" },
      { id: "pte", label: "PTE-Tuning" },
      { id: "lora", label: "LoRA (rank=8)" }
    ];
    el("methods").innerHTML = methods.map(function (method) {
      var pressed = method.id === state.methodId ? "true" : "false";
      return '<button type="button" data-method="' + method.id + '" aria-pressed="' + pressed + '">' +
        escapeHtml(method.label) + "</button>";
    }).join("");
  }

  function renderTask() {
    var preview = lab.taskPreview(state.promptId, state.methodId);
    var box = el("preview");
    box.className = "answer " + preview.tone;
    box.innerHTML = "<h3>" + escapeHtml(preview.method === "pte" ? "PTE-Tuning" : preview.method === "lora" ? "LoRA (rank=8)" : preview.method === "random" ? "Random PTE Swaps" : "Base") +
      "</h3><p>" + escapeHtml(preview.note) + "</p><pre class=\"payload\">" + escapeHtml(preview.text) +
      "</pre><p>Published " + (preview.prompt.kind === "sql" ? "SQL exact " + preview.exact.toFixed(1) + "% · valid JSON " + preview.valid.toFixed(1) + "%" : "Math exact " + preview.exact.toFixed(1) + "%") +
      " · NLL " + preview.nll + "</p>";

    el("preview-grid").innerHTML = lab.allTaskPreviews(state.promptId).map(function (row) {
      var title = row.method === "pte" ? "PTE-Tuning" : row.method === "lora" ? "LoRA (rank=8)" : row.method === "random" ? "Random PTE Swaps" : "Base";
      return '<article class="answer ' + row.tone + '"><h3>' + escapeHtml(title) + "</h3><pre class=\"payload\">" +
        escapeHtml(row.text) + "</pre></article>";
    }).join("");

    el("bench-body").innerHTML = lab.BENCHMARKS.map(function (row) {
      return "<tr><td>" + escapeHtml(row.label) + "</td><td>" + escapeHtml(row.adapter) +
        "</td><td>" + row.sqlValid.toFixed(1) + "%</td><td>" + row.sqlExact.toFixed(1) +
        "%</td><td>" + row.sqlNll + "</td><td>" + row.mathExact.toFixed(1) +
        "%</td><td>" + row.mathNll + "</td><td>" + escapeHtml(row.genPpl) + "</td></tr>";
    }).join("");
    el("bench-cards").innerHTML = lab.BENCHMARKS.map(function (row) {
      return "<article><h3>" + escapeHtml(row.label) + "</h3>" +
        "<p>Adapter " + escapeHtml(row.adapter) + "</p>" +
        "<p>SQL valid " + row.sqlValid.toFixed(1) + "% · exact " + row.sqlExact.toFixed(1) +
        "% · NLL " + escapeHtml(row.sqlNll) + "</p>" +
        "<p>Math exact " + row.mathExact.toFixed(1) + "% · NLL " + escapeHtml(row.mathNll) + "</p>" +
        "<p>Gen PPL Δ " + escapeHtml(row.genPpl) + " · weights " + escapeHtml(row.weights) + "</p></article>";
    }).join("");

    el("bench-bars").innerHTML = lab.BENCHMARKS.map(function (row) {
      var kind = row.id === "lora" ? "lora" : row.id === "random" ? "random" : row.id === "base" ? "full" : "";
      return bar(row.label + " SQL exact", row.sqlExact, 100, kind, row.sqlExact.toFixed(1) + "%") +
        bar(row.label + " Math exact", row.mathExact, 100, kind, row.mathExact.toFixed(1) + "%");
    }).join("");
  }

  function renderLimits() {
    var view = lab.limitsView(state.limitKind);
    el("limit-cpu").setAttribute("aria-pressed", state.limitKind === "cpu" ? "true" : "false");
    el("limit-cuda").setAttribute("aria-pressed", state.limitKind === "cuda" ? "true" : "false");
    var mini = "";
    if (state.limitKind === "cpu") {
      mini = '<div class="mini-pages" aria-hidden="true">' + new Array(16).join("<i></i>") + "<i></i></div>";
    }
    var other = lab.limitsView(state.limitKind === "cpu" ? "cuda" : "cpu");
    el("granule").innerHTML =
      '<div class="block ' + (state.limitKind === "cpu" ? "cpu" : "cuda") + '"><strong>' +
      escapeHtml(view.label) + "</strong><p>" + view.bytes.toLocaleString("en-US") + " B · " +
      view.rows + " BF16 rows · " + view.unitsPerLayer.toLocaleString("en-US") + " " +
      escapeHtml(view.unitName) + " per gate_proj. " + escapeHtml(view.ratioNote) + "</p>" + mini + "</div>" +
      '<div class="block ' + (other.kind === "cpu" ? "cpu" : "cuda") + '"><strong>' +
      escapeHtml(other.label) + "</strong><p>" + other.bytes.toLocaleString("en-US") + " B · " +
      other.rows + " BF16 rows · " + other.unitsPerLayer.toLocaleString("en-US") + " " +
      escapeHtml(other.unitName) + " per gate_proj. " + escapeHtml(other.ratioNote) + "</p></div>";
    el("limit-stats").innerHTML =
      stat("CPU page", "4,096 B") +
      stat("CUDA granule", "2,097,152 B") +
      stat("Coarseness", "512×") +
      stat("Rows / CPU page", "0.5") +
      stat("Rows / CUDA granule", "256") +
      stat("gate_proj pages", "24,576");
    var note = el("limit-note");
    if (state.limitKind === "cuda") {
      note.className = "outcome warn";
      note.textContent = "CUDA VMM is 512× coarser than a Linux 4-KiB page. A 2 MiB granule moves 256 BF16 rows at once, so this page-table trick is a CPU/RAM MMU method on current NVIDIA GPUs.";
    } else {
      note.className = "outcome good";
      note.textContent = "A Linux 4-KiB page is half a Qwen3-8B gate_proj BF16 row. That is the grain PTE-Tuning trains on. The same swap list is 512× too fine for CUDA’s 2 MiB VMM granules.";
    }
  }

  function renderAll() {
    renderAdapters();
    renderLayers();
    renderMap();
    renderRam();
    renderPrompts();
    renderMethods();
    renderTask();
    renderLimits();
  }

  document.addEventListener("click", function (event) {
    var adapter = event.target.closest("[data-adapter]");
    if (adapter) {
      state.previousAdapterId = state.adapterId;
      state.adapterId = adapter.getAttribute("data-adapter");
      renderAdapters();
      renderMap();
      return;
    }
    var layer = event.target.closest("[data-layer]");
    if (layer) {
      state.layer = Number(layer.getAttribute("data-layer"));
      renderLayers();
      renderMap();
      return;
    }
    var prompt = event.target.closest("[data-prompt]");
    if (prompt) {
      state.promptId = prompt.getAttribute("data-prompt");
      renderPrompts();
      renderTask();
      return;
    }
    var method = event.target.closest("[data-method]");
    if (method) {
      state.methodId = method.getAttribute("data-method");
      renderMethods();
      renderTask();
    }
  });

  el("skills").addEventListener("input", function () {
    state.skills = Number(el("skills").value);
    renderRam();
  });
  el("limit-cpu").addEventListener("click", function () {
    state.limitKind = "cpu";
    renderLimits();
  });
  el("limit-cuda").addEventListener("click", function () {
    state.limitKind = "cuda";
    renderLimits();
  });

  renderAll();
})();
