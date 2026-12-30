![Five specialists seated around a circular oak table debating over a redlined architecture schematic, slapping a red VETO card onto the draft and sketching amendments](assets/roundtable-hero.jpg)

# roundtable

**Don't ask one agent to agree with itself. Seat a room that argues until the plan survives.**

An [Agent Skill](https://agentskills.io) that instructs your agent to spawn parallel subagents with competing specialist mandates and veto power, debating a plan, RFC, or trade-off in rounds until every seat ratifies—or an irreducible deadlock is escalated to you.

```bash
npx skills add mostafaemara/roundtable
```

## How It Works

The skill prompt lives in [`skills/roundtable/SKILL.md`](skills/roundtable/SKILL.md) (no hardcoded personas, no runtime wrapper):

> Seat an **adversarial** **roundtable** of subagents to debate the session's topic, plan, or argument until they reach **unanimous** agreement.
>
> 1. **Seat competing mandates.** Inspect the topic and derive distinct specialist roles with genuine tension between them. Give each subagent a sharp **mandate**—the domain rules it owns—and a **veto** over any proposal that compromises it.
> 2. **Debate in rounds.** Run **rounds** in parallel. Pass each subagent the current proposal, its **mandate**, and every peer's arguments and **standing objections** from the prior round. Instruct each subagent to defend its mandate relentlessly, push back on peers' proposals, propose concrete amendments, and return either a **veto** (listing exact standing objections) or explicit **ratification**.
> 3. **Amend and repeat.** Fold agreed amendments into the proposal and carry every unresolved **standing objection** into the next **round**. Continue until **standing objections** are zero and every subagent explicitly **ratifies** the final proposal—or, if an irreducible trade-off deadlocks across consecutive rounds, stop and escalate the unresolved **vetoes** to the user.
> 4. **Return the ratified result.**

## Usage

Invoke explicitly when a decision is expensive to get wrong:

```text
/roundtable Review our migration plan from session cookies to stateless JWTs before we write code.
/roundtable Stress-test this pricing page copy and tier structure across buyer, finance, and support mandates.
/roundtable Debate whether to split our monolith now or introduce modular boundaries first.
```

## Example Debate

*Illustrative sketch of a 3-seat debate on a **webhook retry queue** (actual runs execute across parallel subagents and return the final ratified proposal):*

**Round 1 — Opening Fire**
- 🔴 **Reliability · VETO** — At-least-once retries without idempotency keys will double-charge consumers during network flaps.
- 🔴 **Security · VETO** — Retrying user URLs for 24h without re-checking DNS invites SSRF via DNS rebinding.
- 🔴 **Pragmatist · VETO** — A 3-service Kafka stack blows our 1-week budget. Use Postgres + exponential backoff.

**Round 2 — Peer Rebuttal** *(amended: Postgres queue, mandatory `Idempotency-Key`, DNS re-check + private-IP block per attempt)*
- 🟢 **Reliability · RATIFY** — Idempotency + dead-letter table satisfy my mandate.
- 🟢 **Pragmatist · RATIFY** — Fits inside existing Postgres within budget.
- 🔴 **Security · VETO** — Pragmatist's Postgres amendment leaves raw webhook payloads sitting in our primary DB for 24h. Envelope-encrypt at rest and purge bodies on `2xx`.

**Round 3 — Unanimous Ratification** *(amended: envelope encryption + immediate purge on `2xx` or DLQ expiry)*
- 🟢 **Reliability · RATIFY** · 🟢 **Security · RATIFY** · 🟢 **Pragmatist · RATIFY**

## Trade-offs & When Not to Use It

- **Cost & latency:** Parallel seats over multiple rounds multiply token spend (~5–15×) and latency; skip for routine edits or bug fixes.
- **Prompt protocol, not runtime enforcement:** Coordinator instructions drive vetoes, and harnesses without isolated parallel subagents degrade into single-context roleplay.
- **Deadlock & compromise:** `SKILL.md` escalates irreducible trade-offs to you instead of looping forever, though models can still compromise prematurely.
- **Shared-model blind spots:** Subagent isolation fights sycophancy, not missing tests, benchmarks, or primary documentation.

## Compatibility & Manual Install

| Harness | Invoke | Manual-only gating | Parallel subagents |
| :--- | :--- | :--- | :--- |
| **Claude Code, Cursor, Antigravity** | `/roundtable` | `disable-model-invocation: true` | Native |
| **Codex** | `$roundtable` | `agents/openai.yaml` (`allow_implicit_invocation: false`) | Native (multi-agent) |
| **OpenCode** | Explicit `skill` load | `metadata.opencode/autoinvoke: "false"` | Via subagent / `task` |

*(Harnesses that ignore these extensions may still match by description unless restricted in harness settings.)*

<details>
<summary><strong>Manual install (macOS / Linux / Windows)</strong> &amp; <code>npx skills</code> flags</summary>

`npx skills add mostafaemara/roundtable` prompts for scope and target agents (pass `-g` for global).

**macOS / Linux:**
```bash
git clone https://github.com/mostafaemara/roundtable.git
# Cross-agent global (Codex, Cursor, Antigravity, OpenCode):
mkdir -p ~/.agents/skills && rm -rf ~/.agents/skills/roundtable && cp -R roundtable/skills/roundtable ~/.agents/skills/
# Claude Code global:
mkdir -p ~/.claude/skills && rm -rf ~/.claude/skills/roundtable && cp -R roundtable/skills/roundtable ~/.claude/skills/
```

**Windows (PowerShell):**
```powershell
git clone https://github.com/mostafaemara/roundtable.git
# Use "$HOME\.claude\skills" for Claude Code, or "$HOME\.agents\skills" for Codex/Cursor/Antigravity/OpenCode:
$dest = "$HOME\.agents\skills"
New-Item -ItemType Directory -Force $dest | Out-Null
Remove-Item -Recurse -Force "$dest\roundtable" -ErrorAction SilentlyContinue
Copy-Item -Recurse roundtable\skills\roundtable "$dest\roundtable"
```

Project-scoped: copy `skills/roundtable` into `.agents/skills/roundtable`, `.claude/skills/roundtable`, or `.cursor/skills/roundtable`.

</details>

## License

[MIT](LICENSE) © 2026 Mostafa Saad
