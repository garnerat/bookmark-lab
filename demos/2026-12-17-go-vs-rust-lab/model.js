// Illustrative Go vs Rust model for ParcelPulse.
// Grounded in PlanetScale's "Go vs Rust: What happens under the hood"
// (16 Dec 2026). These are not measurements from a running service.
(function (root) {
  "use strict";

  // Go skips LLVM's heavier passes. 1.25× is a round stand-in so a CPU-bound
  // budget shows that gap. It is not the Laravel requests-per-second ratio.
  var GO_CPU_FACTOR = 1.25;
  // The article: Go lets the heap grow to about 2× live memory by default (GOGC).
  var GO_HEAP_FACTOR = 2;
  var GOROUTINE_STACK_KB = 2;
  // Article: a Tokio-style task is a few hundred bytes, versus a 2 MB OS thread.
  var RUST_TASK_STACK_KB = 0.4;
  // Illustrative cost of crossing from C into a c-shared Go runtime.
  // The article calls that crossing expensive and does not publish a millisecond figure.
  var GO_CSHARED_BOUNDARY_MS = 9;
  var CONCURRENT_MAX = 40000;

  var PRESETS = {
    orchestrator: {
      id: "orchestrator",
      title: "Support Agent Orchestrator",
      concurrent: 40,
      networkMs: 1800,
      cpuMs: 40,
      ramLimitMb: 512,
      baseLiveMb: 48,
      bytesPerRequest: 180000,
      pointerDense: false,
      host: "service",
      fanOut: 4,
      fanNote: "1 LLM API call + 3 MCP tool calls"
    },
    gateway: {
      id: "gateway",
      title: "High-Volume Webhook & SSE Gateway",
      concurrent: 20000,
      networkMs: 3,
      cpuMs: 1.5,
      ramLimitMb: 384,
      baseLiveMb: 32,
      bytesPerRequest: 9000,
      pointerDense: true,
      host: "service",
      fanOut: 1,
      fanNote: ""
    },
    extension: {
      id: "extension",
      title: "Embedded Postgres Tracking-Code Extension",
      concurrent: 16,
      networkMs: 0,
      cpuMs: 28,
      ramLimitMb: 128,
      baseLiveMb: 8,
      bytesPerRequest: 500000,
      pointerDense: false,
      host: "postgres",
      fanOut: 1,
      fanNote: ""
    }
  };

  function clamp(n, lo, hi) {
    n = Number(n);
    if (!isFinite(n)) n = lo;
    if (n < lo) return lo;
    if (n > hi) return hi;
    return n;
  }

  function r2(n) {
    return Math.round(n * 100) / 100;
  }

  function r1(n) {
    return Math.round(n * 10) / 10;
  }

  function presetInput(id) {
    var preset = PRESETS[id] || PRESETS.orchestrator;
    return {
      presetId: preset.id,
      concurrent: preset.concurrent,
      networkMs: preset.networkMs,
      cpuMs: preset.cpuMs,
      ramLimitMb: preset.ramLimitMb
    };
  }

  function goGc(liveMb, cpuMs, networkMs, pointerDense) {
    var useful = Math.max(cpuMs + networkMs, 0.05);
    var allocShare = cpuMs / useful;
    // Pointer-heavy connection tables cost more to mark than a small agent buffer.
    var perMb = pointerDense ? 0.05 : 0.01;
    var scan = liveMb * perMb;
    // Article: the stop-the-world freeze is usually under a millisecond.
    var stw = Math.min(0.9, 0.08 + scan * 0.05);
    var assist = scan * (0.2 + allocShare * 1.15);
    return {
      stwMs: stw,
      p50Ms: stw + assist * 0.2,
      p99Ms: stw + assist
    };
  }

  function profile(lang, preset, concurrent, networkMs, cpuMs, ramLimitMb, liveRaw) {
    var go = lang === "go";
    var factor = go ? GO_CPU_FACTOR : 1;
    var gc = go ? goGc(liveRaw, cpuMs, networkMs, preset.pointerDense) : { stwMs: 0, p50Ms: 0, p99Ms: 0 };
    var boundaryRaw = go && preset.host === "postgres" ? GO_CSHARED_BOUNDARY_MS : 0;
    var cpuRaw = cpuMs * factor;
    var networkShown = r2(networkMs);
    var cpuShown = r2(cpuRaw);
    var gcP50Shown = r2(gc.p50Ms);
    var gcP99Shown = r2(gc.p99Ms);
    var stwShown = r2(gc.stwMs);
    var boundaryShown = r2(boundaryRaw);
    var p50 = r2(networkShown + cpuShown + gcP50Shown + boundaryShown);
    var p99 = r2(networkShown + cpuShown + gcP99Shown + boundaryShown);
    var heapRaw = liveRaw * (go ? GO_HEAP_FACTOR : 1);
    var stackKb = go ? GOROUTINE_STACK_KB : RUST_TASK_STACK_KB;
    var stackRaw = (concurrent * stackKb) / 1024;
    var totalRaw = heapRaw + stackRaw;
    var shareDenom = p99 > 0 ? p99 : 1;
    return {
      language: lang,
      networkMs: networkShown,
      cpuMs: cpuShown,
      gcP50Ms: gcP50Shown,
      gcP99Ms: gcP99Shown,
      stwMs: stwShown,
      boundaryMs: boundaryShown,
      p50Ms: p50,
      p99Ms: p99,
      liveMb: r1(liveRaw),
      heapMb: r1(heapRaw),
      stackMb: r1(stackRaw),
      totalMb: r1(totalRaw),
      fitsRam: totalRaw <= ramLimitMb + 1e-6,
      embedBlocked: go && preset.host === "postgres",
      networkShare: p99 > 0 ? networkShown / shareDenom : 0,
      gcShare: p99 > 0 ? gcP99Shown / shareDenom : 0,
      cpuShare: p99 > 0 ? cpuShown / shareDenom : 0
    };
  }

  function evaluate(input) {
    var preset = PRESETS[input && input.presetId] || PRESETS.orchestrator;
    var concurrent = Math.round(clamp(input.concurrent, 1, CONCURRENT_MAX));
    var networkMs = clamp(input.networkMs, 0, 3000);
    var cpuMs = clamp(input.cpuMs, 0, 200);
    var ramLimitMb = clamp(input.ramLimitMb, 64, 2048);
    var liveRaw = preset.baseLiveMb + (concurrent * preset.bytesPerRequest) / (1024 * 1024);
    var go = profile("go", preset, concurrent, networkMs, cpuMs, ramLimitMb, liveRaw);
    var rust = profile("rust", preset, concurrent, networkMs, cpuMs, ramLimitMb, liveRaw);
    var decision = decide(preset, go, rust, ramLimitMb, liveRaw);
    return {
      presetId: preset.id,
      title: preset.title,
      host: preset.host,
      fanOut: preset.fanOut,
      fanNote: preset.fanNote,
      concurrent: concurrent,
      networkMs: r2(networkMs),
      cpuMs: r2(cpuMs),
      ramLimitMb: ramLimitMb,
      liveMb: r1(liveRaw),
      sequentialNetworkMs: r2(networkMs * preset.fanOut),
      pick: decision.pick,
      rule: decision.rule,
      verdictTitle: decision.pick === "go" ? "Pick Go" : "Pick Rust",
      reason: decision.reason,
      go: go,
      rust: rust,
      scaleMs: Math.max(go.p99Ms, rust.p99Ms, 0.01)
    };
  }

  function pct(share) {
    return Math.round(share * 100) + "%";
  }

  function decide(preset, go, rust, ramLimitMb, liveRaw) {
    if (preset.host === "postgres") {
      return {
        pick: "rust",
        rule: "embed",
        reason: "This parser sits inside Postgres. Postgres calls fork() per connection, and fork() copies only the calling thread. Go's collector and scheduler live on other threads, so the child process is left with a broken runtime. A -buildmode=c-shared build still starts that runtime in the host, and every call from C crosses it. The Go bar includes an illustrative " + go.boundaryMs + " ms for that crossing. Rust ships a bare library with no runtime, the shape pgrx uses and the shape PlanetScale uses for TIN and Lead."
      };
    }
    if (!go.fitsRam && !rust.fitsRam) {
      return {
        pick: "rust",
        rule: "neither-fits",
        reason: "Neither total fits the " + ramLimitMb + " MB ceiling. Live data is " + r1(liveRaw) + " MB. Rust stays near that live data. Go reserves about " + GO_HEAP_FACTOR + "× it before goroutine stacks. Raise the ceiling or cut concurrency."
      };
    }
    if (!go.fitsRam && rust.fitsRam) {
      var tail = go.gcShare >= 0.15
        ? " Go's p99 also carries " + go.gcP99Ms + " ms of GC delay on that live set. Rust's GC delay is 0 ms."
        : "";
      return {
        pick: "rust",
        rule: "ram",
        reason: "Live data is " + r1(liveRaw) + " MB. Go reserves about " + GO_HEAP_FACTOR + "× that for the collector, plus goroutine stacks, and the total is over the " + ramLimitMb + " MB ceiling. Rust drops each owner at the end of its scope, so the same live data fits." + tail
      };
    }
    if (go.networkShare >= 0.9 && go.gcShare < 0.08) {
      return {
        pick: "go",
        rule: "network",
        reason: pct(go.networkShare) + " of this p99 is network wait. Goroutines overlap that wait without an async runtime, and Go's compiler skips LLVM's heavier passes so the build stays fast. GC delay here is " + go.gcP99Ms + " ms, a hairline next to the round trip. A borrow checker does not make the LLM or the carrier answer sooner."
      };
    }
    if (go.gcShare >= 0.2 || (rust.p99Ms > 0 && (go.p99Ms - rust.p99Ms) / rust.p99Ms >= 0.3)) {
      return {
        pick: "rust",
        rule: "gc-tail",
        reason: "Useful work is short, so Go's GC delay (" + go.gcP99Ms + " ms, " + pct(go.gcShare) + " of p99) sets the tail. The model keeps the stop-the-world piece under 1 ms and treats the rest as mark assist on a large live set. Rust's p99 has no GC slice, so it stays flat."
      };
    }
    if (go.cpuShare >= 0.55 && go.cpuMs >= 12) {
      return {
        pick: "rust",
        rule: "cpu",
        reason: "CPU work is " + pct(go.cpuShare) + " of this budget. rustc checks the source, then LLVM inlines, drops dead code, and tunes loops. Go's compiler keeps builds fast by skipping those heavier passes. This model charges an illustrative " + GO_CPU_FACTOR + "× on Go's CPU milliseconds for that gap."
      };
    }
    return {
      pick: "go",
      rule: "go-default",
      reason: "The p99 gap is small and this ceiling still holds Go's " + GO_HEAP_FACTOR + "× heap. Goroutines and a fast build fit a network service. Move toward Rust if the tail or the RAM ceiling gets tight."
    };
  }

  // --- Data race lab -------------------------------------------------------
  // Steps are a simulated schedule, not real threads.
  // A-read / A-inc / A-write touch the shared counter.
  // A-map writes shipmentCache. B-map reads it.
  // MAP-OVERLAP means those map ops are unordered: Go panics.

  var SCHEDULES = [
    {
      id: "a-then-b",
      label: "A finishes, then B",
      steps: ["A-read", "A-inc", "A-write", "A-map", "B-read", "B-inc", "B-write", "B-map"]
    },
    {
      id: "b-then-a",
      label: "B finishes, then A",
      steps: ["B-read", "B-inc", "B-write", "B-map", "A-read", "A-inc", "A-write", "A-map"]
    },
    {
      id: "counter-then-map",
      label: "Counters, then the map, in order",
      steps: ["A-read", "A-inc", "A-write", "B-read", "B-inc", "B-write", "A-map", "B-map"]
    },
    {
      id: "lost-update",
      label: "Both read tracked before either stores",
      steps: ["A-read", "B-read", "A-inc", "B-inc", "A-write", "B-write", "A-map", "B-map"]
    },
    {
      id: "lost-update-late",
      label: "B reads between A's read and A's store",
      steps: ["A-read", "A-inc", "B-read", "B-inc", "B-write", "A-write", "A-map", "B-map"]
    },
    {
      id: "map-panic",
      label: "Map write overlaps a map read",
      steps: ["A-read", "A-inc", "A-write", "B-read", "B-inc", "B-write", "MAP-OVERLAP"]
    },
    {
      id: "map-panic-early",
      label: "Both touch the map before either store",
      steps: ["A-read", "B-read", "MAP-OVERLAP", "A-inc", "B-inc", "A-write", "B-write"]
    },
    {
      id: "lost-then-map",
      label: "Lost increment, map access ordered",
      steps: ["B-read", "A-read", "B-inc", "A-inc", "B-write", "A-write", "B-map", "A-map"]
    },
    {
      id: "map-then-count",
      label: "A publishes the cache, then both count",
      steps: ["A-map", "A-read", "A-inc", "A-write", "B-map", "B-read", "B-inc", "B-write"]
    },
    {
      id: "panic-after-lost",
      label: "Lost increment and a concurrent map write",
      steps: ["A-read", "B-read", "A-inc", "B-inc", "A-write", "B-write", "MAP-OVERLAP"]
    }
  ];

  var SERIAL_STEPS = ["A-read", "A-inc", "A-write", "A-map", "B-read", "B-inc", "B-write", "B-map"];

  function scheduleById(id) {
    for (var i = 0; i < SCHEDULES.length; i += 1) {
      if (SCHEDULES[i].id === id) return SCHEDULES[i];
    }
    return null;
  }

  function runSteps(steps) {
    var counter = 0;
    var reg = { A: 0, B: 0 };
    var cache = null;
    var seenByB = null;
    var bReadCache = false;
    var panic = null;
    var frames = [{
      counter: 0,
      cache: null,
      seenByB: null,
      bReadCache: false,
      panic: null,
      active: "",
      op: "ready",
      note: "tracked is 0. shipmentCache has no PP-1042. Both workers are ready."
    }];

    for (var i = 0; i < steps.length; i += 1) {
      if (panic) break;
      var step = steps[i];
      var note = "";
      var active = "";
      var op = step;
      if (step === "MAP-OVERLAP") {
        panic = "fatal error: concurrent map read and map write";
        note = "Worker A writes shipmentCache while worker B reads it. Go panics on a concurrent map write.";
        active = "map";
        frames.push({
          counter: counter,
          cache: cache,
          seenByB: seenByB,
          bReadCache: bReadCache,
          panic: panic,
          active: active,
          op: op,
          note: note
        });
        break;
      }
      active = step.charAt(0);
      op = step.slice(2);
      if (op === "read") {
        reg[active] = counter;
        note = "Worker " + active + " reads tracked (" + counter + ") into its register.";
      } else if (op === "inc") {
        reg[active] = reg[active] + 1;
        note = "Worker " + active + " adds 1 in its register, now " + reg[active] + ". tracked is still " + counter + ".";
      } else if (op === "write") {
        counter = reg[active];
        note = "Worker " + active + " stores " + counter + " into tracked.";
      } else if (op === "map") {
        if (active === "A") {
          cache = "in_transit";
          note = "Worker A stores shipmentCache[\"PP-1042\"] = in_transit.";
        } else {
          bReadCache = true;
          seenByB = cache;
          note = cache
            ? "Worker B reads PP-1042 and sees in_transit."
            : "Worker B reads PP-1042 and sees an empty map.";
        }
      }
      frames.push({
        counter: counter,
        cache: cache,
        seenByB: seenByB,
        bReadCache: bReadCache,
        panic: null,
        active: active,
        op: op,
        note: note
      });
    }

    var lost = !panic && counter !== 2;
    return {
      counter: counter,
      cache: cache,
      seenByB: seenByB,
      bReadCache: bReadCache,
      panic: panic,
      lost: lost,
      ok: !panic && counter === 2,
      frames: frames
    };
  }

  function classify(outcome) {
    if (outcome.panic) return "panic";
    if (outcome.lost) return "lost";
    return "ok";
  }

  function raceReport(hitsConcurrent) {
    if (hitsConcurrent) {
      return {
        reported: true,
        passed: false,
        summary: "WARNING: DATA RACE. Worker A writes shipmentCache and tracked while worker B reads the map and writes tracked. The detector only prints this because the test actually started both workers."
      };
    }
    return {
      reported: false,
      passed: true,
      summary: "PASS. go test -race stayed quiet. This test runs worker A to completion, then worker B. The race is still in the source. The detector never saw the two workers overlap."
    };
  }

  function decorate(schedule, outcome, mode, serialized) {
    return {
      id: schedule.id,
      label: schedule.label,
      mode: mode,
      serialized: serialized,
      counter: outcome.counter,
      cache: outcome.cache,
      seenByB: outcome.seenByB,
      panic: outcome.panic,
      lost: outcome.lost,
      ok: outcome.ok,
      kind: classify(outcome),
      frames: outcome.frames
    };
  }

  function runSchedule(id, mode) {
    var schedule = scheduleById(id);
    if (!schedule) throw new Error("unknown schedule " + id);
    if (mode === "rust") {
      return {
        id: schedule.id,
        label: schedule.label,
        mode: "rust",
        compiled: false,
        ran: false,
        errorCode: "E0499",
        panic: null,
        ok: false,
        lost: false,
        kind: "rejected",
        frames: []
      };
    }
    if (mode === "go-mutex") {
      return decorate(schedule, runSteps(SERIAL_STEPS), mode, true);
    }
    return decorate(schedule, runSteps(schedule.steps), mode, false);
  }

  function runBatch(mode, hitsConcurrent) {
    var concurrent = hitsConcurrent !== false;
    if (mode === "rust") {
      return {
        mode: "rust",
        compiled: false,
        warnings: 0,
        binary: false,
        errorCode: "E0499",
        rule: "One &mut or many &. An unsynchronized share across threads needs Arc<Mutex<T>>.",
        message: "error[E0499]: cannot borrow `shipment_cache` as mutable more than once at a time",
        runs: [],
        race: null
      };
    }
    if (mode === "go-race" && !concurrent) {
      var happy = runSchedule("a-then-b", "go");
      happy.mode = "go-race";
      happy.label = "Happy path: A finishes, then B starts";
      return {
        mode: mode,
        compiled: true,
        warnings: 0,
        binary: true,
        errorCode: null,
        runs: [happy],
        race: raceReport(false)
      };
    }
    var runs = SCHEDULES.map(function (schedule) {
      var runMode = mode === "go-race" ? "go" : mode;
      var run = runSchedule(schedule.id, runMode);
      if (mode === "go-race") run.mode = "go-race";
      return run;
    });
    return {
      mode: mode,
      compiled: true,
      warnings: 0,
      binary: true,
      errorCode: null,
      runs: runs,
      race: mode === "go-race" ? raceReport(true) : null
    };
  }

  // --- AI output matrix ----------------------------------------------------

  var BUGS = [
    { id: "dangling", label: "Dangling reference / use-after-free" },
    { id: "race", label: "Unsynchronized cross-thread write" },
    { id: "oob", label: "Out-of-bounds buffer read" }
  ];

  function flagsOf(input) {
    var src = input || {};
    return {
      dangling: !!src.dangling,
      race: !!src.race,
      oob: !!src.oob
    };
  }

  function activeBugIds(flags) {
    return BUGS.filter(function (bug) { return flags[bug.id]; }).map(function (bug) { return bug.id; });
  }

  var PORT = {
    asm: "This listing is x86_64 machine code. Those bytes do not run on Apple Silicon ARM64. A second ISA means a second listing, written by hand, with the same bugs typed again.",
    go: "The same Go source builds for linux/amd64 (x86_64) and darwin/arm64 (Apple Silicon ARM64). Each binary includes the Go runtime.",
    rust: "rustc checks this source once. LLVM then emits native machine code for x86_64 and for Apple Silicon ARM64. The checks hold on both targets."
  };

  function languageReport(lang, flags) {
    var active = activeBugIds(flags);
    var codes = [];
    var compileParts = [];
    var runtimeParts = [];
    var compiles = true;

    if (!active.length) {
      if (lang === "asm") {
        compileParts.push("The assembler accepts the instructions. It has no check for lifetimes, races, or buffer length.");
        runtimeParts.push("A well-formed carrier payload returns the rate those instructions compute.");
      } else if (lang === "go") {
        compileParts.push("go build succeeds with no warning. Escape analysis and slice bounds checks are in the toolchain. A data race is not a compile error.");
        runtimeParts.push("The parser returns the rate. The garbage collector frees heap buffers later.");
      } else {
        compileParts.push("rustc accepts the ownership and the types. LLVM optimizes, then emits native machine code.");
        runtimeParts.push("Drop frees the buffer when the owner ends. No garbage collector runs.");
      }
    }

    if (flags.dangling) {
      if (lang === "asm") {
        compileParts.push("The assembler emits a load through the pointer. It does not know the buffer was already released.");
        runtimeParts.push("Use-after-free: the load can return a stale rate, a silent wrong surcharge, or a segfault, depending on what reused that memory.");
      } else if (lang === "go") {
        compileParts.push("Escape analysis sees the pointer leave the function and moves the buffer to the heap. go build succeeds.");
        runtimeParts.push("The rate stays valid. The collector frees the buffer later, and the heap may sit near 2× the live data.");
      } else {
        compiles = false;
        codes.push("E0515");
        compileParts.push("error[E0515]: cannot return reference to local variable `buf`. rustc stops before any binary exists.");
        runtimeParts.push("Does not run. There is no dangling pointer to dereference.");
      }
    }

    if (flags.race) {
      if (lang === "asm") {
        compileParts.push("The assembler emits two stores to the same address. Nothing tracks which core owns those bytes.");
        runtimeParts.push("Unsynchronized stores tear the surcharge. The shipped number can mix bits from both writers, with no warning.");
      } else if (lang === "go") {
        compileParts.push("go build succeeds. The race is invisible unless a test hits it under go test -race.");
        runtimeParts.push("Without -race, the two writers can lose an increment or panic on a concurrent map write. With -race, the detector reports it only on a run that actually overlaps the workers.");
      } else {
        compiles = false;
        codes.push("E0499");
        compileParts.push("error[E0499]: cannot borrow `surcharge` as mutable more than once at a time. The rule is one &mut or many &. Arc<Mutex<T>> is what compiles.");
        runtimeParts.push("Does not run. The race never becomes a binary.");
      }
    }

    if (flags.oob) {
      if (lang === "asm") {
        compileParts.push("A load past the buffer is a legal instruction. The assembler accepts it.");
        runtimeParts.push("A 4-byte carrier payload read at index 8 pulls the neighbor bytes: a garbage surcharge, or a fault if that page is unmapped.");
      } else if (lang === "go") {
        compileParts.push("go build succeeds. The slice index is bounds-checked in the compiled code.");
        runtimeParts.push("A short payload panics: runtime error: index out of range [8] with length 4. The failure is loud.");
      } else {
        compileParts.push("The payload length is dynamic, so rustc inserts a bounds check rather than rejecting the source. A constant index that cannot fit a fixed array is a compile error. Slice get returns Option.");
        runtimeParts.push("A 4-byte payload read at index 8 panics on the bounds check, or get returns None. It does not return the neighbor byte.");
      }
    }

    if (lang === "rust" && !compiles) {
      runtimeParts.push("LLVM does not emit machine code for a program rustc rejected.");
    }

    return {
      language: lang,
      compiles: compiles,
      codes: codes,
      compile: compileParts.join(" "),
      runtime: runtimeParts.join(" "),
      portability: PORT[lang],
      active: active
    };
  }

  function aiMatrix(input) {
    var flags = flagsOf(input);
    return {
      flags: flags,
      active: activeBugIds(flags),
      asm: languageReport("asm", flags),
      go: languageReport("go", flags),
      rust: languageReport("rust", flags)
    };
  }

  function concurrentToSlider(n) {
    var value = clamp(n, 1, CONCURRENT_MAX);
    return Math.round(1000 * Math.log(value) / Math.log(CONCURRENT_MAX));
  }

  function sliderToConcurrent(t) {
    var unit = clamp(t, 0, 1000) / 1000;
    var value = Math.round(Math.pow(CONCURRENT_MAX, unit));
    return Math.round(clamp(value, 1, CONCURRENT_MAX));
  }

  root.GoRustLab = {
    PRESETS: PRESETS,
    SCHEDULES: SCHEDULES,
    BUGS: BUGS,
    GO_CPU_FACTOR: GO_CPU_FACTOR,
    GO_HEAP_FACTOR: GO_HEAP_FACTOR,
    GOROUTINE_STACK_KB: GOROUTINE_STACK_KB,
    RUST_TASK_STACK_KB: RUST_TASK_STACK_KB,
    GO_CSHARED_BOUNDARY_MS: GO_CSHARED_BOUNDARY_MS,
    CONCURRENT_MAX: CONCURRENT_MAX,
    presetInput: presetInput,
    evaluate: evaluate,
    runSteps: runSteps,
    runSchedule: runSchedule,
    runBatch: runBatch,
    raceReport: raceReport,
    aiMatrix: aiMatrix,
    concurrentToSlider: concurrentToSlider,
    sliderToConcurrent: sliderToConcurrent
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
