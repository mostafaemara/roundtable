![Five specialists seated around a circular oak table debating over a redlined architecture schematic, slapping a red VETO card onto the draft and sketching amendments](assets/roundtable-hero.jpg)

# roundtable

**Don't ask one agent to agree with itself. Seat a room that argues until the plan survives.**

An [Agent Skill](https://agentskills.io) suite that instructs your agent to spawn parallel subagents with competing specialist mandates and veto power, debating a plan, RFC, or trade-off in rounds until every seat ratifies—or an irreducible deadlock is escalated to you—plus an optional zero-text-wall visual board (`roundtable-visual`) so you can **see** the verdict in 10 seconds.

```bash
npx skills add mostafaemara/roundtable
```

Ships two decoupled, manual-only skills (`0` passive context load):
- **`roundtable`** — runs the adversarial multi-seat debate ([`skills/roundtable/SKILL.md`](skills/roundtable/SKILL.md)).
- **`roundtable-visual`** — compiles the debate record into a scannable Tufte HTML + SVG board ([`skills/roundtable-visual/SKILL.md`](skills/roundtable-visual/SKILL.md)).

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

On Pi, force-load with `/skill:roundtable` and follow [`skills/roundtable/references/pi-tools.md`](skills/roundtable/references/pi-tools.md) for spawning seats — Pi Roam uses `pi__subagents__tools__spawn`, plain Pi uses named agents via `pi-subagents`.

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

## Visualizing the Verdict (`roundtable-visual`)

Long adversarial debates are expensive to read in raw chat prose. Run `/roundtable-visual` after `/roundtable` (or invoke both in one prompt) to compile the debate into a **10-second Tufte visual board**:

```text
/roundtable-visual
# Or chain both in one prompt:
/roundtable + /roundtable-visual Review our migration plan from session cookies to stateless JWTs.
```

- **Zero LLM-authored HTML:** the agent emits a compact grounded JSON ledger; a bundled zero-dependency Node ≥18 script (`scripts/render.mjs`) validates cross-field integrity and compiles a static, offline, RTL-safe HTML + inline SVG board in your OS temp directory.
- **5 scannable zones:** Verdict Banner + Horizontal Spec Rail (or **Blocking Deadlock Fork** with side-by-side Forced Choice Cards), Inline SVG Tension & Convergence Matrix (`Seats × Rounds`), `v0 → Final` Delta Strip, 3-column Killed / Risks / Actions strip, and collapsed `<details>` deep-dive drawers.
- **Single-surface & SSH-safe:** returns only a ≤12-line Chat Glance + `file://` URI locally, prints a deterministic ≤72-col Terminal Decision Card over SSH/headless, and falls back to [`references/terminal-fallback.md`](skills/roundtable-visual/references/terminal-fallback.md) if Node is unavailable.

## Trade-offs & When Not to Use It

- **Cost & latency:** Parallel seats over multiple rounds multiply token spend (~5–15×) and latency; skip for routine edits or bug fixes.
- **Prompt protocol, not runtime enforcement:** Coordinator instructions drive vetoes, and harnesses without isolated parallel subagents degrade into single-context roleplay.
- **Deadlock & compromise:** `SKILL.md` escalates irreducible trade-offs to you instead of looping forever, though models can still compromise prematurely.
- **Shared-model blind spots:** Subagent isolation fights sycophancy, not missing tests, benchmarks, or primary documentation.

## Compatibility & Manual Install

| Harness | Invoke | Manual-only gating | Parallel subagents |
| :--- | :--- | :--- | :--- |
| **Claude Code, Cursor, Antigravity** | `/roundtable`, `/roundtable-visual` | `disable-model-invocation: true` | Native (`roundtable`) |
| **Codex** | `$roundtable`, `$roundtable-visual` | `agents/openai.yaml` (`allow_implicit_invocation: false`) | Native (multi-agent) |
| **OpenCode** | Explicit `skill` load | `metadata.opencode/autoinvoke: "false"` | Via subagent / `task` |
| **Pi** (with `pi-subagents`) | `/skill:roundtable` | `disable-model-invocation: true` | Pi Roam: `pi__subagents__tools__spawn`; plain Pi: named agents via `subagent`; see [`skills/roundtable/references/pi-tools.md`](skills/roundtable/references/pi-tools.md) |

*(Harnesses that ignore these extensions may still match by description unless restricted in harness settings. `roundtable-visual` requires Node.js 18+ for HTML rendering and falls back to terminal markdown without Node.)*

<details>
<summary><strong>Manual install (macOS / Linux / Windows)</strong> &amp; <code>npx skills</code> flags</summary>

`npx skills add mostafaemara/roundtable` prompts for scope and target agents (pass `-g` for global, or `--skill roundtable` / `--skill roundtable-visual` to install individually).

**macOS / Linux:**
```bash
git clone https://github.com/mostafaemara/roundtable.git
# Cross-agent global (Codex, Cursor, Antigravity, OpenCode, Pi):
mkdir -p ~/.agents/skills && rm -rf ~/.agents/skills/roundtable ~/.agents/skills/roundtable-visual && cp -R roundtable/skills/roundtable roundtable/skills/roundtable-visual ~/.agents/skills/
# Claude Code global:
mkdir -p ~/.claude/skills && rm -rf ~/.claude/skills/roundtable ~/.claude/skills/roundtable-visual && cp -R roundtable/skills/roundtable roundtable/skills/roundtable-visual ~/.claude/skills/
```

**Windows (PowerShell):**
```powershell
git clone https://github.com/mostafaemara/roundtable.git
# Use "$HOME\.claude\skills" for Claude Code, or "$HOME\.agents\skills" for Codex/Cursor/Antigravity/OpenCode/Pi:
$dest = "$HOME\.agents\skills"
New-Item -ItemType Directory -Force $dest | Out-Null
foreach ($s in @("roundtable", "roundtable-visual")) {
  Remove-Item -Recurse -Force "$dest\$s" -ErrorAction SilentlyContinue
  Copy-Item -Recurse "roundtable\skills\$s" "$dest\$s"
}
```

Project-scoped: copy `skills/roundtable` and `skills/roundtable-visual` into `.agents/skills/`, `.claude/skills/`, or `.cursor/skills/`.

</details>

## License

[MIT](LICENSE) © 2026 Mostafa Saad
