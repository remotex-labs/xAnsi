# Release Dashboard

A complete app that runs without the alternate screen: a release pipeline with a row per step, a progress bar, and the
command output in a log panel. It takes no input, and when it finishes, its last frame stays in the shell as a record of
the run, with the prompt below it.

```text
╭ Steps ───────────────────────────────────────────────────────────────────────╮
│                                                                              │
│ ✓ Install dependencies                                                  1.8s │
│ ✓ Lint                                                                  1.6s │
│ ✓ Test                                                                  1.8s │
│ ✓ Build                                                                 1.7s │
│ ✓ Publish                                                               0.7s │
│                                                                              │
╰──────────────────────────────────────────────────────────────────────────────╯
██████████████████████████████████████████████████████████████████████ 5/5 steps
╭ Output ──────────────────────────────────────────────────────────────────────╮
│▸ Build                                                                       │
│  esm  dist/esm/index.js  41.2 kB                                             │
│  cjs  dist/cjs/index.js  42.0 kB                                             │
│▸ Publish                                                                     │
│  + @acme/toolkit@2.0.0                                                       │
╰──────────────────────────────────────────────────────────────────────────────╯
$
```

## With or without the alternate screen

| `alternate`     | While it runs                         | After it closes                                   | Suits                           |
|-----------------|---------------------------------------|---------------------------------------------------|---------------------------------|
| `true`, default | Draws on a separate buffer.           | The shell comes back exactly as it was.           | An app the user works in.       |
| `false`         | Draws over the visible terminal rows. | The last frame stays in the shell and scrollback. | A run whose result should stay. |

Either way the screen fills the whole terminal. For a few lines at the bottom of normal output instead, see
[Inline Progress Bars](/guide/progress).

## The code

```ts
import { column, Log, Node, Progress, Screen, Text, width, xterm } from '@remotex-labs/xansi';

type StateType = 'waiting' | 'running' | 'done' | 'failed';

interface StepInterface {
    name: string;
    output: Array<string>;
    state: StateType;
    start?: number;
    time?: number;
}

const spinner = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));
const seconds = (ms: number): string => `${ (ms / 1000).toFixed(1) }s`;

// One row per step, with its time on the right. It animates only while a step runs.
class Steps extends Node {
    steps: Array<StepInterface> = [];

    override measure(): number {
        return this.steps.length;
    }

    draw(): void {
        const frame = spinner[(Date.now() / 80 | 0) % spinner.length];
        const icons = { waiting: xterm.darkGray('○'), running: xterm.cyan(frame), done: xterm.green('✓'), failed: xterm.red('✗') };

        this.steps.forEach((step, index) => {
            const time = step.time ?? (step.start ? Date.now() - step.start : 0);
            const right = step.start ? xterm.gray(seconds(time)) : '';

            this.line(index, `${ icons[step.state] } ${ step.state === 'waiting' ? xterm.gray(step.name) : step.name }`);
            this.line(index, right, this.w - width(right));
        });

        if (this.steps.some(step => step.state === 'running')) this.update(80);
    }
}

const steps = new Steps().set({ steps: [
    { name: 'Install dependencies', output: [ 'resolved 214 packages', 'added 214 packages in 1.2s' ] },
    { name: 'Lint', output: [ 'eslint: 86 files, no problems', 'markdownlint: 24 files, no problems' ] },
    { name: 'Test', output: [ 'Suites: 10 passed, 10 total', 'Tests:  550 passed, 550 total' ] },
    { name: 'Build', output: [ 'esm  dist/esm/index.js  41.2 kB', 'cjs  dist/cjs/index.js  42.0 kB' ] },
    { name: 'Publish', output: [ '+ @acme/toolkit@2.0.0' ] }
].map(step => ({ ...step, state: <StateType> 'waiting' })) });

const header = new Text(xterm.bold(' Releasing @acme/toolkit 2.0.0'));
const bar = new Progress().set({ total: steps.steps.length, label: `0/${ steps.steps.length } steps` });
const log = new Log();

if (!process.stdout.isTTY) {
    console.error('The release dashboard needs a terminal.');
    process.exit(1);
}

// Scroll whatever is on the terminal into the scrollback, so the frame draws over blank rows.
process.stdout.write('\n'.repeat(process.stdout.rows));

const screen = new Screen(column(
    header,
    column(steps).set({ border: 'round', title: 'Steps', padding: 1 }),
    bar,
    column(log).set({ border: 'round', title: 'Output', grow: 1 })
), { alternate: false, capture: log });

const start = Date.now();

for (const [ index, step ] of steps.steps.entries()) {
    step.state = 'running';
    step.start = Date.now();
    console.log(xterm.cyan(`▸ ${ step.name }`));

    for (const line of step.output) {
        await sleep(400 + Math.random() * 600);
        console.log(`  ${ line }`);
    }

    step.state = 'done';
    step.time = Date.now() - step.start;
    bar.set({ value: index + 1, label: `${ index + 1 }/${ steps.steps.length } steps` });
}

header.set({ text: xterm.bold.green(` ✓ Released @acme/toolkit 2.0.0 in ${ seconds(Date.now() - start) }`) });
screen.render();     // draw the final frame now, rather than on the next tick
screen.close();      // the frame stays in the shell, with the prompt below it
```

## How it works

- **The blank rows first.** Without the alternate buffer the screen draws over the rows on display.
  Writing one newline per row first scrolls the earlier output into the scrollback, so nothing is lost.
- **`Steps` reads its data in `draw()`.** The loop only changes `state`, `start`, and `time`.
  The node draws a spinner while a step runs and calls `update(80)` to animate,
  and it stops asking for frames once every step has ended.
- **`measure()` sizes the box.** It returns one row per step, so the steps box takes its content height and the
  output log takes the rest.
- **`console.log` lands in the log.** With `capture: log`, the pipeline prints as usual and the screen shows it inside
  the output panel.
- **`render()` before `close()`.** A change asks for a frame on the next tick. Calling `render()` draws the final
  header and bar now, before `close()` moves the prompt below the frame.

Ctrl+C mid-run closes the screen the same way, so the frame up to that point stays in the shell.

## See also

- [Package Picker](/guide/package-picker) - the same building blocks on the alternate screen
- [Inline Progress Bars](/guide/progress)
- [Screen](/guide/screen#closing-and-restoring)
