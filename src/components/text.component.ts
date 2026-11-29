/**
 * The grapheme segmenter, built on the first text that needs one.
 *
 * @remarks
 * Building an `Intl.Segmenter` loads locale data, so the module leaves it unset until a cluster above U+02FF
 * shows up.
 * ASCII and Latin text never pays for it.
 *
 * @since 2.0.0
 */

let segmenter: Intl.Segmenter | undefined;

/**
 * The pattern for a cluster that starts with a combining or format mark, built on first use.
 *
 * @since 2.0.0
 */

let zeroWidth: RegExp | undefined;

/**
 * The pattern for a cluster that draws as an emoji, built on first use.
 *
 * @since 2.0.0
 */

let emoji: RegExp | undefined;

/**
 * Finds where an escape sequence ends.
 *
 * @param text - The text holding the sequence
 * @param start - The index of the escape byte
 * @returns The index just past the sequence, or `start + 1` when the bytes after the escape are not a sequence
 *
 * @remarks
 * Reads the three families that a terminal acts on:
 * - **CSI** - `ESC [`, parameter bytes, intermediate bytes, then one final byte
 * - **OSC** - `ESC ]` up to a bell or `ESC \`
 * - **Two-byte** - `ESC` followed by one byte in `@`-`_`
 *
 * A malformed sequence is consumed as the lone escape byte,
 * so a scan always moves forward.
 *
 * @example
 * ```ts
 * escapeEnd('\x1b[31mred', 0); // 5
 * escapeEnd('\x1b', 0);        // 1
 * ```
 *
 * @since 2.0.0
 */

export function escapeEnd(text: string, start: number): number {
    const kind = text.charCodeAt(start + 1);
    let index = start + 2;

    if (kind === 0x5b) {
        while (text.charCodeAt(index) >= 0x20 && text.charCodeAt(index) <= 0x3f) index++;
        const final = text.charCodeAt(index);

        return final >= 0x40 && final <= 0x7e ? index + 1 : start + 1;
    }

    if (kind === 0x5d) {
        for (; index < text.length; index++) {
            const code = text.charCodeAt(index);
            if (code === 0x07) return index + 1;
            if (code === 0x1b) return index + 2;
        }

        return start + 1;
    }

    return kind >= 0x40 && kind <= 0x5f ? start + 2 : start + 1;
}

/**
 * Measures how many terminal columns one grapheme cluster takes.
 *
 * @param cluster - One grapheme cluster, as `Intl.Segmenter` splits it
 * @returns `0` for a mark or control, `2` for a wide or emoji cluster, otherwise `1`
 *
 * @remarks
 * The first code point decides, with one exception.
 * A trailing variation selector U+FE0F asks for emoji presentation, which takes two columns.
 * The East Asian wide ranges are checked as numbers, so the emoji pattern only runs for the code points left over.
 *
 * @example
 * ```ts
 * clusterWidth('a');  // 1
 * clusterWidth('漢'); // 2
 * clusterWidth('👍'); // 2
 * ```
 *
 * @since 2.0.0
 */

export function clusterWidth(cluster: string): number {
    const code = cluster.codePointAt(0)!;

    if (code < 0x20 || (code >= 0x7f && code < 0xa0)) return 0;
    if (code < 0x300) return 1;
    if (cluster.includes('️')) return 2;
    if ((zeroWidth ??= /^[\p{Mn}\p{Me}\p{Cf}]/u).test(cluster)) return 0;

    return (code >= 0x1100 && code <= 0x115f) || (code >= 0x2e80 && code <= 0xa4cf && code !== 0x303f)
        || (code >= 0xac00 && code <= 0xd7a3) || (code >= 0xf900 && code <= 0xfaff)
        || (code >= 0xfe30 && code <= 0xfe4f) || (code >= 0xff00 && code <= 0xff60)
        || (code >= 0xffe0 && code <= 0xffe6) || (code >= 0x20000 && code <= 0x3fffd)
        || (emoji ??= /^\p{Emoji_Presentation}/u).test(cluster) ? 2 : 1;
}

/**
 * Walks text one cell at a time, the single reader behind measuring, wrapping, and painting.
 *
 * @param text - The text to walk, which may hold escape sequences
 * @param each - Called with every cluster and its width, or with an escape sequence and `-1`
 *
 * @remarks
 * Returning `false` from `each` stops the walk, which lets a painter quit at the right edge.
 *
 * Text below U+0300 goes one code unit at a time, with no segmenter and no pattern.
 * A run that holds anything higher goes through `Intl.Segmenter` up to the next escape,
 * so an emoji built from several code points still arrives as one cluster.
 *
 * @example
 * ```ts
 * scan('\x1b[1mhi', (cell, width) => console.log(JSON.stringify(cell), width));
 * // "\u001b[1m" -1
 * // "h" 1
 * // "i" 1
 * ```
 *
 * @since 2.0.0
 */

export function scan(text: string, each: (cell: string, width: number) => unknown): void {
    const length = text.length;

    for (let index = 0; index < length;) {
        const code = text.charCodeAt(index);

        if (code === 0x1b) {
            const end = escapeEnd(text, index);
            if (each(text.slice(index, end), -1) === false) return;
            index = end;
        } else if (code < 0x300) {
            if (each(text[index], code < 0x20 || (code >= 0x7f && code < 0xa0) ? 0 : 1) === false) return;
            index++;
        } else {
            let stop = text.indexOf('\x1b', index);
            if (stop < 0) stop = length;

            for (const { segment } of (segmenter ??= new Intl.Segmenter()).segment(text.slice(index, stop)))
                if (each(segment, clusterWidth(segment)) === false) return;

            index = stop;
        }
    }
}

/**
 * Measures how many terminal columns text takes once its escape sequences are left out.
 *
 * @param text - The text to measure
 * @returns The width in columns
 *
 * @remarks
 * Printable ASCII returns its length without a walk.
 *
 * @example
 * ```ts
 * width('hello');               // 5
 * width('\x1b[31mred\x1b[39m'); // 3
 * width('漢字');                // 4
 * ```
 *
 * @see scan
 * @since 2.0.0
 */

export function width(text: string): number {
    let total = 0;
    while (total < text.length && text.charCodeAt(total) >= 0x20 && text.charCodeAt(total) < 0x7f) total++;
    if (total === text.length) return total;

    total = 0;
    scan(text, (_, size) => {
        if (size > 0) total += size;
    });

    return total;
}

/**
 * Removes every escape sequence from text.
 *
 * @param text - The text to clean
 * @returns The text without its escape sequences
 *
 * @remarks
 * Text that holds no escape byte returns as it came, without a copy.
 *
 * @example
 * ```ts
 * strip('\x1b[31mred\x1b[39m'); // 'red'
 * ```
 *
 * @since 2.0.0
 */

export function strip(text: string): string {
    if (!text.includes('\x1b')) return text;

    let plain = '';
    scan(text, (cell, size) => {
        if (size >= 0) plain += cell;
    });

    return plain;
}

/**
 * Breaks text into lines no wider than a column count, at spaces where it can.
 *
 * @param text - The text to break, which may hold escape sequences and newlines
 * @param columns - The widest a line may be
 * @returns The lines, with every escape sequence kept in place
 *
 * @remarks
 * A word that fits on no line on its own breaks at the column edge.
 * Escape sequences stay with the word that follows them and take no width.
 * A line keeps no style of its own. The painter carries the style from one line to the next,
 * so a color opened on one line still applies on the line after it.
 *
 * @example
 * ```ts
 * wrap('the quick brown fox', 10); // [ 'the quick ', 'brown fox' ]
 * ```
 *
 * @since 2.0.0
 */

export function wrap(text: string, columns: number): Array<string> {
    const lines: Array<string> = [];
    let line = '';
    let used = 0;
    let word = '';
    let size = 0;

    const commit = (): void => {
        if (used > 0 && used + size > columns) {
            lines.push(line);
            line = '';
            used = 0;
        }

        line += word;
        used += size;
        word = '';
        size = 0;
    };

    scan(text, (cell, cells) => {
        if (cell === '\n' || cell === ' ') {
            commit();
            if (cell === '\n') {
                lines.push(line);
                line = '';
                used = 0;
            } else if (used < columns) {
                line += ' ';
                used++;
            }

            return;
        }

        if (size > 0 && size + cells > columns) {
            if (used > 0) lines.push(line);
            lines.push(word);
            line = word = '';
            used = size = 0;
        }

        word += cell;
        if (cells > 0) size += cells;
    });

    commit();
    lines.push(line);

    return lines;
}
