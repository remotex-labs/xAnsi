/**
 * Type-only imports erased during TypeScript compilation.
 */

import type { PrivateModeType } from '@constants/escape.constant';
import type { TogglePrivateModeInterface } from '@providers/interfaces/escape-provider.interface';

/**
 * Imports
 */

import { Escape, StringTerminator } from '@constants/escape.constant';
import { ControlSequenceIntroducer, OperatingSystemCommand } from '@constants/escape.constant';

/**
 * Builds a two-byte escape sequence.
 *
 * @param character - The byte after the escape
 * @returns The sequence
 *
 * @remarks
 * The two-byte form covers the commands that take no parameters,
 * such as `ESC 7` and `ESC 8`, which save and restore the cursor together with its style.
 *
 * @example
 * ```ts
 * escapeSequence('7'); // '\x1b7' - save the cursor
 * escapeSequence('8'); // '\x1b8' - restore it
 * ```
 *
 * @see controlSequence
 * @since 2.0.0
 */

export function escapeSequence(character: string): string {
    return Escape + character;
}

/**
 * Builds a control sequence from its final byte and parameters.
 *
 * @param final - The final byte that names the command
 * @param parameters - The parameters, joined with `;`
 * @returns The sequence
 *
 * @remarks
 * Leaving out the parameters builds the bare form, which a terminal reads with its defaults.
 *
 * The rest parameter and the join allocate on every call.
 * A loop that runs per cell, such as the cursor moves in the screen flush, writes its sequence inline instead.
 *
 * @example
 * ```ts
 * controlSequence('H', 5, 10); // '\x1b[5;10H' - row 5, column 10
 * controlSequence('J', 2);     // '\x1b[2J' - clear the screen
 * controlSequence('r');        // '\x1b[r' - reset the scroll region
 * ```
 *
 * @see privateMode
 * @since 2.0.0
 */

export function controlSequence(final: string, ...parameters: Array<string | number>): string {
    return ControlSequenceIntroducer + parameters.join(';') + final;
}

/**
 * Builds the on and off sequences of one or more DEC private modes.
 *
 * @param modes - The modes, as {@link PrivateMode} members or their numbers
 * @returns The `open` and `close` pair
 *
 * @remarks
 * Building both halves at once keeps the way out next to the way in.
 * Write `open` when the modes start and keep `close` for the cleanup, as a {@link Screen} does for every mode.
 *
 * With several modes, `open` turns them on in the order given and `close` turns them off in reverse,
 * so a mode that depends on another one is never left on without it.
 * Each mode gets its own sequence, since not every terminal reads a combined parameter list.
 *
 * @example
 * ```ts
 * privateMode(PrivateMode.BracketedPaste); // { open: '\x1b[?2004h', close: '\x1b[?2004l' }
 * privateMode(25);                         // { open: '\x1b[?25h', close: '\x1b[?25l' }
 * privateMode(PrivateMode.MouseNormal, PrivateMode.MouseSgr);
 * // { open: '\x1b[?1000h\x1b[?1006h', close: '\x1b[?1006l\x1b[?1000l' }
 * ```
 *
 * @see PrivateMode
 * @see TogglePrivateModeInterface
 *
 * @since 2.0.0
 */

export function privateMode(...modes: Array<PrivateModeType>): TogglePrivateModeInterface {
    let open = '';
    let close = '';

    for (const mode of modes) {
        open += ControlSequenceIntroducer + '?' + mode + 'h';
        close = ControlSequenceIntroducer + '?' + mode + 'l' + close;
    }

    return { open, close };
}

/**
 * Builds an operating system command, ended with the string terminator.
 *
 * @param parameters - The command number and its arguments, joined with `;`
 * @returns The sequence
 *
 * @remarks
 * The command ends with `ESC \` rather than the bell byte, which every current terminal accepts,
 * and which leaves no audible bell behind on a terminal that ignores the command.
 *
 * @example
 * ```ts
 * operatingSystemCommand(0, 'build');             // '\x1b]0;build\x1b\\' - the window title
 * operatingSystemCommand(8, '', 'https://x.dev'); // '\x1b]8;;https://x.dev\x1b\\' - a hyperlink start
 * ```
 *
 * @see StringTerminator
 * @since 2.0.0
 */

export function operatingSystemCommand(...parameters: Array<string | number>): string {
    return OperatingSystemCommand + parameters.join(';') + StringTerminator;
}
