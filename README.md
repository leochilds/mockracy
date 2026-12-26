# Mockracy

A society simulation where policy matters because of how people **behave**, not just how they vote.

You govern a tribe of about thirty people. Everyone is simulated individually, with traits
inherited from their parents (nature) and shaped by your policies and their upbringing
(nurture). Each turn is one season. Grow the tribe into a settled village without being
deposed, overthrown or overrun.

## Development

```
npm install
npm run dev       # play locally
npm run check     # types, Gherkin stories, unit tests
npm run e2e       # browser tests
npm run sim       # headless balance report
```

The game is one pure function, `step(state, action) -> state`. A playthrough is a seed plus a
list of actions and can be replayed exactly. Rules are specified as Gherkin stories in
`features/`.
