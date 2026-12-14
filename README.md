# Amberline Explore

A third-person fishing exploration demo built from scratch for the make.fun
"best fishing game" bounty. Walk the south shore, board the boat, row to Pine
Island, and fish four spots while completing a five-step lakeside quest.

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
- **J** journal · **H** help · **M** mute · **P** pause

## The map

One hand-tuned lake at dusk: spawn by the cabin path, wooden dock reaching
north, boat moored beside it, Pine Island north-east, Reed Bay north-west,
open water in the middle. A golden beam and minimap always show the quest goal.

## Tech

Three.js (vendored minified under `game/vendor/`), procedural canvas textures,
custom water/sky shaders, procedural WebAudio, adaptive quality for weak GPUs.
No network requests, no image or audio assets — everything is generated in code.

Entry hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts` writes `dossier.json`.
