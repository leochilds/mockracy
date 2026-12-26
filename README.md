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

## Walkthroughs

`docs/walkthroughs/` has a season-by-season walkthrough for each form of governance, with a
playthrough file that can be loaded in the game. Each is the most ordinary of 100 simulated
games, not the fastest. Regenerate them after changing the rules with `npm run walkthroughs`;
`npm run balance` prints how the typical game goes for each form.
