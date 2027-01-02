# CLI-per-System Agent Lab

A phone-first page for Ironline Fitness, a fictional independent boutique gym.

The page shows the pattern from DHH’s post: wrap each vendor system in a tiny CLI with `--help` and JSON output, then put a web dashboard and a voice/text agent on top. The gym has simulated CLIs for door access, class booking, sound, lights, equipment, and member billing. A rule-based planner maps plain requests onto those commands. Registering a smoothie-bar POS is just adding one more `--help` manifest.

The idea is from [@dhh](https://x.com/dhh/status/2138696790157541446). Ironline Fitness and every reading on the page are made up.

Open `index.html`. There is no build step. Nothing is uploaded.

```bash
node --test check.js
```

The test checks the CLI JSON, the slam-the-front-desk plan, freeze confirmation, the wipe refusal, the smoothie-bar toggle, phone CSS, and that the lab index lists this demo first.
