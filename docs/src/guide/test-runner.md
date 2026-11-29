# Live Test Runner

A worked example in the shape of a test runner such as [xJet](https://remotex-labs.github.io/xJet/): hundreds of
tests change state while they run, the list is far taller than the terminal, the layout adapts to the terminal
size, and the final result prints in the familiar `PASS` / `FAIL` form.

```text
 xJet  running · 3 failed · 412 passed · 4 running · 371 pending in 2.4s · 100×30 normal
╭ Tests ───────────────────────────────────────────────────────────────────────────────────────────╮
│  src/module-12.spec.ts                                                                          ││
│    ✓ should handle case 1                                                                   21ms┃│
│    ✗ should handle case 2                                                                   17ms┃│
│❯   ⠹ should handle case 3                                                                   12ms││
│    ○ should handle case 4                                                                       ││
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## The model

Each test is a plain object, and the list is one flat array of rows: a header row per file, then a row per test.

```ts
type StateType = 'pending' | 'running' | 'passed' | 'failed' | 'skipped';

interface TestInterface {
    row: number;            // the index in the flat row list
    file: string;
    name: string;
    state: StateType;
    ms?: number;
    start?: number;
    error?: string;
}

interface RowInterface {
    file: string;
    test?: TestInterface;   // no test means a file header row
}
```

## A list that only draws what is visible

The widget keeps counts as states change, so nothing is ever recounted, and `draw()` touches only the rows in view.
With 10,000 tests and 20 visible rows, a frame paints 20 rows.

```ts
import type { KeyInterface } from '@remotex-labs/xansi';
import { Node, navigate, xterm } from '@remotex-labs/xansi';

class Results extends Node {
    override focusable = true;
    readonly counts: Record<StateType, number> = { pending: 0, running: 0, passed: 0, failed: 0, skipped: 0 };
    readonly rows: Array<RowInterface> = [];

    offset = 0;            // the first row in view
    cursor = 0;            // the selected row
    follow = true;         // follow the running tests until the user scrolls
    private frontier = 0;  // the furthest row that has started

    add(file: string, names: Array<string>): Array<TestInterface> {
        this.rows.push({ file });
        this.counts.pending += names.length;

        return names.map(name => {
            const test: TestInterface = { row: this.rows.length, file, name, state: 'pending' };
            this.rows.push({ file, test });

            return test;
        });
    }

    // The only way state changes: constant time, then one batched redraw
    change(test: TestInterface, state: StateType, error?: string): void {
        this.counts[test.state]--;
        this.counts[state]++;
        test.state = state;

        if (state === 'running') {
            test.start = Date.now();
            this.frontier = Math.max(this.frontier, test.row);
        } else if (test.start) test.ms = Date.now() - test.start;

        if (error) test.error = error;
        this.update();
    }

    key(key: KeyInterface): boolean {
        const rows = navigate(key, Math.max(1, this.h - 1));
        if (!rows) return false;

        this.cursor = Math.max(0, Math.min(this.rows.length - 1, this.cursor + rows));
        this.follow = rows === Infinity;   // End resumes following

        return true;
    }

    draw(): void {
        const inner = this.w - 1;          // the last column holds the scrollbar

        // Follow the newest activity, then keep the cursor in view at the current height
        if (this.follow) this.cursor = this.frontier;
        if (this.cursor < this.offset) this.offset = this.cursor;
        if (this.cursor >= this.offset + this.h) this.offset = this.cursor - this.h + 1;
        this.offset = Math.max(0, Math.min(this.offset, this.rows.length - this.h));

        const frame = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'[(Date.now() / 80 | 0) % 10];
        for (let line = 0; line < this.h; line++) {
            const index = this.offset + line;
            const row = this.rows[index];
            if (!row) break;

            const mark = index === this.cursor && this.focused ? xterm.cyan('❯') : ' ';
            const test = row.test;
            if (!test) {
                this.line(line, `${ mark } ${ xterm.bold(row.file) }`);
                continue;
            }

            const icon = {
                pending: xterm.darkGray('○'), running: xterm.yellow(frame), passed: xterm.green('✓'),
                failed: xterm.red('✗'), skipped: xterm.yellow('↓')
            }[test.state];
            const time = test.state === 'running' ? Date.now() - test.start! : test.ms;

            this.line(line, `${ mark }   ${ icon } ${ test.name }`);
            if (time !== undefined) this.line(line, xterm.darkGray(`${ time }ms`.padStart(8)), inner - 8);
        }

        // A scrollbar, only when the list is taller than the view
        if (this.rows.length > this.h) {
            const size = Math.max(1, Math.round(this.h * this.h / this.rows.length));
            const top = Math.round(this.offset / (this.rows.length - this.h) * (this.h - size));
            for (let line = 0; line < this.h; line++)
                this.line(line, line >= top && line < top + size ? xterm.gray('┃') : xterm.darkGray('│'), inner);
        }

        // Keep the spinners and timers moving only while tests run
        if (this.counts.running) this.update(80);
    }
}
```

Scrolling is one number. Any navigation key turns `follow` off so the list stops jumping while you read, and End
turns it back on.

## The screen

```ts
import { Progress, Screen, column, row } from '@remotex-labs/xansi';

const results = new Results();
const bar = new Progress();
const details = column(new Live(() => failureOf(results))).set({ border: 'round', title: 'Details' });
const body = row(column(results).set({ border: 'round', title: 'Tests' }), details).set({ grow: 1 });

// A pipe or CI log gets plain output, never escape sequences
const screen = process.stdout.isTTY
    ? new Screen(column(new Live(header).set({ height: 1 }), body, bar), { mouse: true })
    : undefined;

function report(test: TestInterface, state: StateType, error?: string): void {
    results.change(test, state, error);
    bar.set({ value: doneCount(), total: totalCount() });
}
```

`Live` is the small text node from [Layout](/guide/layout#writing-a-widget). The header and the details pane read the
counts and the selected test when they draw, so a state change never has to update them.

## Adapting to the terminal size

The list needs no resize code, since it works out its view from `this.h` on every frame. The layout is a choice, made
once at startup and again on every `resize` event:

```ts
function fit(columns: number, rows: number): void {
    if (columns >= 120) {
        body.set({ direction: 'row' });                       // wide: details on the right
        details.set({ width: 50, height: undefined });
    } else {
        body.set({ direction: 'column' });                    // normal: details below
        details.set({ width: undefined, height: rows < 22 ? 0 : 8 }); // compact: hidden
    }
}

fit(process.stdout.columns || 80, process.stdout.rows || 24);
screen?.on('resize', ({ columns, rows }) => fit(columns, rows));
```

## Printing the result

The screen closes itself when the run ends, and the `exit` listener prints the report once the terminal is back,
so the report is what stays in the shell history. Ctrl+C or `q` before the end prints one clear line instead of a
half report.

```ts
screen?.on('key', ({ key, used }) => {
    if (!used && key.name === 'q') screen.close();
});

screen?.on('exit', () => {
    if (!finished) {
        console.log(xterm.yellow('Test run interrupted'));
        return process.exit(130);
    }

    process.stdout.write(completed.map(suiteResult).join('') + '\n' + summary(completed));
    process.exit(results.counts.failed ? 1 : 0);
});

// when the last suite is done
finished = true;
screen?.close();
```

`suiteResult` prints the `PASS` and `FAIL` lines with a block per failure, and `summary` prints the totals:

```text
 PASS  src/module-3.spec.ts
 FAIL  src/module-2.spec.ts

  ● module-2 › should handle case 3

    expect(received).toBe(expected)

    Expected: 42
    Received: 41

      at src/module-2.spec.ts:10:5

Test Suites: 12 failed, 28 passed, 40 total
Tests:       13 failed, 20 skipped, 724 passed, 757 total
Time:        4.786 s
Ran all test suites.
```

The labels are `xterm.inverse.bold.green(' PASS ')` and `xterm.inverse.bold.red(' FAIL ')`. Without a terminal, the
same `suiteResult` prints each file as it finishes, which is what a CI log wants.

## See also

- [Layout](/guide/layout)
- [Events](/guide/events)
- [Screen](/guide/screen#terminal-support)
