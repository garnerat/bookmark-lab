# OpenHawk Swap Lab

A phone-first page for Velvet & Vine Salon, a fictional 4-location hair salon and spa group whose online booking site and app send product-analytics events.

The page shows OpenHawk’s README 2-line PostHog JS SDK swap with placeholder tokens, plays a generated booking funnel, compares README cost estimates on an illustrative dial, and answers which location loses the most bookings at the stylist step from the sample.

This is an in-browser sample, not a live OpenHawk install. The idea is from [@bensenescu](https://x.com/bensenescu/status/2137626864990744724), quoting [@sshkeda](https://x.com/sshkeda/status/2137624845227618372), and the [OpenHawk README](https://github.com/every-app/openhawk). Velvet & Vine and every event on the page are fiction.

Open `index.html`. There is no build step. Nothing is uploaded.

```bash
node --test check.js
```

The test checks the README cost rows, the 2-line swap placeholders, the stylist-step answer, phone CSS, and that the lab index lists this demo first.
