---
layout: home
title: 'xAnsi'
titleTemplate: 'Terminal styling and a fast, diffing TUI layer for Node.js'
hero:
  name: 'xAnsi'
  text: 'Style the terminal, then build on it'
  tagline: A type-checked styling chain, the escape sequences around it, and a screen that redraws only the cells that changed.
  actions:
    - theme: brand
      text: Get Started
      link: ./guide
    - theme: alt
      text: Build a Screen
      link: ./guide/screen
    - theme: alt
      text: GitHub
      link: https://github.com/remotex-labs/xAnsi
  image:
    src: /logo.png
    alt: 'xAnsi logo'
features:
  - title: Chainable styling
    icon: 🎨
    details: '`xterm.bold.red`, `rgb()`, and `hex()` compose into one chain. Nested styles restore the outer one instead of resetting it.'
  - title: Type-checked combinations
    icon: 🧠
    details: The chain type tracks what it carries, so a second foreground color or a repeated modifier is a compile-time error.
  - title: Cell-diffing screen
    icon: 🪟
    details: Nodes paint into one cell grid, and each frame writes only the cells that changed, in one synchronized update.
  - title: Layout and widgets
    icon: 🧱
    details: Rows, columns, borders, and flexible sizing, plus a log, a list, a progress bar, a spinner, and dialogs.
  - title: Events for everything
    icon: 📡
    details: Keys, focus, resizes, overlays, captured output, and per-frame render stats arrive on one typed stream.
  - title: Nothing runs on import
    icon: 📦
    details: The module holds only declarations, so importing it allocates nothing and a bundler drops whatever you leave unused.
---
