# Harness Rot Ablation Lab

A phone-first page for Fernbrook Landscaping, a fictional landscaping company whose customer-service and booking agent answers quote requests, schedules mowing and spring cleanups, and handles rain reschedules.

The page lets you toggle a made-up harness of AGENTS.md rules, skills, and MCP tools, switch between a mid-2026 model and the current model, run a leave-one-out ablation, and read a proposed cleanup PR. Pass rates, token counts, and monthly cost are simulated example data.

The idea is from [@PatrickToulme](https://x.com/PatrickToulme/status/2137622937284833301): harnesses rot as models improve, so ablate each skill, MCP, and AGENTS.md change and keep only what still earns its place.

Open `index.html`. There is no build step. Nothing is uploaded.

```bash
node --test check.js
```

The test checks the eval outcomes, Keep / Cut / Investigate labels, the cleanup PR, phone CSS, and that the lab index lists this demo first.
