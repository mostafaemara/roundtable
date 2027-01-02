# Pi tools

Pi has no `/roundtable` slash command: invoke this skill explicitly by
mentioning it, and run it with the `pi-subagents` `spawn` tool. Pi
Roam exposes the same tool inside code mode as
`tools.pi__subagents__tools__spawn`.

## Spawn a round

One codemode script per round: spawn every seat in parallel and wait
for all of them. `fresh` context (the default) keeps seats independent
of the chair's conversation; `once: true` archives each seat after it
answers, so a later round is a new spawn, not a resumed one.

```js
const seats = [
  { name: "guard", mandate: "..." },
  { name: "behavior", mandate: "..." },
  { name: "surface", mandate: "..." },
  { name: "scope", mandate: "..." },
];

const round = await Promise.all(seats.map((s) => tools.pi__subagents__tools__spawn({
  name: `roundtable-${s.name}`,
  once: true,
  tools: ["read", "codemode"],
  task: `You are the ${s.name} seat. Mandate: ${s.mandate}

Proposal: <current proposal>
Peer arguments and standing objections from the prior round: <prior round, verbatim>
Materials: read <paths> before answering.

Return either VETO with exact standing objections and concrete
amendments, or RATIFY. Do not edit files.`,
})));
```

Give each seat only the materials it needs (the proposal, the prior
round, and file paths to read). Do not paste the chair's whole
conversation into a seat: fresh context is what keeps a mandate honest.

## Chair duties

Fold agreed amendments into the proposal yourself between rounds;
carry every unresolved standing objection into the next round's brief.
A seat that errors or returns nothing counts as a standing objection
("seat X did not ratify"), not as agreement. If the same set of
standing objections survives two consecutive rounds, escalate the
unresolved vetoes to the user instead of running a third identical
round.
