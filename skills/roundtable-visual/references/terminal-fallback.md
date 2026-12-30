# Terminal Fallback (No Node 18+ / Restricted Shell)

Use this format **only** when `node` (18+) or shell execution is unavailable to run `scripts/render.mjs`. Keep lines within ~72 columns, total length ≤35 lines, and zero Mermaid code fences.

## Mode A — Unanimously Ratified

```markdown
**[RATIFIED]** <headline <=18 words>
Seats: N/N · Rounds: R (or "compacted log")

**Binding Spec**
- `<Key>`: <exact constraint / number / boundary>

**Convergence**
| Seat | Final | Key Shift |
| :--- | :--- | :--- |
| <Seat> | ✓ RATIFY | <veto -> amendment or ratified> |

**Delta · Killed · Risks**
- Δ <before> → <after> (<Seat>)
- × Killed: <option> — <single kill reason>
- ▲ Risk: <trade-off> — <owner or trigger>

**Next**
1. <concrete action>
```

## Mode B — Escalated Deadlock

```markdown
**[DEADLOCKED — HUMAN CALL REQUIRED]** <blocking question <=18 words>

**Unresolved Veto Collision**
- ● <Seat>: <exact blocked rule>

**Choose One Path**
- **Option A — <choice>:** Wins: <gain> | Costs: <trade-off> (<Seat>)
- **Option B — <choice>:** Wins: <gain> | Costs: <trade-off> (<Seat>)

**Killed · Open Risks**
- × Killed: <option> — <reason>
- ▲ Risk: <trade-off> — <status>
```
