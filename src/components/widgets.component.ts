/**
 * Type-only imports erased during TypeScript compilation.
 */

import type { Screen } from '@services/screen.service';
import type { KeyInterface } from '@services/interfaces/screen-service.interface';
import type { OptionInterface } from '@components/interfaces/widgets-component.interface';

/**
 * Imports
 */

import { xterm } from '@services/xterm.service';
import { width } from '@components/text.component';
import { Box, Node, Text } from '@components/node.component';

/**
 * Reads a navigation key as a number of rows to move.
 *
 * @param key - The key
 * @param page - The rows that one page moves
 * @returns The rows to move, `-Infinity` for Home, `Infinity` for End, or `0` when the key does not navigate
 *
 * @remarks
 * {@link List} and {@link Log} share this, so both answer the same keys:
 * the arrows, `j`, `k`, the wheel, Page Up, Page Down, Home, and End.
 * A custom scrolling widget uses it the same way, so every list in an app scrolls alike.
 * Clamping the result to the rows that exist is up to the caller.
 *
 * @example
 * ```ts
 * navigate(key, this.h - 1); // -1 for up, 9 for Page Down in a 10-row view, Infinity for End
 * ```
 *
 * @since 2.0.0
 */

export function navigate(key: KeyInterface, page: number): number {
    switch (key.name) {
        case 'up': case 'k': case 'wheelUp': return -1;
        case 'down': case 'j': case 'wheelDown': return 1;
        case 'pageUp': return -page;
        case 'pageDown': return page;
        case 'home': return -Infinity;
        case 'end': return Infinity;
    }

    return 0;
}

/**
 * The scrolling log that follows new lines until the user scrolls up.
 *
 * @remarks
 * {@link Log.write} takes raw output, newlines included, and a write without a trailing newline leaves the line
 * open for the next write.
 * The log keeps the newest `limit` lines and drops the oldest.
 * Scrolling back to the bottom turns `follow` back on.
 *
 * Pass a log as the `capture` option of a {@link Screen} to show console output inside it.
 *
 * @example
 * ```ts
 * const log = new Log().set({ limit: 500 });
 * log.write('step 1 ... ');
 * log.write('done\n'); // one line: 'step 1 ... done'
 * ```
 *
 * @see navigate
 * @since 2.0.0
 */

export class Log extends Node {
    /**
     * The most lines that the log keeps.
     *
     * @remarks
     * Each write past the limit drops the oldest lines, so memory stays flat however long the process runs.
     *
     * @example
     * ```ts
     * new Log().set({ limit: 5000 });
     * ```
     *
     * @since 2.0.0
     */

    limit = 1000;

    /**
     * The index of the first line in view.
     *
     * @example
     * ```ts
     * log.offset; // 120 - the line at the top of the view
     * ```
     *
     * @since 2.0.0
     */

    offset = 0;

    /**
     * Whether the view sticks to the newest line.
     *
     * @remarks
     * Scrolling up turns it off, and scrolling to the end turns it on again.
     *
     * @example
     * ```ts
     * log.scrollTo(0);
     * log.follow; // false
     * ```
     *
     * @since 2.0.0
     */

    follow = true;

    /**
     * The lines, oldest first.
     *
     * @example
     * ```ts
     * log.write('a\nb\n');
     * log.lines; // [ 'a', 'b' ]
     * ```
     *
     * @since 2.0.0
     */

    readonly lines: Array<string> = [];

    /**
     * Whether the log takes focus, which it does so that it can scroll.
     *
     * @example
     * ```ts
     * new Log().focusable; // true
     * ```
     *
     * @since 2.0.0
     */

    override focusable = true;

    /**
     * Whether the last line waits for more text.
     *
     * @since 2.0.0
     */

    private open = false;

    /**
     * The largest offset that still fills the view.
     *
     * @example
     * ```ts
     * log.end; // 990 - with 1000 lines in a 10-row view
     * ```
     *
     * @since 2.0.0
     */

    get end(): number {
        return Math.max(0, this.lines.length - this.h);
    }

    /**
     * Appends raw text, splitting it at newlines.
     *
     * @param text - The text to append
     *
     * @remarks
     * Text without a trailing newline stays open, and the next write continues the same line.
     * An empty string adds nothing and asks for no redraw.
     * Any number of writes inside one frame still costs one draw.
     *
     * @example
     * ```ts
     * log.write('a\nb\n');
     * log.lines; // [ 'a', 'b' ]
     * ```
     *
     * @since 2.0.0
     */

    write(text: string): void {
        if (!text) return;

        const parts = text.split('\n');
        const lines = this.lines;

        if (text.endsWith('\n')) parts.pop();
        if (this.open && parts.length) lines[lines.length - 1] += parts.shift();
        for (const part of parts) lines.push(part);

        this.open = !text.endsWith('\n');
        if (lines.length > this.limit) {
            const drop = lines.length - this.limit;
            lines.splice(0, drop);
            this.offset = Math.max(0, this.offset - drop);
        }

        this.update();
    }

    /**
     * Scrolls to an offset, clamped to the lines that exist.
     *
     * @param offset - The first line to show
     *
     * @remarks
     * Reaching the end turns `follow` on, and any other offset turns it off.
     *
     * @example
     * ```ts
     * log.scrollTo(0);        // the oldest line, follow off
     * log.scrollTo(Infinity); // the newest line, follow on
     * ```
     *
     * @since 2.0.0
     */

    scrollTo(offset: number): void {
        this.offset = Math.max(0, Math.min(offset, this.end));
        this.follow = this.offset >= this.end;
        this.update();
    }

    /**
     * Scrolls on a navigation key.
     *
     * @param key - The key
     * @returns Whether the key scrolled the log
     *
     * @remarks
     * A page is one row less than the view, so one line of context stays in sight.
     *
     * @example
     * ```ts
     * log.key({ name: 'pageUp', ctrl: false, sequence: '\x1b[5~' }); // true
     * ```
     *
     * @see navigate
     * @since 2.0.0
     */

    key(key: KeyInterface): boolean {
        const rows = navigate(key, Math.max(1, this.h - 1));
        if (rows) this.scrollTo((this.follow ? this.end : this.offset) + rows);

        return rows !== 0;
    }

    /**
     * Paints the lines in view.
     *
     * @remarks
     * Only the visible slice is painted, so a log at its limit draws as fast as an empty one.
     *
     * @example
     * ```ts
     * log.draw(); // called by the screen on each frame
     * ```
     *
     * @since 2.0.0
     */

    draw(): void {
        this.offset = this.follow ? this.end : Math.min(this.offset, this.end);

        const stop = Math.min(this.lines.length, this.offset + this.h);
        for (let index = this.offset; index < stop; index++) this.line(index - this.offset, this.lines[index]);
    }
}

/**
 * The list to pick one item from, or several when `multiple` is set.
 *
 * @typeParam T - The type of the item values
 *
 * @remarks
 * An item is a plain string or an {@link OptionInterface}, and the cursor skips a disabled item.
 * Space toggles an item in a multiple list.
 * A click moves the cursor, and Enter calls `onSubmit`, which reads {@link List.value} or {@link List.values}.
 *
 * @example
 * ```ts
 * const list = new List([ 'red', 'green', { label: 'blue', disabled: true } ]);
 * list.onSubmit = (): void => console.log(list.value); // 'red'
 * ```
 *
 * @see navigate
 * @see OptionInterface
 *
 * @since 2.0.0
 */

export class List<T = string> extends Node {
    /**
     * The index of the item under the cursor.
     *
     * @example
     * ```ts
     * list.move(1);
     * list.index; // 1
     * ```
     *
     * @since 2.0.0
     */

    index = 0;

    /**
     * The index of the first item in view.
     *
     * @remarks
     * Each draw moves it as far as it takes to keep the cursor in view.
     *
     * @example
     * ```ts
     * list.offset; // 0 - the list starts at the top
     * ```
     *
     * @since 2.0.0
     */

    offset = 0;

    /**
     * Whether space toggles items for {@link List.values}.
     *
     * @example
     * ```ts
     * const files = new List([ 'a.ts', 'b.ts' ]).set({ multiple: true });
     * ```
     *
     * @since 2.0.0
     */

    multiple = false;

    /**
     * The callback that runs on Enter.
     *
     * @example
     * ```ts
     * list.onSubmit = (picked): void => console.log(picked.value);
     * ```
     *
     * @since 2.0.0
     */

    onSubmit?: (list: this) => void;

    /**
     * The indexes toggled on in a multiple list.
     *
     * @example
     * ```ts
     * list.selected.add(1);
     * list.values; // [ 'green' ]
     * ```
     *
     * @since 2.0.0
     */

    readonly selected = new Set<number>();

    /**
     * Whether the list takes focus, which it does so that it can move its cursor.
     *
     * @example
     * ```ts
     * new List().focusable; // true
     * ```
     *
     * @since 2.0.0
     */

    override focusable = true;

    /**
     * Creates a list.
     *
     * @param items - The items, as labels or options
     *
     * @remarks
     * The list keeps the array that it gets, so pushing to `items` and calling `update` adds an item in place.
     *
     * @example
     * ```ts
     * const list = new List([ 'build', 'test' ]);
     * list.items.length; // 2
     * ```
     *
     * @since 2.0.0
     */

    constructor(public items: Array<string | OptionInterface<T>> = []) {
        super();
    }

    /**
     * The value under the cursor, which falls back to the label.
     *
     * @example
     * ```ts
     * new List([ 'a', 'b' ]).value; // 'a'
     * ```
     *
     * @since 2.0.0
     */

    get value(): T {
        return this.valueAt(this.index);
    }

    /**
     * The values toggled on, in list order.
     *
     * @example
     * ```ts
     * list.selected.add(1);
     * list.values; // [ 'green' ]
     * ```
     *
     * @since 2.0.0
     */

    get values(): Array<T> {
        return [ ...this.selected ].sort((a, b) => a - b).map(index => this.valueAt(index));
    }

    /**
     * Moves the cursor, stepping over disabled items.
     *
     * @param rows - How far to move, where a negative value moves up
     *
     * @remarks
     * The move clamps to the first and the last item.
     * When it lands on a disabled item, it keeps going the same way,
     * and when only disabled items remain that way, the cursor stays where it was.
     *
     * @example
     * ```ts
     * list.move(1);         // the next enabled item
     * list.move(-Infinity); // the first enabled item
     * ```
     *
     * @since 2.0.0
     */

    move(rows: number): void {
        const last = this.items.length - 1;
        const direction = rows < 0 ? -1 : 1;
        let index = Math.max(0, Math.min(last, this.index + rows));

        while (index >= 0 && index <= last && this.option(index).disabled) index += direction;
        if (index >= 0 && index <= last) this.index = index;
        this.update();
    }

    /**
     * Handles navigation, a click, space, and Enter.
     *
     * @param key - The key
     * @returns Whether the list used the key
     *
     * @remarks
     * Enter submits, space toggles in a multiple list, and a click moves the cursor without submitting.
     *
     * @example
     * ```ts
     * list.key({ name: 'down', ctrl: false, sequence: '\x1b[B' }); // true
     * ```
     *
     * @see navigate
     * @since 2.0.0
     */

    key(key: KeyInterface): boolean {
        if (key.name === 'mouse' && key.y !== undefined) this.move(this.offset + key.y - this.y - this.index);
        else if (key.name === 'enter') this.onSubmit?.(this);
        else if (key.name === 'space' && this.multiple) {
            if (!this.selected.delete(this.index)) this.selected.add(this.index);
        } else {
            const rows = navigate(key, Math.max(1, this.h - 1));
            if (rows) this.move(rows);

            return rows !== 0;
        }

        return true;
    }

    /**
     * Paints the items in view, scrolled to keep the cursor visible.
     *
     * @remarks
     * The cursor row gets a marker, and its label brightens while the list holds the focus.
     *
     * @example
     * ```ts
     * list.draw(); // called by the screen on each frame
     * ```
     *
     * @since 2.0.0
     */

    draw(): void {
        this.offset = Math.max(0, Math.min(this.offset, this.index, this.items.length - this.h));
        if (this.index >= this.offset + this.h) this.offset = this.index - this.h + 1;

        const stop = Math.min(this.items.length, this.offset + this.h);
        for (let index = this.offset; index < stop; index++) {
            const { label, disabled } = this.option(index);
            const active = index === this.index;
            const check = !this.multiple ? '' : this.selected.has(index) ? xterm.green('◉ ') : xterm.darkGray('○ ');
            const text = disabled ? xterm.darkGray(label) : active && this.focused ? xterm.whiteBright(label) : label;

            this.line(index - this.offset, (active ? xterm.cyan('❯ ') : '  ') + check + text);
        }
    }

    /**
     * Reads an item as an option, whichever form it came in.
     *
     * @param index - The index of the item
     * @returns The item as an option
     *
     * @remarks
     * A string item becomes a fresh option with only a label, which keeps every other method on one shape.
     *
     * @since 2.0.0
     */

    private option(index: number): OptionInterface<T> {
        const item = this.items[index];

        return typeof item === 'string' ? { label: item } : item;
    }

    /**
     * Reads the value of an item, which falls back to its label.
     *
     * @param index - The index of the item
     * @returns The value
     *
     * @remarks
     * An option without a `value` reports its label, so a list of strings reports the strings.
     *
     * @since 2.0.0
     */

    private valueAt(index: number): T {
        const option = this.option(index);

        return option.value ?? <T> option.label;
    }
}

/**
 * The one-line progress bar with an optional label after it.
 *
 * @remarks
 * The bar fills the width that the label leaves.
 * A `total` of `0` draws an empty bar rather than dividing by zero.
 *
 * @example
 * ```ts
 * const bar = new Progress().set({ total: 20 });
 * bar.set({ value: 5, label: '5/20' });
 * ```
 *
 * @since 2.0.0
 */

export class Progress extends Node {
    /**
     * The amount done.
     *
     * @example
     * ```ts
     * bar.set({ value: 40 });
     * ```
     *
     * @since 2.0.0
     */

    value = 0;

    /**
     * The amount that fills the bar.
     *
     * @example
     * ```ts
     * new Progress().set({ total: 250 });
     * ```
     *
     * @since 2.0.0
     */

    total = 100;

    /**
     * The text after the bar.
     *
     * @example
     * ```ts
     * bar.set({ label: '40%' });
     * ```
     *
     * @since 2.0.0
     */

    label = '';

    /**
     * The function that colors the filled part.
     *
     * @example
     * ```ts
     * bar.set({ style: failed ? xterm.red : xterm.green });
     * ```
     *
     * @since 2.0.0
     */

    style: (text: string) => string = xterm.green;

    /**
     * The height of the bar, which is one row.
     *
     * @example
     * ```ts
     * new Progress().height; // 1
     * ```
     *
     * @since 2.0.0
     */

    override height = 1;

    /**
     * Paints the bar.
     *
     * @remarks
     * The filled part rounds to whole cells, and a value past the total draws a full bar.
     *
     * @example
     * ```ts
     * bar.draw(); // called by the screen on each frame
     * ```
     *
     * @since 2.0.0
     */

    draw(): void {
        const tail = this.label && ' ' + this.label;
        const size = Math.max(0, this.w - width(tail));
        const done = Math.round(size * Math.max(0, Math.min(1, this.value / this.total || 0)));

        this.line(0, this.style('█'.repeat(done)) + xterm.darkGray('░'.repeat(size - done)) + tail);
    }
}

/**
 * The one-line spinner with a label.
 *
 * @remarks
 * Each draw schedules the next one an interval later, so the spinner animates while it is in the tree,
 * and stops costing anything once it leaves it.
 *
 * @example
 * ```ts
 * const spinner = new Spinner().set({ label: 'Installing' });
 * ```
 *
 * @since 2.0.0
 */

export class Spinner extends Node {
    /**
     * The text after the spinner.
     *
     * @example
     * ```ts
     * spinner.set({ label: 'Linking' });
     * ```
     *
     * @since 2.0.0
     */

    label = '';

    /**
     * The milliseconds that each frame of the animation lasts.
     *
     * @example
     * ```ts
     * new Spinner().set({ interval: 120 });
     * ```
     *
     * @since 2.0.0
     */

    interval = 80;

    /**
     * The frames, one character each.
     *
     * @example
     * ```ts
     * new Spinner().set({ frames: '◐◓◑◒' });
     * ```
     *
     * @since 2.0.0
     */

    frames = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';

    /**
     * The function that colors the frame.
     *
     * @example
     * ```ts
     * spinner.set({ style: xterm.cyan });
     * ```
     *
     * @since 2.0.0
     */

    style: (text: string) => string = xterm.canaryYellow;

    /**
     * The height of the spinner, which is one row.
     *
     * @example
     * ```ts
     * new Spinner().height; // 1
     * ```
     *
     * @since 2.0.0
     */

    override height = 1;

    /**
     * Paints the current frame and schedules the next one.
     *
     * @remarks
     * The frame comes from the clock rather than a counter, so every spinner on the screen turns in step.
     *
     * @example
     * ```ts
     * spinner.draw(); // called by the screen on each frame
     * ```
     *
     * @since 2.0.0
     */

    draw(): void {
        const frame = this.frames[(Date.now() / this.interval | 0) % this.frames.length];

        this.line(0, this.style(frame) + ' ' + this.label);
        this.update(this.interval);
    }
}

/**
 * The bordered message with a row of buttons, for use with {@link Screen.open}.
 *
 * @remarks
 * Left, Right, and Tab move between buttons.
 * Enter or space calls `onClose` with the button index, and Escape calls it with `-1`.
 * {@link dialog} wraps the whole flow in a promise.
 *
 * @example
 * ```ts
 * const box = new Dialog('Delete file?', [ 'Yes', 'No' ]);
 * box.onClose = (index): void => console.log(index); // 0 for Yes
 * ```
 *
 * @see dialog
 * @since 2.0.0
 */

export class Dialog extends Box {
    /**
     * The index of the button under the cursor.
     *
     * @example
     * ```ts
     * new Dialog('Save?', [ 'Yes', 'No' ]).index; // 0
     * ```
     *
     * @since 2.0.0
     */

    index = 0;

    /**
     * The callback that runs with the chosen button, or with `-1` on Escape.
     *
     * @example
     * ```ts
     * box.onClose = (index): void => close();
     * ```
     *
     * @since 2.0.0
     */

    onClose?: (index: number) => void;

    /**
     * Whether the dialog takes focus, which it does so that it can move between buttons.
     *
     * @example
     * ```ts
     * new Dialog('Hi').focusable; // true
     * ```
     *
     * @since 2.0.0
     */

    override focusable = true;

    /**
     * Creates a dialog.
     *
     * @param message - The message, wrapped to fit
     * @param buttons - The button labels
     *
     * @remarks
     * The dialog is 54 columns wide with a round cyan border and one cell of padding.
     * Change any of it with `set` before opening it.
     *
     * @example
     * ```ts
     * const box = new Dialog('Overwrite?', [ 'Yes', 'No' ]).set({ title: 'Confirm' });
     * ```
     *
     * @since 2.0.0
     */

    constructor(message: string, public buttons: Array<string> = [ 'OK' ]) {
        const body = new Text(message);
        const actions = new Text();

        body.wrap = true;
        actions.height = 2;
        super([ body, actions ]);

        this.border = 'round';
        this.padding = 1;
        this.width = 54;
        this.style = xterm.cyan;
    }

    /**
     * Moves between buttons and closes on Enter, space, or Escape.
     *
     * @param key - The key
     * @returns Whether the dialog used the key
     *
     * @remarks
     * Left and Right wrap around at the ends of the button row.
     *
     * @example
     * ```ts
     * box.key({ name: 'right', ctrl: false, sequence: '\x1b[C' }); // true
     * box.index;                                                    // 1
     * ```
     *
     * @since 2.0.0
     */

    key(key: KeyInterface): boolean {
        const count = this.buttons.length;

        switch (key.name) {
            case 'left': this.index = (this.index + count - 1) % count; break;
            case 'right': case 'tab': this.index = (this.index + 1) % count; break;
            case 'enter': case 'space': this.onClose?.(this.index); break;
            case 'escape': this.onClose?.(-1); break;
            default: return false;
        }

        return true;
    }

    /**
     * Centers the buttons, then draws the box.
     *
     * @remarks
     * The button row is rebuilt on every draw, so the highlighted button always matches the index.
     *
     * @example
     * ```ts
     * box.draw(); // called by the screen on each frame
     * ```
     *
     * @since 2.0.0
     */

    override draw(): void {
        const buttons = this.buttons.map(
            (label, index) => index === this.index ? xterm.inverse(` ${ label } `) : xterm.darkGray(` ${ label } `)
        ).join('  ');

        const room = this.w - 2 * (this.padding + 1) - width(buttons);
        (<Text> this.children[1]).text = '\n' + ' '.repeat(Math.max(0, room >> 1)) + buttons;
        super.draw();
    }
}

/**
 * Shows a dialog on a screen and resolves with the chosen button.
 *
 * @param screen - The screen to show it on
 * @param message - The message
 * @param buttons - The button labels
 * @param title - The title in the border
 * @returns The index of the chosen button, or `-1` on Escape
 *
 * @remarks
 * The dialog opens as an overlay, takes every key while it is open, and closes itself before the promise resolves.
 *
 * @example
 * ```ts
 * if (await dialog(screen, 'Overwrite the file?', [ 'Yes', 'No' ]) === 0) save();
 * ```
 *
 * @see Dialog
 * @since 2.0.0
 */

export function dialog(screen: Screen, message: string, buttons?: Array<string>, title?: string): Promise<number> {
    const box = new Dialog(message, buttons);
    box.title = title;

    return new Promise(resolve => {
        const close = screen.open(box);
        box.onClose = (index): void => {
            close();
            resolve(index);
        };
    });
}
