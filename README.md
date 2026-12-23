# hello, world

![hello, world — Pip the tiny coding agent napping on a tiny planet at sunset](public/og.jpg)

A tiny nostalgic 3D planet that **Pip**, a very small coding agent, calls home. Explore 12 areas, turn bugs into butterflies, recover lost memories, plant ideas as trees, and help Pip ship his planet.

**Play:** [pip-planet.vercel.app](https://pip-planet.vercel.app)

![In play — Pip on the meadow with bug butterflies, idea trees, floating idea lanterns from a friend, the rocket fuel HUD and terminal log](docs/gameplay.jpg)

## Features

- **12 places to explore** — a rubber duck pond, cherry blossom grove, glowing mushroom forest, snowy campfire, launch pad and more.
- **Bugs → butterflies** — debug 10 bugs around the planet.
- **Lost memories** — recover 8 memories from floppy disks scattered across the world.
- **Idea garden** — plant your own ideas as trees.
- **Little joys** — fish, play the Commit Catcher arcade game, draw constellations, debug with a giant duck, and pet the cat on the server.
- **Agent mode (`G`)** — Pip plans and plays by himself, narrating his work in the terminal. He stops at the deploy gate and waits for a human to press **SHIP IT**.
- **Rocket finale** — fuel the rocket to 100%, launch it, and get a ship card with your stats and git log.
- **Photo mode (`P`)** — compose postcards with filters including Game Boy and CRT.
- **Friend links** — short `#p=…` share links float the sender's ideas over a friend's meadow as paper lanterns, with a challenge to beat their run.
- **Share to X** — postcards and the ship card open a prefilled X post with a friend link and save the card image to attach. On phones, **Share…** uses the native share sheet when available.
- **Autosave** — progress is saved on the device, so returning players pick up where they left off.
- **Touch controls** — playable on phones with a joystick, tap-to-walk, jump and interact buttons.

## Tech stack

React 19 · Three.js · Vite · TypeScript · Tailwind CSS 4. The production build bundles JS, CSS and fonts into a single `dist/index.html`.

## Controls

| Desktop | Touch |
| --- | --- |
| `WASD` / arrows to walk, hold `Shift` to run | Joystick (push all the way to run) |
| Drag to orbit, scroll to zoom | Drag to look, pinch to zoom |
| Tap / click to walk there, tap Pip to say hi | Tap ground or objects to walk / interact, tap Pip to say hi |
| `Space` jump, `E` interact | Jump button, interact button |
| `G` agent mode · `V` planet view · `P` photo mode · `T` time of day · `M` mute · `H` help | Same tools in the toolbar |

## Run locally

```bash
npm install
npm run dev        # local dev server
npm run typecheck  # tsc --noEmit
npm run build      # type-check + build to dist/index.html (single file)
npm run preview    # preview the production build
```

`public/og.jpg` (the 1200×630 social preview image) is copied to `dist/og.jpg` during the build.

## Deploying

The site is deployed on [Vercel](https://vercel.com) at [pip-planet.vercel.app](https://pip-planet.vercel.app). Pushes to `main` deploy to production automatically; `vercel.json` sets the build command (`npm run build`) and output directory (`dist`). For a manual deployment, run `npx vercel --prod`.

## Project layout

```
index.html            page shell + social meta tags
public/og.jpg         1200×630 social preview image
vercel.json           Vercel build/output config
src/App.tsx           mounts the game, title screen, HUD and modals
src/game/Game.ts      game loop, player, interactions, agent mode, finale
src/game/agent.ts     Pip model + activities
src/game/brain.ts     Agent-mode planner and steering
src/game/world.ts     12 areas, landmarks, idea trees, friend lanterns
src/game/planet.ts    terrain, water, spots, coordinates
src/game/sky.ts       sun / moon / day-night cycle, constellations
src/game/post.ts      bloom + tilt-shift + photo filters
src/game/store.ts     progress, save/load, share/friend link encoding
src/ui/               HUD, modals, arcade, fishing, stargazing, postcard
```

## Author

Built by **Shreepal Goyal**.

- X: [@shreepvl](https://x.com/shreepvl)
- GitHub: [@shreepalgoyal](https://github.com/shreepalgoyal)
