/**
 * Type-only imports erased during TypeScript compilation.
 */

import type { CursorStyleType } from '@constants/escape.constant';
import type { ColorInterface } from '@components/interfaces/color-component.interface';

/**
 * Imports
 */

import { channel } from '@components/color.component';
import { privateMode } from '@providers/escape.provider';
import { Bell, ControlSequenceIntroducer, OperatingSystemCommand, PrivateMode } from '@constants/escape.constant';

/**
 * Builds a control sequence that repeats its action a number of times.
 *
 * @param final - The final byte that names the action
 * @param count - How many times to repeat it
 * @returns The sequence, or an empty string when the count is below one
 *
 * @remarks
 * A terminal reads a parameter of `0` as `1`, so `scroll.up(0)` would still scroll a row.
 * Dropping the sequence instead makes a computed count of zero mean what it says.
 * A fractional count is truncated.
 *
 * @since 2.0.0
 */

function counted(final: string, count: number): string {
    const times = Math.trunc(count);

    return times < 1 ? '' : ControlSequenceIntroducer + times + final;
}

/**
 * The sequences that move, show, hide, save, and shape the cursor.
 *
 * @remarks
 * Every method returns a string and writes nothing, so a sequence can go to a stream, into a test, or into a longer
 * string built for one write.
 * Rows and columns are 1-based, as the terminal counts them.
 * A count below one returns an empty string rather than a sequence that the terminal would read as one.
 *
 * @example
 * ```ts
 * process.stdout.write(cursor.hide() + cursor.to(5, 10) + 'Hello' + cursor.show());
 * ```
 *
 * @see erase
 * @see scroll
 *
 * @since 2.0.0
 */

export const cursor = {
    /**
     * Moves the cursor to a cell.
     *
     * @param row - The row, from `1`
     * @param column - The column, from `1`
     * @returns The `CSI row ; column H` sequence
     *
     * @remarks
     * Both numbers start at `1`, as the terminal counts them,
     * so a position that {@link getCursorPosition} reports goes straight back in.
     * A position past the edge stops at the last row or column.
     *
     * @example
     * ```ts
     * cursor.to(5, 10); // '\x1b[5;10H'
     * cursor.to(1);     // '\x1b[1;1H'
     * ```
     *
     * @since 2.0.0
     */

    to(row: number, column = 1): string {
        return `${ ControlSequenceIntroducer }${ row };${ column }H`;
    },

    /**
     * Moves the cursor to a column on its current row.
     *
     * @param column - The column, from `1`
     * @returns The `CSI column G` sequence
     *
     * @remarks
     * The row stays as it is, which makes it the explicit form of a carriage return.
     *
     * @example
     * ```ts
     * cursor.column(1); // '\x1b[1G'
     * ```
     *
     * @since 2.0.0
     */

    column(column: number): string {
        return `${ ControlSequenceIntroducer }${ column }G`;
    },

    /**
     * Moves the cursor up.
     *
     * @param count - The rows to move
     * @returns The `CSI count A` sequence, or `''` below one
     *
     * @remarks
     * The cursor stops at the top of the scroll region rather than scrolling it.
     *
     * @example
     * ```ts
     * cursor.up(3); // '\x1b[3A'
     * ```
     *
     * @since 2.0.0
     */

    up(count = 1): string {
        return counted('A', count);
    },

    /**
     * Moves the cursor down.
     *
     * @param count - The rows to move
     * @returns The `CSI count B` sequence, or `''` below one
     *
     * @remarks
     * The cursor stops at the bottom of the scroll region rather than scrolling it.
     *
     * @example
     * ```ts
     * cursor.down(); // '\x1b[1B'
     * ```
     *
     * @since 2.0.0
     */

    down(count = 1): string {
        return counted('B', count);
    },

    /**
     * Moves the cursor right.
     *
     * @param count - The columns to move
     * @returns The `CSI count C` sequence, or `''` below one
     *
     * @remarks
     * The cursor stops at the right edge rather than wrapping to the next row.
     *
     * @example
     * ```ts
     * cursor.forward(2); // '\x1b[2C'
     * ```
     *
     * @since 2.0.0
     */

    forward(count = 1): string {
        return counted('C', count);
    },

    /**
     * Moves the cursor left.
     *
     * @param count - The columns to move
     * @returns The `CSI count D` sequence, or `''` below one
     *
     * @remarks
     * The cursor stops at the left edge rather than wrapping to the row above.
     *
     * @example
     * ```ts
     * cursor.back(0); // '' - nothing to move
     * ```
     *
     * @since 2.0.0
     */

    back(count = 1): string {
        return counted('D', count);
    },

    /**
     * Moves the cursor down and to the first column.
     *
     * @param count - The rows to move
     * @returns The `CSI count E` sequence, or `''` below one
     *
     * @remarks
     * Unlike a newline, it never scrolls, and the cursor stops at the bottom of the scroll region.
     *
     * @example
     * ```ts
     * cursor.nextLine(); // '\x1b[1E'
     * ```
     *
     * @since 2.0.0
     */

    nextLine(count = 1): string {
        return counted('E', count);
    },

    /**
     * Moves the cursor up and to the first column.
     *
     * @param count - The rows to move
     * @returns The `CSI count F` sequence, or `''` below one
     *
     * @remarks
     * The cursor stops at the top of the scroll region rather than scrolling it.
     *
     * @example
     * ```ts
     * cursor.previousLine(2); // '\x1b[2F'
     * ```
     *
     * @since 2.0.0
     */

    previousLine(count = 1): string {
        return counted('F', count);
    },

    /**
     * Saves the cursor position and its style.
     *
     * @returns The `ESC 7` sequence
     *
     * @remarks
     * `ESC 7` saves the style as well as the position, which makes it the safer choice around a status line
     * than `CSI s`, which saves only the position.
     *
     * @example
     * ```ts
     * cursor.save() + cursor.to(1, 1) + 'status' + cursor.restore();
     * ```
     *
     * @since 2.0.0
     */

    save(): string {
        return '\x1b7';
    },

    /**
     * Restores the position and the style that `save` kept.
     *
     * @returns The `ESC 8` sequence
     *
     * @remarks
     * A restore without an earlier save moves the cursor to the top-left corner and resets the style.
     *
     * @example
     * ```ts
     * cursor.restore(); // '\x1b8'
     * ```
     *
     * @since 2.0.0
     */

    restore(): string {
        return '\x1b8';
    },

    /**
     * Shows the cursor.
     *
     * @returns The `CSI ? 25 h` sequence
     *
     * @remarks
     * A program that hides the cursor shows it again on the way out,
     * or the shell prompt that follows has no cursor.
     *
     * @example
     * ```ts
     * cursor.show(); // '\x1b[?25h'
     * ```
     *
     * @since 2.0.0
     */

    show(): string {
        return privateMode(PrivateMode.CursorVisible).open;
    },

    /**
     * Hides the cursor.
     *
     * @returns The `CSI ? 25 l` sequence
     *
     * @remarks
     * Hide the cursor while drawing, so it does not flicker across the screen as it moves.
     *
     * @example
     * ```ts
     * cursor.hide(); // '\x1b[?25l'
     * ```
     *
     * @since 2.0.0
     */

    hide(): string {
        return privateMode(PrivateMode.CursorVisible).close;
    },

    /**
     * Sets the cursor shape.
     *
     * @param style - A {@link CursorStyle} member or its number
     * @returns The `CSI n SP q` sequence
     *
     * @remarks
     * Terminals that do not support the sequence ignore it and keep their shape.
     * Reset with `CursorStyle.Default` on the way out, so the user gets the shape that they configured.
     *
     * @example
     * ```ts
     * cursor.style(CursorStyle.SteadyBar); // '\x1b[6 q'
     * cursor.style(CursorStyle.Default);   // '\x1b[0 q'
     * ```
     *
     * @since 2.0.0
     */

    style(style: CursorStyleType): string {
        return `${ ControlSequenceIntroducer }${ style } q`;
    }
} as const;

/**
 * The sequences that clear parts of the screen or of a line.
 *
 * @remarks
 * Clearing leaves the cursor where it was, except where a method says otherwise.
 *
 * @example
 * ```ts
 * process.stdout.write(erase.screen() + cursor.to(1));
 * ```
 *
 * @see cursor
 * @since 2.0.0
 */

export const erase = {
    /**
     * Clears the whole screen and keeps the scrollback.
     *
     * @returns The `CSI 2 J` sequence
     *
     * @remarks
     * The cursor stays where it was, so a full redraw usually follows it with a move to the top-left corner.
     *
     * @example
     * ```ts
     * erase.screen(); // '\x1b[2J'
     * ```
     *
     * @since 2.0.0
     */

    screen(): string {
        return `${ ControlSequenceIntroducer }2J`;
    },

    /**
     * Clears from the cursor to the bottom of the screen.
     *
     * @returns The `CSI J` sequence
     *
     * @remarks
     * The cell under the cursor is cleared as well.
     *
     * @example
     * ```ts
     * erase.below(); // '\x1b[J'
     * ```
     *
     * @since 2.0.0
     */

    below(): string {
        return `${ ControlSequenceIntroducer }J`;
    },

    /**
     * Clears from the top of the screen to the cursor.
     *
     * @returns The `CSI 1 J` sequence
     *
     * @remarks
     * The cell under the cursor is cleared as well.
     *
     * @example
     * ```ts
     * erase.above(); // '\x1b[1J'
     * ```
     *
     * @since 2.0.0
     */

    above(): string {
        return `${ ControlSequenceIntroducer }1J`;
    },

    /**
     * Clears the scrollback, leaving the visible screen alone.
     *
     * @returns The `CSI 3 J` sequence
     *
     * @remarks
     * Pair it with `screen` to clear everything that the user could scroll back to.
     *
     * @example
     * ```ts
     * erase.screen() + erase.scrollback(); // a clean terminal
     * ```
     *
     * @since 2.0.0
     */

    scrollback(): string {
        return `${ ControlSequenceIntroducer }3J`;
    },

    /**
     * Clears the whole line that the cursor is on.
     *
     * @returns The `CSI 2 K` sequence
     *
     * @remarks
     * The cursor keeps its column.
     *
     * @example
     * ```ts
     * erase.line(); // '\x1b[2K'
     * ```
     *
     * @since 2.0.0
     */

    line(): string {
        return `${ ControlSequenceIntroducer }2K`;
    },

    /**
     * Clears from the cursor to the end of the line.
     *
     * @returns The `CSI K` sequence
     *
     * @remarks
     * The cell under the cursor is cleared as well,
     * which makes it the usual way to clear what remains after writing a shorter line over a longer one.
     *
     * @example
     * ```ts
     * erase.lineRight(); // '\x1b[K'
     * ```
     *
     * @since 2.0.0
     */

    lineRight(): string {
        return `${ ControlSequenceIntroducer }K`;
    },

    /**
     * Clears from the start of the line to the cursor.
     *
     * @returns The `CSI 1 K` sequence
     *
     * @remarks
     * The cell under the cursor is cleared as well.
     *
     * @example
     * ```ts
     * erase.lineLeft(); // '\x1b[1K'
     * ```
     *
     * @since 2.0.0
     */

    lineLeft(): string {
        return `${ ControlSequenceIntroducer }1K`;
    },

    /**
     * Blanks characters from the cursor rightwards, without moving the rest of the line.
     *
     * @param count - The characters to blank
     * @returns The `CSI count X` sequence, or `''` below one
     *
     * @remarks
     * Unlike deleting characters, the cells stay in place, so nothing after them shifts left.
     * The blanks take the current background color.
     *
     * @example
     * ```ts
     * erase.chars(4); // '\x1b[4X'
     * ```
     *
     * @since 2.0.0
     */

    chars(count = 1): string {
        return counted('X', count);
    }
} as const;

/**
 * The sequences that scroll the screen and limit where it scrolls.
 *
 * @remarks
 * A scroll region keeps the rows outside it in place,
 * which is how a status bar stays at the bottom while output scrolls above it.
 *
 * @example
 * ```ts
 * process.stdout.write(scroll.region(1, rows - 1)); // the last row stays put
 * ```
 *
 * @since 2.0.0
 */

export const scroll = {
    /**
     * Scrolls the region up, adding blank rows at the bottom.
     *
     * @param count - The rows to scroll
     * @returns The `CSI count S` sequence, or `''` below one
     *
     * @remarks
     * Only the rows inside the scroll region move, and the cursor stays where it was.
     *
     * @example
     * ```ts
     * scroll.up(2); // '\x1b[2S'
     * ```
     *
     * @since 2.0.0
     */

    up(count = 1): string {
        return counted('S', count);
    },

    /**
     * Scrolls the region down, adding blank rows at the top.
     *
     * @param count - The rows to scroll
     * @returns The `CSI count T` sequence, or `''` below one
     *
     * @remarks
     * Only the rows inside the scroll region move, and the cursor stays where it was.
     *
     * @example
     * ```ts
     * scroll.down(); // '\x1b[1T'
     * ```
     *
     * @since 2.0.0
     */

    down(count = 1): string {
        return counted('T', count);
    },

    /**
     * Limits scrolling to a band of rows, or resets it to the whole screen.
     *
     * @param top - The first row of the band, from `1`
     * @param bottom - The last row of the band
     * @returns The `CSI top ; bottom r` sequence, or `CSI r` to reset
     *
     * @remarks
     * Both rows are needed to set a band, so a call with either one missing resets the region instead.
     * The terminal moves the cursor to the top-left corner when the region changes.
     *
     * @example
     * ```ts
     * scroll.region(2, 20); // '\x1b[2;20r'
     * scroll.region();      // '\x1b[r' - the whole screen again
     * ```
     *
     * @since 2.0.0
     */

    region(top?: number, bottom?: number): string {
        return top && bottom ? `${ ControlSequenceIntroducer }${ top };${ bottom }r` : `${ ControlSequenceIntroducer }r`;
    }
} as const;

/**
 * The sequences that insert and delete lines and characters in place.
 *
 * @remarks
 * Editing the grid in place is cheaper than redrawing it.
 * Inserting and deleting lines stays inside the scroll region, so the rows outside it never move.
 *
 * @example
 * ```ts
 * process.stdout.write(cursor.to(3) + edit.insertLines(1) + 'a new third line');
 * ```
 *
 * @see scroll
 * @since 2.0.0
 */

export const edit = {
    /**
     * Inserts blank lines at the cursor, pushing the lines below it down.
     *
     * @param count - The lines to insert
     * @returns The `CSI count L` sequence, or `''` below one
     *
     * @remarks
     * Lines pushed past the bottom of the scroll region are lost.
     *
     * @example
     * ```ts
     * edit.insertLines(2); // '\x1b[2L'
     * ```
     *
     * @since 2.0.0
     */

    insertLines(count = 1): string {
        return counted('L', count);
    },

    /**
     * Deletes lines at the cursor, pulling the lines below it up.
     *
     * @param count - The lines to delete
     * @returns The `CSI count M` sequence, or `''` below one
     *
     * @remarks
     * Blank lines fill in at the bottom of the scroll region.
     *
     * @example
     * ```ts
     * edit.deleteLines(); // '\x1b[1M'
     * ```
     *
     * @since 2.0.0
     */

    deleteLines(count = 1): string {
        return counted('M', count);
    },

    /**
     * Inserts blank characters at the cursor, pushing the rest of the line right.
     *
     * @param count - The characters to insert
     * @returns The `CSI count @` sequence, or `''` below one
     *
     * @remarks
     * Characters pushed past the right edge are lost.
     *
     * @example
     * ```ts
     * edit.insertChars(3); // '\x1b[3@'
     * ```
     *
     * @since 2.0.0
     */

    insertChars(count = 1): string {
        return counted('@', count);
    },

    /**
     * Deletes characters at the cursor, pulling the rest of the line left.
     *
     * @param count - The characters to delete
     * @returns The `CSI count P` sequence, or `''` below one
     *
     * @remarks
     * Blank cells fill in at the right edge.
     *
     * @example
     * ```ts
     * edit.deleteChars(); // '\x1b[1P'
     * ```
     *
     * @since 2.0.0
     */

    deleteChars(count = 1): string {
        return counted('P', count);
    }
} as const;

/**
 * The operating system commands for the window title, links, notifications, and the clipboard.
 *
 * @remarks
 * Every command ends with the bell byte, which more terminals accept than the `ESC \` terminator.
 * A terminal that does not know a command ignores it, so only the text around it shows.
 *
 * @example
 * ```ts
 * console.log(`See ${ osc.hyperlink('the docs', 'https://remotex-labs.github.io/xAnsi/') }`);
 * ```
 *
 * @see operatingSystemCommand
 * @since 2.0.0
 */

export const osc = {
    /**
     * Sets the window title, the tab title, or both.
     *
     * @param text - The title
     * @param target - `0` for both, `1` for the tab or icon, `2` for the window
     * @returns The `OSC target ; text BEL` sequence
     *
     * @remarks
     * The title stays after the program ends, so set it back on the way out when it should not outlive the run.
     *
     * @example
     * ```ts
     * osc.title('build'); // '\x1b]0;build\x07'
     * ```
     *
     * @since 2.0.0
     */

    title(text: string, target: 0 | 1 | 2 = 0): string {
        return `${ OperatingSystemCommand }${ target };${ text }${ Bell }`;
    },

    /**
     * Wraps text in a clickable link.
     *
     * @param text - The text to show
     * @param url - The address that the link opens
     * @returns The text between the `OSC 8` open and close sequences
     *
     * @remarks
     * iTerm2, kitty, WezTerm, GNOME Terminal, Windows Terminal, and the VS Code terminal make the text clickable.
     * Other terminals show the text alone.
     *
     * @example
     * ```ts
     * osc.hyperlink('docs', 'https://x.dev'); // '\x1b]8;;https://x.dev\x07docs\x1b]8;;\x07'
     * ```
     *
     * @since 2.0.0
     */

    hyperlink(text: string, url: string): string {
        return `${ OperatingSystemCommand }8;;${ url }${ Bell }${ text }${ OperatingSystemCommand }8;;${ Bell }`;
    },

    /**
     * Posts a desktop notification through the terminal.
     *
     * @param message - The notification text
     * @returns The `OSC 9 ; message BEL` sequence
     *
     * @remarks
     * iTerm2, kitty, WezTerm, and Windows Terminal show it.
     * Other terminals ignore it.
     *
     * @example
     * ```ts
     * osc.notify('Tests finished'); // '\x1b]9;Tests finished\x07'
     * ```
     *
     * @since 2.0.0
     */

    notify(message: string): string {
        return `${ OperatingSystemCommand }9;${ message }${ Bell }`;
    },

    /**
     * Copies text to the system clipboard through the terminal.
     *
     * @param text - The text to copy
     * @returns The `OSC 52 ; c ; base64 BEL` sequence
     *
     * @remarks
     * The text travels as UTF-8 base64, so any character survives.
     * Some terminals ask the user before they allow it, and tmux passes it on only when `set-clipboard` is on.
     *
     * @example
     * ```ts
     * osc.clipboard('hi'); // '\x1b]52;c;aGk=\x07'
     * ```
     *
     * @since 2.0.0
     */

    clipboard(text: string): string {
        return `${ OperatingSystemCommand }52;c;${ Buffer.from(text, 'utf8').toString('base64') }${ Bell }`;
    },

    /**
     * Marks the current line, so the terminal can jump back to it.
     *
     * @returns The `OSC 1337 ; SetMark BEL` sequence
     *
     * @remarks
     * iTerm2 jumps between marks with Cmd+Shift+Up and Down,
     * which makes a mark per test file or per build step a quick way to move through long output.
     * Other terminals ignore it.
     *
     * @example
     * ```ts
     * osc.mark(); // '\x1b]1337;SetMark\x07'
     * ```
     *
     * @since 2.0.0
     */

    mark(): string {
        return `${ OperatingSystemCommand }1337;SetMark${ Bell }`;
    },

    /**
     * Asks the terminal to draw the user's attention.
     *
     * @param kind - `'yes'` bounces until the user looks, `'once'` bounces once, `'no'` stops, `'fireworks'` celebrates
     * @returns The `OSC 1337 ; RequestAttention BEL` sequence
     *
     * @remarks
     * iTerm2 bounces its dock icon or shows fireworks at the cursor.
     * Other terminals ignore it.
     *
     * @example
     * ```ts
     * osc.attention('once'); // '\x1b]1337;RequestAttention=once\x07'
     * ```
     *
     * @since 2.0.0
     */

    attention(kind: 'yes' | 'once' | 'no' | 'fireworks' = 'yes'): string {
        return `${ OperatingSystemCommand }1337;RequestAttention=${ kind }${ Bell }`;
    },

    /**
     * Sets the badge, the large faint text drawn over the top-right of the session.
     *
     * @param text - The badge, or an empty string to remove it
     * @returns The `OSC 1337 ; SetBadgeFormat BEL` sequence
     *
     * @remarks
     * iTerm2 shows it.
     * Other terminals ignore it.
     *
     * @example
     * ```ts
     * osc.badge('build'); // '\x1b]1337;SetBadgeFormat=YnVpbGQ=\x07'
     * ```
     *
     * @since 2.0.0
     */

    badge(text = ''): string {
        return `${ OperatingSystemCommand }1337;SetBadgeFormat=${ Buffer.from(text, 'utf8').toString('base64') }${ Bell }`;
    },

    /**
     * Colors the terminal tab, or resets it to the theme color.
     *
     * @param color - The color, with each channel clamped to `0`-`255`, or nothing to reset
     * @returns The `OSC 6` sequences for the three channels, or the one that resets them
     *
     * @remarks
     * iTerm2 colors the tab.
     * Other terminals ignore it.
     * A red tab on failure and a green one on success shows the result of a long run from across the room.
     *
     * @example
     * ```ts
     * osc.tabColor({ red: 255, green: 0, blue: 0 }); // the tab turns red
     * osc.tabColor();                                // '\x1b]6;1;bg;*;default\x07'
     * ```
     *
     * @since 2.0.0
     */

    tabColor(color?: ColorInterface): string {
        if (!color) return `${ OperatingSystemCommand }6;1;bg;*;default${ Bell }`;

        return [ 'red', 'green', 'blue' ].map(
            name => `${ OperatingSystemCommand }6;1;bg;${ name };brightness;${ channel(color[<keyof ColorInterface> name]) }${ Bell }`
        ).join('');
    }
} as const;

/**
 * Builds the sequence that turns off everything a terminal program commonly turns on.
 *
 * @returns One string that shows the cursor, resets its shape, the style, and the scroll region,
 * leaves the alternate screen, turns off mouse, focus, paste, and synchronized output, and turns line wrapping back on
 *
 * @remarks
 * A {@link Screen} undoes exactly the modes that it turned on, so it does not need this.
 * It is for a program that writes sequences directly and wants one safe way out,
 * from an `exit` handler or after a crash left the terminal in a mode.
 *
 * @example
 * ```ts
 * process.on('exit', () => process.stdout.write(resetTerminal()));
 * ```
 *
 * @see privateMode
 * @since 2.0.0
 */

export function resetTerminal(): string {
    const modes = privateMode(
        PrivateMode.AlternateScreenSaveCursor, PrivateMode.SynchronizedOutput, PrivateMode.BracketedPaste,
        PrivateMode.FocusEvents, PrivateMode.MouseNormal, PrivateMode.MouseButtonEvent,
        PrivateMode.MouseAnyEvent, PrivateMode.MouseSgr
    );

    return cursor.show() + cursor.style(0) + `${ ControlSequenceIntroducer }0m` + scroll.region() + modes.close +
        privateMode(PrivateMode.AutoWrap).open;
}
