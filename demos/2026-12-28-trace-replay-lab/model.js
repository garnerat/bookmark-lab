// Trace Replay Lab
// Fernbrook Scheduling is a fictional 9-person SaaS startup.
// Every request, token count, and timing on this page is synthetic.
// This is a toy inference-server simulation, not TraceBench data
// and not a measurement of Particle, SGLang, vLLM, or any GPU.
//
// Toy model, in brief:
// 1. One GPU. Prefill runs in chunks of `chunkSize` uncached tokens.
//    Decode runs in steps that emit one token per active sequence.
// 2. A prefix (KV) cache stores finished prefixes by shared-prefix id.
//    A hit prefills only the uncached suffix.
// 3. While the GPU works, the CPU can prepare the next batch.
//    Hidden prep = overlap * previous GPU busy time, capped at cpuPrepMs.
// 4. Baseline commits the next prefill chunk as soon as the GPU is free.
//    A short request that arrives during the current chunk waits behind
//    the already-queued next chunk.
// 5. "Wait for late short requests" leaves the next chunk uncommitted
//    for waitWindowMs so a short request can jump the queue.
//    CPU prep of the next batch starts only after that decision, so
//    some CPU/GPU overlap is lost.
// 6. Queueing workload: independent short requests plus occasional
//    uncached 32K-64K prompts. TTFT is scored on the short requests.
//    Replay workload: multi-turn coding episodes; each turn waits for
//    the previous turn plus a pause and shares a growing prefix with it.
//    TTFT is scored on every request.
(function (root) {
  "use strict";

  var BUSINESS = "Fernbrook Scheduling";
  var PREFILL_TOK_PER_MS = 80;
  var DECODE_STEP_MS = 3.6;
  var DECODE_PER_SEQ_MS = 0.12;
  var CACHE_TOKEN_CAP = 180000;
  var SHORT_INPUT_MIN = 280;
  var SHORT_INPUT_MAX = 1400;
  var LONG_INPUT_MIN = 32768;
  var LONG_INPUT_MAX = 65536;
  var SYSTEM_PREFIX_TOKENS = 1536;
  var SHORT_UNCACHED_MAX = 4096;
  var SEED = 20261228;

  var DEFAULTS = {
    chunkSize: 16384,
    cpuPrepMs: 7.5,
    overlap: 0.82,
    longShare: 0.2,
    episodeLength: 8,
    arrivalRate: 14,
    waitWindowMs: 9,
    seed: SEED
  };

  function clamp(value, lo, hi) {
    return Math.max(lo, Math.min(hi, value));
  }

  function mulberry32(seed) {
    var t = seed >>> 0;
    return function () {
      t += 0x6D2B79F5;
      var r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randInt(rng, lo, hi) {
    return lo + Math.floor(rng() * (hi - lo + 1));
  }

  function percentile(values, p) {
    if (!values.length) return 0;
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
    return sorted[idx];
  }

  function mean(values) {
    if (!values.length) return 0;
    var sum = 0;
    for (var i = 0; i < values.length; i++) sum += values[i];
    return sum / values.length;
  }

  function normalizeParams(input) {
    var src = input || {};
    return {
      chunkSize: clamp(Math.round(src.chunkSize == null ? DEFAULTS.chunkSize : src.chunkSize), 2048, 32768),
      cpuPrepMs: clamp(src.cpuPrepMs == null ? DEFAULTS.cpuPrepMs : src.cpuPrepMs, 0, 20),
      overlap: clamp(src.overlap == null ? DEFAULTS.overlap : src.overlap, 0, 1),
      longShare: clamp(src.longShare == null ? DEFAULTS.longShare : src.longShare, 0, 0.45),
      episodeLength: clamp(Math.round(src.episodeLength == null ? DEFAULTS.episodeLength : src.episodeLength), 5, 12),
      arrivalRate: clamp(src.arrivalRate == null ? DEFAULTS.arrivalRate : src.arrivalRate, 4, 40),
      waitWindowMs: clamp(src.waitWindowMs == null ? DEFAULTS.waitWindowMs : src.waitWindowMs, 0, 24),
      seed: src.seed == null ? DEFAULTS.seed : src.seed
    };
  }

  function makeCache() {
    return { entries: {}, order: [], tokens: 0 };
  }

  function cacheTouch(cache, id) {
    var i = cache.order.indexOf(id);
    if (i !== -1) cache.order.splice(i, 1);
    cache.order.push(id);
  }

  function cacheLookup(cache, prefixId, sharedTokens) {
    if (!prefixId || !sharedTokens) return 0;
    var entry = cache.entries[prefixId];
    if (!entry) return 0;
    cacheTouch(cache, prefixId);
    return Math.min(sharedTokens, entry.tokens);
  }

  function cacheStore(cache, prefixId, tokens) {
    if (!prefixId || tokens <= 0) return;
    var prev = cache.entries[prefixId];
    if (prev) {
      cache.tokens -= prev.tokens;
      cacheTouch(cache, prefixId);
    } else {
      cache.order.push(prefixId);
    }
    cache.entries[prefixId] = { tokens: tokens };
    cache.tokens += tokens;
    while (cache.tokens > CACHE_TOKEN_CAP && cache.order.length > 1) {
      var evict = cache.order.shift();
      cache.tokens -= cache.entries[evict].tokens;
      delete cache.entries[evict];
    }
  }

  function generateQueueingWorkload(params) {
    var p = normalizeParams(params);
    var rng = mulberry32(p.seed ^ 0x51ed);
    var durationMs = 2800;
    var requests = [];
    var t = 0;
    var n = 0;
    while (t < durationMs) {
      var gap = 1000 / p.arrivalRate;
      t += Math.max(4, gap * (0.45 + rng() * 1.1));
      if (t >= durationMs) break;
      var isLong = rng() < p.longShare;
      var input = isLong ? randInt(rng, LONG_INPUT_MIN, LONG_INPUT_MAX) : randInt(rng, SHORT_INPUT_MIN, SHORT_INPUT_MAX);
      var output = isLong ? randInt(rng, 12, 28) : randInt(rng, 20, 56);
      requests.push({
        id: "q-" + n,
        kind: isLong ? "long" : "short",
        episodeId: null,
        parentId: null,
        prefixId: "q-pfx-" + n,
        window: 0,
        arrivalMs: t,
        inputTokens: input,
        outputTokens: output,
        sharedPrefixTokens: 0,
        pauseAfterMs: 0,
        short: !isLong
      });
      n += 1;
    }
    return {
      id: "queueing",
      label: "Synthetic queueing test",
      requests: requests,
      durationHintMs: durationMs,
      closedLoop: false
    };
  }

  function generateReplayWorkload(params) {
    var p = normalizeParams(params);
    var rng = mulberry32(p.seed ^ 0xa11e);
    var episodeCount = 18;
    var requests = [];
    var windows = 3;
    for (var e = 0; e < episodeCount; e++) {
      var window = e % windows;
      var start = 40 + window * 24 + Math.floor(e / windows) * (720 / Math.max(0.8, p.arrivalRate / 12)) + rng() * 70;
      var prefixId = "ep-" + e;
      var input = SYSTEM_PREFIX_TOKENS + randInt(rng, 700, 1600);
      var parentId = null;
      var shared = e > 0 && rng() < 0.35 ? SYSTEM_PREFIX_TOKENS : 0;
      for (var turn = 0; turn < p.episodeLength; turn++) {
        var output = randInt(rng, 36, 110);
        var toolTokens = turn === p.episodeLength - 1 ? 0 : randInt(rng, 80, 260);
        var pause = turn === p.episodeLength - 1 ? 0 : randInt(rng, 90, 280);
        var id = "ep-" + e + "-t" + turn;
        var sharedTokens = turn === 0 ? shared : Math.max(0, input - randInt(rng, 48, 220));
        requests.push({
          id: id,
          kind: "turn",
          episodeId: "ep-" + e,
          parentId: parentId,
          prefixId: turn === 0 ? (shared ? "sys-open" : prefixId) : prefixId,
          window: window,
          arrivalMs: turn === 0 ? start : 0,
          inputTokens: input,
          outputTokens: output,
          sharedPrefixTokens: sharedTokens,
          pauseAfterMs: pause,
          toolTokens: toolTokens,
          turn: turn,
          short: true,
          closedLoop: turn > 0
        });
        parentId = id;
        input = input + output + toolTokens;
      }
    }
    return {
      id: "replay",
      label: "Synthetic agent-trace replay",
      requests: requests,
      episodeCount: episodeCount,
      closedLoop: true
    };
  }

  function cloneRequest(src) {
    return {
      id: src.id,
      kind: src.kind,
      episodeId: src.episodeId,
      parentId: src.parentId,
      prefixId: src.prefixId,
      window: src.window,
      arrivalMs: src.arrivalMs,
      inputTokens: src.inputTokens,
      outputTokens: src.outputTokens,
      sharedPrefixTokens: src.sharedPrefixTokens,
      pauseAfterMs: src.pauseAfterMs,
      toolTokens: src.toolTokens || 0,
      turn: src.turn || 0,
      short: !!src.short,
      closedLoop: !!src.closedLoop,
      cachedTokens: 0,
      uncachedTokens: src.inputTokens,
      remainingPrefill: src.inputTokens,
      ready: false,
      prefilling: false,
      paused: false,
      decoding: false,
      done: false,
      firstTokenAt: null,
      completeAt: null,
      decodeLeft: src.outputTokens,
      admitted: false,
      cachePrepared: false
    };
  }

  function simulate(workload, policy, params) {
    var p = normalizeParams(params);
    var waitPolicy = policy === "wait";
    var pending = workload.requests.map(cloneRequest);
    var cache = makeCache();
    var ready = [];
    var decoding = [];
    var paused = [];
    var now = 0;
    var gpuBusyMs = 0;
    var cpuStallMs = 0;
    var waitIdleMs = 0;
    var lastGpuDuration = 0;
    var completed = 0;
    var total = pending.length;
    var safety = 0;
    var maxSafety = 400000;

    function admitOpenLoop(until) {
      for (var i = 0; i < pending.length; i++) {
        var r = pending[i];
        if (r.admitted || r.closedLoop) continue;
        if (r.arrivalMs <= until) {
          r.admitted = true;
          r.ready = true;
          ready.push(r);
        }
      }
    }

    function nextOpenArrival() {
      var best = Infinity;
      for (var i = 0; i < pending.length; i++) {
        var r = pending[i];
        if (!r.admitted && !r.closedLoop) best = Math.min(best, r.arrivalMs);
      }
      return best;
    }

    function releaseChild(parent) {
      if (!parent.episodeId) return;
      for (var i = 0; i < pending.length; i++) {
        var child = pending[i];
        if (child.parentId === parent.id && !child.admitted) {
          child.arrivalMs = parent.completeAt + parent.pauseAfterMs;
          child.admitted = true;
          if (child.arrivalMs <= now) {
            child.ready = true;
            ready.push(child);
          }
        }
      }
    }

    function admitClosedDue(until) {
      for (var i = 0; i < pending.length; i++) {
        var r = pending[i];
        if (r.admitted && !r.ready && !r.prefilling && !r.paused && !r.decoding && !r.done && r.closedLoop && r.arrivalMs <= until) {
          r.ready = true;
          ready.push(r);
        }
      }
    }

    function nextClosedReady() {
      var best = Infinity;
      for (var i = 0; i < pending.length; i++) {
        var r = pending[i];
        if (r.admitted && !r.ready && !r.prefilling && !r.paused && !r.decoding && !r.done && r.closedLoop) {
          best = Math.min(best, r.arrivalMs);
        }
      }
      return best;
    }

    function takeReady(pred) {
      for (var i = 0; i < ready.length; i++) {
        if (!pred || pred(ready[i])) {
          var item = ready[i];
          ready.splice(i, 1);
          item.ready = false;
          return item;
        }
      }
      return null;
    }

    function hasShortReady() {
      for (var i = 0; i < ready.length; i++) {
        if (ready[i].short) return true;
      }
      return false;
    }

    function prepareCache(req) {
      if (req.cachePrepared) return;
      var hit = cacheLookup(cache, req.prefixId, req.sharedPrefixTokens);
      req.cachedTokens = hit;
      req.uncachedTokens = Math.max(1, req.inputTokens - hit);
      req.remainingPrefill = req.uncachedTokens;
      req.cachePrepared = true;
      if (req.uncachedTokens <= SHORT_UNCACHED_MAX) req.short = true;
    }

    function applyCpuPrep(lostOverlap) {
      var hidden = lostOverlap ? 0 : Math.min(p.cpuPrepMs, p.overlap * Math.max(0, lastGpuDuration));
      var stall = Math.max(0, p.cpuPrepMs - hidden);
      if (stall > 0) {
        cpuStallMs += stall;
        now += stall;
        admitOpenLoop(now);
        admitClosedDue(now);
      }
    }

    function runGpu(duration) {
      now += duration;
      gpuBusyMs += duration;
      lastGpuDuration = duration;
      admitOpenLoop(now);
      admitClosedDue(now);
    }

    function finishPrefill(req) {
      req.prefilling = false;
      req.paused = false;
      req.firstTokenAt = now;
      req.decodeLeft = Math.max(0, req.outputTokens - 1);
      cacheStore(cache, req.prefixId, req.inputTokens);
      if (req.kind === "turn" && req.turn === 0) {
        cacheStore(cache, "sys-open", Math.min(SYSTEM_PREFIX_TOKENS, req.inputTokens));
      }
      if (req.decodeLeft === 0) {
        req.done = true;
        req.completeAt = now;
        completed += 1;
        releaseChild(req);
      } else {
        req.decoding = true;
        decoding.push(req);
      }
    }

    function runPrefillChunk(req) {
      prepareCache(req);
      req.prefilling = true;
      var chunk = Math.min(p.chunkSize, req.remainingPrefill);
      var duration = Math.max(0.2, chunk / PREFILL_TOK_PER_MS);
      runGpu(duration);
      req.remainingPrefill -= chunk;
      if (req.remainingPrefill <= 0) finishPrefill(req);
      else {
        req.prefilling = true;
        req.paused = true;
        paused.push(req);
      }
    }

    function decodeStep() {
      if (!decoding.length) return false;
      var duration = DECODE_STEP_MS + DECODE_PER_SEQ_MS * decoding.length;
      runGpu(duration);
      for (var i = decoding.length - 1; i >= 0; i--) {
        var req = decoding[i];
        if (req.done) {
          decoding.splice(i, 1);
          continue;
        }
        req.decodeLeft -= 1;
        if (req.decodeLeft <= 0) {
          req.decoding = false;
          req.done = true;
          req.completeAt = now;
          completed += 1;
          decoding.splice(i, 1);
          releaseChild(req);
        }
      }
      return true;
    }

    function nextPaused() {
      if (!paused.length) return null;
      var item = paused.shift();
      item.paused = false;
      return item;
    }

    function hasPrefillWork() {
      return paused.length > 0 || ready.length > 0;
    }

    admitOpenLoop(0);

    while (completed < total && safety < maxSafety) {
      safety += 1;
      admitOpenLoop(now);
      admitClosedDue(now);

      if (hasPrefillWork()) {
        var committingPrefill = paused.length > 0 || ready.length > 0;
        if (waitPolicy && committingPrefill && p.waitWindowMs > 0) {
          var waitUntil = now + p.waitWindowMs;
          var nextArr = Math.min(nextOpenArrival(), nextClosedReady());
          if (nextArr < waitUntil) waitUntil = Math.max(now, nextArr);
          if (waitUntil > now) {
            waitIdleMs += waitUntil - now;
            now = waitUntil;
            lastGpuDuration = 0;
            admitOpenLoop(now);
            admitClosedDue(now);
          }
        }

        var chosen = null;
        if (waitPolicy) {
          chosen = takeReady(function (r) { return r.short; });
          if (!chosen && paused.length) chosen = nextPaused();
          if (!chosen) chosen = takeReady();
        } else {
          if (paused.length) chosen = nextPaused();
          if (!chosen) chosen = takeReady();
        }

        if (chosen) {
          applyCpuPrep(waitPolicy && committingPrefill);
          runPrefillChunk(chosen);
          if (decoding.length) {
            applyCpuPrep(false);
            decodeStep();
          }
          continue;
        }
      }

      if (decoding.length) {
        applyCpuPrep(false);
        decodeStep();
        continue;
      }

      var jump = Math.min(nextOpenArrival(), nextClosedReady());
      if (!isFinite(jump)) break;
      if (jump > now) {
        now = jump;
        lastGpuDuration = 0;
      } else {
        now += 0.01;
      }
    }

    var finished = pending.filter(function (r) { return r.done; });
    var shortFinished = finished.filter(function (r) { return r.kind !== "long"; });
    var ttftSource = workload.id === "queueing" ? shortFinished : finished;
    var ttfts = ttftSource.map(function (r) { return r.firstTokenAt - r.arrivalMs; });
    var tpots = finished.filter(function (r) { return r.outputTokens > 1 && r.firstTokenAt != null; }).map(function (r) {
      return (r.completeAt - r.firstTokenAt) / (r.outputTokens - 1);
    });
    var cached = 0;
    var inputs = 0;
    var outputs = 0;
    for (var f = 0; f < finished.length; f++) {
      cached += finished[f].cachedTokens;
      inputs += finished[f].inputTokens;
      outputs += finished[f].outputTokens;
    }
    var makespan = Math.max(now, 1);
    return {
      policy: policy,
      workload: workload.id,
      completed: finished.length,
      total: total,
      makespanMs: makespan,
      ttftScope: workload.id === "queueing" ? "short requests" : "all requests",
      p50Ttft: percentile(ttfts, 50),
      p99Ttft: percentile(ttfts, 99),
      p50Tpot: percentile(tpots, 50),
      p99Tpot: percentile(tpots, 99),
      throughput: (outputs / makespan) * 1000,
      cacheHitRate: inputs > 0 ? cached / inputs : 0,
      meanTtft: mean(ttfts),
      cpuStallMs: cpuStallMs,
      waitIdleMs: waitIdleMs,
      gpuBusyMs: gpuBusyMs,
      sampleTtfts: ttfts.slice(0, 80),
      unfinished: total - finished.length,
      records: finished.map(function (r) {
        return {
          request_id: r.id,
          episode_id: r.episodeId,
          parent_id: r.parentId,
          window: r.window,
          arrival_offset_ms: Math.round(r.arrivalMs),
          input_tokens: r.inputTokens,
          output_tokens: r.outputTokens,
          shared_prefix_id: r.prefixId,
          shared_prefix_tokens: r.sharedPrefixTokens,
          cached_tokens: r.cachedTokens,
          pause_after_ms: r.pauseAfterMs,
          ttft_ms: r.firstTokenAt - r.arrivalMs,
          kind: r.kind,
          turn: r.turn
        };
      })
    };
  }

  function compare(params) {
    var p = normalizeParams(params);
    var queueing = generateQueueingWorkload(p);
    var replay = generateReplayWorkload(p);
    return {
      params: p,
      queueing: {
        workload: queueing,
        baseline: simulate(queueing, "baseline", p),
        wait: simulate(queueing, "wait", p)
      },
      replay: {
        workload: replay,
        baseline: simulate(replay, "baseline", p),
        wait: simulate(replay, "wait", p)
      }
    };
  }

  function headlineHolds(result) {
    var qBase = result.queueing.baseline.p99Ttft;
    var qWait = result.queueing.wait.p99Ttft;
    var rBase = result.replay.baseline;
    var rWait = result.replay.wait;
    return result.queueing.baseline.unfinished === 0 &&
      result.queueing.wait.unfinished === 0 &&
      result.replay.baseline.unfinished === 0 &&
      result.replay.wait.unfinished === 0 &&
      qWait < qBase &&
      rWait.p99Ttft > rBase.p99Ttft &&
      rWait.p99Tpot > rBase.p99Tpot &&
      rWait.throughput < rBase.throughput;
  }

  function sampleTraceRecord(params) {
    var replay = generateReplayWorkload(params);
    var ran = simulate(replay, "baseline", params);
    var turn = null;
    for (var i = 0; i < ran.records.length; i++) {
      if (ran.records[i].turn === 2) {
        turn = ran.records[i];
        break;
      }
    }
    if (!turn) turn = ran.records[0];
    return {
      request_id: turn.request_id,
      episode_id: turn.episode_id,
      parent_id: turn.parent_id,
      window: turn.window,
      arrival_offset_ms: turn.arrival_offset_ms,
      input_tokens: turn.input_tokens,
      output_tokens: turn.output_tokens,
      shared_prefix_id: turn.shared_prefix_id,
      shared_prefix_tokens: turn.shared_prefix_tokens,
      pause_after_ms: turn.pause_after_ms,
      depends_on: turn.parent_id,
      synthetic_token_ids: true,
      original_text: null
    };
  }

  function episodeTraceSample(params) {
    var replay = generateReplayWorkload(params);
    var ran = simulate(replay, "baseline", params);
    return ran.records.filter(function (r) { return r.episode_id === "ep-0"; }).slice(0, 4);
  }

  function formatMs(value) {
    if (!isFinite(value)) return "—";
    if (value >= 100) return value.toFixed(0);
    if (value >= 10) return value.toFixed(1);
    return value.toFixed(2);
  }

  function formatRate(value) {
    if (!isFinite(value)) return "—";
    return value.toFixed(0);
  }

  function formatPct(value) {
    return (value * 100).toFixed(1) + "%";
  }

  var api = {
    BUSINESS: BUSINESS,
    DEFAULTS: DEFAULTS,
    PREFILL_TOK_PER_MS: PREFILL_TOK_PER_MS,
    DECODE_STEP_MS: DECODE_STEP_MS,
    CACHE_TOKEN_CAP: CACHE_TOKEN_CAP,
    SYSTEM_PREFIX_TOKENS: SYSTEM_PREFIX_TOKENS,
    normalizeParams: normalizeParams,
    generateQueueingWorkload: generateQueueingWorkload,
    generateReplayWorkload: generateReplayWorkload,
    simulate: simulate,
    compare: compare,
    headlineHolds: headlineHolds,
    sampleTraceRecord: sampleTraceRecord,
    episodeTraceSample: episodeTraceSample,
    percentile: percentile,
    formatMs: formatMs,
    formatRate: formatRate,
    formatPct: formatPct
  };

  root.TraceReplayLab = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
