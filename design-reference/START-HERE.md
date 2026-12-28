# Start here

This is the design for the app: the rules, the values, and all the screens. It was wireframed in Claude Code. The app itself gets built from it, as clean components. File paths below start at the project root.

## Read in this order

1. `.kiro/steering/design-system.md`: the rules every screen follows. In the kit it sits beside this folder. Move it there when you set up the project.
2. `design-reference/screens.md`: what each screen is for, its exact words, where each button goes, and its states.
3. The picture of the screen you are building, in `design-reference/screens/`.
4. `design-reference/animations.md`, when a screen moves: what moves, in what order, and how fast.
5. Only when you need an exact size, curve or shape: the HTML file with the same name as the picture.

## What each file is for

| File | Use it for |
|---|---|
| `design-reference/requirements-and-edge-cases.md` | The key requirements and edge cases for each part of the app, in short lists |
| `design-reference/tokens.css` | Every color, size, corner, shadow and motion curve. Copy it into the app and use the variables. |
| `design-reference/animations.md` | Every animation, screen by screen: its name, length, delay and curve, and what happens with reduced motion |
| `design-reference/motion.css` | The code for those animations, under the same names |
| `design-reference/helpers.js` | The maths: category shapes, readable colors, swipe distances, the pieces of the ring |
| `design-reference/sample-data.json` | The made-up purchases in the pictures, and the totals they should add up to |
| `design-reference/screens/N.N-journey-name.png` | What the screen looks like, finished, at 390 x 844. 5.1, 5.2 and 5.3 are taller, because they show the whole page |
| `design-reference/screens/N.N-journey-name.html` | The same screen as a still page, to build the look from |
| `design-reference/motion/` | Pictures, frame by frame, of the four hardest animations, in order: the lock closing and the count landing, the shredder, the first review's finish turning into the dashboard, and the later reviews' finish |
| `design-reference/system/` | The colors, type, components and buttons, made from the final screens on December 27. Each one is a picture and a still HTML page to copy styles from. `design-considerations.png` is older, so ignore the screens it names |

## If two files disagree

Follow the approved spec first, then `design-system.md`, then `screens.md`, then `tokens.css`, then the pictures. Tell the person about the conflict.

## Two things to know

- **For looks, build from the HTML files.** Copy their layout, styles, icons and drawings into your components. Nothing in them is clickable, so behavior comes from the spec and `screens.md`.
- **Some of this is still open.** The app name and the icon set aren't chosen. See the end of `screens.md`.

## Changing the design later

- **A value,** such as a color or a corner: change one line in `tokens.css`.
- **A rule:** change `design-system.md`.
- **An animation:** change `motion.css`, and its row in `animations.md`.
- **One screen:** replace its picture and HTML file, and edit its section in `screens.md`. A new screen takes the next free number in its journey.

## Talking about a screen

Use its label, such as "5.4 Dashboard: Purchase details". The first number is the journey, and the second is the screen's place in it. `screens.md` starts with the full list, with the old numbers.
