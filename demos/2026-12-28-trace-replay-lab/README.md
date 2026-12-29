# Trace Replay Lab

A phone-first page for Fernbrook Scheduling, a fictional 9-person SaaS startup that makes scheduling software for field crews and self-hosts an open-weight coding model on a couple of rented GPUs for its in-house coding agents.

An engineer lets a coding agent hillclimb a toy inference scheduler. The candidate change waits for late short requests before the next chunked-prefill chunk. The page runs that policy and a baseline on two synthetic workloads: a queueing test with short requests plus occasional uncached 32K–64K prompts, and a multi-turn coding-agent replay where each turn depends on the previous turn and shares a growing prefix. Defaults are tuned so the wait wins on the queueing test and loses on the replay.

This is a toy simulation with synthetic data, not TraceBench data. The idea is from [@Suhail](https://x.com/Suhail/status/2135823514016022969) and [Particle’s TraceBench Agentic write-up](https://particle.ai/blog/tracebench-agentic). Fernbrook and every request on the page are fiction.

Open `index.html`. There is no build step. Nothing is uploaded.

```bash
node --test check.js
```

The test checks the toy headline at default sliders, the synthetic trace record, phone CSS, and that the lab index lists this demo first.
