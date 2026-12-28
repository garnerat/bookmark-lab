// Maple Paw Veterinary Clinic Tailnet ACL Audit Lab.
// Simplified Tailscale-style ACL/grant evaluator for teaching. Not an official validator.
(function (root) {
  "use strict";

  var CLINIC = "Maple Paw Veterinary Clinic";
  var AGENT_ID = "agent-vps";
  var AGENT_TAG = "tag:agent-server";
  var SENSITIVE_PORTS = {
    22: "SSH",
    104: "DICOM",
    445: "SMB",
    3389: "RDP",
    5000: "NAS admin",
    5001: "NAS admin TLS",
    5900: "VNC",
    9100: "printer RAW"
  };

  var PORT_LABELS = {
    22: "SSH",
    80: "HTTP",
    104: "DICOM",
    443: "HTTPS",
    445: "SMB",
    3389: "RDP",
    5000: "NAS admin",
    5001: "NAS admin TLS",
    5900: "VNC",
    9100: "printer"
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function stripHuJSON(text) {
    var src = String(text || "");
    var out = "";
    var i = 0;
    var inStr = false;
    var quote = "";
    while (i < src.length) {
      var ch = src[i];
      var next = src[i + 1];
      if (inStr) {
        out += ch;
        if (ch === "\\" && i + 1 < src.length) {
          out += src[i + 1];
          i += 2;
          continue;
        }
        if (ch === quote) inStr = false;
        i += 1;
        continue;
      }
      if (ch === '"' || ch === "'") {
        inStr = true;
        quote = ch;
        out += ch;
        i += 1;
        continue;
      }
      if (ch === "/" && next === "/") {
        i += 2;
        while (i < src.length && src[i] !== "\n") i += 1;
        continue;
      }
      if (ch === "/" && next === "*") {
        i += 2;
        while (i + 1 < src.length && !(src[i] === "*" && src[i + 1] === "/")) i += 1;
        i += 2;
        continue;
      }
      out += ch;
      i += 1;
    }
    return out.replace(/,\s*([}\]])/g, "$1");
  }

  function parsePolicyText(text) {
    var cleaned = stripHuJSON(text);
    var parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch (err) {
      return { ok: false, error: "Could not parse policy JSON: " + err.message, policy: null };
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, error: "Policy must be a JSON object.", policy: null };
    }
    var hadAcls = Object.prototype.hasOwnProperty.call(parsed, "acls");
    var hadGrants = Object.prototype.hasOwnProperty.call(parsed, "grants");
    var policy = normalizePolicy(parsed);
    policy.defaultIfEmpty = !hadAcls && !hadGrants;
    return { ok: true, error: "", policy: policy };
  }

  function asArray(value) {
    if (value == null) return [];
    return Array.isArray(value) ? value : [value];
  }

  function normalizePolicy(raw) {
    var policy = clone(raw);
    policy.groups = policy.groups || {};
    policy.hosts = policy.hosts || {};
    policy.tagOwners = policy.tagOwners || {};
    policy.acls = asArray(policy.acls);
    policy.grants = asArray(policy.grants);
    policy.devices = asArray(policy.devices);
    policy.lanDevices = asArray(policy.lanDevices);
    return policy;
  }

  function ipv4ToInt(ip) {
    var parts = String(ip).split(".");
    if (parts.length !== 4) return null;
    var n = 0;
    for (var i = 0; i < 4; i += 1) {
      var p = Number(parts[i]);
      if (!Number.isInteger(p) || p < 0 || p > 255) return null;
      n = (n << 8) + p;
    }
    return n >>> 0;
  }

  function cidrContains(cidr, ip) {
    var bits = String(cidr).split("/");
    if (bits.length !== 2) return cidr === ip;
    var base = ipv4ToInt(bits[0]);
    var addr = ipv4ToInt(ip);
    var prefix = Number(bits[1]);
    if (base == null || addr == null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) return false;
    if (prefix === 0) return true;
    var mask = prefix === 32 ? 0xffffffff : (~((1 << (32 - prefix)) - 1)) >>> 0;
    return (base & mask) === (addr & mask);
  }

  function portLabel(port) {
    return PORT_LABELS[port] ? port + " (" + PORT_LABELS[port] + ")" : String(port);
  }

  function isSensitivePort(port) {
    return Object.prototype.hasOwnProperty.call(SENSITIVE_PORTS, port);
  }

  function deviceByName(policy, name) {
    var i;
    for (i = 0; i < policy.devices.length; i += 1) {
      if (policy.devices[i].name === name || policy.devices[i].hostname === name) return policy.devices[i];
    }
    for (i = 0; i < policy.lanDevices.length; i += 1) {
      if (policy.lanDevices[i].name === name) return policy.lanDevices[i];
    }
    return null;
  }

  function allTargets(policy) {
    return policy.devices.concat(policy.lanDevices);
  }

  function approvedSubnets(policy) {
    var routes = [];
    policy.devices.forEach(function (device) {
      asArray(device.approvedSubnetRoutes).forEach(function (cidr) {
        routes.push({ cidr: cidr, router: device.name });
      });
    });
    return routes;
  }

  function lanReachableViaSubnet(policy, lanDevice) {
    return approvedSubnets(policy).some(function (route) {
      return cidrContains(route.cidr, lanDevice.ipv4);
    });
  }

  function hostAlias(policy, name) {
    if (policy.hosts && policy.hosts[name]) return policy.hosts[name];
    return name;
  }

  function deviceTags(device) {
    return asArray(device && device.tags);
  }

  function isTagged(device) {
    return deviceTags(device).length > 0;
  }

  function isLan(device) {
    return !!(device && device.lan);
  }

  function srcMatches(policy, selector, source) {
    var sel = String(selector);
    if (sel === "*") return !isLan(source);
    if (sel === "autogroup:member" || sel === "autogroup:members") {
      return !isLan(source) && !isTagged(source) && !!source.user;
    }
    if (sel === "autogroup:tagged") return !isLan(source) && isTagged(source);
    if (sel.indexOf("group:") === 0) {
      var members = asArray(policy.groups[sel]);
      return members.some(function (member) {
        return srcMatches(policy, member, source);
      });
    }
    if (sel.indexOf("tag:") === 0) return deviceTags(source).indexOf(sel) !== -1;
    if (sel.indexOf("@") !== -1) return !isTagged(source) && source.user === sel;
    if (source.name === sel || source.hostname === sel || source.ipv4 === sel) return true;
    var alias = hostAlias(policy, sel);
    if (alias !== sel && (source.ipv4 === alias || source.name === alias)) return true;
    return false;
  }

  function splitDst(token) {
    var text = String(token);
    if (text === "*") return { host: "*", ports: "*" };
    var cidrMatch = text.match(/^(\d+\.\d+\.\d+\.\d+\/\d+)(?::(.+))?$/);
    if (cidrMatch) return { host: cidrMatch[1], ports: cidrMatch[2] || "*" };
    var idx = text.lastIndexOf(":");
    if (idx === -1) return { host: text, ports: "*" };
    var host = text.slice(0, idx);
    var ports = text.slice(idx + 1);
    if (host.indexOf("tag:") === 0 || host.indexOf("group:") === 0 || host.indexOf("autogroup:") === 0) {
      return { host: host, ports: ports || "*" };
    }
    if (/^\d+\.\d+\.\d+\.\d+$/.test(text)) return { host: text, ports: "*" };
    return { host: host, ports: ports || "*" };
  }

  function portAllowed(portSpec, port) {
    if (portSpec === "*" || portSpec === "*:*") return true;
    var parts = String(portSpec).split(",");
    for (var i = 0; i < parts.length; i += 1) {
      var piece = parts[i].trim();
      if (piece === "*") return true;
      if (piece.indexOf("-") !== -1) {
        var range = piece.split("-");
        var lo = Number(range[0]);
        var hi = Number(range[1]);
        if (port >= lo && port <= hi) return true;
      } else if (Number(piece) === port) {
        return true;
      }
    }
    return false;
  }

  function dstHostMatches(policy, hostSel, target) {
    var sel = String(hostSel);
    if (sel === "*") return true;
    if (sel.indexOf("tag:") === 0) return deviceTags(target).indexOf(sel) !== -1;
    if (sel === "autogroup:member" || sel === "autogroup:members") {
      return !isLan(target) && !isTagged(target) && !!target.user;
    }
    if (sel === "autogroup:tagged") return !isLan(target) && isTagged(target);
    if (sel.indexOf("group:") === 0) {
      return asArray(policy.groups[sel]).some(function (member) {
        return dstHostMatches(policy, member, target) || srcMatches(policy, member, target);
      });
    }
    if (sel.indexOf("/") !== -1) return cidrContains(sel, target.ipv4);
    if (target.name === sel || target.hostname === sel || target.ipv4 === sel) return true;
    var alias = hostAlias(policy, sel);
    if (alias !== sel) {
      if (alias.indexOf("/") !== -1) return cidrContains(alias, target.ipv4);
      if (target.ipv4 === alias || target.name === alias) return true;
    }
    if (sel.indexOf("@") !== -1) return !isTagged(target) && target.user === sel;
    return false;
  }

  function grantPorts(grant) {
    var ip = asArray(grant.ip);
    if (!ip.length) return ["*"];
    return ip.map(function (entry) {
      var text = String(entry);
      if (text === "*") return "*";
      var idx = text.lastIndexOf(":");
      return idx === -1 ? text : text.slice(idx + 1);
    });
  }

  function collectRules(policy) {
    var rules = [];
    var omitted = !!policy.defaultIfEmpty;
    var emptyAcls = Array.isArray(policy.acls) && policy.acls.length === 0 &&
      (!policy.grants || policy.grants.length === 0) &&
      !omitted;
    if (omitted) {
      rules.push({
        kind: "default-allow-all",
        src: ["*"],
        dst: [{ host: "*", ports: "*" }],
        action: "accept"
      });
      return { rules: rules, defaultAllowAll: true, denyAll: false };
    }
    policy.acls.forEach(function (rule) {
      if (!rule || (rule.action && rule.action !== "accept")) return;
      rules.push({
        kind: "acl",
        src: asArray(rule.src),
        dst: asArray(rule.dst).map(splitDst),
        action: "accept",
        raw: rule
      });
    });
    policy.grants.forEach(function (grant) {
      if (!grant) return;
      var ports = grantPorts(grant);
      var dstHosts = asArray(grant.dst);
      var dst = [];
      dstHosts.forEach(function (host) {
        ports.forEach(function (portSpec) {
          dst.push({ host: host === "*:*" ? "*" : String(host).replace(/:\*$/, ""), ports: portSpec });
        });
      });
      rules.push({
        kind: "grant",
        src: asArray(grant.src),
        dst: dst,
        action: "accept",
        raw: grant
      });
    });
    var defaultAllowAll = rules.some(isAllowAllRule);
    return { rules: rules, defaultAllowAll: defaultAllowAll, denyAll: emptyAcls && rules.length === 0 };
  }

  function isAllowAllRule(rule) {
    var srcStar = rule.src.indexOf("*") !== -1;
    var dstStar = rule.dst.some(function (dst) {
      return (dst.host === "*" || dst.host === "*:*") && (dst.ports === "*" || dst.ports === "*:*");
    });
    return srcStar && dstStar;
  }

  function portsForTarget(target) {
    var ports = asArray(target.ports).map(Number).filter(function (p) { return p > 0; });
    return ports.length ? ports : [0];
  }

  function canReach(policy, compiled, source, target, port) {
    if (!source || !target || source.name === target.name) return false;
    if (isLan(target) && !lanReachableViaSubnet(policy, target)) return false;
    if (isLan(source)) return false;
    for (var i = 0; i < compiled.rules.length; i += 1) {
      var rule = compiled.rules[i];
      var srcOk = rule.src.some(function (sel) { return srcMatches(policy, sel, source); });
      if (!srcOk) continue;
      for (var j = 0; j < rule.dst.length; j += 1) {
        var dst = rule.dst[j];
        if (dstHostMatches(policy, dst.host, target) && (port === 0 || portAllowed(dst.ports, port))) {
          return true;
        }
      }
    }
    return false;
  }

  function reachablePorts(policy, compiled, source, target) {
    return portsForTarget(target).filter(function (port) {
      return port !== 0 && canReach(policy, compiled, source, target, port);
    });
  }

  function matrixFor(policy, compiled) {
    var sources = policy.devices;
    var targets = allTargets(policy);
    var rows = [];
    sources.forEach(function (source) {
      targets.forEach(function (target) {
        if (source.name === target.name) return;
        var ports = reachablePorts(policy, compiled, source, target);
        rows.push({
          from: source.name,
          fromLabel: source.label || source.name,
          to: target.name,
          toLabel: target.label || target.name,
          lan: isLan(target),
          ports: ports,
          open: ports.length > 0,
          fromAgent: source.name === AGENT_ID,
          sensitive: ports.some(isSensitivePort)
        });
      });
    });
    return rows;
  }

  function blastRadius(policy, compiled, matrix) {
    var agent = deviceByName(policy, AGENT_ID);
    var hits = matrix.filter(function (row) { return row.fromAgent && row.open; });
    var devices = hits.map(function (row) {
      var target = deviceByName(policy, row.to);
      return {
        name: row.to,
        label: row.toLabel,
        lan: row.lan,
        ports: row.ports,
        sensitive: row.ports.filter(isSensitivePort),
        role: target && target.role
      };
    });
    var score = 0;
    if (compiled.defaultAllowAll) score += 40;
    devices.forEach(function (hit) {
      score += hit.lan ? 12 : 8;
      score += hit.sensitive.length * 6;
      score += Math.min(8, hit.ports.length);
    });
    if (agent && agent.internetExposed) score += 8;
    if (approvedSubnets(policy).length && devices.some(function (hit) { return hit.lan; })) score += 10;
    if (score > 100) score = 100;
    var severity = "low";
    if (score >= 80) severity = "critical";
    else if (score >= 50) severity = "high";
    else if (score >= 25) severity = "medium";
    return {
      agent: agent,
      devices: devices,
      score: score,
      severity: severity,
      lanCount: devices.filter(function (hit) { return hit.lan; }).length,
      portCount: devices.reduce(function (sum, hit) { return sum + hit.ports.length; }, 0)
    };
  }

  function findRuleIndex(list, predicate) {
    for (var i = 0; i < list.length; i += 1) {
      if (predicate(list[i], i)) return i;
    }
    return -1;
  }

  function stringifyPolicy(policy) {
    var copy = clone(policy);
    delete copy.defaultIfEmpty;
    return JSON.stringify(copy, null, 2) + "\n";
  }

  function applyFix(policy, fixId) {
    var next = normalizePolicy(policy);
    var agent = deviceByName(next, AGENT_ID);
    if (fixId === "remove-allow-all") {
      next.acls = next.acls.filter(function (rule) {
        return !(asArray(rule.src).indexOf("*") !== -1 && asArray(rule.dst).some(function (dst) {
          return dst === "*:*" || dst === "*" || dst === "*:*:*";
        }));
      });
      next.grants = next.grants.filter(function (grant) {
        var ip = asArray(grant.ip);
        return !(asArray(grant.src).indexOf("*") !== -1 &&
          asArray(grant.dst).indexOf("*") !== -1 &&
          (ip.indexOf("*") !== -1 || ip.indexOf("*:*") !== -1 || ip.length === 0));
      });
      if (!next.acls.length && !next.grants.length) {
        next.acls = [
          {
            action: "accept",
            src: ["group:clinic-staff"],
            dst: ["tag:agent-server:443", "clinic-nas:445", "clinic-nas:5001"]
          },
          {
            action: "accept",
            src: ["owner@maplepaw.example"],
            dst: ["tag:agent-server:22", "office-router:443"]
          }
        ];
      }
      next.defaultIfEmpty = false;
    } else if (fixId === "tag-agent-server") {
      if (agent) {
        agent.tags = [AGENT_TAG];
        agent.user = "";
      }
      if (!next.tagOwners[AGENT_TAG]) next.tagOwners[AGENT_TAG] = ["autogroup:admin"];
    } else if (fixId === "drop-agent-outbound") {
      next.acls = next.acls.filter(function (rule) {
        var src = asArray(rule.src);
        return src.indexOf(AGENT_TAG) === -1 && src.indexOf("autogroup:tagged") === -1 && src.indexOf(AGENT_ID) === -1;
      });
      next.grants = next.grants.filter(function (grant) {
        var src = asArray(grant.src);
        return src.indexOf(AGENT_TAG) === -1 && src.indexOf("autogroup:tagged") === -1 && src.indexOf(AGENT_ID) === -1;
      });
    } else if (fixId === "unapprove-subnet") {
      next.devices.forEach(function (device) {
        if (asArray(device.approvedSubnetRoutes).length) device.approvedSubnetRoutes = [];
      });
    } else if (fixId === "narrow-nas") {
      function narrow(dstList) {
        return asArray(dstList).map(function (dst) {
          var text = String(dst);
          if (text === "clinic-nas:*" || text === "clinic-nas" || text === "100.64.12.40:*") return "clinic-nas:445";
          return dst;
        });
      }
      next.acls.forEach(function (rule) { rule.dst = narrow(rule.dst); });
      next.grants.forEach(function (grant) {
        grant.dst = asArray(grant.dst).map(function (dst) {
          return dst === "clinic-nas" ? "clinic-nas" : dst;
        });
        if (asArray(grant.dst).indexOf("clinic-nas") !== -1 && asArray(grant.ip).indexOf("*") !== -1) {
          grant.ip = ["445", "5001"];
        }
      });
    } else if (fixId === "remove-tagged-nas") {
      next.acls = next.acls.filter(function (rule) {
        var src = asArray(rule.src);
        var dst = asArray(rule.dst).join(" ");
        var taggedSrc = src.indexOf("autogroup:tagged") !== -1 || src.indexOf(AGENT_TAG) !== -1;
        return !(taggedSrc && /clinic-nas|100\.64\.12\.40/.test(dst));
      });
      next.grants = next.grants.filter(function (grant) {
        var src = asArray(grant.src);
        var dst = asArray(grant.dst).join(" ");
        var taggedSrc = src.indexOf("autogroup:tagged") !== -1 || src.indexOf(AGENT_TAG) !== -1;
        return !(taggedSrc && /clinic-nas|100\.64\.12\.40/.test(dst));
      });
    } else if (fixId === "staff-only-agent") {
      var hasStaffHttps = next.acls.some(function (rule) {
        return asArray(rule.dst).some(function (dst) { return String(dst).indexOf("agent-server:443") !== -1 || String(dst) === "agent-vps:443"; });
      }) || next.grants.some(function (grant) {
        return asArray(grant.dst).indexOf(AGENT_TAG) !== -1 || asArray(grant.dst).indexOf("agent-vps") !== -1;
      });
      if (!hasStaffHttps) {
        next.acls.push({
          action: "accept",
          src: ["group:clinic-staff"],
          dst: [AGENT_TAG + ":443"]
        });
      }
    } else if (fixId === "load-hardened") {
      return parsePolicyText(PRESETS.hardened.text).policy;
    }
    return next;
  }

  function findingsFor(policy, compiled, matrix, blast) {
    var findings = [];
    var agent = deviceByName(policy, AGENT_ID);
    var agentTagged = agent && deviceTags(agent).indexOf(AGENT_TAG) !== -1;
    var agentOutbound = matrix.filter(function (row) { return row.fromAgent && row.open; });
    var sensitiveFromAgent = agentOutbound.filter(function (row) { return row.sensitive; });
    var lanFromAgent = agentOutbound.filter(function (row) { return row.lan; });
    var routes = approvedSubnets(policy);
    var nasWildcard = compiled.rules.some(function (rule) {
      return rule.dst.some(function (dst) {
        return (dst.host === "clinic-nas" || dst.host === "100.64.12.40") && (dst.ports === "*" || dst.ports === "*:*");
      });
    });
    var taggedSrcNas = compiled.rules.some(function (rule) {
      var taggedSrc = rule.src.indexOf("autogroup:tagged") !== -1 || rule.src.indexOf(AGENT_TAG) !== -1;
      var nasDst = rule.dst.some(function (dst) {
        return dst.host === "clinic-nas" || dst.host === "100.64.12.40" || dst.host === "*";
      });
      return taggedSrc && nasDst;
    });

    if (compiled.defaultAllowAll) {
      findings.push({
        id: "allow-all",
        severity: "critical",
        title: "Default allow-all rule is still in the policy",
        detail: "A new tailnet ships with src, dst, and ports (or ip) all set to *. Every device can open every port on every other device. Tailscale has no explicit deny: anything not allowed is blocked, so the first fix is to delete this rule.",
        fixId: "remove-allow-all",
        fixLabel: "Delete the allow-all rule"
      });
    }
    if (agent && agent.internetExposed && agentOutbound.length) {
      findings.push({
        id: "agent-initiate",
        severity: compiled.defaultAllowAll ? "critical" : "high",
        title: "The internet-exposed agent server can start connections",
        detail: "agent-vps runs the appointment-reminder bot and is reachable from the public internet. If that VPS is compromised, Tailscale will carry any connection the policy still allows from it. Write nothing that lets the cloud server reach clinic devices.",
        fixId: "drop-agent-outbound",
        fixLabel: "Remove rules that let the agent server connect out"
      });
    }
    if (agent && !agentTagged) {
      findings.push({
        id: "agent-untagged",
        severity: "high",
        title: "The public cloud server is not on its own tag",
        detail: "Without tag:agent-server, the VPS still looks like a user-owned clinic device. A group or autogroup:member grant written for staff can accidentally include it. Tag the server so it can be reached on 443 and cannot inherit staff rights.",
        fixId: "tag-agent-server",
        fixLabel: "Tag the agent server as tag:agent-server"
      });
    }
    if (sensitiveFromAgent.length) {
      findings.push({
        id: "sensitive-from-agent",
        severity: "critical",
        title: "SSH, SMB, or admin ports are reachable from the agent server",
        detail: "From agent-vps the policy currently allows " + sensitiveFromAgent.map(function (row) {
          return row.toLabel + " " + row.ports.filter(isSensitivePort).map(portLabel).join(", ");
        }).join("; ") + ". That is the pivot path from a public bot host to the NAS file share, NAS admin panel, and SSH on clinic machines.",
        fixId: compiled.defaultAllowAll ? "remove-allow-all" : "drop-agent-outbound",
        fixLabel: compiled.defaultAllowAll ? "Delete the allow-all rule" : "Cut agent-server outbound access"
      });
    }
    if (routes.length) {
      findings.push({
        id: "subnet-approved",
        severity: lanFromAgent.length ? "critical" : "medium",
        title: "An office router subnet route is approved",
        detail: "office-router advertises " + routes.map(function (route) { return route.cidr; }).join(", ") +
          ". Once approved, tailnet devices can reach LAN hosts that never joined Tailscale, including the clinic printer and the X-ray workstation." +
          (lanFromAgent.length ? " The compromised agent server can currently use that path." : " The current ACL does not let the agent server use it, but approving the route still widens the clinic LAN."),
        fixId: "unapprove-subnet",
        fixLabel: "Unapprove the clinic LAN subnet route"
      });
    }
    if (taggedSrcNas) {
      findings.push({
        id: "tagged-nas",
        severity: "high",
        title: "A tagged-server source can reach the NAS",
        detail: "A rule uses autogroup:tagged or tag:agent-server as a source aimed at clinic-nas. That looks like infrastructure hygiene and still lets the tagged agent server open the patient-record share.",
        fixId: "remove-tagged-nas",
        fixLabel: "Remove tagged-server access to the NAS"
      });
    }
    if (nasWildcard) {
      findings.push({
        id: "nas-wildcard",
        severity: "high",
        title: "The NAS is granted with a port wildcard",
        detail: "clinic-nas:* opens SSH, SMB, and the admin panel together. Staff only need the file share and the admin UI on the ports you actually use.",
        fixId: "narrow-nas",
        fixLabel: "Narrow the NAS grant to port 445"
      });
    }
    if (!findings.length) {
      findings.push({
        id: "looks-tight",
        severity: "info",
        title: "No critical blast-radius findings in this simplified model",
        detail: "Staff can still reach the services you granted. The agent server is tagged, cannot start clinic connections, and the LAN subnet is not approved. Re-read the restatement below and confirm who can reach whom.",
        fixId: "",
        fixLabel: ""
      });
    }
    return findings;
  }

  function restatement(policy, matrix) {
    var lines = [];
    var sources = policy.devices;
    sources.forEach(function (source) {
      var hits = matrix.filter(function (row) { return row.from === source.name && row.open; });
      var who = source.label || source.name;
      if (isTagged(source)) who += " (" + deviceTags(source).join(", ") + ")";
      else if (source.user) who += " (" + source.user + ")";
      if (!hits.length) {
        lines.push(who + " cannot start a connection to any other listed device.");
        return;
      }
      var parts = hits.map(function (row) {
        var dest = row.toLabel + (row.lan ? " on the clinic LAN" : "");
        return dest + " ports " + row.ports.map(portLabel).join(", ");
      });
      lines.push(who + " can reach " + parts.join("; ") + ".");
    });
    var blockedLan = policy.lanDevices.filter(function (lan) { return !lanReachableViaSubnet(policy, lan); });
    if (blockedLan.length) {
      lines.push("LAN devices " + blockedLan.map(function (lan) { return lan.label || lan.name; }).join(" and ") +
        " stay unreachable from the tailnet while the subnet route is unapproved.");
    }
    return lines;
  }

  function graphFor(policy, matrix) {
    var nodes = policy.devices.map(function (device, index) {
      return {
        id: device.name,
        label: device.short || device.name,
        kind: device.name === AGENT_ID ? "agent" : (device.role === "router" ? "router" : "tailnet"),
        x: 70 + (index % 3) * 150,
        y: 50 + Math.floor(index / 3) * 110
      };
    });
    policy.lanDevices.forEach(function (device, index) {
      nodes.push({
        id: device.name,
        label: device.short || device.name,
        kind: "lan",
        x: 120 + index * 180,
        y: 300
      });
    });
    var edges = matrix.filter(function (row) { return row.open; }).map(function (row) {
      var risk = "ok";
      if (row.fromAgent && (row.sensitive || row.lan)) risk = "critical";
      else if (row.fromAgent) risk = "high";
      else if (row.sensitive) risk = "warn";
      return { from: row.from, to: row.to, risk: risk, ports: row.ports };
    });
    return { nodes: nodes, edges: edges };
  }

  function evaluate(policyOrText) {
    var parsed = typeof policyOrText === "string"
      ? parsePolicyText(policyOrText)
      : { ok: true, policy: normalizePolicy(policyOrText), error: "" };
    if (parsed.ok && policyOrText && typeof policyOrText === "object" && policyOrText.defaultIfEmpty) {
      parsed.policy.defaultIfEmpty = true;
    }
    if (!parsed.ok) return parsed;
    var policy = parsed.policy;
    var compiled = collectRules(policy);
    var matrix = matrixFor(policy, compiled);
    var blast = blastRadius(policy, compiled, matrix);
    var findings = findingsFor(policy, compiled, matrix, blast);
    return {
      ok: true,
      error: "",
      policy: policy,
      compiled: compiled,
      matrix: matrix,
      blast: blast,
      findings: findings,
      restatement: restatement(policy, matrix),
      graph: graphFor(policy, matrix),
      criticalCount: findings.filter(function (item) { return item.severity === "critical"; }).length,
      highCount: findings.filter(function (item) { return item.severity === "high"; }).length
    };
  }

  function deviceBlock(overrides) {
    var devices = [
      {
        name: "agent-vps",
        hostname: "agent-vps",
        label: "Agent VPS",
        short: "Agent VPS",
        ipv4: "100.64.12.8",
        user: "owner@maplepaw.example",
        tags: [],
        internetExposed: true,
        role: "agent",
        ports: [22, 443],
        note: "Cloud VPS for the appointment-reminder / intake bot"
      },
      {
        name: "front-desk",
        hostname: "front-desk",
        label: "Front-desk PC",
        short: "Front desk",
        ipv4: "100.64.12.14",
        user: "frontdesk@maplepaw.example",
        tags: [],
        ports: [22, 445, 3389],
        role: "staff",
        note: "Reception Windows PC"
      },
      {
        name: "vet-laptop",
        hostname: "vet-laptop",
        label: "Vet laptop",
        short: "Vet laptop",
        ipv4: "100.64.12.21",
        user: "vet@maplepaw.example",
        tags: [],
        ports: [22, 5900],
        role: "staff",
        note: "Veterinarian laptop"
      },
      {
        name: "owner-phone",
        hostname: "owner-phone",
        label: "Owner phone",
        short: "Owner phone",
        ipv4: "100.64.12.30",
        user: "owner@maplepaw.example",
        tags: [],
        ports: [],
        role: "staff",
        note: "Clinic owner phone"
      },
      {
        name: "clinic-nas",
        hostname: "clinic-nas",
        label: "Clinic NAS",
        short: "NAS",
        ipv4: "100.64.12.40",
        user: "owner@maplepaw.example",
        tags: [],
        ports: [22, 445, 5000, 5001],
        role: "nas",
        note: "Patient records and X-rays"
      },
      {
        name: "office-router",
        hostname: "office-router",
        label: "Office router",
        short: "Router",
        ipv4: "100.64.12.50",
        user: "owner@maplepaw.example",
        tags: [],
        ports: [22, 443],
        role: "router",
        subnetRoutes: ["192.168.40.0/24"],
        approvedSubnetRoutes: ["192.168.40.0/24"],
        note: "Advertises the clinic LAN"
      }
    ];
    if (overrides && overrides.tagAgent) {
      devices[0].tags = [AGENT_TAG];
      devices[0].user = "";
    }
    if (overrides && overrides.unapproveSubnet) {
      devices[5].approvedSubnetRoutes = [];
    }
    return devices;
  }

  function lanBlock() {
    return [
      {
        name: "clinic-printer",
        label: "Clinic printer",
        short: "Printer",
        ipv4: "192.168.40.20",
        lan: true,
        ports: [80, 9100],
        role: "lan",
        note: "LAN printer, no Tailscale"
      },
      {
        name: "xray-workstation",
        label: "X-ray workstation",
        short: "X-ray PC",
        ipv4: "192.168.40.30",
        lan: true,
        ports: [22, 104],
        role: "lan",
        note: "DICOM workstation on the clinic LAN"
      }
    ];
  }

  function sharedMeta() {
    return {
      groups: {
        "group:clinic-staff": [
          "owner@maplepaw.example",
          "vet@maplepaw.example",
          "frontdesk@maplepaw.example"
        ]
      },
      hosts: {
        "agent-vps": "100.64.12.8",
        "front-desk": "100.64.12.14",
        "vet-laptop": "100.64.12.21",
        "owner-phone": "100.64.12.30",
        "clinic-nas": "100.64.12.40",
        "office-router": "100.64.12.50",
        "clinic-lan": "192.168.40.0/24"
      },
      tagOwners: {
        "tag:agent-server": ["autogroup:admin"]
      }
    };
  }

  var DEFAULT_TEXT = [
    "{",
    "  // Maple Paw Veterinary Clinic — default tailnet policy.",
    "  // A new Tailscale network ships allow-all: src, dst, and ip are all *.",
    "  \"grants\": [",
    "    {",
    "      \"src\": [\"*\"],",
    "      \"dst\": [\"*\"],",
    "      \"ip\": [\"*\"],",
    "    }",
    "  ],",
    "  \"tagOwners\": {",
    "    \"tag:agent-server\": [\"autogroup:admin\"],",
    "  },",
    "  \"groups\": {",
    "    \"group:clinic-staff\": [",
    "      \"owner@maplepaw.example\",",
    "      \"vet@maplepaw.example\",",
    "      \"frontdesk@maplepaw.example\",",
    "    ],",
    "  },",
    "  \"hosts\": {",
    "    \"agent-vps\": \"100.64.12.8\",",
    "    \"front-desk\": \"100.64.12.14\",",
    "    \"vet-laptop\": \"100.64.12.21\",",
    "    \"owner-phone\": \"100.64.12.30\",",
    "    \"clinic-nas\": \"100.64.12.40\",",
    "    \"office-router\": \"100.64.12.50\",",
    "    \"clinic-lan\": \"192.168.40.0/24\",",
    "  },",
    "  \"devices\": " + JSON.stringify(deviceBlock(), null, 2).replace(/\n/g, "\n  ") + ",",
    "  \"lanDevices\": " + JSON.stringify(lanBlock(), null, 2).replace(/\n/g, "\n  ") + ",",
    "}",
    ""
  ].join("\n");

  var HARDENED_TEXT = [
    "{",
    "  // Hardened: allow-all deleted. One-way staff grants only.",
    "  // tag:agent-server can be reached on 443 and cannot start connections.",
    "  // Clinic LAN subnet route is not approved.",
    "  \"acls\": [",
    "    {",
    "      \"action\": \"accept\",",
    "      \"src\": [\"group:clinic-staff\"],",
    "      \"dst\": [\"tag:agent-server:443\", \"clinic-nas:445\", \"clinic-nas:5001\"],",
    "    },",
    "    {",
    "      \"action\": \"accept\",",
    "      \"src\": [\"owner@maplepaw.example\"],",
    "      \"dst\": [\"tag:agent-server:22\", \"office-router:443\"],",
    "    },",
    "  ],",
    "  \"tagOwners\": {",
    "    \"tag:agent-server\": [\"autogroup:admin\"],",
    "  },",
    "  \"groups\": {",
    "    \"group:clinic-staff\": [",
    "      \"owner@maplepaw.example\",",
    "      \"vet@maplepaw.example\",",
    "      \"frontdesk@maplepaw.example\",",
    "    ],",
    "  },",
    "  \"hosts\": {",
    "    \"agent-vps\": \"100.64.12.8\",",
    "    \"front-desk\": \"100.64.12.14\",",
    "    \"vet-laptop\": \"100.64.12.21\",",
    "    \"owner-phone\": \"100.64.12.30\",",
    "    \"clinic-nas\": \"100.64.12.40\",",
    "    \"office-router\": \"100.64.12.50\",",
    "    \"clinic-lan\": \"192.168.40.0/24\",",
    "  },",
    "  \"devices\": " + JSON.stringify(deviceBlock({ tagAgent: true, unapproveSubnet: true }), null, 2).replace(/\n/g, "\n  ") + ",",
    "  \"lanDevices\": " + JSON.stringify(lanBlock(), null, 2).replace(/\n/g, "\n  ") + ",",
    "}",
    ""
  ].join("\n");

  var HALF_TEXT = [
    "{",
    "  // Half-fixed: allow-all is gone, staff grants look one-way, agent is tagged.",
    "  // Subtle mistake: autogroup:tagged is used as a SOURCE to clinic-nas:*.",
    "  // Tagged servers, including the public agent VPS, can open every NAS port.",
    "  // The office router subnet route is still approved.",
    "  \"acls\": [",
    "    {",
    "      \"action\": \"accept\",",
    "      \"src\": [\"group:clinic-staff\"],",
    "      \"dst\": [\"tag:agent-server:443\", \"clinic-nas:445\", \"clinic-nas:5001\"],",
    "    },",
    "    {",
    "      \"action\": \"accept\",",
    "      \"src\": [\"owner@maplepaw.example\"],",
    "      \"dst\": [\"tag:agent-server:22\"],",
    "    },",
    "    {",
    "      // Looks like infrastructure access. It lets every tagged device,",
    "      // including tag:agent-server, initiate to the NAS on every port.",
    "      \"action\": \"accept\",",
    "      \"src\": [\"autogroup:tagged\"],",
    "      \"dst\": [\"clinic-nas:*\"],",
    "    },",
    "  ],",
    "  \"tagOwners\": {",
    "    \"tag:agent-server\": [\"autogroup:admin\"],",
    "  },",
    "  \"groups\": {",
    "    \"group:clinic-staff\": [",
    "      \"owner@maplepaw.example\",",
    "      \"vet@maplepaw.example\",",
    "      \"frontdesk@maplepaw.example\",",
    "    ],",
    "  },",
    "  \"hosts\": {",
    "    \"agent-vps\": \"100.64.12.8\",",
    "    \"front-desk\": \"100.64.12.14\",",
    "    \"vet-laptop\": \"100.64.12.21\",",
    "    \"owner-phone\": \"100.64.12.30\",",
    "    \"clinic-nas\": \"100.64.12.40\",",
    "    \"office-router\": \"100.64.12.50\",",
    "    \"clinic-lan\": \"192.168.40.0/24\",",
    "  },",
    "  \"devices\": " + JSON.stringify(deviceBlock({ tagAgent: true }), null, 2).replace(/\n/g, "\n  ") + ",",
    "  \"lanDevices\": " + JSON.stringify(lanBlock(), null, 2).replace(/\n/g, "\n  ") + ",",
    "}",
    ""
  ].join("\n");

  var PRESETS = {
    "allow-all": {
      id: "allow-all",
      label: "Default allow-all",
      text: DEFAULT_TEXT
    },
    hardened: {
      id: "hardened",
      label: "Hardened",
      text: HARDENED_TEXT
    },
    "half-fixed": {
      id: "half-fixed",
      label: "Half-fixed",
      text: HALF_TEXT
    }
  };

  var api = {
    CLINIC: CLINIC,
    AGENT_ID: AGENT_ID,
    AGENT_TAG: AGENT_TAG,
    PRESETS: PRESETS,
    SENSITIVE_PORTS: SENSITIVE_PORTS,
    stripHuJSON: stripHuJSON,
    parsePolicyText: parsePolicyText,
    evaluate: evaluate,
    applyFix: applyFix,
    stringifyPolicy: stringifyPolicy,
    portLabel: portLabel,
    sharedMeta: sharedMeta
  };

  root.TailnetAclAuditLab = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
