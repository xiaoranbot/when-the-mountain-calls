# when-the-mountain-calls

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/xiaoranbot/when-the-mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/xiaoranbot/when-the-mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

When the Mountain Calls is an original ASCII roguelike for the desktop browser. One climber, shown as `@`, crosses a seeded mountain pass of nine connected regions, one keyboard turn at a time. Each seed sets a single quest — recover the Sun Relic, break the curse, drive out the Beast, guide a lost pilgrim, lay a mountain spirit, or cleanse a cursed relic — and a true clue, read from the cairn by the trailhead, names the region that holds it. The gear found on the way opens each danger: a rope for the chasm, a torch for the dark and the wolves, a ward charm for the cursed shrine, iron boots for the embers and the ice. Death ends the run — and a finished quest changes the pass behind you: rockfalls block the old trail, a fresh crack opens, and the mountain wakes. Carry the answer home to the trailhead to win.

The ordinary fight is the game: stances (Balanced / Guard / Fierce / Reach / Evade), lures and shouts against the wolf packs, torchlight that holds them two paces off, and corridors a single tile wide where only one foe can reach you. Weather shifts visibility and movement. Day and night change spawn rates. Hunger and stamina pressure every decision. Status effects — bleeding, chilled, blessed, poisoned, cursed — turn each wound into a tactical choice. Traps and secret passages reward careful exploration. Named NPCs offer trades, lore, and aid. A quest journal tracks every discovery. Three difficulty trails (Gentle, Mountain, Cruel) scale the challenge. Meta-progression unlocks persist across runs. Score and rank at the end screen crown your climb.

**Controls:** Arrows or WASD move · `.` wait · `G` get · `E` eat a ration · `U` herb · `L` lure · `H` shout · `T` light the torch · `B` flash bomb · `S` search · `1`/`2`/`3`/`4`/`5` stances · `J` journal · `M` map · `?` help · `R` new mountain · `D` difficulty (title) · Shift+dir sprint.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network: `game/` is plain static files. `?seed=N` fixes the mountain; `?shot=cover|encounter|return|end` stages a scene for a screenshot; `?difficulty=easy|normal|hard` sets the trail.

---

<sub>Entered on [make.fun](https://make.fun/?ref=3gk6xaeb&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>