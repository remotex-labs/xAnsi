/**
 * Type-only imports erased during TypeScript compilation.
 */

import type { Node } from '@components/node.component';
import type { Log } from '@components/widgets.component';

/**
 * Everything that a {@link Screen} reports on its `events$` stream, told apart by `type`.
 *
 * @remarks
 * - **key** - every key after routing, with the `target` node that got it and whether anything `used` it
 * - **focus** - the focus moved by Tab, a click, the first frame, or a call to `focus`
 * - **resize** - the terminal changed size, reported on the next frame
 * - **render** - a frame went out, with its milliseconds, its changed cells, and its UTF-8 bytes
 * - **overlay** - {@link Screen.open} showed a node, or its close function removed it
 * - **output** - console output that the screen captured
 * - **exit** - the screen closed and the terminal is back, and the stream completes right after
 *
 * Narrowing on `type` gives each event its own fields.
 * A `key` event goes out after the node handled the key,
 * so any `focus` or `output` event that the key caused comes before it.
 *
 * @example
 * ```ts
 * screen.events$.subscribe(event => {
 *     if (event.type === 'resize') layout(event.columns, event.rows);
 * });
 * ```
 *
 * @see ScreenEventOfType
 * @since 2.0.0
 */

export type ScreenEventType =
    | { type: 'key'; key: KeyInterface; target?: Node; used: boolean }
    | { type: 'focus'; node?: Node; previous?: Node }
    | { type: 'resize'; columns: number; rows: number }
    | { type: 'render'; ms: number; cells: number; bytes: number }
    | { type: 'overlay'; node: Node; open: boolean }
    | { type: 'output'; text: string }
    | { type: 'exit' };

/**
 * One event of a given type, narrowed out of {@link ScreenEventType}.
 *
 * @typeParam K - The event type
 *
 * @remarks
 * It is the type that a listener receives from {@link Screen.on}, and naming it keeps a handler outside the call
 * fully typed.
 *
 * @example
 * ```ts
 * const show = (event: ScreenEventOfType<'key'>): string => event.key.name;
 * screen.on('key', event => log.write(show(event) + '\n'));
 * ```
 *
 * @since 2.0.0
 */

export type ScreenEventOfType<K extends ScreenEventType['type']> = Extract<ScreenEventType, { type: K }>;

/**
 * One key press, paste character, mouse button, or wheel step read from the input stream.
 *
 * @remarks
 * `name` is a readable name for named keys (`up`, `enter`, `pageDown`, `wheelUp`, `mouse`)
 * and the typed character for everything else.
 * A control chord sets `ctrl` and names the letter, so Ctrl+S arrives as `{ name: 's', ctrl: true }`.
 * Mouse events carry `x` and `y` as zero-based cells.
 *
 * @example
 * ```ts
 * screen.on('key', ({ key }) => {
 *     if (key.ctrl && key.name === 's') save();
 * });
 * ```
 *
 * @since 2.0.0
 */

export interface KeyInterface {
    /**
     * The key name, or the character typed.
     *
     * @remarks
     * The named keys are `up`, `down`, `left`, `right`, `home`, `end`, `pageUp`, `pageDown`, `insert`, `delete`,
     * `enter`, `tab`, `shiftTab`, `space`, `backspace`, and `escape`.
     * The mouse reports `mouse`, `mouseUp`, `mouseMove`, `wheelUp`, and `wheelDown`.
     *
     * @example
     * ```ts
     * key.name; // 'pageDown'
     * ```
     *
     * @since 2.0.0
     */

    name: string;

    /**
     * Whether the key arrived with Ctrl held.
     *
     * @example
     * ```ts
     * key.ctrl; // true for Ctrl+S, whose name is 's'
     * ```
     *
     * @since 2.0.0
     */

    ctrl: boolean;

    /**
     * The raw bytes that the terminal sent.
     *
     * @remarks
     * Read it for a key that the screen leaves unnamed, such as a function key.
     *
     * @example
     * ```ts
     * key.sequence; // '\x1b[6~' for Page Down
     * ```
     *
     * @since 2.0.0
     */

    sequence: string;

    /**
     * The zero-based column of a mouse event.
     *
     * @example
     * ```ts
     * key.x; // 0 - a click in the leftmost column
     * ```
     *
     * @since 2.0.0
     */

    x?: number;

    /**
     * The zero-based row of a mouse event.
     *
     * @example
     * ```ts
     * key.y; // 0 - a click in the top row
     * ```
     *
     * @since 2.0.0
     */

    y?: number;
}

/**
 * The settings that a {@link Screen} starts with.
 *
 * @remarks
 * Every field is optional, and the defaults suit a full-screen app on the process streams.
 *
 * @example
 * ```ts
 * const screen = new Screen(root, { mouse: true, capture: log, fps: 30 });
 * ```
 *
 * @since 2.0.0
 */

export interface ScreenOptionsInterface {
    /**
     * The most frames per second that the screen draws.
     *
     * @remarks
     * Any number of changes inside one frame collapse into a single draw.
     *
     * @example
     * ```ts
     * new Screen(root, { fps: 30 });
     * ```
     *
     * @defaultValue 60
     * @since 2.0.0
     */

    fps?: number;

    /**
     * Whether the screen reports mouse clicks and the wheel.
     *
     * @remarks
     * It turns on the SGR mouse report, which has no column limit.
     *
     * @example
     * ```ts
     * new Screen(root, { mouse: true });
     * ```
     *
     * @defaultValue false
     * @since 2.0.0
     */

    mouse?: boolean;

    /**
     * Whether the screen draws on the alternate buffer, which leaves the shell history untouched.
     *
     * @remarks
     * With `false`, the screen draws over the visible terminal and moves the cursor below it on close.
     *
     * @example
     * ```ts
     * new Screen(root, { alternate: false });
     * ```
     *
     * @defaultValue true
     * @since 2.0.0
     */

    alternate?: boolean;

    /**
     * Where the screen sends console output while it runs.
     *
     * @remarks
     * With `true`, writes to stdout and stderr are held back and printed once the screen closes.
     * With a {@link Log}, they show up live inside it.
     * With `false`, they go straight to the terminal and tear through the frame.
     * Either form of capture also reports each write as an `output` event.
     *
     * @example
     * ```ts
     * new Screen(root, { capture: log }); // console.log lands in the log
     * ```
     *
     * @defaultValue true
     * @since 2.0.0
     */

    capture?: boolean | Log;

    /**
     * Whether Ctrl+C closes the screen and ends the process.
     *
     * @remarks
     * The screen closes first and then raises SIGINT again, so the process ends with the usual exit code.
     * With `false`, Ctrl+C arrives as an ordinary key named `c` with `ctrl` set.
     *
     * @example
     * ```ts
     * new Screen(root, { exitOnCtrlC: false });
     * ```
     *
     * @defaultValue true
     * @since 2.0.0
     */

    exitOnCtrlC?: boolean;

    /**
     * The stream that the screen reads keys from.
     *
     * @remarks
     * A stream that is a TTY switches to raw mode for as long as the screen is open.
     *
     * @example
     * ```ts
     * new Screen(root, { input: process.stdin });
     * ```
     *
     * @defaultValue process.stdin
     * @since 2.0.0
     */

    input?: NodeJS.ReadStream;

    /**
     * The stream that the screen draws to.
     *
     * @remarks
     * Its `columns` and `rows` set the size of the grid, which falls back to 80 by 24.
     *
     * @example
     * ```ts
     * new Screen(root, { output: process.stderr });
     * ```
     *
     * @defaultValue process.stdout
     * @since 2.0.0
     */

    output?: NodeJS.WriteStream;
}
