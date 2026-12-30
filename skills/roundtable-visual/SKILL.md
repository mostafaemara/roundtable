---
name: roundtable-visual
description: Render a roundtable verdict or deadlock as a scannable Tufte visual board with zero text walls.
license: MIT
compatibility: Requires Node.js 18+ to render the HTML artifact; falls back to terminal markdown without Node.
metadata:
  opencode/autoinvoke: "false"
disable-model-invocation: true
---

Compile the session's **roundtable** record into a **scannable** **visual** board. When no deliberation record exists in context, ask the user to run `/roundtable` or supply the decision record first.

1. **Extract a grounded JSON ledger.** Source every field directly from the session's debate record; omit `rounds` when context compaction removed round logs, and leave absent optional lists empty. Keep visible entries telegraphic and single-sentence; preserve exact numbers, limits, and rules in `bindingSpec`.

```json
{
  "title": "Short decision title",
  "status": "ratified | deadlocked",
  "headline": "Single-sentence verdict or blocking decision question (<=18 words)",
  "seats": [{ "name": "Seat", "mandate": "Domain rule", "rounds": [{ "round": 1, "verdict": "veto|ratify", "tag": "<=4w" }] }],
  "bindingSpec": [{ "key": "Rule", "value": "Exact constraint (ratified only)" }],
  "settledConstraints": [{ "key": "Settled", "value": "Agreed point pending tie-breaker (deadlocked optional)" }],
  "deltas": [{ "before": "v0 assumption", "after": "Amended commitment", "forcedBy": "Seat" }],
  "killed": [{ "option": "Rejected path", "reason": "Single kill reason" }],
  "risks": [{ "risk": "Accepted trade-off", "status": "Owner or trigger" }],
  "actions": ["Next concrete step (ratified only)"],
  "deadlockFork": { "unresolvedVetoes": [{ "seat": "Seat", "collision": "Blocked rule" }], "options": [{ "label": "A", "choice": "Exclusive path", "wins": "Gain", "costs": "Trade-off", "backedBy": "Seat" }] },
  "deepDive": { "notes": ["Full lossless spec, mandate details, or round log"] }
}
```

2. **Compile the visual board.** Write the JSON to a temporary file and execute the bundled renderer beside this skill:
   `node "<skill-dir>/scripts/render.mjs" --in "<temp-json-path>" --cleanup`
   Fix any field reported on stderr and re-run once. Only when Node 18+ or shell execution is unavailable, read [`references/terminal-fallback.md`](references/terminal-fallback.md).

3. **Return one scannable surface.** End the turn with only the **Chat Glance** (≤12 lines):
   - **Ratified:** `RATIFIED — <headline>`, top concrete binding rules, veto-amendment and risk counts, and the `file://` URI.
   - **Deadlocked:** `DEADLOCKED — HUMAN CALL REQUIRED`, exact veto collision, each mutually exclusive option with trade-offs verbatim, and the `file://` URI.
   - **SSH/headless:** return the Terminal Decision Card printed by `render.mjs` verbatim.
