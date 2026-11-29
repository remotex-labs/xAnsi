/**
 * Type-only imports erased during TypeScript compilation.
 */

import type { Screen } from '@services/screen.service';
import type { KeyInterface } from '@services/interfaces/screen-service.interface';

/**
 * Imports
 */

import { width, wrap } from '@components/text.component';

/**
 * The border styles that a {@link Box} can draw, six characters each.
 *
 * @remarks
 * Each string reads top-left, top-right, bottom-left, bottom-right, horizontal, and vertical,
 * so destructuring it gives the six pieces in one step.
 *
 * @since 2.0.0
 */

const borders = {
    single: '┌┐└┘─│',
    round: '╭╮╰╯─│',
    double: '╔╗╚╝═║',
    heavy: '┏┓┗┛━┃'
} as const;

/**
 * The names of the border styles that a {@link Box} accepts.
 *
 * @remarks
 * - **single** - `┌─┐` thin lines with square corners
 * - **round** - `╭─╮` thin lines with rounded corners
 * - **double** - `╔═╗` double lines
 * - **heavy** - `┏━┓` thick lines
 *
 * @example
 * ```ts
 * const border: BorderType = 'round';
 * column(log).set({ border });
 * ```
 *
 * @since 2.0.0
 */

export type BorderType = keyof typeof borders;

/**
 * Splits the room along one axis between the children of a box.
 *
 * @param children - The nodes to size
 * @param total - The cells available along the axis
 * @param across - `true` to split the width, `false` to split the height
 * @param cross - The width that each child gets when it measures its own height
 * @returns One size per child, in order
 *
 * @remarks
 * A fixed `width` or `height` takes its cells first.
 * Along the height, a child without `grow` and with a finite measured height also counts as fixed.
 * What remains goes to the flexible children in proportion to `grow`, which defaults to `1`.
 * A child that asks for more than the room left gets what is left, and the children after it get nothing.
 *
 * @since 2.0.0
 */

function split(children: Array<Node>, total: number, across: boolean, cross: number): Array<number> {
    const sizes = new Array<number>(children.length);
    let free = total;
    let weight = 0;

    for (let index = 0; index < children.length; index++) {
        const child = children[index];
        const size = across ? child.width : child.height ?? (child.grow === undefined ? child.measure?.(cross) : undefined);

        if (size !== undefined && Number.isFinite(size)) {
            sizes[index] = Math.min(size, Math.max(0, free));
            free -= sizes[index];
        } else {
            sizes[index] = -1;
            weight += children[index].grow ?? 1;
        }
    }

    for (let index = 0; index < children.length; index++) {
        if (sizes[index] >= 0) continue;

        const grow = children[index].grow ?? 1;
        sizes[index] = weight > 0 ? Math.round(Math.max(0, free) * grow / weight) : 0;
        free -= sizes[index];
        weight -= grow;
    }

    return sizes;
}

/**
 * The base of everything that a {@link Screen} draws.
 *
 * @remarks
 * A node is a rectangle that paints itself.
 * Its parent places it by setting `x`, `y`, `w`, and `h`, then calls {@link Node.draw},
 * which paints through {@link Node.line} and never reaches a cell outside its own rectangle.
 * Nothing returns strings up the tree, so a deep layout costs no more per cell than a flat one.
 *
 * The screen draws the whole tree on every frame and writes only the cells that changed,
 * so a node reads its state in `draw` rather than pushing text into another node.
 *
 * A custom widget extends this class and implements `draw`.
 * It adds {@link Node.measure} when it has a natural height, and {@link Node.key} when it takes input.
 *
 * @example
 * ```ts
 * class Clock extends Node {
 *     height = 1;
 *
 *     draw(): void {
 *         this.line(0, new Date().toLocaleTimeString());
 *         this.update(1000);
 *     }
 * }
 * ```
 *
 * @see Box
 * @see Screen
 *
 * @since 2.0.0
 */

export abstract class Node {
    /**
     * The left edge in screen cells, which the parent sets before each draw.
     *
     * @example
     * ```ts
     * node.x; // 1 - inside a box with a border
     * ```
     *
     * @since 2.0.0
     */

    x = 0;

    /**
     * The top edge in screen cells, which the parent sets before each draw.
     *
     * @example
     * ```ts
     * node.y; // 1 - inside a box with a border
     * ```
     *
     * @since 2.0.0
     */

    y = 0;

    /**
     * The width that the parent gave this node on the last draw.
     *
     * @remarks
     * Read it inside `draw` to fit the content, since it changes whenever the terminal does.
     *
     * @example
     * ```ts
     * this.line(0, 'right', this.w - 5); // the last five columns
     * ```
     *
     * @since 2.0.0
     */

    w = 0;

    /**
     * The height that the parent gave this node on the last draw.
     *
     * @remarks
     * A scrolling widget reads it to know how many rows are in view.
     *
     * @example
     * ```ts
     * const page = Math.max(1, this.h - 1); // the rows that one page moves
     * ```
     *
     * @since 2.0.0
     */

    h = 0;

    /**
     * The fixed width that a row layout gives this node before it shares out the rest.
     *
     * @example
     * ```ts
     * row(menu.set({ width: 20 }), content); // the menu keeps 20 columns
     * ```
     *
     * @since 2.0.0
     */

    width?: number;

    /**
     * The fixed height that a column layout gives this node before it shares out the rest.
     *
     * @remarks
     * A height of `0` hides the node, which is how a layout drops a pane on a small terminal.
     *
     * @example
     * ```ts
     * details.set({ height: rows < 22 ? 0 : 8 });
     * ```
     *
     * @since 2.0.0
     */

    height?: number;

    /**
     * The share of the free room that this node takes next to its flexible siblings.
     *
     * @remarks
     * Setting it also makes a measurable node flexible, so it fills the room rather than its content height.
     *
     * @example
     * ```ts
     * column(header, body.set({ grow: 1 }), footer); // the body takes every row that is left
     * ```
     *
     * @since 2.0.0
     */

    grow?: number;

    /**
     * Whether the node takes keys and a place in the Tab order.
     *
     * @remarks
     * The screen focuses the first focusable node that it draws,
     * and a click focuses the focusable node under the mouse.
     *
     * @example
     * ```ts
     * class Editor extends Node {
     *     override focusable = true;
     * }
     * ```
     *
     * @since 2.0.0
     */

    focusable = false;

    /**
     * The screen that drew this node last, which stays unset until the first draw.
     *
     * @example
     * ```ts
     * this.host?.columns; // 80
     * ```
     *
     * @since 2.0.0
     */

    host?: Screen;

    /**
     * Paints the node inside its rectangle.
     *
     * @remarks
     * The screen calls it on every frame after setting `x`, `y`, `w`, and `h`.
     * It paints through {@link Node.line}, and anything that would fall outside the rectangle is clipped.
     *
     * @example
     * ```ts
     * draw(): void {
     *     this.line(0, xterm.bold('Status'));
     *     this.line(1, `${ this.count } items`);
     * }
     * ```
     *
     * @since 2.0.0
     */

    abstract draw(): void;

    /**
     * Reports the height that the node wants at a given width.
     *
     * @param columns - The width that the node would get
     * @returns The rows that it needs
     *
     * @remarks
     * A column layout reads it to give a node without `grow` its content height.
     * A node without it fills whatever room the layout shares out.
     *
     * @example
     * ```ts
     * measure(): number {
     *     return this.items.length;
     * }
     * ```
     *
     * @since 2.0.0
     */

    measure?(columns: number): number;

    /**
     * Handles a key and returns `true` when it used it.
     *
     * @param key - The key that the screen read
     * @returns Whether the node used the key
     *
     * @remarks
     * The screen redraws after a used key, so a handler only changes state.
     * The screen reports every key as a `key` event, with `used` set from this return value.
     *
     * @example
     * ```ts
     * key(key: KeyInterface): boolean {
     *     if (key.name !== 'space') return false;
     *     this.paused = !this.paused;
     *
     *     return true;
     * }
     * ```
     *
     * @since 2.0.0
     */

    key?(key: KeyInterface): boolean;

    /**
     * Whether this node holds the keyboard focus.
     *
     * @example
     * ```ts
     * const mark = this.focused ? xterm.cyan('❯') : ' ';
     * ```
     *
     * @since 2.0.0
     */

    get focused(): boolean {
        return this.host?.focused === this;
    }

    /**
     * Assigns fields and redraws, the one way to change any node.
     *
     * @param values - The fields to change
     * @returns This node, so a call can sit inside a layout expression
     *
     * @remarks
     * Assigning a field directly also works, followed by a call to {@link Node.update}.
     * Any number of calls inside one frame still costs one draw.
     *
     * @example
     * ```ts
     * const bar = new Progress().set({ total: 10 });
     * bar.set({ value: 4, label: '4/10' }); // redraws on the next frame
     * ```
     *
     * @since 2.0.0
     */

    set(values: Partial<this>): this {
        Object.assign(this, values);
        this.update();

        return this;
    }

    /**
     * Asks the screen for a redraw.
     *
     * @param delay - Milliseconds to wait, which defaults to the next frame
     *
     * @remarks
     * A node that has never been drawn has no screen yet, and the call does nothing.
     * That is safe, since the first draw comes anyway.
     * A node that animates calls it from `draw` with a delay, which keeps it moving only while it is in the tree.
     *
     * @example
     * ```ts
     * this.count++;
     * this.update();    // the next frame
     * this.update(80);  // 80 milliseconds from now
     * ```
     *
     * @since 2.0.0
     */

    update(delay?: number): void {
        this.host?.invalidate(delay);
    }

    /**
     * Paints text on one row of the node, clipped to its rectangle.
     *
     * @param row - The row inside the node, from `0`
     * @param text - The text, which may hold color sequences
     * @param column - The column inside the node to start at
     * @param keep - Whether the style that the previous call left carries on
     * @returns The column just past the last painted cell
     *
     * @remarks
     * A row outside the node paints nothing.
     * Pass `keep` for the second and later lines of one block of text,
     * so a color that opens on one line still applies on the next.
     *
     * @since 2.0.0
     */

    protected line(row: number, text: string, column = 0, keep = false): number {
        if (row < 0 || row >= this.h || !this.host) return column;

        return this.host.text(this.x + column, this.y + row, text, this.x + this.w, keep) - this.x;
    }
}

/**
 * Static or wrapped text.
 *
 * @remarks
 * Lines split at `\n`, and with `wrap` set they also break at spaces to fit the width.
 * A color carries on from one line to the next, so a colored paragraph keeps its color when it wraps.
 * The split lines stay cached until `text` or the width changes.
 *
 * @example
 * ```ts
 * const note = new Text('Press q to quit').set({ wrap: true });
 * note.set({ text: xterm.red('Failed') });
 * ```
 *
 * @see wrap
 * @since 2.0.0
 */

export class Text extends Node {
    /**
     * Whether long lines break at spaces to fit the width.
     *
     * @example
     * ```ts
     * new Text('A long paragraph that should fit the pane').set({ wrap: true });
     * ```
     *
     * @since 2.0.0
     */

    wrap = false;

    /**
     * The width and the text behind the cached lines, together with the lines themselves.
     *
     * @since 2.0.0
     */

    private cache?: [ number, string, Array<string> ];

    /**
     * Creates a text node.
     *
     * @param text - The text to show
     *
     * @remarks
     * The text may hold color sequences and newlines, and it stays unwrapped until `wrap` is set.
     *
     * @example
     * ```ts
     * const title = new Text(xterm.bold('Build'));
     * title.text; // '\x1b[1mBuild\x1b[22m'
     * ```
     *
     * @since 2.0.0
     */

    constructor(public text = '') {
        super();
    }

    /**
     * Reports the number of lines at a width.
     *
     * @param columns - The width to measure at
     * @returns The number of lines, after wrapping when `wrap` is set
     *
     * @remarks
     * A column layout uses it to size the text to its content.
     *
     * @example
     * ```ts
     * new Text('a\nb').measure(80); // 2
     * ```
     *
     * @since 2.0.0
     */

    measure(columns: number): number {
        return this.lines(columns).length;
    }

    /**
     * Paints the lines that fit.
     *
     * @remarks
     * Lines past the height are left out, and each line after the first carries on the style of the one before it.
     *
     * @example
     * ```ts
     * text.draw(); // called by the screen on each frame
     * ```
     *
     * @since 2.0.0
     */

    draw(): void {
        const lines = this.lines(this.w);
        for (let row = 0; row < lines.length && row < this.h; row++) this.line(row, lines[row], 0, row > 0);
    }

    /**
     * Returns the lines at a width, splitting again only when something changed.
     *
     * @param columns - The width to split at
     * @returns The lines
     *
     * @remarks
     * The cache compares the width and the text, so a node measured and then drawn at the same width splits once.
     *
     * @since 2.0.0
     */

    private lines(columns: number): Array<string> {
        const cache = this.cache;
        if (cache && cache[0] === columns && cache[1] === this.text) return cache[2];

        const lines = this.wrap ? wrap(this.text, columns) : this.text.split('\n');
        this.cache = [ columns, this.text, lines ];

        return lines;
    }
}

/**
 * The container that lays its children out in a column or a row, with an optional border and title.
 *
 * @remarks
 * See {@link split} for how the room is shared.
 * `padding` adds blank cells inside the border on every side.
 * `style` colors the border and the title, and accepts any {@link xterm} chain.
 *
 * {@link column} and {@link row} build a box in one call.
 *
 * @example
 * ```ts
 * const panel = column(new Text('hello'), new Log()).set({ border: 'round', title: 'Output' });
 * ```
 *
 * @see row
 * @see column
 *
 * @since 2.0.0
 */

export class Box extends Node {
    /**
     * The title, drawn in the top border.
     *
     * @remarks
     * It shows only when the box has a border.
     *
     * @example
     * ```ts
     * column(log).set({ border: 'round', title: 'Output' }); // ╭ Output ───╮
     * ```
     *
     * @since 2.0.0
     */

    title?: string;

    /**
     * The blank cells between the border and the children.
     *
     * @example
     * ```ts
     * column(text).set({ border: 'single', padding: 1 });
     * ```
     *
     * @since 2.0.0
     */

    padding = 0;

    /**
     * The border style, which leaves the box without a border while unset.
     *
     * @example
     * ```ts
     * column(log).set({ border: 'heavy' }); // ┏━━━┓
     * ```
     *
     * @see BorderType
     * @since 2.0.0
     */

    border?: BorderType;

    /**
     * The function that colors the border and the title.
     *
     * @example
     * ```ts
     * column(log).set({ border: 'round', style: xterm.cyan });
     * ```
     *
     * @since 2.0.0
     */

    style?: (text: string) => string;

    /**
     * Whether children stack top to bottom or sit side by side.
     *
     * @remarks
     * Changing it on a live box moves the children on the next frame,
     * which is how a layout switches between a wide and a narrow arrangement.
     *
     * @example
     * ```ts
     * body.set({ direction: columns >= 120 ? 'row' : 'column' });
     * ```
     *
     * @since 2.0.0
     */

    direction: 'column' | 'row' = 'column';

    /**
     * Creates a box.
     *
     * @param children - The nodes inside it, in order
     *
     * @remarks
     * A new box stacks its children in a column without a border.
     * The {@link row} and {@link column} functions build the same box from a list of arguments.
     *
     * @example
     * ```ts
     * const box = new Box([ header, body ]);
     * box.children.length; // 2
     * ```
     *
     * @since 2.0.0
     */

    constructor(public children: Array<Node> = []) {
        super();
    }

    /**
     * Reports the content height at a width.
     *
     * @param columns - The width to measure at
     * @returns The rows that the children and the border need, or `Infinity` when a child only fills the room
     *
     * @remarks
     * A column adds the heights of its children, and a row takes the tallest one.
     * A child without a fixed height and without a measured height makes the result `Infinity`,
     * which tells the parent layout to treat the box as flexible.
     *
     * @example
     * ```ts
     * column(new Text('a'), new Text('b')).set({ border: 'single' }).measure(20); // 4
     * ```
     *
     * @since 2.0.0
     */

    measure(columns: number): number {
        const edge = 2 * ((this.border ? 1 : 0) + this.padding);
        const across = this.direction === 'row';
        const sizes = across ? split(this.children, columns - edge, true, 0) : undefined;
        let size = 0;

        for (let index = 0; index < this.children.length; index++) {
            const child = this.children[index];
            const height = child.height ?? child.measure?.(sizes ? sizes[index] : columns - edge) ?? Infinity;
            size = across ? Math.max(size, height) : size + height;
        }

        return size + edge;
    }

    /**
     * Paints the border and places every child.
     *
     * @remarks
     * The children share the room inside the border and the padding.
     * Each one is placed through the screen, which records it for focus and mouse hits.
     *
     * @example
     * ```ts
     * box.draw(); // called by the screen on each frame
     * ```
     *
     * @since 2.0.0
     */

    draw(): void {
        const gap = (this.border ? 1 : 0) + this.padding;
        const across = this.direction === 'row';
        const inner = this.w - 2 * gap;
        const rows = this.h - 2 * gap;
        const sizes = split(this.children, across ? inner : rows, across, inner);
        let at = across ? this.x + gap : this.y + gap;

        if (this.border) this.frame(borders[this.border]);

        for (let index = 0; index < this.children.length; index++) {
            if (across) this.host!.place(this.children[index], at, this.y + gap, sizes[index], rows);
            else this.host!.place(this.children[index], this.x + gap, at, inner, sizes[index]);
            at += sizes[index];
        }
    }

    /**
     * Paints the border, with the title set into its top edge.
     *
     * @param chars - The six border characters of the style
     *
     * @remarks
     * A title wider than the box is clipped, together with the top-right corner.
     * A box less than two rows tall draws its bottom edge over its top edge.
     *
     * @since 2.0.0
     */

    private frame([ topLeft, topRight, bottomLeft, bottomRight, across, down ]: string): void {
        const paint = this.style ?? String;
        const title = this.title ? ` ${ this.title } ` : '';
        const side = paint(down);
        const last = this.h - 1;

        this.line(0, paint(topLeft + title + across.repeat(Math.max(0, this.w - 2 - width(title))) + topRight));
        for (let row = 1; row < last; row++) {
            this.line(row, side);
            this.line(row, side, this.w - 1);
        }

        this.line(last, paint(bottomLeft + across.repeat(Math.max(0, this.w - 2)) + bottomRight));
    }
}

/**
 * Builds a box that stacks its children top to bottom.
 *
 * @param children - The nodes, in order
 * @returns The box
 *
 * @remarks
 * It is the short form of a new {@link Box}, which is a column already.
 * Chain `set` on the result to add a border, a title, or a size.
 *
 * @example
 * ```ts
 * column(header, body, footer).set({ border: 'round' });
 * ```
 *
 * @see row
 * @since 2.0.0
 */

export function column(...children: Array<Node>): Box {
    return new Box(children);
}

/**
 * Builds a box that sets its children side by side.
 *
 * @param children - The nodes, in order
 * @returns The box
 *
 * @remarks
 * A child with a fixed `width` keeps it, and the rest share the remaining columns by `grow`.
 *
 * @example
 * ```ts
 * row(menu.set({ width: 20 }), content);
 * ```
 *
 * @see column
 * @since 2.0.0
 */

export function row(...children: Array<Node>): Box {
    const box = new Box(children);
    box.direction = 'row';

    return box;
}
