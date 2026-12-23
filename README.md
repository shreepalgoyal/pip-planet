# hello, world

**Play:** [pip-planet.vercel.app](https://pip-planet.vercel.app) · **Built by** [Shreepal Goyal](https://x.com/shreepvl) · [GitHub](https://github.com/shreepalgoyal/pip-planet)

A nostalgic little planet that **Pip**, a small coding agent, roams. Orbit controls, soft lighting with a slow day–night cycle, gentle animation and touch controls for phones. Type-checks and builds to a single `dist/index.html`.

## What players do

- Explore 12 areas, including a rubber duck pond, a cherry blossom grove, a glowing mushroom forest and a snowy campfire.
- Turn 10 bugs into butterflies, recover 8 floppy-disk memories, and plant their own ideas as trees.
- Fish, play an arcade game, draw constellations, debug with a giant duck, and pet the cat on the server.
- Fuel the rocket and press **SHIP IT** for fireworks over the whole planet.

## What gets it shared

- **Agent mode (`G`)**: Pip plays by himself and narrates his plan in a terminal, but waits for a human to approve the launch.
- **Ship card**: the ending gives players a card with their stats and their own git log.
- **Photo mode (`P`)**: postcards with filters, including Game Boy and CRT.
- **Friend links**: a shared link floats your ideas over a friend's planet as paper lanterns and challenges them to beat your time.
- **Progress saves on the device**, so people who bookmark it come back to their own planet.
- **Sharing on X**: postcards and the ship card open a prefilled X post with a friend link and save the image to attach.

## Controls

| Desktop | Touch |
| --- | --- |
| `WASD` / arrows to walk, hold `Shift` to run | Joystick (push all the way to run) |
| Drag to orbit, scroll to zoom | Drag to look, pinch to zoom |
| Tap / click to walk there, tap Pip to say hi | Tap ground or objects to walk / interact, tap Pip to say hi |
| `Space` jump, `E` interact | Jump button, interact button |
| `G` agent mode · `V` planet view · `P` photo mode · `T` time of day · `M` mute · `H` help | Same tools in the toolbar |

## Run it locally

```bash
npm install
npm run dev        # local dev server
npm run typecheck  # tsc --noEmit
npm run build      # type-check + build to dist/index.html (single file)
npm run preview    # preview the production build
```

The build inlines the JS, CSS and fonts into `dist/index.html`; `dist/og.jpg` is copied from `public/`.

## Deploying

This repo is deployed on [Vercel](https://vercel.com) at [pip-planet.vercel.app](https://pip-planet.vercel.app) and connected to GitHub: pushes to `main` deploy to production automatically. `vercel.json` runs `npm run build` and serves `dist/`.

- **Manual:** `npx vercel --prod`.
- **Custom domain:** the social meta tags in `index.html` (`canonical`, `og:url`, `og:image`, `twitter:image`) and the credits in `src/ui/TitleScreen.tsx` point at `https://pip-planet.vercel.app/`. Update them, then `npm run build`, if you move to another domain.

## Sharing on X

- **Post on 𝕏** (photo mode postcard and the ship card) opens `x.com/intent/post` prefilled with the caption and `https://pip-planet.vercel.app/#p=…`, a friend link carrying your stats and ideas. It also downloads the composed card image, because X intents cannot attach images — drag the downloaded image into the composer, or pre-attach it manually.
- On phones, **Share…** appears when the Web Share API supports files and shares the image + caption through the native share sheet.
- **Copy caption** copies the text + friend link, with an `execCommand("copy")` fallback when the Clipboard API is blocked or the page is on plain HTTP.
- The link preview on X comes from the `og:*` / `twitter:*` tags in `index.html`, pointing at the absolute `https://pip-planet.vercel.app/og.jpg` (1200×630).
- **Friend links** (`#p=…`) float the sender's ideas over the visitor's planet as paper lanterns. Idea text is capped at 5 × 60 characters and drawn on a canvas label, so it cannot inject HTML. A rude idea is still possible; to restrict lanterns to the built-in ideas, normalize each received string to the closest entry in `IDEAS` (`src/game/content.ts`) inside `parseFriend` (`src/game/store.ts`).

A possible launch post:

> I gave a tiny coding agent his own planet. He'll fix every bug himself, but he won't deploy without a human.

Pair it with a screen recording of the rocket launch.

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
