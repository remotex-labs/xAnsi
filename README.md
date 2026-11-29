# xAnsi

[![Documentation](https://img.shields.io/badge/Documentation-orange?logo=typescript&logoColor=f5f5f5)](https://remotex-labs.github.io/xAnsi/)
[![npm version](https://img.shields.io/npm/v/@remotex-labs/xansi.svg)](https://www.npmjs.com/package/@remotex-labs/xansi)
[![downloads](https://img.shields.io/npm/dm/@remotex-labs/xansi?label=npm%20downloads)](https://www.npmjs.com/package/@remotex-labs/xansi)
[![License: MPL 2.0](https://img.shields.io/badge/License-MPL_2.0-brightgreen.svg)](https://opensource.org/licenses/MPL-2.0)
[![CI](https://github.com/remotex-labs/xAnsi/actions/workflows/ci.yml/badge.svg)](https://github.com/remotex-labs/xAnsi/actions/workflows/ci.yml)
[![Discord](https://img.shields.io/discord/1364348850696884234?logo=Discord&label=Discord)](https://discord.gg/psV9grS9th)
[![Ask DeepWiki](https://img.shields.io/badge/Ask-DeepWiki-blue)](https://deepwiki.com/remotex-labs/xAnsi)

`@remotex-labs/xansi` is a terminal toolkit for Node.js. It styles text through a chainable, type-checked API,
builds the escape sequences that control and query the terminal, and draws full-screen interfaces that redraw only
the cells that changed.

## Key Features

- **Chainable styling**: `xterm.bold.red`, `rgb()`, and `hex()` compose into one chain, and an inner style closes
  back into the outer one instead of resetting the line.
- **Type-checked combinations**: the chain type tracks what it carries, so a second foreground or background color
  is a compile-time error.
- **Terminal control**: `cursor`, `erase`, `scroll`, `edit`, and `osc` build every sequence as a string, with named
  modes in `PrivateMode` and `CursorStyle`.
- **Terminal queries**: ask for the cursor position, the size, the supported features, and the background color.
- **Screen**: a cell grid that diffs each frame and writes only what changed, with layout, focus, keys, mouse,
  resize handling, and typed events.
- **Widgets**: `Log`, `List`, `Progress`, `Spinner`, and `Dialog`, built on `Node`, `Text`, and `Box`.
- **Text that measures right**: `width`, `wrap`, and `strip` count wide characters, emoji, and styled text correctly.
- **No code on import**: the module only declares, so a bundler drops whatever a project never uses.

## Installation

```bash
npm install @remotex-labs/xansi
```

Requires Node.js 22 or newer. ESM and CommonJS ship from a single entry point.

## Usage

### Styling text

```ts
import { xterm } from '@remotex-labs/xansi';

// Named colors and modifiers
console.log(xterm.red('Red text'));
console.log(xterm.bold.yellow('Bold yellow'));

// RGB and hex
console.log(xterm.rgb(255, 100, 50)('RGB text'));
console.log(xterm.bgHex('#3498db')('Hex background'));

// Chained and nested
console.log(xterm.bold.hex('#ff5733').bgHex('#333')('Styled text'));
console.log(xterm.red(`error in ${ xterm.bold('main.ts') } at line 4`));

// Tagged templates
const name = 'Alice';
console.log(xterm.cyan`Hello ${ name }!`);
```

The chain type rejects an impossible combination before it runs:

```ts
xterm.red.green('Two foreground colors');   // TypeScript error
xterm.bgBlue.bgRed('Two background colors'); // TypeScript error
```

Set `globalThis.NO_COLOR` and every chain returns its text unstyled, following the
[NO_COLOR](https://no-color.org/) convention.

### Controlling the terminal

```ts
import { cursor, erase, osc, strip, xterm } from '@remotex-labs/xansi';

process.stdout.write(cursor.hide() + erase.screen() + cursor.to(5, 10) + 'Text at row 5, column 10');
process.stdout.write(cursor.show());

console.log(osc.hyperlink('the docs', 'https://remotex-labs.github.io/xAnsi/'));
strip(xterm.red('Error!')); // 'Error!'
```

### Asking the terminal

```ts
import { getCursorPosition, isDarkBackground } from '@remotex-labs/xansi';

await getCursorPosition();                          // { row: 12, column: 1 }
const dark = await isDarkBackground().catch(() => true);
```

### Drawing a screen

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

bar.set({ value: 40, label: '40%' });
screen.on('key', ({ key, used }) => {
    if (!used && key.name === 'q') screen.close();
});
```

The screen takes over the terminal, redraws only the cells that changed, and puts the terminal back on close,
on Ctrl-C, and on a crash.

### Migrating from v1

`ANSI`, `moveCursor`, `writeRaw`, `stripAnsi`, `ShadowRenderer`, and the subpath imports are gone.
The [release notes](https://remotex-labs.github.io/xAnsi/release) map each one to its v2 replacement.

## Documentation

Full guides and the complete API reference live at
**[remotex-labs.github.io/xAnsi](https://remotex-labs.github.io/xAnsi/)**.

## Contributing

Contributions are welcome!\
Please see our [Contributing Guide](CONTRIBUTING.md) for details.

## Links

[Documentation](https://remotex-labs.github.io/xAnsi/), [GitHub Repository](https://github.com/remotex-labs/xAnsi), [Issue Tracker](https://github.com/remotex-labs/xAnsi/issues), [npm Package](https://www.npmjs.com/package/@remotex-labs/xansi)

## License

This project is licensed under the Mozilla Public License 2.0 - see the [LICENSE](LICENSE) file for details.
