/**
 * Type-only imports erased during TypeScript compilation.
 */

import type { Node } from '@components/node.component';
import type { UnsubscribeType } from '@remotex-labs/xobservable';
import type { TogglePrivateModeInterface } from '@providers/interfaces/escape-provider.interface';
import type { ScreenEventOfType, ScreenEventType } from '@services/interfaces/screen-service.interface';
import type { KeyInterface, ScreenOptionsInterface } from '@services/interfaces/screen-service.interface';

/**
 * Imports
 */

import { Subject } from '@remotex-labs/xobservable';
import { PrivateMode } from '@constants/escape.constant';
import { escapeEnd, scan } from '@components/text.component';
import { controlSequence, privateMode } from '@providers/escape.provider';

/**
 * Names the key behind a sequence that the terminal sent.
 *
 * @param sequence - One key worth of input
 * @returns The key name, the letter of a control chord, or the sequence itself
 *
 * @remarks
 * Arrows, Home, and End arrive in several dialects - `ESC [ A`, `ESC O A`, and `ESC [ 1 ; 5 A` with a modifier -
 * so they match on the final byte.
 * A switch keeps the table out of module scope, so importing the module builds nothing.
 * A single control byte names its letter, so Ctrl+S reads as `s`.
 *
 * @since 2.0.0
 */

function keyName(sequence: string): string {
    switch (sequence) {
        case '\r': case '\n': return 'enter';
        case '\t': return 'tab';
        case ' ': return 'space';
        case '\x7f': case '\b': return 'backspace';
        case '\x1b': return 'escape';
        case '\x1b[Z': return 'shiftTab';
        case '\x1b[2~': return 'insert';
        case '\x1b[3~': return 'delete';
        case '\x1b[5~': return 'pageUp';
        case '\x1b[6~': return 'pageDown';
        case '\x1b[1~': case '\x1b[7~': return 'home';
        case '\x1b[4~': case '\x1b[8~': return 'end';
    }

    if (sequence.length > 2 && (sequence[1] === '[' || sequence[1] === 'O')) switch (sequence[sequence.length - 1]) {
        case 'A': return 'up';
        case 'B': return 'down';
        case 'C': return 'right';
        case 'D': return 'left';
        case 'H': return 'home';
        case 'F': return 'end';
    }

    const code = sequence.charCodeAt(0);

    return sequence.length === 1 && code < 27 ? String.fromCharCode(code + 96) : sequence;
}

/**
 * Turns one key worth of input into a {@link KeyInterface}.
 *
 * @param sequence - One key worth of input
 * @returns The key
 *
 * @remarks
 * An SGR mouse report, `ESC [ < button ; column ; row M`, becomes `mouse`, `mouseUp`, `mouseMove`,
 * `wheelUp`, or `wheelDown` with zero-based `x` and `y`.
 * Anything else goes through {@link keyName}, and `ctrl` is set only for a control byte that names a letter.
 *
 * @since 2.0.0
 */

function parseKey(sequence: string): KeyInterface {
    const mouse = sequence.startsWith('\x1b[<') ? /^\x1b\[<(\d+);(\d+);(\d+)([Mm])$/.exec(sequence) : null;

    if (mouse) {
        const button = +mouse[1];
        const name = button === 64 ? 'wheelUp' : button === 65 ? 'wheelDown'
            : button & 32 ? 'mouseMove' : mouse[4] === 'M' ? 'mouse' : 'mouseUp';

        return { name, ctrl: false, sequence, x: +mouse[2] - 1, y: +mouse[3] - 1 };
    }

    const name = keyName(sequence);

    return { name, ctrl: name.length === 1 && sequence.charCodeAt(0) < 27, sequence };
}

/**
 * The style of a cell with no color and no modifier.
 *
 * @remarks
 * Every cell style starts with this reset, so the default style is the reset on its own.
 *
 * @since 2.0.0
 */

const plain = '\x1b[0m';

/**
 * Draws a tree of {@link Node}s on the terminal and routes keys to them.
 *
 * @remarks
 * The screen owns one grid of cells, two flat arrays of `columns * rows` for the characters and their styles.
 * Each frame clears the grid, lets the tree paint into it, then compares it to the grid it wrote last.
 * Only the changed cells go out, inside one synchronized update, with a cursor move only where a run of changes
 * breaks and a style sequence only where the style changes.
 *
 * Painting parses the color sequences of the text into cell styles,
 * so any string from {@link xterm} works anywhere, and a box drawn on top of another simply covers it.
 *
 * Changes batch: {@link Screen.invalidate} schedules at most one draw per frame however often a node calls it.
 *
 * Everything that happens goes out on {@link Screen.events$} as a {@link ScreenEventType},
 * and {@link Screen.on} listens for one type of event.
 *
 * Every terminal mode that the screen turns on registers its own undo, and {@link Screen.close} runs them in reverse.
 * Close runs on exit, on SIGTERM and SIGHUP, and on Ctrl+C, so the terminal comes back as it was.
 *
 * @example
 * ```ts
 * const log = new Log();
 * const list = new List([ 'build', 'test', 'deploy' ]);
 * const screen = new Screen(row(list.set({ width: 20 }), log).set({ border: 'round' }));
 *
 * list.onSubmit = (): void => log.write(`ran ${ list.value }\n`);
 * screen.on('key', ({ key, used }) => {
 *     if (!used && key.name === 'q') screen.close();
 * });
 * ```
 *
 * @see Node
 * @see ScreenEventType
 * @see ScreenOptionsInterface
 *
 * @since 2.0.0
 */

export class Screen {
    /**
     * The stream of everything that happens on the screen.
     *
     * @remarks
     * It completes after the `exit` event.
     * Use {@link Screen.on} for one type of event, or `pipe` with the `xobservable` operators for anything else.
     *
     * @example
     * ```ts
     * screen.events$.subscribe(event => debug.write(`${ event.type }\n`));
     * ```
     *
     * @see ScreenEventType
     * @since 2.0.0
     */

    readonly events$ = new Subject<ScreenEventType>();

    /**
     * The width of the grid in cells.
     *
     * @remarks
     * It is `0` until the first frame, which reads the size of the output.
     *
     * @example
     * ```ts
     * screen.columns; // 120
     * ```
     *
     * @since 2.0.0
     */

    columns = 0;

    /**
     * The height of the grid in cells.
     *
     * @remarks
     * It is `0` until the first frame, which reads the size of the output.
     *
     * @example
     * ```ts
     * screen.rows; // 40
     * ```
     *
     * @since 2.0.0
     */

    rows = 0;

    /**
     * The characters that this frame painted, one per cell.
     *
     * @remarks
     * A wide character fills its own cell, and the cell after it holds an empty string.
     *
     * @since 2.0.0
     */

    private chars: Array<string> = [];

    /**
     * The style of each cell, as one complete SGR sequence.
     *
     * @since 2.0.0
     */

    private styles: Array<string> = [];

    /**
     * The characters on the terminal now, which the next flush diffs against.
     *
     * @since 2.0.0
     */

    private shown: Array<string> = [];

    /**
     * The styles on the terminal now, which the next flush diffs against.
     *
     * @since 2.0.0
     */

    private shownStyles: Array<string> = [];

    /**
     * The painter style, as the modifier bits, the foreground, and the background.
     *
     * @since 2.0.0
     */

    private attrs = 0;

    /**
     * The foreground parameters of the painter style, empty for the default.
     *
     * @since 2.0.0
     */

    private fg = '';

    /**
     * The background parameters of the painter style, empty for the default.
     *
     * @since 2.0.0
     */

    private bg = '';

    /**
     * The painter style as the sequence that the flush writes.
     *
     * @since 2.0.0
     */

    private pen = plain;

    /**
     * The node that holds the focus.
     *
     * @since 2.0.0
     */

    private active?: Node;

    /**
     * The overlays opened with {@link Screen.open}, topmost last.
     *
     * @since 2.0.0
     */

    private readonly layers: Array<Node> = [];

    /**
     * The focusable nodes drawn in the last frame, in paint order.
     *
     * @since 2.0.0
     */

    private readonly hits: Array<Node> = [];

    /**
     * The steps that put the terminal back, in the order that they were taken.
     *
     * @since 2.0.0
     */

    private readonly undo: Array<() => void> = [];

    /**
     * The console output held back until the screen closes.
     *
     * @since 2.0.0
     */

    private held = '';

    /**
     * Whether the screen has closed.
     *
     * @since 2.0.0
     */

    private closed = false;

    /**
     * The timer of the pending draw.
     *
     * @since 2.0.0
     */

    private timer?: ReturnType<typeof setTimeout>;

    /**
     * The time when the pending draw runs, or `Infinity` when none is pending.
     *
     * @since 2.0.0
     */

    private due = Infinity;

    /**
     * The handler that Ctrl+C runs, which stays unset when `exitOnCtrlC` is `false`.
     *
     * @since 2.0.0
     */

    private onCtrlC?: (signal: NodeJS.Signals) => void;

    /**
     * The synchronized output pair that wraps each flush, so the terminal shows a frame all at once.
     *
     * @since 2.0.0
     */

    private readonly sync = privateMode(PrivateMode.SynchronizedOutput);

    /**
     * The milliseconds that one frame lasts.
     *
     * @since 2.0.0
     */

    private readonly frame: number;

    /**
     * The stream that the screen draws to.
     *
     * @since 2.0.0
     */

    private readonly output: NodeJS.WriteStream;

    /**
     * The original write of the output, bound before capture replaces it.
     *
     * @since 2.0.0
     */

    private readonly write: (data: string) => boolean;

    /**
     * Takes over the terminal and draws the tree.
     *
     * @param root - The node that fills the screen
     * @param options - The settings, see {@link ScreenOptionsInterface}
     *
     * @remarks
     * The constructor switches to the alternate screen, hides the cursor, puts a TTY input into raw mode,
     * and starts capturing console output.
     * The first frame draws on the next turn of the event loop, so listeners added right after the constructor
     * see every event.
     *
     * @example
     * ```ts
     * const screen = new Screen(column(header, body.set({ grow: 1 })), { mouse: true });
     * ```
     *
     * @since 2.0.0
     */

    constructor(public root: Node, options: ScreenOptionsInterface = {}) {
        const input = options.input ?? process.stdin;
        const capture = options.capture ?? true;

        this.output = options.output ?? process.stdout;
        this.frame = Math.max(1, Math.round(1000 / (options.fps ?? 60)));
        this.write = this.output.write.bind(this.output);

        const cursor = privateMode(PrivateMode.CursorVisible);

        if (options.alternate ?? true) this.mode(privateMode(PrivateMode.AlternateScreenSaveCursor));
        else this.undo.push(() => this.write(controlSequence('H', this.rows, 1) + '\n'));
        if (options.mouse) this.mode(privateMode(PrivateMode.MouseNormal, PrivateMode.MouseSgr));

        this.mode({ open: cursor.close, close: plain + cursor.open });

        if (capture) for (const stream of [ process.stdout, process.stderr ]) {
            const original = stream.write;
            stream.write = <typeof original> ((chunk: unknown, encoding?: unknown, done?: unknown): boolean => {
                const text = String(chunk);

                if (capture === true) this.held += text;
                else capture.write(text);
                this.events$.next({ type: 'output', text });
                (<(() => void) | undefined> (typeof encoding === 'function' ? encoding : done))?.();

                return true;
            });

            this.undo.push(() => stream.write = original);
        }

        if (input.isTTY) {
            input.setRawMode(true);
            input.resume();
            this.undo.push(() => {
                input.setRawMode(false);
                input.pause();
            });
        }

        this.listen(input, 'data', this.read);
        this.listen(this.output, 'resize', () => this.invalidate(0));
        this.listen(process, 'exit', this.close);
        this.listen(process, 'SIGTERM', this.raise);
        this.listen(process, 'SIGHUP', this.raise);
        if (options.exitOnCtrlC ?? true) {
            this.onCtrlC = this.raise;
            this.listen(process, 'SIGINT', this.raise);
        }

        this.invalidate(0);
    }

    /**
     * The node that receives keys, which defaults to the first focusable node drawn.
     *
     * @remarks
     * Change it with {@link Screen.focus}, which also reports the change as an event.
     *
     * @example
     * ```ts
     * screen.focused === list; // true - the first focusable node in the tree
     * ```
     *
     * @since 2.0.0
     */

    get focused(): Node | undefined {
        return this.active;
    }

    /**
     * Moves the focus and reports it as a `focus` event.
     *
     * @param node - The node to focus, or `undefined` to clear the focus
     *
     * @remarks
     * Focusing the node that already holds the focus does nothing and reports nothing.
     *
     * @example
     * ```ts
     * screen.focus(log); // keys now scroll the log
     * ```
     *
     * @since 2.0.0
     */

    focus(node?: Node): void {
        if (node === this.active) return;

        const previous = this.active;
        this.active = node;
        this.events$.next({ type: 'focus', node, previous });
        this.invalidate();
    }

    /**
     * Listens for one type of event.
     *
     * @typeParam K - The event type
     * @param type - The event type to listen for
     * @param listener - Called with each event of that type
     * @returns A function that stops listening, which also works with `using`
     *
     * @remarks
     * It subscribes to {@link Screen.events$} and passes on the events of one type, narrowed to their own fields.
     * Never write a `render` event into a widget, since the change draws another frame and reports another event.
     *
     * @example
     * ```ts
     * screen.on('key', ({ key, used }) => {
     *     if (!used && key.name === 'q') screen.close();
     * });
     *
     * const stop = screen.on('render', ({ ms, cells }) => console.log(ms, cells));
     * stop();
     * ```
     *
     * @see ScreenEventType
     * @see ScreenEventOfType
     *
     * @since 2.0.0
     */

    on<K extends ScreenEventType['type']>(type: K, listener: (event: ScreenEventOfType<K>) => void): UnsubscribeType {
        return this.events$.subscribe(event => {
            if (event.type === type) listener(<ScreenEventOfType<K>> event);
        });
    }

    /**
     * Schedules a draw.
     *
     * @param delay - Milliseconds to wait, which defaults to one frame
     *
     * @remarks
     * A draw already due sooner absorbs the call, so a burst of changes costs one draw.
     * A closed screen ignores it.
     *
     * @example
     * ```ts
     * screen.invalidate();     // the next frame
     * screen.invalidate(1000); // one second from now
     * ```
     *
     * @since 2.0.0
     */

    invalidate(delay = this.frame): void {
        const due = Date.now() + delay;
        if (this.closed || due >= this.due) return;

        clearTimeout(this.timer);
        this.due = due;
        this.timer = setTimeout(this.render, delay);
    }

    /**
     * Shows a node centered above the tree, with the keys going to it, until the returned function runs.
     *
     * @param node - The overlay, sized by its `width` and `height` or its measured height
     * @returns A function that removes the overlay
     *
     * @remarks
     * Without a `width`, the overlay takes 60 columns, or 4 less than the screen when that is narrower.
     * The cells under it are cleared first, so the tree below never shows through.
     * Opening and closing both go out as `overlay` events.
     *
     * @example
     * ```ts
     * const hide = screen.open(new Text('Saving…').set({ width: 20, height: 1 }));
     * hide();
     * ```
     *
     * @see dialog
     * @since 2.0.0
     */

    open(node: Node): () => void {
        this.layers.push(node);
        this.events$.next({ type: 'overlay', node, open: true });
        this.invalidate();

        return (): void => {
            const index = this.layers.indexOf(node);
            if (index < 0) return;

            this.layers.splice(index, 1);
            this.events$.next({ type: 'overlay', node, open: false });
            this.invalidate();
        };
    }

    /**
     * Sets the rectangle of a node and lets it paint.
     *
     * @param node - The node to place
     * @param x - The left edge
     * @param y - The top edge
     * @param w - The width
     * @param h - The height
     *
     * @remarks
     * Containers call this for each child.
     * It also records a focusable node for the Tab order and for mouse hits.
     * A node with no width or no height is placed but never drawn.
     *
     * @example
     * ```ts
     * this.host!.place(child, this.x + 1, this.y + 1, this.w - 2, this.h - 2); // the child fills the inside
     * ```
     *
     * @since 2.0.0
     */

    place(node: Node, x: number, y: number, w: number, h: number): void {
        node.host = this;
        node.x = x;
        node.y = y;
        node.w = Math.max(0, w);
        node.h = Math.max(0, h);

        if (node.focusable) this.hits.push(node);
        if (node.w > 0 && node.h > 0) node.draw();
    }

    /**
     * Paints text into the grid from one cell rightwards.
     *
     * @param x - The column to start at
     * @param y - The row
     * @param text - The text, which may hold escape sequences
     * @param right - The column to stop before
     * @param keep - Whether to carry on in the style that the previous call left
     * @returns The column just past the last painted cell
     *
     * @remarks
     * A color sequence changes the painter style and takes no cell, and any other escape sequence is dropped.
     * A combining mark joins the cell before it.
     * A cell painted over half of a wide character blanks the other half, so the grid never holds a broken pair.
     *
     * Without `keep`, painting stops at `right`.
     * With it, the rest of the text is still read for its sequences, so a style closed past the edge is closed
     * on the next line too.
     *
     * Widgets paint through the clipped line method of a node rather than calling this directly.
     *
     * @example
     * ```ts
     * screen.text(0, 0, xterm.red('error') + ' at line 4'); // 15 - the column after the text
     * ```
     *
     * @since 2.0.0
     */

    text(x: number, y: number, text: string, right = this.columns, keep = false): number {
        if (!keep) {
            this.attrs = 0;
            this.fg = this.bg = '';
            this.pen = plain;
        }

        if (y < 0 || y >= this.rows) return x;

        const { chars, styles, columns } = this;
        const base = y * columns;
        const edge = Math.min(right, columns);
        let column = x;

        scan(text, (cell, size) => {
            if (size < 0) {
                if (cell[1] === '[' && cell.endsWith('m')) this.style(cell);
            } else if (size === 0) {
                if (column > x && column > 0 && column <= edge) chars[base + column - 1] += cell;
            } else if (column + size > edge) {
                if (!keep) return false;
                column = edge;
            } else {
                if (column >= 0) {
                    const at = base + column;
                    if (chars[at] === '' && column > 0) chars[at - 1] = ' ';

                    chars[at] = cell;
                    styles[at] = this.pen;
                    if (size === 2) {
                        chars[at + 1] = '';
                        styles[at + 1] = this.pen;
                    }

                    if (column + size < columns && chars[at + size] === '') chars[at + size] = ' ';
                }

                column += size;
            }
        });

        return column;
    }

    /**
     * Clears the grid, draws the tree and the overlays, and writes what changed.
     *
     * @remarks
     * A new terminal size allocates new grids, and leaves the shown grids empty,
     * so the next flush writes every cell.
     * The size change itself goes out as a `resize` event.
     *
     * Call it directly to draw right away rather than on the next frame.
     *
     * @example
     * ```ts
     * screen.render(); // writes only the cells that changed since the last frame
     * ```
     *
     * @since 2.0.0
     */

    readonly render = (): void => {
        clearTimeout(this.timer);
        this.timer = undefined;
        this.due = Infinity;
        if (this.closed) return;

        const start = performance.now();
        const columns = this.output.columns || 80;
        const rows = this.output.rows || 24;

        if (columns !== this.columns || rows !== this.rows) {
            if (this.columns) this.events$.next({ type: 'resize', columns, rows });
            this.columns = columns;
            this.rows = rows;
            this.chars = new Array(columns * rows);
            this.styles = new Array(columns * rows);
            this.shown = new Array(columns * rows);
            this.shownStyles = new Array(columns * rows);
        }

        this.chars.fill(' ');
        this.styles.fill(plain);
        this.hits.length = 0;
        this.place(this.root, 0, 0, columns, rows);

        for (const layer of this.layers) {
            const w = Math.max(0, Math.min(layer.width ?? Math.min(60, columns - 4), columns));
            const h = Math.min(layer.height ?? layer.measure?.(w) ?? rows, rows);
            const x = (columns - w) >> 1;
            const y = (rows - h) >> 1;

            for (let row = y; row < y + h; row++) this.text(x, row, ' '.repeat(w));
            this.place(layer, x, y, w, h);
        }

        if (!this.active && this.hits.length) this.focus(this.hits[0]);
        this.flush(start);
    };

    /**
     * Closes the screen and puts the terminal back.
     *
     * @remarks
     * It runs every undo step in reverse, then prints the console output that the screen held back.
     * The `exit` event goes out last, after the terminal is back, so a listener can print to the shell.
     * A second call does nothing.
     *
     * @example
     * ```ts
     * screen.on('exit', () => console.log('3 passed'));
     * screen.close(); // the alternate screen is gone and '3 passed' stays in the shell
     * ```
     *
     * @since 2.0.0
     */

    readonly close = (): void => {
        if (this.closed) return;

        this.closed = true;
        clearTimeout(this.timer);
        for (let index = this.undo.length - 1; index >= 0; index--) this.undo[index]();

        if (this.held) this.write(this.held);
        this.undo.length = 0;
        this.held = '';
        this.events$.next({ type: 'exit' });
        this.events$.complete();
    };

    /**
     * Closes the screen when a `using` block ends.
     *
     * @remarks
     * It calls {@link Screen.close}, so leaving the block restores the terminal even when the block throws.
     *
     * @example
     * ```ts
     * using screen = new Screen(root);
     * ```
     *
     * @since 2.0.0
     */

    [Symbol.dispose](): void {
        this.close();
    }

    /**
     * Closes the screen, then raises the signal again so the process ends the way that it would have.
     *
     * @param signal - The signal that ended the run
     *
     * @remarks
     * Closing removes the screen's own signal listeners first,
     * so the second signal reaches the default handler and the process exits with the usual code.
     *
     * @since 2.0.0
     */

    private readonly raise = (signal: NodeJS.Signals): void => {
        this.close();
        process.kill(process.pid, signal);
    };

    /**
     * Splits an input chunk into keys and dispatches each one.
     *
     * @param chunk - The input that the stream delivered
     *
     * @remarks
     * A chunk can hold many keys, from fast typing or a paste,
     * so the split follows escape sequences and surrogate pairs rather than taking the chunk as one key.
     *
     * An answer to a terminal query is not a key, so an OSC reply, a cursor or size report ending in `R` or `t`,
     * and a device attributes report `CSI ? ... c` are skipped.
     * A query can then run while the screen reads the same input.
     *
     * @since 2.0.0
     */

    private readonly read = (chunk: Buffer | string): void => {
        const data = String(chunk);

        for (let at = 0; at < data.length;) {
            const code = data.charCodeAt(at);
            let end = at + 1;

            if (code === 0x1b && at + 1 < data.length) end = data[at + 1] === 'O' ? at + 3 : escapeEnd(data, at);
            else if (code >= 0xd800 && code < 0xdc00) end = at + 2;

            const sequence = data.slice(at, end);
            const last = sequence[end - at - 1];
            const report = sequence[1] === ']' ||
                (sequence[1] === '[' && (last === 'R' || last === 't' || (last === 'c' && sequence[2] === '?')));

            if (!report) this.dispatch(parseKey(sequence));
            at = end;
        }
    };

    /**
     * Sends a key to the node that should get it.
     *
     * @param key - The key
     *
     * @remarks
     * An open overlay takes every key.
     * Otherwise a mouse event goes to the focusable node under it, and a click also focuses it.
     * Any other key goes to the focused node.
     * Tab and Shift+Tab move the focus when the node leaves them unused.
     * Every key then goes out as a `key` event, whose `used` field says whether anything handled it.
     *
     * @since 2.0.0
     */

    private dispatch(key: KeyInterface): void {
        if (key.ctrl && key.name === 'c' && this.onCtrlC) return this.onCtrlC('SIGINT');

        const hits = this.hits;
        let target: Node | undefined = this.layers[this.layers.length - 1];

        if (!target && key.y !== undefined) {
            target = hits.findLast(node =>
                key.x! >= node.x && key.x! < node.x + node.w && key.y! >= node.y && key.y! < node.y + node.h
            );

            if (target && key.name === 'mouse') this.focus(target);
        } else target ??= this.active;

        let used = target?.key?.(key) === true;
        if (!used && !this.layers.length && hits.length && (key.name === 'tab' || key.name === 'shiftTab')) {
            const index = hits.indexOf(this.active!) + (key.name === 'tab' ? 1 : -1);
            this.focus(hits[(index + hits.length) % hits.length]);
            used = true;
        }

        if (used) this.invalidate();
        this.events$.next({ type: 'key', key, target, used });
    }

    /**
     * Updates the painter style from one SGR sequence.
     *
     * @param sequence - A complete `ESC [ ... m` sequence
     *
     * @remarks
     * The state is the modifier bits plus the foreground and background parameters,
     * and the pen is rebuilt from it as one sequence that starts with a reset.
     * A cell style then stands on its own, and the flush can write any cell without knowing what came before it.
     *
     * @since 2.0.0
     */

    private style(sequence: string): void {
        const codes = sequence.slice(2, -1).split(';');

        for (let index = 0; index < codes.length; index++) {
            const code = +codes[index];

            if (code === 0) {
                this.attrs = 0;
                this.fg = this.bg = '';
            } else if (code < 10) this.attrs |= 1 << code;
            else if (code === 22) this.attrs &= ~6;
            else if (code > 22 && code < 30) this.attrs &= ~(1 << (code - 20));
            else if (code === 38 || code === 48) {
                const end = index + (codes[index + 1] === '5' ? 3 : 5);
                const color = codes.slice(index, end).join(';');

                if (code === 38) this.fg = color;
                else this.bg = color;
                index = end - 1;
            } else if (code === 39) this.fg = '';
            else if (code === 49) this.bg = '';
            else if ((code >= 30 && code < 38) || (code >= 90 && code < 98)) this.fg = codes[index];
            else if ((code >= 40 && code < 48) || (code >= 100 && code < 108)) this.bg = codes[index];
        }

        let pen = '\x1b[0';
        for (let bit = 1; bit < 10; bit++) if (this.attrs & (1 << bit)) pen += ';' + bit;
        this.pen = pen + (this.fg && ';' + this.fg) + (this.bg && ';' + this.bg) + 'm';
    }

    /**
     * Writes every cell that differs from the terminal, in one synchronized update.
     *
     * @param start - The time when the frame began, for the `render` event
     *
     * @remarks
     * The cursor moves only where a run of changes breaks or a new row starts,
     * and a style goes out only where it differs from the one before it.
     * The tail of a wide character is never written, since the character itself covers it.
     * A frame that wrote anything ends with a `render` event.
     *
     * @since 2.0.0
     */

    private flush(start: number): void {
        const { chars, styles, shown, shownStyles, columns } = this;
        let cells = 0;
        let output = '';
        let pen = '';
        let cursor = -1;

        for (let at = 0; at < chars.length; at++) {
            const cell = chars[at];
            if (cell === shown[at] && styles[at] === shownStyles[at]) continue;

            shown[at] = cell;
            shownStyles[at] = styles[at];
            if (cell === '') continue;

            if (at !== cursor || at % columns === 0) output += `\x1b[${ (at / columns | 0) + 1 };${ at % columns + 1 }H`;
            if (styles[at] !== pen) output += pen = styles[at];

            output += cell;
            cells++;
            cursor = at + (chars[at + 1] === '' ? 2 : 1);
        }

        if (!output) return;

        output = this.sync.open + output + plain + this.sync.close;
        this.write(output);
        this.events$.next({ type: 'render', ms: performance.now() - start, cells, bytes: Buffer.byteLength(output) });
    }

    /**
     * Turns a terminal mode on now and registers turning it off.
     *
     * @param mode - The pair of sequences that turn the mode on and off
     *
     * @remarks
     * It takes the pair that {@link privateMode} builds.
     * The hidden cursor passes the pair reversed, since hiding is the mode's `close` sequence.
     *
     * @since 2.0.0
     */

    private mode({ open, close }: TogglePrivateModeInterface): void {
        this.write(open);
        this.undo.push(() => this.write(close));
    }

    /**
     * Adds a listener now and registers removing it.
     *
     * @param target - The emitter to listen on
     * @param event - The event name
     * @param listener - The listener
     *
     * @remarks
     * Pairing the two steps means that {@link Screen.close} detaches every listener that the constructor added,
     * which leaves no handler behind on the process.
     *
     * @since 2.0.0
     */

    private listen(target: NodeJS.EventEmitter, event: string, listener: (...args: Array<any>) => void): void { // eslint-disable-line @typescript-eslint/no-explicit-any
        target.on(event, listener);
        this.undo.push(() => target.off(event, listener));
    }
}
