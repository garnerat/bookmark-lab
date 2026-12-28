# Tailnet ACL Audit Lab

A phone-first page for Maple Paw Veterinary Clinic, a fictional small veterinary clinic. An appointment-reminder bot runs on a cloud VPS joined to the same Tailscale-style tailnet as the front-desk PC, the vet laptop, the owner phone, a NAS of patient records and X-rays, and an office router that can advertise the clinic LAN.

The page parses a HuJSON-ish policy, builds a reachability matrix, scores blast radius if the internet-exposed agent server is compromised, lists findings with one-click fixes, restates who can reach whom, and draws a small SVG graph. Three presets ship in the editor: default allow-all, hardened one-way grants, and a half-fixed policy whose `autogroup:tagged` source still opens `clinic-nas:*`.

This is a simplified teaching model of Tailscale ACL semantics, not an official validator. The idea is from [@MagNornsX](https://x.com/MagNornsX/status/2136739405750538608). See also [Tailscale ACL docs](https://tailscale.com/docs/features/access-control/acls). The clinic and every address are fiction.

Open `index.html`. There is no build step. Nothing is uploaded.

```bash
node --test check.js
```

The test checks HuJSON parsing, the three presets, apply-fix, and that the lab index lists this demo first.
