# Package Picker

A complete full-screen app on the alternate screen: a list to pick packages from, a details panel that follows the
cursor, a confirm dialog, a spinner and a progress bar while it installs, and the console output in a log panel. The
shell comes back untouched when it closes, the way `vim` or `htop` leave it.

```text
 Package Picker   pick packages and install them
╭ Packages ────────────────╮╭ Details ─────────────────────────────────────────╮
│  ◉ core                  ││                                                  │
│❯ ◉ http                  ││ http v2.7.1                                      │
│  ○ router                ││                                                  │
│  ○ logger                ││ A small HTTP client with retries and timeouts.   │
│  ○ cache                 ││                                                  │
│  ○ legacy                ││ Size      96 kB                                  │
│                          ││ Status    not installed                          │
│                          ││ Picked    2 of 6                                 │
╰──────────────────────────╯╰──────────────────────────────────────────────────╯
╭ Output ──────────────────────────────────────────────────────────────────────╮
│✓ logger@1.9.0 32 kB                                                          │
╰──────────────────────────────────────────────────────────────────────────────╯
 ↑↓ move  space pick  enter install  tab switch panel  q quit
```

## The code

```ts
import type { OptionInterface } from '@remotex-labs/xansi';
import { column, dialog, List, Log, Node, Progress, row, Screen, Spinner, Text, xterm } from '@remotex-labs/xansi';

interface PackageInterface {
    name: string;
    version: string;
    size: number;
    description: string;
}

const packages: Array<OptionInterface<PackageInterface>> = [
    [ 'core', '4.2.0', 180, 'The runtime that every other package builds on.' ],
    [ 'http', '2.7.1', 96, 'A small HTTP client with retries and timeouts.' ],
    [ 'router', '3.0.4', 64, 'Matches paths to handlers, with typed parameters.' ],
    [ 'logger', '1.9.0', 32, 'Structured logging to the console or a file.' ],
    [ 'cache', '0.8.2', 48, 'An in-memory cache with expiry and a size limit.' ],
    [ 'legacy', '0.1.0', 12, 'No longer maintained, so it cannot be installed.' ]
].map(([ name, version, size, description ]) => ({
    label: String(name),
    value: { name: String(name), version: String(version), size: Number(size), description: String(description) },
    disabled: name === 'legacy'
}));

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));
const installed = new Set<string>();
let busy = false;

// The details panel reads the list when it draws, so it follows the cursor without any wiring.
class Details extends Node {
    list: List<PackageInterface>;

    constructor(list: List<PackageInterface>) {
        super();
        this.list = list;
    }

    draw(): void {
        const { name, version, size, description } = this.list.value;

        this.line(0, `${ xterm.bold(name) } ${ xterm.gray(`v${ version }`) }`);
        this.line(2, description);
        this.line(4, `${ xterm.gray('Size      ') }${ size } kB`);
        this.line(5, `${ xterm.gray('Status    ') }${ installed.has(name) ? xterm.green('installed') : 'not installed' }`);
        this.line(6, `${ xterm.gray('Picked    ') }${ this.list.values.length } of ${ this.list.items.length }`);
    }
}

const list = new List<PackageInterface>(packages).set({ multiple: true });
const log = new Log();
const spinner = new Spinner().set({ height: 0 });
const bar = new Progress().set({ height: 0 });

if (!process.stdout.isTTY) {
    console.error('The package picker needs a terminal.');
    process.exit(1);
}

const listBox = column(list).set({ border: 'round', title: 'Packages', width: 28, style: xterm.cyan });
const body = row(listBox, column(new Details(list)).set({ border: 'round', title: 'Details', padding: 1 })).set({ grow: 1 });
const logBox = column(log).set({ border: 'round', title: 'Output', height: 8 });

const screen = new Screen(column(
    new Text(xterm.bold.inverse(' Package Picker ') + xterm.gray('  pick packages and install them')),
    body,
    spinner,
    bar,
    logBox,
    new Text(xterm.gray(' ↑↓ move  space pick  enter install  tab switch panel  q quit'))
), { capture: log, mouse: true });

async function install(): Promise<void> {
    const picked = list.values.filter(item => !installed.has(item.name));
    if (busy) return;
    if (!picked.length) return console.log(xterm.yellow('Pick a package that is not installed yet with space.'));

    const names = picked.map(item => item.name).join(', ');
    if (await dialog(screen, `Install ${ names }?`, [ 'Install', 'Cancel' ], 'Confirm') !== 0) return;

    const total = picked.reduce((sum, item) => sum + item.size, 0);
    let value = 0;

    busy = true;
    spinner.set({ height: 1 });
    bar.set({ height: 1, total, value: 0 });

    for (const item of picked) {
        spinner.set({ label: `Installing ${ item.name }@${ item.version }` });

        for (let left = item.size; left > 0; left -= 8) {
            await sleep(40);
            value += Math.min(8, left);
            bar.set({ value, label: `${ value }/${ total } kB` });
        }

        installed.add(item.name);
        console.log(`${ xterm.green('✓') } ${ item.name }@${ item.version } ${ xterm.gray(`${ item.size } kB`) }`);
    }

    list.selected.clear();
    spinner.set({ height: 0 });
    bar.set({ height: 0 });
    busy = false;
}

list.onSubmit = (): void => void install();

screen.on('key', ({ key, used }) => {
    if (!used && key.name === 'q' && !busy) screen.close();
});

screen.on('focus', ({ node }) => {
    listBox.set({ style: node === list ? xterm.cyan : undefined });
    logBox.set({ style: node === log ? xterm.cyan : undefined });
});

screen.on('resize', ({ columns }) => {
    body.set({ direction: columns < 72 ? 'column' : 'row' });
    listBox.set({ height: columns < 72 ? packages.length + 2 : undefined });
});

screen.on('exit', () => {
    console.log(installed.size ? `Installed ${ [ ...installed ].join(', ') }` : 'Nothing installed');
    process.exit(0);
});
```

## How it works

| Part                   | What it shows                                                                                     |
|------------------------|---------------------------------------------------------------------------------------------------|
| `Details`              | A custom node that reads `list.value` in `draw()`, so it follows the cursor with no event wiring. |
| `List` with `multiple` | Space picks a package, Enter calls `onSubmit`, and a disabled item draws dimmed and is skipped.   |
| `dialog()`             | Opens a modal over the layout and resolves to the button index, so the flow reads top to bottom.  |
| `height: 0`            | Hides the spinner and the bar until an install starts, and the layout closes the gap.             |
| `capture: log`         | Sends every `console.log` into the output panel while the screen runs.                            |
| `focus` event          | Colors the border of the panel that holds the focus as Tab moves between them.                    |
| `resize` event         | Stacks the panels on a narrow terminal by changing the direction of one box.                      |
| `exit` event           | Runs after the terminal is restored, so its `console.log` lands in the shell.                     |

`mouse: true` lets a click move the list cursor and the wheel scroll the log. While an install runs, `q` does nothing,
so the app cannot close halfway, and Ctrl+C still ends it and restores the terminal.

## See also

- [Release Dashboard](/guide/release-dashboard) - the same building blocks without the alternate screen
- [Widgets](/guide/widgets)
- [Events](/guide/events)
