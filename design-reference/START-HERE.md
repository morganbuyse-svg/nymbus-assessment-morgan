# Start here

This is the design for the app: the rules, the values, and all the screens. It was wireframed in Claude Code. The app itself gets built from it, as clean components. File paths below start at the project root.

## Read in this order

1. `.kiro/steering/design-system.md`: the rules every screen follows. In the kit it sits beside this folder. Move it there when you set up the project.
2. `design-reference/screens.md`: what each screen is for, its exact words, where each button goes, and its states.
3. The picture of the screen you are building, in `design-reference/screens/`.
4. Only when you need an exact size, curve or shape: the HTML file with the same name as the picture.

## What each file is for

| File | Use it for |
|---|---|
| `design-reference/tokens.css` | Every color, size, corner, shadow and motion curve. Copy it into the app and use the variables. |
| `design-reference/motion.css` | Every animation, grouped by screen, with a plain name and its reduced motion rule |
| `design-reference/helpers.js` | The maths: category shapes, readable colors, swipe distances, gauge pieces |
| `design-reference/sample-data.json` | The made-up purchases in the pictures, and the totals they should add up to |
| `design-reference/screens/NN-name.png` | What the screen looks like, finished, at 390 x 844 |
| `design-reference/screens/NN-name.html` | The same screen as a still page, to build the look from |
| `design-reference/motion/` | Frames of the three hardest animations, in order: the lock closing and the count landing, the shredder, and the finish turning into the dashboard |
| `design-reference/system/` | Pictures of the tokens, type, buttons, tiles and components. They are older than the screens, so where they differ, follow the screens. Ignore the tab bar, donuts and category bars in them |

## If two files disagree

Follow the approved spec first, then `design-system.md`, then `screens.md`, then `tokens.css`, then the pictures. Tell the person about the conflict.

## Two things to know

- **For looks, build from the HTML files.** Copy their layout, styles, icons and drawings into your components. Nothing in them is clickable, so behavior comes from the spec and `screens.md`.
- **Some of this is still open.** The app name and the icon set aren't chosen. See the end of `screens.md`.

## Changing the design later

- **A value,** such as a color or a corner: change one line in `tokens.css`.
- **A rule:** change `design-system.md`.
- **One screen:** replace its picture and HTML file, and edit its section in `screens.md`. Numbers never change, and a new screen takes the next free number.
