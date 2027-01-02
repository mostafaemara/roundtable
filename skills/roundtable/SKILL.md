---
name: roundtable
description: Convene an adversarial roundtable of subagents with competing mandates to debate in rounds until unanimous ratification.
license: MIT
compatibility: Requires an agent harness with parallel subagent spawning (e.g., Claude Code, Cursor, Antigravity, Codex, OpenCode, Pi with pi-subagents).
metadata:
  opencode/autoinvoke: "false"
disable-model-invocation: true
---

Seat an **adversarial** **roundtable** of subagents to debate the session's topic, plan, or argument until they reach **unanimous** agreement.

On Pi, follow [`references/pi-tools.md`](references/pi-tools.md) for spawning seats.

1. **Seat competing mandates.** Inspect the topic and derive distinct specialist roles with genuine tension between them. Give each subagent a sharp **mandate**—the domain rules it owns—and a **veto** over any proposal that compromises it.
2. **Debate in rounds.** Run **rounds** in parallel. Pass each subagent the current proposal, its **mandate**, and every peer's arguments and **standing objections** from the prior round. Instruct each subagent to defend its mandate relentlessly, push back on peers' proposals, propose concrete amendments, and return either a **veto** (listing exact standing objections) or explicit **ratification**.
3. **Amend and repeat.** Fold agreed amendments into the proposal and carry every unresolved **standing objection** into the next **round**. Continue until **standing objections** are zero and every subagent explicitly **ratifies** the final proposal—or, if an irreducible trade-off deadlocks across consecutive rounds, stop and escalate the unresolved **vetoes** to the user.
4. **Return the ratified result.**
