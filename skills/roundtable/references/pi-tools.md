# Pi tools

Pi has no `/roundtable` slash command: force-load this skill with
`/skill:roundtable` (the frontmatter's `disable-model-invocation: true`
hides it from automatic model selection). Two harnesses, two spawn
mechanisms — do not mix them.

## Pi Roam (`pi__subagents__tools__spawn`)

Pi Roam exposes `spawn` inside code mode as
`tools.pi__subagents__tools__spawn`. One codemode script per round:
spawn every seat in parallel, catch failures per seat, and return the
parsed round. `fresh` context (the default) keeps seats independent of
the chair's conversation; `once: true` archives each seat after it
answers, so a later round is a new spawn, not a resumed one. Omitting
`model` and `location` inherits the chair's model and folder.

```js
const seats = [
  { name: "guard", mandate: "..." },
  { name: "behavior", mandate: "..." },
  { name: "surface", mandate: "..." },
  { name: "scope", mandate: "..." },
];

const round = await Promise.all(seats.map(async (s) => {
  try {
    const out = await tools.pi__subagents__tools__spawn({
      name: `roundtable-${s.name}`,
      once: true,
      tools: ["read", "codemode"],
      task: `You are the ${s.name} seat. Mandate: ${s.mandate}

Proposal: <current proposal>
Peer arguments and standing objections from the prior round: <prior round, verbatim>
Materials: read <paths> before answering.

Return either VETO with exact standing objections and concrete
amendments, or RATIFY. Do not edit files. Do not message the chair or
other seats: answer only.`,
    });
    // once resolves to { text?, result?, error? }; an error or an
    // empty answer is a standing objection, not a ratification.
    return { seat: s.name, ...out };
  } catch (err) {
    return { seat: s.name, error: String(err) };
  }
}));
return round;
```

A non-empty `tools` allowlist also keeps the subagent tools
(`send`/`answer`/`list`) available to seats; the brief above forbids
using them, and fresh context is what keeps a mandate honest. Give
each seat only the materials it needs (the proposal, the prior round,
and file paths to read) — do not paste the chair's whole conversation
into a seat.

## Plain Pi (`pi-subagents`)

Plain Pi has no free-form `spawn`: seats are named agents run through
the `subagent` tool, e.g. `await runs.all([{ key, agent, task }, ...])`
inside one workflow call. Seat mandates go in the task brief (or in a
custom agent definition per mandate); `worker` defaults to fresh
context. There is no `once`/archive flag — a later round is a new
workflow run. The round protocol itself (mandates, veto, standing
objections, unanimous ratification) is unchanged.

## Chair duties (both harnesses)

Fold agreed amendments into the proposal yourself between rounds;
carry every unresolved standing objection into the next round's brief.
A seat that errors or returns nothing counts as a standing objection
("seat X did not ratify"), not as agreement.

Pi Roam house rule, stricter than `SKILL.md`: if the same set of
standing objections survives two consecutive rounds, escalate the
unresolved vetoes to the user instead of running a third identical
round. `SKILL.md` requires only that a deadlock across consecutive
rounds escalate; the two-round bound is this reference's addition.
