# Agent CI Cost Lab

A phone-first page for Tallyroom, a fictional 6-person B2B SaaS startup that builds appointment-scheduling software. Coding agents open about 120 pull requests a day.

The page shows a made-up weekly CI bill, seven toggles for the techniques in Vincent Koc’s OpenClaw write-up, a fake dependency graph for “test the change,” and naive versus balanced shard packing. Runner-hours, dollars, and feedback time are simulated example data. Effects stack multiplicatively.

The idea is from [@BradGroux](https://x.com/BradGroux/status/2138300008214774149), pointing to [Making CI faster and 95% cheaper](https://vincent.build/openclaw-ci-cost-reduction/). OpenClaw cut weekly runner-hours from 158,546 to 21,395.

Open `index.html`. There is no build step. Nothing is uploaded.

```bash
node --test check.js
```

The test checks the baseline arithmetic, multiplicative stacking, test selection and the full-suite fallback, shard wall-clock, the install command, phone CSS, and that the lab index lists this demo first.
