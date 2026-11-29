# Getting Started

xAnsi is a terminal toolkit for Node.js. It styles text with a chainable, type-checked API, builds the escape
sequences that control the terminal, and draws full-screen interfaces that redraw only the cells that changed.

## Install

::: code-group

```bash [npm]
npm install @remotex-labs/xansi
```

```bash [pnpm]
pnpm add @remotex-labs/xansi
```

```bash [yarn]
yarn add @remotex-labs/xansi
```

:::

xAnsi requires Node.js 22 or newer and ships both ESM and CommonJS from a single entry point.

## Style some text

```ts
import { xterm } from '@remotex-labs/xansi';

console.log(xterm.red('Something went wrong'));
console.log(xterm.bold.yellow('Careful'));
console.log(xterm.hex('#3498db').bgHex('#101010')('Custom colors'));
console.log(xterm.green`Done in ${ 412 }ms`);
```

A chain is a value, so name it once and reuse it. Styles nest: an inner style closes back into the outer one rather
than resetting the line. See [xTerm](/guide/xterm).

## Draw a screen

```ts
import { Screen, Log, List, Progress, column, row } from '@remotex-labs/xansi';

const list = new List([ 'build', 'test', 'deploy' ]);
const log = new Log();
const bar = new Progress();

const screen = new Screen(
    column(
        row(list.set({ width: 20 }), log).set({ border: 'round', title: 'App', grow: 1 }),
        bar
    ),
    { capture: log }
);

list.onSubmit = (): void => console.log(`ran ${ list.value }`);   // lands inside the log
bar.set({ value: 40, label: '40%' });

screen.on('key', ({ key, used }) => {
    if (!used && key.name === 'q') screen.close();
});
```

The screen takes over the terminal on the alternate buffer and hides the cursor.
The arrows move the list, Tab moves the focus to the log, and `q` closes the screen and puts the terminal back.

Three rules cover most of the API:

- **Change a node with `set()`.** `bar.set({ value: 40 })` assigns the fields and asks for a redraw.
  Any number of changes inside one frame cost a single draw.
- **Lay out with `row`, `column`, and sizes.** `width` and `height` fix a size, `grow` shares the free room,
  and a node without either takes its content height. See [Layout](/guide/layout).
- **Listen with `screen.on()`.** Every key, focus change, resize, and frame arrives as a typed event.
  See [Events](/guide/events).

## Disabling color

Set `globalThis.NO_COLOR` and every chain returns its text unstyled, following the
[NO_COLOR](https://no-color.org/) convention.

::: warning 🌱 The global, not the environment variable
The chain reads `globalThis.NO_COLOR`. It does not read `process.env.NO_COLOR`, so a CLI that wants to honor the
environment variable copies it across at startup.
:::

## Where to go next

- [xTerm](/guide/xterm) - the styling chain, its colors, and its type constraints.
- [Text](/guide/text) - measuring, wrapping, and stripping styled text.
- [Terminal Control](/guide/control) - cursor, erase, scroll, edit, and OSC builders.
- [Terminal Queries](/guide/queries) - cursor position, size, features, and the background color.
- [Screen](/guide/screen) - how the screen draws, routes keys, and restores the terminal.
- [Live Test Runner](/guide/test-runner) - a worked example with thousands of rows.
- [Inline Progress Bars](/guide/progress) - Rich-style bars that stay below the scrolling output.
- [Package Picker](/guide/package-picker) - a complete app on the alternate screen.
- [Release Dashboard](/guide/release-dashboard) - a complete app that leaves its last frame in the shell.

## See also

- [Release Notes](/release)
- [Screen](/guide/screen)
