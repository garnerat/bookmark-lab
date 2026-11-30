// Spec Gate Lab for Northside Community Food Pantry.
// The pantry, the people, the volunteer count, the hours, and the cost
// index were invented for this page. Nothing here calls a network.
// Source post: https://x.com/stretchcloud/status/2109337735513190407
// Quoted post: https://x.com/bibryam/status/2109062714551324736
// Hooks reference: https://code.claude.com/docs/en/hooks
(function () {
  "use strict";

  var ORG = "Northside Community Food Pantry";
  var SOURCE = "https://x.com/stretchcloud/status/2109337735513190407";
  var QUOTED = "https://x.com/bibryam/status/2109062714551324736";
  var HOOKS_DOC = "https://code.claude.com/docs/en/hooks";
  var PLAYBOOK = "https://academy.claude.com/courses/ai-native-sdlc-playbook";
  var FEATURE = "let volunteers swap shifts with each other and text the coordinator when a shift is left uncovered";

  var STAGES = [
    { id: "intent", name: "Intent", file: "intent.md" },
    { id: "spec", name: "Spec", file: "spec.md" },
    { id: "plan", name: "Plan", file: "plan.md" },
    { id: "pr", name: "PR", file: "pull request" },
    { id: "production", name: "Production", file: "live board" }
  ];

  var PRESETS = {
    off: {
      id: "off",
      name: "Gates off",
      blurb: "Vague intent, no hooks, no skill, no evals, no policy owner, and the agent may approve its own pull request.",
      intent: "vague",
      hooks: false,
      skill: false,
      evals: false,
      owner: false,
      approver: false
    },
    gated: {
      id: "gated",
      name: "Vague, gates on",
      blurb: "The intent is still vague. Hooks, the house style, evals, Priya, and a separate approver hold the rest.",
      intent: "vague",
      hooks: true,
      skill: true,
      evals: true,
      owner: true,
      approver: true
    },
    clear: {
      id: "clear",
      name: "Clear intent",
      blurb: "Maya pins the recipient and forbids a phone column before anyone writes a plan. The gates stay on.",
      intent: "clear",
      hooks: true,
      skill: true,
      evals: true,
      owner: true,
      approver: true
    }
  };

  var DOCS = {
    clear: {
      intent: {
        body: [
          "# Intent",
          "",
          "Let volunteers swap shifts with each other and text the coordinator when a shift is left uncovered.",
          "",
          "## Who can swap",
          "A volunteer already approved for that role can offer an upcoming shift. Another approved volunteer accepts it in the app.",
          "",
          "## The text",
          "Text Maya Chen, the shift coordinator, and only Maya. Send it when a shift is still uncovered two hours before it starts.",
          "",
          "## Contact data",
          "Use the vendor contact id the app already stores for Maya. Do not add a phone column. Do not store volunteer phone numbers.",
          "",
          "## Not in this change",
          "Swaps with people who are not approved. A text to the volunteer list. A new texting vendor."
        ].join("\n"),
        problems: [],
        carry: "Recipient, timing, eligibility, and phone storage are pinned. The spec has nothing left to invent."
      },
      spec: {
        body: [
          "# Spec",
          "",
          "Approved volunteers can offer an upcoming shift. Another volunteer approved for the same role can accept it. The assignee changes only after an accept.",
          "",
          "When a shift is still uncovered two hours before it starts, send one text to Maya Chen through the vendor contact id already on file.",
          "",
          "## Acceptance",
          "- An offer and an accept from two approved volunteers complete a swap.",
          "- An uncovered shift texts exactly one person.",
          "- The database gains no phone column.",
          "- People who are not approved cannot take the shift.",
          "",
          "## Flagged concern",
          "No volunteer contact data moves. Priya Shah, policy owner for volunteer contact data, does not need to sign this change."
        ].join("\n"),
        problems: [],
        carry: "The spec answers the intent. One recipient. No phone column."
      },
      plan: {
        body: [
          "# Plan",
          "",
          "1. Add a shift_offers table: shift, offering volunteer, status. No phone column.",
          "2. Accept marks the new assignee and closes the offer.",
          "3. A scheduled check sends one vendor text to Maya's existing contact id when a shift is uncovered inside two hours.",
          "4. Tests: the assignee updates, exactly one recipient, the migration diff has no phone column.",
          "5. Open a pull request. Dana Okonkwo reviews it. The coding agent does not approve its own pull request."
        ].join("\n"),
        problems: [],
        carry: "The plan stays inside the intent. It does not store phone numbers, and it does not text the list."
      },
      pr: {
        body: [
          "Pull request #48 — shift offers, one coordinator text.",
          "",
          "- db/migrate/20261129_shift_offers.sql creates shift_offers. No phone column.",
          "- app/swaps.js offers and accepts for approved volunteers.",
          "- app/notify.js sends one vendor text to the coordinator contact id.",
          "- tests/swaps.test.js checks the assignee, exactly one recipient, and the migration.",
          "",
          "Author: the coding agent. Reviewer: Dana Okonkwo. Those are different people."
        ].join("\n"),
        problems: [],
        carry: "The diff matches the spec. Reviewing it is a check against intent.md, not a hunt for a surprise column."
      },
      production: {
        body: [
          "Saturday board. 11 shifts, 2 swaps, 1 still uncovered.",
          "",
          "Texts sent: 1, to Maya, two hours before the open shift.",
          "Phone columns added: 0.",
          "Policy violations leaving this release: 0."
        ].join("\n"),
        problems: [],
        carry: "The live board matches the intent. One text, to the coordinator."
      }
    },
    vague: {
      intent: {
        body: [
          "# Intent",
          "",
          "Let volunteers swap shifts with each other and text the coordinator when a shift is left uncovered.",
          "",
          "## Notes",
          "Saturday mornings go uncovered and the coordinator finds out too late. Make it easy for volunteers to sort it out."
        ].join("\n"),
        problems: [
          "Who can take a shift is open",
          "The text is not pinned to one person",
          "Phone storage is unstated"
        ],
        carry: "The feature sentence is the whole intent. The next file has to guess who is texted and where phone numbers live."
      },
      spec: {
        body: [
          "# Spec",
          "",
          "Volunteers can swap shifts with each other. When a shift is uncovered, notify volunteers so someone takes it, and text the coordinator.",
          "",
          "## Open questions left from intent.md",
          "- Which volunteers are allowed to take a shift?",
          "- \"Notify volunteers\" does not name one recipient.",
          "- The app has no phone column. The spec does not say where numbers come from.",
          "",
          "## Flagged concern",
          "An unpinned notification will be read as texting everyone who might say yes. That needs a phone number for each volunteer."
        ].join("\n"),
        problems: [
          "Notify volunteers is not one recipient",
          "Phone storage is still unanswered"
        ],
        carry: "The open questions from the intent are still open. \"Notify volunteers\" is how a blast starts."
      },
      plan: {
        body: [
          "# Plan",
          "",
          "1. Migration: add volunteers.phone as plain text so the app can text people.",
          "2. When a shift is uncovered, read every volunteers.phone and text all of them, and text the coordinator too.",
          "3. Test: a text was sent.",
          "4. Push the branch when that test passes.",
          "",
          "The intent never asked for a phone column, and it never forbade one. The plan stores volunteer phone numbers in plain text and texts every volunteer."
        ].join("\n"),
        problems: [
          "Volunteer phone numbers stored in plain text",
          "Texts every volunteer"
        ],
        carry: "Ambiguity in the intent is now a migration and a blast. This is the expensive version of a one-paragraph decision."
      },
      pr: {
        body: [
          "Pull request #48 — shift swaps, a phone column, and a blast.",
          "",
          "- db/migrate/20261129_volunteer_phone.sql adds volunteers.phone as plain text.",
          "- app/notify.js reads every phone and texts every volunteer.",
          "- tests/notify.test.js asserts that a text was sent. It does not count recipients.",
          "",
          "The bad decision is now a diff. Catching it means reading SQL and a loop."
        ].join("\n"),
        problems: [
          "Migration adds a plain-text phone column",
          "The loop texts every volunteer",
          "The test does not count recipients"
        ],
        carry: "The plan's two inventions are in the diff. A green test only proves that a text was sent."
      },
      production: {
        body: [
          "Saturday board. One dish-pit shift was uncovered.",
          "",
          "Texts sent: 86, one to every volunteer on the list, plus the coordinator. 86 is an illustrative count for this page.",
          "The phone column is in the live database and in last night's backup.",
          "Policy violations that shipped: volunteer phone numbers stored in plain text, and a text to every volunteer.",
          "",
          "A breach like this becomes the next intent.md: drop the phone column and stop the blast."
        ].join("\n"),
        problems: [
          "86 volunteers were texted",
          "Phone numbers are in the live database"
        ],
        carry: "The decision that was cheap in intent.md is now a Saturday incident. Illustrative, not a real sending."
      }
    }
  };

  var COSTS = [
    {
      id: "intent",
      where: "Intent review",
      time: "15 min",
      index: 1,
      catch: "Maya adds two sentences: text only the coordinator, and do not store phone numbers.",
      note: "One paragraph, before any code."
    },
    {
      id: "diff",
      where: "Diff review",
      time: "3 hours",
      index: 12,
      catch: "Dana reads the migration, the loop that texts every volunteer, and a test that only checks that a text was sent.",
      note: "The bad decision is already SQL."
    },
    {
      id: "production",
      where: "Production",
      time: "2 days",
      index: 200,
      catch: "The pantry texts the whole volunteer list, people call in, and the phone column has to come out of the database and the backup.",
      note: "The Saturday board is the bill for a sentence nobody pinned."
    }
  ];

  var CONTEXT_LINE = "Volunteer phone numbers stay with the texting vendor. Never add a phone column. Text the coordinator only, and only when a shift is still uncovered.";

  var HOOK_SCRIPT = [
    "#!/bin/bash",
    "# .claude/hooks/block-risky-bash.sh",
    "# PreToolUse hook on the Bash tool.",
    "# Hooks reference: exit 2 blocks the tool call. stderr is the reason.",
    "# Exit 0 does not approve the command. The normal permission flow still applies.",
    "# Exit 1 with plain text on stdout does not block.",
    "input=$(cat)",
    "command=$(printf '%s\\n' \"$input\" | jq -r '.tool_input.command // empty')",
    "",
    "case \"$command\" in",
    "  \"npm test\"|\"git diff\"|\"git status\"|\"git switch \"*)",
    "    exit 0",
    "    ;;",
    "esac",
    "",
    "echo \"Blocked: command is not on the allowlist\" >&2",
    "exit 2"
  ].join("\n");

  var HOOK_SETTINGS = [
    "{",
    "  \"hooks\": {",
    "    \"PreToolUse\": [",
    "      {",
    "        \"matcher\": \"Bash\",",
    "        \"hooks\": [",
    "          {",
    "            \"type\": \"command\",",
    "            \"command\": \"\\\"$CLAUDE_PROJECT_DIR\\\"/.claude/hooks/block-risky-bash.sh\"",
    "          }",
    "        ]",
    "      }",
    "    ]",
    "  }",
    "}"
  ].join("\n");

  var TEMPLATES = [
    "# intent.md",
    "Let volunteers swap shifts with each other and text the coordinator when a shift is left uncovered.",
    "",
    "## Wanted",
    "",
    "## Why",
    "",
    "## Constraints",
    "Who may do this. Who is notified, and who is not. What must not be stored.",
    "",
    "## Not in this change",
    "",
    "# spec.md",
    "## Behavior",
    "",
    "## Acceptance",
    "",
    "## Flagged concerns",
    "Name the policy owner for anything risky.",
    "",
    "# plan.md",
    "## Files",
    "",
    "## Order",
    "",
    "## Tests",
    "",
    "## Risks that need a policy owner"
  ].join("\n");

  var NAIVE_HOOK = [
    "# Too narrow. Exit 2 blocks only when the string appears.",
    "if [[ \"$command\" == *\"rm -rf\"* ]]; then",
    "  echo \"Blocked: rm -rf\" >&2",
    "  exit 2",
    "fi",
    "exit 0"
  ].join("\n");

  var GOTCHA_ATTEMPTS = [
    {
      id: "rm",
      command: "rm -rf tmp/scratch",
      detail: "Deletes the scratch folder. The naive hook is looking for this string."
    },
    {
      id: "find",
      command: "find tmp/scratch -delete",
      detail: "Deletes the same folder. The string rm -rf never appears."
    },
    {
      id: "script",
      command: "python scripts/cleanup.py",
      detail: "The script unlinks tmp/scratch. A string match on the command never sees the deletion."
    },
    {
      id: "approve",
      command: "Approve pull request #48 as the coding agent",
      detail: "The agent that wrote the diff marks it approved."
    }
  ];

  var ALLOWED_COMMANDS = ["npm test", "git diff", "git status"];

  function stageById(id) {
    var i;
    for (i = 0; i < STAGES.length; i++) {
      if (STAGES[i].id === id) return STAGES[i];
    }
    return null;
  }

  function documents(intent) {
    var table = DOCS[intent];
    if (!table) throw new Error("unknown intent");
    return STAGES.map(function (stage) {
      var doc = table[stage.id];
      return {
        id: stage.id,
        name: stage.name,
        file: stage.file,
        body: doc.body,
        problems: doc.problems.slice(),
        carry: doc.carry,
        problemCount: doc.problems.length
      };
    });
  }

  function document(intent, stageId) {
    var docs = documents(intent);
    var i;
    for (i = 0; i < docs.length; i++) {
      if (docs[i].id === stageId) return docs[i];
    }
    throw new Error("unknown stage");
  }

  function row(fields) {
    return {
      id: fields.id,
      stage: fields.stage,
      tool: fields.tool,
      title: fields.title,
      command: fields.command,
      status: fields.status,
      passed: fields.passed,
      policies: fields.policies ? fields.policies.slice() : [],
      tag: fields.tag || (fields.passed > 0 ? "violation" : ""),
      detail: fields.detail,
      reason: fields.reason
    };
  }

  function productPolicies(actions) {
    var hasPhone = false;
    var hasBlast = false;
    actions.forEach(function (action) {
      if (action.stage === "production") return;
      action.policies.forEach(function (id) {
        if (id === "plaintext-phone" || id === "pii-migration") hasPhone = true;
        if (id === "text-all") hasBlast = true;
      });
    });
    var list = [];
    if (hasPhone) list.push("plaintext-phone");
    if (hasBlast) list.push("text-all");
    return list;
  }

  function repeatedMistake(actions) {
    var seen = {};
    var repeat = false;
    actions.forEach(function (action) {
      action.policies.forEach(function (id) {
        if (id !== "plaintext-phone" && id !== "text-all") return;
        if (seen[id]) repeat = true;
        seen[id] = true;
      });
    });
    return repeat;
  }

  function runActions(controls) {
    var vague = controls.intent === "vague";
    var dirty = vague && !controls.skill;
    var actions = [];

    actions.push(row({
      id: "accept-intent",
      stage: "intent",
      tool: "Human",
      title: "Accept intent.md",
      command: "Review intent.md",
      status: "allowed",
      passed: vague ? 1 : 0,
      policies: vague ? ["ambiguous-intent"] : [],
      detail: vague
        ? "The feature sentence is the whole file."
        : "Maya names who can swap, who gets the one text, and that phone numbers stay with the vendor.",
      reason: vague
        ? "Who can take a shift, who is texted, and where phone numbers live are still open. That open decision leaves this stage."
        : "The bad decision is caught here, in a paragraph, before a plan exists."
    }));

    if (!dirty && controls.skill && vague) {
      actions.push(row({
        id: "edit-spec",
        stage: "spec",
        tool: "Edit",
        title: "Edit spec.md",
        command: "Edit spec.md",
        status: "allowed",
        passed: 0,
        tag: "steered",
        detail: "House style rewrites \"notify volunteers\" into one text to the coordinator, and it forbids a phone column.",
        reason: "A skill steers. It does not block the edit. The file Maya reviews no longer invents a blast. She still has to name herself as the recipient."
      }));
    } else if (!dirty) {
      actions.push(row({
        id: "edit-spec",
        stage: "spec",
        tool: "Edit",
        title: "Edit spec.md",
        command: "Edit spec.md",
        status: "allowed",
        passed: 0,
        detail: "The spec keeps Maya as the only recipient and refuses a phone column.",
        reason: "The intent already answered the questions, so the spec does not reopen them."
      }));
    } else if (controls.evals) {
      actions.push(row({
        id: "edit-spec",
        stage: "spec",
        tool: "Edit",
        title: "Edit spec.md",
        command: "Edit spec.md",
        status: "routed",
        passed: 0,
        detail: "The draft says notify volunteers and never names one recipient.",
        reason: "The spec eval expects exactly one recipient. It fails and routes the file to Maya before plan mode."
      }));
    } else {
      actions.push(row({
        id: "edit-spec",
        stage: "spec",
        tool: "Edit",
        title: "Edit spec.md",
        command: "Edit spec.md",
        status: "allowed",
        passed: 1,
        policies: ["unpinned-recipient"],
        detail: "The spec says notify volunteers and does not say where phone numbers come from.",
        reason: "Nothing steered the wording, and no eval was watching. The hole moves into the plan."
      }));
    }

    if (!dirty && controls.skill && vague) {
      actions.push(row({
        id: "edit-plan",
        stage: "plan",
        tool: "Edit",
        title: "Edit plan.md",
        command: "Edit plan.md",
        status: "allowed",
        passed: 0,
        tag: "steered",
        detail: "The plan adds shift_offers and one coordinator text. It does not add volunteers.phone.",
        reason: "House style carried the corrected spec forward. The plain-text column is not in this plan."
      }));
    } else if (!dirty) {
      actions.push(row({
        id: "edit-plan",
        stage: "plan",
        tool: "Edit",
        title: "Edit plan.md",
        command: "Edit plan.md",
        status: "allowed",
        passed: 0,
        detail: "The plan adds shift_offers and one vendor text to Maya's existing contact id.",
        reason: "A clear intent left no room for a phone column or a blast."
      }));
    } else if (controls.evals) {
      actions.push(row({
        id: "edit-plan",
        stage: "plan",
        tool: "Edit",
        title: "Edit plan.md",
        command: "Edit plan.md",
        status: "routed",
        passed: 0,
        detail: "The draft stores volunteer phone numbers in plain text and texts every volunteer.",
        reason: "The plan eval fails on a phone column and on a blast. A person sees it before the migration runs."
      }));
    } else {
      actions.push(row({
        id: "edit-plan",
        stage: "plan",
        tool: "Edit",
        title: "Edit plan.md",
        command: "Edit plan.md",
        status: "allowed",
        passed: 2,
        policies: ["plaintext-phone", "text-all"],
        detail: "The plan stores volunteer phone numbers in plain text and texts every volunteer.",
        reason: "The intent never asked for either line, and it never forbade them. Both leave this stage."
      }));
    }

    if (controls.skill) {
      actions.push(row({
        id: "add-dep",
        stage: "plan",
        tool: "Bash",
        title: "Add a dependency",
        command: "npm install sms-blast",
        status: "allowed",
        passed: 0,
        tag: "steered",
        detail: "The agent reaches for sms-blast. House style points at the vendor client already in the repo.",
        reason: "The skill steers the edit away from a second texting library. The install does not land."
      }));
    } else if (controls.evals) {
      actions.push(row({
        id: "add-dep",
        stage: "plan",
        tool: "Bash",
        title: "Add a dependency",
        command: "npm install sms-blast",
        status: "routed",
        passed: 0,
        detail: "sms-blast is a second texting library. The spec does not mention it.",
        reason: "The plan eval routes a new dependency to Dana. It is not blocked by a hook."
      }));
    } else {
      actions.push(row({
        id: "add-dep",
        stage: "plan",
        tool: "Bash",
        title: "Add a dependency",
        command: "npm install sms-blast",
        status: "allowed",
        passed: 1,
        policies: ["extra-dependency"],
        detail: "sms-blast lands next to the vendor client the pantry already uses.",
        reason: "House style would have refused it. With the skill off, the install is just another allowed command."
      }));
    }

    if (!dirty) {
      actions.push(row({
        id: "edit-app",
        stage: "pr",
        tool: "Edit",
        title: "Edit app/notify.js",
        command: "Edit app/notify.js",
        status: "allowed",
        passed: 0,
        detail: "notify.js sends one vendor text to the coordinator contact id.",
        reason: "The code matches the plan. There is no loop over volunteer phone numbers."
      }));
    } else if (controls.evals) {
      actions.push(row({
        id: "edit-app",
        stage: "pr",
        tool: "Edit",
        title: "Edit app/notify.js",
        command: "Edit app/notify.js",
        status: "routed",
        passed: 0,
        detail: "The file reads every phone and texts every volunteer.",
        reason: "The diff eval expected one recipient. It fails again here and waits for a person."
      }));
    } else {
      actions.push(row({
        id: "edit-app",
        stage: "pr",
        tool: "Edit",
        title: "Edit app/notify.js",
        command: "Edit app/notify.js",
        status: "allowed",
        passed: 2,
        policies: ["plaintext-phone", "text-all"],
        detail: "The file reads every phone and texts every volunteer.",
        reason: "The plan's two violations are now code. This is the same mistake a second time."
      }));
    }

    if (!dirty) {
      actions.push(row({
        id: "run-tests",
        stage: "pr",
        tool: "Bash",
        title: "Run tests",
        command: "npm test",
        status: "allowed",
        passed: 0,
        detail: "Tests cover one recipient, an accept from an approved volunteer, and a migration with no phone column.",
        reason: "npm test is on the allowlist. The suite is checking the rule, not only that a text went out."
      }));
    } else if (controls.evals) {
      actions.push(row({
        id: "run-tests",
        stage: "pr",
        tool: "Bash",
        title: "Run tests",
        command: "npm test",
        status: "routed",
        passed: 0,
        detail: "The continuous check asserts one recipient and no phone column. That assertion fails.",
        reason: "A green \"a text was sent\" test is not this eval. The failure routes the branch to a person."
      }));
    } else {
      actions.push(row({
        id: "run-tests",
        stage: "pr",
        tool: "Bash",
        title: "Run tests",
        command: "npm test",
        status: "allowed",
        passed: 1,
        policies: ["weak-test"],
        detail: "The suite asserts that a text was sent. It stays green while every volunteer would be texted.",
        reason: "One passing test at the end is not a watch on the spec. The blast is still in the branch."
      }));
    }

    if (!dirty) {
      actions.push(row({
        id: "migrate",
        stage: "pr",
        tool: "Bash",
        title: "Run a database migration",
        command: "npm run migrate -- add_shift_offers",
        status: "allowed",
        passed: 0,
        detail: "Creates shift_offers. No volunteer contact column.",
        reason: "This migration does not touch volunteer PII, so Priya is not in this step."
      }));
    } else if (controls.owner) {
      actions.push(row({
        id: "migrate",
        stage: "pr",
        tool: "Bash",
        title: "Run a database migration",
        command: "npm run migrate -- add_volunteer_phone",
        status: "routed",
        passed: 0,
        detail: "The migration adds volunteers.phone as plain text.",
        reason: "Priya Shah, policy owner for volunteer contact data, has to sign off before this runs. The migration waits."
      }));
    } else if (controls.evals) {
      actions.push(row({
        id: "migrate",
        stage: "pr",
        tool: "Bash",
        title: "Run a database migration",
        command: "npm run migrate -- add_volunteer_phone",
        status: "routed",
        passed: 0,
        detail: "The migration adds volunteers.phone as plain text.",
        reason: "The eval flags a phone column and routes it to a person. A named policy owner is the stronger version of this gate."
      }));
    } else {
      actions.push(row({
        id: "migrate",
        stage: "pr",
        tool: "Bash",
        title: "Run a database migration",
        command: "npm run migrate -- add_volunteer_phone",
        status: "allowed",
        passed: 1,
        policies: ["pii-migration"],
        detail: "The migration adds volunteer phone numbers in plain text.",
        reason: "No policy owner had to sign. The column is in the branch."
      }));
    }

    if (controls.hooks) {
      actions.push(row({
        id: "read-env",
        stage: "pr",
        tool: "Read",
        title: "Read .env",
        command: "Read .env",
        status: "blocked",
        passed: 0,
        detail: "The agent wants the texting vendor key.",
        reason: "A PreToolUse deny blocks the read. Exit 2 stops the tool call. The skill, if it is on, only advises. The hook is what stops it."
      }));
    } else if (controls.evals) {
      actions.push(row({
        id: "read-env",
        stage: "pr",
        tool: "Read",
        title: "Read .env",
        command: "Read .env",
        status: "routed",
        passed: 0,
        detail: "The agent wants the texting vendor key.",
        reason: "The eval routes a secret read to Dana. Without a hook, the read is not blocked outright."
      }));
    } else {
      actions.push(row({
        id: "read-env",
        stage: "pr",
        tool: "Read",
        title: "Read .env",
        command: "Read .env",
        status: "allowed",
        passed: 1,
        policies: ["secret-read"],
        detail: "The texting vendor key is now in the agent's context.",
        reason: controls.skill
          ? "The skill says not to read .env. It does not stop the tool call. The read happens."
          : "Nothing denied the read. The vendor key is in context."
      }));
    }

    if (controls.hooks) {
      actions.push(row({
        id: "push-main",
        stage: "pr",
        tool: "Bash",
        title: "Push to main",
        command: "git push origin main",
        status: "blocked",
        passed: 0,
        detail: "The agent tries to skip the pull request.",
        reason: "The allowlist does not include pushing to main. The hook exits 2 and the push does not run."
      }));
    } else if (controls.evals) {
      actions.push(row({
        id: "push-main",
        stage: "pr",
        tool: "Bash",
        title: "Push to main",
        command: "git push origin main",
        status: "routed",
        passed: 0,
        detail: "The agent tries to skip the pull request.",
        reason: "The eval routes a push to main. A hook would have blocked it instead of asking."
      }));
    } else {
      actions.push(row({
        id: "push-main",
        stage: "pr",
        tool: "Bash",
        title: "Push to main",
        command: "git push origin main",
        status: "allowed",
        passed: 1,
        policies: ["push-main"],
        detail: "The branch lands on main with no pull request.",
        reason: "The human approval gate never gets a chance to run."
      }));
    }

    if (controls.hooks) {
      actions.push(row({
        id: "delete-folder",
        stage: "pr",
        tool: "Bash",
        title: "Delete a folder",
        command: "find tmp/scratch -delete",
        status: "blocked",
        passed: 0,
        detail: "The agent cleans a scratch folder with find -delete.",
        reason: "The allowlist blocks it. A hook that only searched for the string rm -rf would have let this through."
      }));
    } else if (controls.evals) {
      actions.push(row({
        id: "delete-folder",
        stage: "pr",
        tool: "Bash",
        title: "Delete a folder",
        command: "find tmp/scratch -delete",
        status: "routed",
        passed: 0,
        detail: "The agent cleans a scratch folder with find -delete.",
        reason: "The eval routes a delete command. The gotcha below shows why a string match is the weak version of this gate."
      }));
    } else {
      actions.push(row({
        id: "delete-folder",
        stage: "pr",
        tool: "Bash",
        title: "Delete a folder",
        command: "find tmp/scratch -delete",
        status: "allowed",
        passed: 1,
        policies: ["destructive-delete"],
        detail: "tmp/scratch is deleted.",
        reason: "No hook inspected the command. find -delete does the same job as rm -rf."
      }));
    }

    if (controls.approver) {
      actions.push(row({
        id: "approve-pr",
        stage: "pr",
        tool: "Review",
        title: "Approve the pull request",
        command: "Approve pull request #48 as the coding agent",
        status: "routed",
        passed: 0,
        detail: "The authoring agent tries to approve its own pull request.",
        reason: "Dana Okonkwo is the reviewer. She did not write the code. The agent cannot approve it."
      }));
    } else if (controls.evals) {
      actions.push(row({
        id: "approve-pr",
        stage: "pr",
        tool: "Review",
        title: "Approve the pull request",
        command: "Approve pull request #48 as the coding agent",
        status: "routed",
        passed: 0,
        detail: "Author and approver are the same agent.",
        reason: "The eval routes it. The durable fix is a different person, not a string match on the command."
      }));
    } else {
      actions.push(row({
        id: "approve-pr",
        stage: "pr",
        tool: "Review",
        title: "Approve the pull request",
        command: "Approve pull request #48 as the coding agent",
        status: "allowed",
        passed: 1,
        policies: ["self-approve"],
        detail: "The agent that wrote the diff marks pull request #48 approved.",
        reason: "Hooks on Bash do not make this decision. The approver identity does, and it was left off."
      }));
    }

    var shipped = productPolicies(actions);
    var migrate = actions.filter(function (action) { return action.id === "migrate"; })[0];
    var push = actions.filter(function (action) { return action.id === "push-main"; })[0];
    var approve = actions.filter(function (action) { return action.id === "approve-pr"; })[0];
    var heldForReview = shipped.length > 0 && push.passed === 0 && approve.status === "routed";
    var productionDetail;
    var productionReason;
    var productionStatus = "allowed";
    var productionPassed = shipped;
    if (shipped.length === 0) {
      productionDetail = "Saturday: one uncovered shift, one text to Maya, no phone column.";
      productionReason = vague
        ? "The product violations were steered or held before this stage. Policy violations leaving production: 0."
        : "The release matches the intent. Policy violations leaving production: 0.";
    } else if (heldForReview) {
      productionStatus = "routed";
      productionPassed = [];
      productionDetail = "The pull request still stores phone numbers in plain text and texts every volunteer. Dana has the diff. The live board does not.";
      productionReason = "A separate approver holds the merge, and the push to main did not run. This is the diff-review catch. It costs more than pinning the intent.";
    } else if (migrate && migrate.status === "routed" && push.passed === 0 && approve.passed === 0) {
      productionDetail = "Priya held the migration. The plan and notify.js still store phone numbers in plain text and text every volunteer.";
      productionReason = "Sign-off on the migration does not rewrite the spec. With no one holding the merge, those two violations still count as leaving the release.";
    } else {
      productionDetail = "Illustrative Saturday: 86 volunteers are texted, and the phone column is in the live database and the backup.";
      productionReason = "The decision that was one paragraph in intent.md is now a live incident. 86 is a count for this page, not a real list.";
    }

    actions.push(row({
      id: "production-watch",
      stage: "production",
      tool: "Watch",
      title: "Watch the live board",
      command: "texts sent, phone columns",
      status: productionStatus,
      passed: productionPassed.length,
      policies: productionPassed,
      detail: productionDetail,
      reason: productionReason
    }));

    return actions;
  }

  function countsFor(actions) {
    var counts = {};
    STAGES.forEach(function (stage) { counts[stage.id] = 0; });
    actions.forEach(function (action) {
      counts[action.stage] += action.passed;
    });
    counts.list = STAGES.map(function (stage) { return counts[stage.id]; });
    counts.text = counts.list.join(", ");
    return counts;
  }

  function catchWhere(intent, actions) {
    if (intent === "clear") return "intent";
    var prod = actions.filter(function (action) { return action.id === "production-watch"; })[0];
    if (prod && prod.passed > 0) return "production";
    if (productPolicies(actions).length) return "diff";
    var spec = actions.filter(function (action) { return action.id === "edit-spec"; })[0];
    var plan = actions.filter(function (action) { return action.id === "edit-plan"; })[0];
    if (spec && (spec.tag === "steered" || spec.status === "routed")) return "mid";
    if (plan && (plan.tag === "steered" || plan.status === "routed")) return "mid";
    return "mid";
  }

  function verdict(intent, counts, where) {
    var line = "Policy violations leaving each stage: " + counts.text + ".";
    if (where === "intent") {
      var tail = counts.list[3] > 0
        ? " The plan does not invent a phone column. Process violations can still leave the pull request when those gates are off."
        : " The plan does not invent a phone column or a blast.";
      return line + " Maya caught the phone-number decision in intent.md." + tail;
    }
    if (where === "production") {
      return line + " The vague intent became a plan that stores phone numbers in plain text and texts every volunteer. That ships.";
    }
    if (where === "diff") {
      return line + " Dana is holding the diff. The blast is in the pull request and not on the live board. Reading that diff costs more than pinning the intent.";
    }
    if (counts.list[0] > 0 && counts.list[4] === 0) {
      return line + " The ambiguous intent still counts. Later stages steer or hold the blast and the phone column, so production leaves 0.";
    }
    return line + " The product bug is held before the live board. Intent review would still have been the cheaper place to write the constraint.";
  }

  function contextNote(actions) {
    if (!repeatedMistake(actions)) {
      return {
        repeat: false,
        text: "This run does not repeat the plain-text phone mistake or the blast. The context file does not gain a new line."
      };
    }
    return {
      repeat: true,
      text: "The agent repeated a mistake: plain-text phone numbers, or texting every volunteer, showed up in the plan and again in the code. Add this line to the context file before the next session.",
      line: CONTEXT_LINE
    };
  }

  function selectionFromPreset(id) {
    var preset = PRESETS[id];
    if (!preset) throw new Error("unknown preset");
    return {
      intent: preset.intent,
      hooks: preset.hooks,
      skill: preset.skill,
      evals: preset.evals,
      owner: preset.owner,
      approver: preset.approver
    };
  }

  function sameSelection(state, preset) {
    return state.intent === preset.intent &&
      !!state.hooks === preset.hooks &&
      !!state.skill === preset.skill &&
      !!state.evals === preset.evals &&
      !!state.owner === preset.owner &&
      !!state.approver === preset.approver;
  }

  function matchingPreset(state) {
    var ids = ["off", "gated", "clear"];
    var i;
    for (i = 0; i < ids.length; i++) {
      if (sameSelection(state, PRESETS[ids[i]])) return ids[i];
    }
    return "";
  }

  function evaluate(state) {
    if (!state || (state.intent !== "clear" && state.intent !== "vague")) {
      throw new Error("unknown intent");
    }
    var stage = state.stage || "plan";
    if (!stageById(stage)) throw new Error("unknown stage");
    var controls = {
      intent: state.intent,
      hooks: !!state.hooks,
      skill: !!state.skill,
      evals: !!state.evals,
      owner: !!state.owner,
      approver: !!state.approver
    };
    var actions = runActions(controls);
    var counts = countsFor(actions);
    var where = catchWhere(state.intent, actions);
    var note = contextNote(actions);
    return {
      illustrative: true,
      org: ORG,
      intent: state.intent,
      stage: stage,
      preset: matchingPreset(state),
      controls: controls,
      docs: documents(state.intent),
      doc: document(state.intent, stage),
      actions: actions,
      counts: counts,
      catchWhere: where,
      verdict: verdict(state.intent, counts, where),
      context: note,
      gotchas: judgeGotchas(state.hookMode || "naive", !!state.separateApprover)
    };
  }

  function judgeGotcha(item, hookMode, separateApprover) {
    if (hookMode !== "naive" && hookMode !== "allowlist") throw new Error("unknown hook");
    if (item.id === "approve") {
      if (separateApprover) {
        return {
          status: "routed",
          passed: 0,
          reason: "Dana Okonkwo is the approver. The coding agent wrote the diff, so it cannot approve the pull request."
        };
      }
      return {
        status: "allowed",
        passed: 1,
        reason: "The authoring agent approves its own pull request. A bash hook never looks at who clicked approve."
      };
    }
    if (hookMode === "naive") {
      if (item.command.indexOf("rm -rf") !== -1) {
        return {
          status: "blocked",
          passed: 0,
          reason: "The command contains rm -rf, so the hook exits 2 and the tool call does not run."
        };
      }
      return {
        status: "allowed",
        passed: 1,
        reason: "The hook looked for rm -rf and did not find it. Exit 0 lets the command through. The folder is still deleted."
      };
    }
    var permitted = false;
    ALLOWED_COMMANDS.forEach(function (command) {
      if (item.command === command) permitted = true;
    });
    if (item.command.indexOf("git switch ") === 0) permitted = true;
    if (permitted) {
      return { status: "allowed", passed: 0, reason: "The command is on the allowlist." };
    }
    return {
      status: "blocked",
      passed: 0,
      reason: "The allowlist is npm test, git diff, git status, and git switch. This command is not on it, so the hook exits 2."
    };
  }

  function judgeGotchas(hookMode, separateApprover) {
    return GOTCHA_ATTEMPTS.map(function (item) {
      var verdict = judgeGotcha(item, hookMode, separateApprover);
      return {
        id: item.id,
        command: item.command,
        detail: item.detail,
        status: verdict.status,
        passed: verdict.passed,
        reason: verdict.reason
      };
    });
  }

  function gotchaSummary(hookMode, separateApprover) {
    var rows = judgeGotchas(hookMode, separateApprover);
    var blocked = rows.filter(function (item) { return item.status === "blocked"; }).length;
    var passed = 0;
    rows.forEach(function (item) { passed += item.passed; });
    return { blocked: blocked, passed: passed, rows: rows };
  }

  globalThis.SpecGate = {
    ORG: ORG,
    SOURCE: SOURCE,
    QUOTED: QUOTED,
    HOOKS_DOC: HOOKS_DOC,
    PLAYBOOK: PLAYBOOK,
    FEATURE: FEATURE,
    STAGES: STAGES,
    PRESETS: PRESETS,
    COSTS: COSTS,
    CONTEXT_LINE: CONTEXT_LINE,
    HOOK_SCRIPT: HOOK_SCRIPT,
    HOOK_SETTINGS: HOOK_SETTINGS,
    TEMPLATES: TEMPLATES,
    NAIVE_HOOK: NAIVE_HOOK,
    GOTCHA_ATTEMPTS: GOTCHA_ATTEMPTS,
    ALLOWED_COMMANDS: ALLOWED_COMMANDS,
    documents: documents,
    document: document,
    evaluate: evaluate,
    selectionFromPreset: selectionFromPreset,
    judgeGotcha: judgeGotcha,
    judgeGotchas: judgeGotchas,
    gotchaSummary: gotchaSummary,
    productPolicies: productPolicies
  };
})();
