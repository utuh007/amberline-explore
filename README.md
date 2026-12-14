# Amberline Explore

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/utuh007/amberline-explore/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/utuh007/amberline-explore/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

A third-person fishing exploration demo built from scratch for the make.fun
"best fishing game" bounty. Walk the south shore, board the boat, row to Pine
Island and four small islets, land on their rims, and fish from dock, shore,
islands or the boat while completing a five-step lakeside quest. Every one of
the ten species has its own procedurally drawn portrait on the catch card and
in the journal. Keeper Mara at the cabin runs a tackle shop
(rod, bait, boat and reel upgrades) and a quest chain, progress saves in
localStorage, and rowing north-east through the river gate reaches map 2:
Willow River, a winding cliff-banked channel ending at a waterfall pool
with six extra species (16 total), including night-only and rain-only fish.

## Play

Open `game/index.html` in a desktop browser, or serve it locally:

```sh
node serve.ts        # http://localhost:8080
```

Demo: https://utuh007.github.io/amberline-explore/game/

## Controls

- **WASD / arrows** — walk on land, steer the boat on water
- **Shift** — run
- **Mouse drag / wheel** — orbit camera / zoom
- **E** — board or leave the boat
- **F** — start fishing at a spot (dock, shore, island, boat)
- **Space** — hold to charge a cast, tap to strike, hold to reel
  (release when the fish surges or the line snaps)
- **E** talk to Mara at the cabin · **B** her shop
- **J** journal · **H** help (reset save) · **M** mute · **P** pause
- **T** time of day · **C** weather

## The map

One hand-tuned lake at dusk: spawn by the cabin path, wooden dock reaching
north, boat moored beside it, Pine Island north-east, Reed Bay north-west, and
the Heron, Lantern, Mist and Amber islets scattered across a wider lake — each
with its own trees, lantern and fishing spot. Disembarking drops you on the
rim where you landed. A golden beam and minimap always show the quest goal.

## Tech

Three.js (vendored minified under `game/vendor/`), procedural canvas textures,
custom water/sky shaders, procedural WebAudio, adaptive quality for weak GPUs.
No network requests, no image or audio assets — everything is generated in code.

Entry hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts` writes `dossier.json`.
