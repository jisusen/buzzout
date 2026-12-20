[![BUZZOUT: Tiny riders. Giant problems. Play on OpenGame](.github/media/cover.webp)](https://opengame.io/g/epzgmircjk)

<p align="center"><strong><a href="https://opengame.io/g/epzgmircjk">Play BUZZOUT in your browser</a></strong> &nbsp; · &nbsp; <a href="#controls">Controls</a> &nbsp; · &nbsp; <a href="#run-locally">Run locally</a></p>

The finish line is 108 metres away. Easy enough, until you realize you're riding a mosquito and the cat just woke up.

**BUZZOUT** is a single-player 3D racer set in an Indonesian neighborhood. Take on seven rivals in **Road Race** or chase your personal-best ghost in **Solo Time Attack**. Both routes end at a street stall, right over a bowl of *mie ayam* (chicken noodles).

## Two ways to lunch

| Kebun Rush | Pasar Senja |
| :--- | :--- |
| [![Racers threading a corridor of giant sunflowers](.github/media/kebun.webp)](.github/media/kebun.webp) | [![A sunset sprint between mango stalls](.github/media/pasar.webp)](.github/media/pasar.webp) |
| Fly between sunflower stems and through the garden gate. | Cut between fruit stalls before the market lights come on. |

### The home stretch

| Oyen is awake | Rider POV |
| :--- | :--- |
| [![An orange cat watching the race from a cabinet](.github/media/oyen.webp)](.github/media/oyen.webp) | [![Bug spray ahead, seen from the saddle](.github/media/pov.webp)](.github/media/pov.webp) |
| **Skimming the water** | **Lunch is served** |
| [![A low pass kicking up a wake in the wash area](.github/media/water.webp)](.github/media/water.webp) | [![Checkered finish gate over a bowl of mie ayam](.github/media/noodles.webp)](.github/media/noodles.webp) |

*In-game screenshots with the HUD hidden. Select a shot for a closer look.*

## Pick your ride

![Aedes aegypti: Needle Dash. Bumble Bee: Honey Shield. Hornet: Sting Rush. Capung: Wind Glide.](.github/media/grid.webp)

For a first run, try **Bumble Bee**. Honey Shield buys you two seconds of protection. If you prefer to squeeze through gaps, line up **Aedes** before you hit Needle Dash. The burst won't save you from a paw.

Near misses, low flight and slipstreaming refill your boost. Try following a rival into a bend, then spend the boost as you pull alongside. **Hornet** can shove past with Sting Rush. **Capung** (Indonesian for dragonfly) handles turbulence with Wind Glide.

## Controls

**Touchscreens:** Drag the left stick to turn, climb or dive. Hold **Boost** or **Brake** with your right thumb. Tap **Skill** for your mount’s ability or either **Bash** button to shove sideways. The camera icon switches between chase and Rider POV. Landscape gives you a wider view of the course.

| Action | Keyboard | Mouse |
| :--- | :--- | :--- |
| Steer and change altitude | `W` `A` `S` `D` or arrow keys | Move |
| Boost | `Space` | Left click |
| Special ability | `Shift` | Right click |
| Bash left / right | `Q` / `E` | |
| Brake | `B` | |
| Chase camera / Rider POV | `C` | |
| Pause / mute | `Esc` / `M` | |

## Run locally

Use Node.js 22.13 or newer, npm and a browser with WebGL 2.

```sh
git clone https://github.com/jisusen/buzzout.git
cd buzzout
npm ci
npm run dev
```

Open the local URL Vite prints. To type-check and build the game for static hosting, run `npm run build`. The output goes into `dist/`.

<details>
<summary>Race simulation tests and source guide</summary>

```sh
node --experimental-strip-types tests/sprint.mjs
node --experimental-strip-types tests/air.mjs
```

The simulation tests run without a browser. Start with [race.ts](src/race.ts) for boost, collisions and rival behavior. [track.ts](src/track.ts) maps race distance to a 3D path, and [stage.ts](src/stage.ts) follows the rider through each turn. The insect rigs live in [rider.ts](src/rider.ts). [audio.ts](src/audio.ts) generates music and effects with the Web Audio API.

</details>

Built with Three.js, TypeScript and Vite for [OpenGame Game Jam #1](https://opengame.io/g/epzgmircjk) · Racing & Sports.
