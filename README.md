# infinite-scroll

A single web page with a WebGL ball that rolls across a sheet of paper, painting a trail as you
scroll down an endless page. Tap it to take control: steer it, make it jump and splash paint,
and change its colors, patterns and the paper from the menu.

## Controls

| Desktop                           | Phone                                 | Action                                |
| --------------------------------- | ------------------------------------- | ------------------------------------- |
| Move the pointer                  | Drag a finger                         | Roll the ball                         |
| Click (hold longer to go higher)  | Tap, when tilting (hold to go higher) | Jump                                  |
| Scroll                            | Swipe up                              | Run down the endless page             |
| Drag the ruler on the right       | Drag the ruler on the right           | Jump forward or back in distance      |
| —                                 | Tilt the phone                        | Roll the ball                         |
| Double-click, or leave the window | Double-tap                            | Let go: the ball goes back on its own |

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
