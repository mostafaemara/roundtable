<p align="center">
  <img src="assets/roundtable-hero.jpg" alt="Specialists seated around a circular table passionately arguing over a marked-up blueprint, raising red veto cards and drafting amendments" width="100%" />
</p>

<h1 align="center">roundtable</h1>

<p align="center">
  <strong>Don't ask one agent to agree with itself. Seat a room that argues until the plan survives.</strong>
</p>

<p align="center">
  <a href="skills/roundtable/SKILL.md"><img src="https://img.shields.io/badge/Agent_Skill-SKILL.md-1f2937?style=flat-square" alt="Agent Skill" /></a>
  <a href="#installation"><img src="https://img.shields.io/badge/install-npx%20skills%20add-dc2626?style=flat-square" alt="Install with npx skills add" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-4b5563?style=flat-square" alt="MIT License" /></a>
</p>

---

**`roundtable`** is a lightweight [Agent Skill](https://agentskills.io) that convenes an **adversarial roundtable of subagents**—each armed with a competing specialist mandate and hard **veto power**—to cross-examine a plan, architecture, RFC, or argument in parallel rounds until every standing objection is resolved and ratification is **unanimous**.

## Why Roundtable?

A single AI agent optimizes for helpfulness—which quietly drifts into polite agreement and blind spots. Even when asked to "critique your own plan," one context window tends to rubber-stamp its own assumptions.

`roundtable` breaks consensus on purpose:

| Single Agent | `/roundtable` |
| :--- | :--- |
| One perspective balancing every trade-off softly | Distinct specialist seats with **genuine structural tension** |
| Suggestions you can politely ignore | **Hard veto power**—no seat can be outvoted |
| One pass of generic feedback | **Multi-round parallel debate** where seats rebut peers' exact claims |
| Ends when it sounds reasonable | Ends only when **standing objections = 0** and every seat **ratifies** |

---

## How It Works

```mermaid
flowchart LR
    A["Topic, Plan, or RFC"] --> B["1. Seat Competing Mandates"]
    B --> C["2. Parallel Debate Round"]
    C --> D{"Standing Objections = 0?"}
    D -- "No (VETO)" --> E["3. Fold Agreed Amendments & Carry Objections"]
    E --> C
    D -- "Yes (Unanimous)" --> F["4. Ratified Result"]
```

1. **Seat competing mandates** — The coordinator inspects your topic and spawns distinct specialist subagents whose priorities naturally collide (e.g., Security vs. Latency vs. Shipping Velocity). Each seat gets a sharp mandate and a **veto** over anything that compromises it.
2. **Debate in parallel rounds** — Every round runs concurrently. Each seat receives the current draft, its own mandate, and every peer's arguments and standing objections from the prior round. It must defend its domain relentlessly, challenge peers, propose concrete amendments, and issue either a **`VETO`** (with exact standing objections) or explicit **`RATIFY`**.
3. **Amend and repeat** — Agreed amendments are folded into the proposal while unresolved objections carry straight into the next round.
4. **Unanimous ratification** — Nothing ships out of the room until standing objections hit zero and every seat explicitly ratifies the final text.

---

## Inside a Roundtable (Example)

Suppose you run `/roundtable` on a proposal to add a **global webhook retry queue**:

> **Round 1 — Opening Fire**
> - **Reliability Engineer** — `VETO` · *"At-least-once delivery without idempotency keys will double-charge downstream consumers during network flaps."*
> - **Security Auditor** — `VETO` · *"Retrying user-supplied URLs for 24 hours without re-validating DNS invites SSRF via DNS rebinding."*
> - **Product Pragmatist** — `VETO` · *"A 3-service Kafka architecture blows our 1-week budget. Keep it on Postgres + exponential backoff."*
>
> **Round 2 — Amendments & Pushback**
> - *Draft amended: Postgres-backed queue, mandatory `Idempotency-Key` header, DNS resolution pinned + private-IP check on every attempt.*
> - **Reliability Engineer** — `RATIFY` · *"Idempotency + dead-letter table satisfy my mandate."*
> - **Product Pragmatist** — `RATIFY` · *"Fits cleanly inside the existing Postgres stack."*
> - **Security Auditor** — `VETO` · *"One standing objection: payload bodies stored for 24h in Postgres must be encrypted at rest or redacted after delivery."*
>
> **Round 3 — Final Vote**
> - *Draft amended: Envelope-encrypt stored payloads and purge bodies immediately upon `2xx` or DLQ expiry.*
> - **Reliability Engineer** — `RATIFY`
> - **Security Auditor** — `RATIFY`
> - **Product Pragmatist** — `RATIFY`
>
> **Result:** Unanimously ratified specification—hardened against real failure modes without over-engineering.

---

## Installation

### Quick Install (recommended)

Install into Claude Code, Codex, Cursor, Antigravity, OpenCode, or any compatible agent using the [`skills`](https://github.com/vercel-labs/skills) CLI:

```bash
npx skills add mostafaemara/roundtable
```

### Manual Install

Clone the repository and copy [`skills/roundtable`](skills/roundtable) into your agent's skills directory:

```bash
git clone https://github.com/mostafaemara/roundtable.git

# Global (shared across compatible agents)
cp -r roundtable/skills/roundtable ~/.agents/skills/roundtable

# Or Claude Code specifically
cp -r roundtable/skills/roundtable ~/.claude/skills/roundtable
```

For project-scoped installation, copy `skills/roundtable` into `.agents/skills/roundtable` (or `.claude/skills/roundtable`) inside your repository.

---

## Usage

Invoke the skill explicitly with `/roundtable` whenever a decision is worth pressure-testing:

```text
/roundtable Review our migration plan from session cookies to stateless JWTs before we write code.
```

```text
/roundtable Stress-test this pricing page copy and tier structure from buyer, finance, and support perspectives.
```

```text
/roundtable Debate whether to split our monolith into services now or introduce modular boundaries first.
```

> **Note on token safety:** `SKILL.md` sets `disable-model-invocation: true` so the agent **never** spins up a multi-subagent debate automatically in the background—it only convenes the roundtable when you explicitly call `/roundtable`.

### Requirements

Works with any coding agent that supports **Agent Skills** (`SKILL.md`) and **parallel subagent spawning** (such as Claude Code, Codex, Antigravity, Cursor, and OpenCode).

---

## Philosophy

The entire skill lives in [`skills/roundtable/SKILL.md`](skills/roundtable/SKILL.md)—just **12 lines**.

It intentionally avoids hardcoding fixed personas ("PM / Designer / Engineer") or rigid rubrics. Instead, the coordinator derives the exact competing mandates from *your* problem, so a database migration convenes different adversaries than a game mechanic or a go-to-market strategy.

---

## License

[MIT](LICENSE) © 2026 Mostafa Saad
