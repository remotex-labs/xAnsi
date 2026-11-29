# Inline Progress Bars

A worked example in the style of Python's [Rich](https://rich.readthedocs.io/en/latest/progress.html): a set of
progress bars that stay at the bottom of the normal terminal while log lines scroll above them. Each bar shows a
spinner, its name, the bar, the percentage, the count, and the time left, and it turns into a green tick with the
elapsed time when it finishes.

```text
✓ compiled chunk 1
✓ Downloading ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 100% 120/120 0:04
⠼ Building    ━━━━━━━━━━━━━━━━━━━━━━━━━━╺━━━━━━━━━━━━━  66% 40/60 0:01
```

## Inline or full screen

A [Screen](/guide/screen) takes over the whole terminal, which suits an interface the user navigates. Progress bars
for a build or a download belong inline instead: the output before them stays visible, the log lines stay in the
scrollback, and the final frame remains in the shell when the program ends. This recipe builds that with the
[Terminal Control](/guide/control) builders alone, so it needs no `Screen` at all.

## The code

```ts
import { cursor, erase, privateMode, PrivateMode, width, xterm } from '@remotex-labs/xansi';

interface Task {
    name: string;
    total: number;
    done: number;
    start: number;
    end?: number;
}

const complete = xterm.hex('#f92672');      // rich's bar.complete
const finished = xterm.hex('#729c1f');      // rich's bar.finished
const remaining = xterm.hex('#3a3a3a');     // rich's bar.back
const spinner = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
const sync = privateMode(PrivateMode.SynchronizedOutput);

const clock = (ms: number): string => {
    const seconds = Math.max(0, Math.round(ms / 1000));

    return `${ seconds / 60 | 0 }:${ String(seconds % 60).padStart(2, '0') }`;
};

class Progress {
    private tasks: Array<Task> = [];
    private lines = 0;
    private timer?: NodeJS.Timeout;

    add(name: string, total: number): Task {
        const task = { name, total, done: 0, start: Date.now() };
        this.tasks.push(task);

        return task;
    }

    advance(task: Task, step = 1): void {
        task.done = Math.min(task.total, task.done + step);
        if (task.done === task.total) task.end ??= Date.now();
    }

    log(text: string): void {
        this.paint(text + '\n');                // prints above the bars
    }

    start(): void {
        process.stdout.write(cursor.hide());
        this.timer = setInterval(() => this.paint(), 80);
    }

    stop(): void {
        clearInterval(this.timer);
        this.paint();
        process.stdout.write(cursor.show());
    }

    private paint(above = ''): void {
        const columns = process.stdout.columns ?? 80;
        const name = Math.max(...this.tasks.map(task => width(task.name)));
        let text = sync.open + cursor.previousLine(this.lines) + erase.below() + above;

        for (const task of this.tasks) text += this.row(task, name, columns) + '\n';
        this.lines = this.tasks.length;
        process.stdout.write(text + sync.close);
    }

    private row(task: Task, name: number, columns: number): string {
        const { done, total, start, end } = task;
        const now = end ?? Date.now();
        const ratio = done / total;
        const icon = end ? xterm.green('✓') : xterm.cyan(spinner[(Date.now() / 80 | 0) % spinner.length]);
        const eta = end ? xterm.green(clock(now - start)) : xterm.cyan(done ? clock((now - start) / done * (total - done)) : '-:--');
        const head = `${ icon } ${ task.name.padEnd(name) } `;
        const tail = ` ${ xterm.magenta(`${ Math.floor(ratio * 100) }%`.padStart(4)) } ${ xterm.green(`${ done }/${ total }`) } ${ eta }`;

        const size = Math.max(10, Math.min(40, columns - width(head) - width(tail)));
        const filled = Math.round(size * ratio);
        const bar = end
            ? finished('━'.repeat(size))
            : complete('━'.repeat(filled)) + remaining((filled < size ? '╺' : '') + '━'.repeat(Math.max(0, size - filled - 1)));

        return head + bar + tail;
    }
}
```

## Using it

```ts
const progress = new Progress();
const download = progress.add('Downloading', 120);
const build = progress.add('Building', 60);

process.on('SIGINT', () => {
    progress.stop();            // leave the last frame and show the cursor again
    process.exit(130);
});

progress.start();
progress.log(`${ xterm.green('✓') } compiled chunk 1`);

const tick = setInterval(() => {
    progress.advance(download, 3);                          // a fixed step, not a running total
    if (download.done > 30) progress.advance(build, 2);     // start building once the download is underway

    if (download.end && build.end) {
        clearInterval(tick);
        progress.stop();
    }
}, 100);
```

`advance` adds its step to what is already done, so pass the amount of new work, not a running total. Call `stop()`
once every task has ended, or the spinner keeps turning on a finished bar.

## How it works

| Piece                                  | Role                                                                                    |
|----------------------------------------|-----------------------------------------------------------------------------------------|
| `cursor.previousLine(n)`               | Moves back up to the first bar row. On the first frame `n` is `0`, which moves nowhere. |
| `erase.below()`                        | Clears the old bars, so a shorter frame leaves nothing behind.                          |
| `privateMode(SynchronizedOutput)`      | Shows each frame at once, without flicker, on terminals that support it.                |
| [`width`](/guide/text#width)           | Measures the styled head and tail, so the bar fills exactly the columns that are left.  |
| [`xterm.hex`](/guide/xterm)            | Gives the bars Rich's colors, and turns a finished bar green.                           |

`log()` clears the bars, writes its line, and draws the bars again below it, so the line lands in the scrollback while
the bars stay at the bottom. Every frame is one string and one write.

::: warning 📏 Keep each row inside the terminal
The repaint moves up one line per task. A row wider than the terminal wraps onto a second line, and the next frame then
moves up too few lines and leaves a copy behind. The bar takes only the columns left after the head and the tail for
this reason, and the same holds for any column you add.
:::

::: info 🖥️ A real terminal
The bars redraw in place only when the output is a terminal. An IDE run console or a pipe ignores the cursor
movement and prints each frame below the last one. Check `process.stdout.isTTY` and print one line per finished task
when it is `false`.
:::

## See also

- [Terminal Control](/guide/control)
- [Text](/guide/text)
- [Widgets](/guide/widgets#progress)
- [Release Dashboard](/guide/release-dashboard)
