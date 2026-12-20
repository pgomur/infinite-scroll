<p align="center">
  <img src="public/favicon.svg" width="96" alt="Infinite Scroll logo" />
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/title-dark.svg" />
    <img src=".github/title-light.svg" alt="Infinite Scroll" height="64" />
  </picture>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black" />
  <img src="https://img.shields.io/badge/WebGL2-990000?style=flat&logo=webgl&logoColor=white" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white" />
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-8A8A8A?style=flat&logo=github&logoColor=white" />
  </a>
</p>

<p align="center">
  <img src=".github/screenshot.png" alt="The ball painting a trail across the paper" />
</p>

A single web page with a WebGL ball that rolls across a sheet of paper, painting a trail as you
scroll down an endless page. On desktop, click it to take control: steer it, make it jump and
splash paint. The menu changes its colors, patterns and the paper.

## Controls

| Desktop                           | Phone                       | Action                                |
| --------------------------------- | --------------------------- | ------------------------------------- |
| Click the ball                    | —                           | Take control of the ball              |
| Move the pointer                  | —                           | Roll the ball                         |
| Click (hold longer to go higher)  | —                           | Jump                                  |
| Scroll                            | Swipe up                    | Run down the endless page             |
| Drag the ruler on the right       | Drag the ruler on the right | Jump forward or back in distance      |
| Double-click, or leave the window | —                           | Let go: the ball goes back on its own |

On phones the ball always runs on its own along a winding route; only scrolling moves it.

The buttons on the right open the GitHub profile, the settings menu and **Start over** (clears
the paint and returns to 0 m).

## Develop

```sh
npm install
npm run dev           # local dev server
npm run build         # build to dist/
npm run preview       # serve the build
npm run format        # format with Prettier
npm run format:check  # check formatting
```
