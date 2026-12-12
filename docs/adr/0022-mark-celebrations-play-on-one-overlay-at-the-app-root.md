# Mark celebrations play on one overlay at the app root

The spray on a Mark and the confetti on a completed Season are mounted once, at the root of the mobile app, on an overlay that passes touches through. A tap only writes shared values (where the effect starts, and the clock that drives it), so nothing renders or mounts while the Mark is sent, and no card or carousel holding the button clips the effect.

## Considered Options

- **Mount the effect next to the button that triggered it**: simpler to read, but each tap mounts a tree of animated pieces on the JS thread just as the Mark goes out, and the card's `overflow` cuts the effect off.
