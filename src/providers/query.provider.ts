/**
 * Type-only imports erased during TypeScript compilation.
 */

import type { ColorInterface } from '@components/interfaces/color-component.interface';
import type { CursorPositionInterface, DeviceAttributesInterface } from '@providers/interfaces/query-provider.interface';
import type { PixelSizeInterface, QueryOptionsInterface, TerminalSizeInterface } from '@providers/interfaces/query-provider.interface';

/**
 * Sends a request to the terminal and waits for the answer to arrive on the input.
 *
 * @param request - The sequence that asks the question
 * @param pattern - Matches the answer, with the values in capture groups
 * @param options - See {@link QueryOptionsInterface}
 * @returns The match of the answer
 * @throws Error - When the input is not a terminal, or when no answer arrives before the timeout
 *
 * @remarks
 * The terminal answers as if the user had typed it, so the query turns raw mode on, listens, and puts everything
 * back as it was once the answer arrives or the time runs out.
 * The answer is cut out of whatever else arrived meanwhile.
 * When nothing else was listening, the rest goes back onto the stream, so a key typed during the query is not lost.
 * When another listener was there, such as a running {@link Screen}, that listener already had the keys,
 * and the screen ignores the answer itself, since a report is not a key.
 *
 * Bytes are read as latin1, which maps every byte to one character and back,
 * so the bytes that go back onto the stream are exactly the ones that came in.
 *
 * @example
 * ```ts
 * const match = await query('\x1b[6n', /\x1b\[(\d+);(\d+)R/);
 * match[1]; // '12' - the row
 * ```
 *
 * @see getCursorPosition
 * @since 2.0.0
 */

export function query(request: string, pattern: RegExp, options: QueryOptionsInterface = {}): Promise<RegExpExecArray> {
    const { timeout = 200, input = process.stdin, write = (data: string): unknown => process.stdout.write(data) } = options;
    if (!input.isTTY) return Promise.reject(new Error('The terminal can only be queried from a TTY'));

    const { promise, resolve, reject } = Promise.withResolvers<RegExpExecArray>();
    const listening = input.listenerCount('data') > 0;
    const raw = input.isRaw;
    let buffer = '';

    const settle = (error?: Error, match?: RegExpExecArray): void => {
        clearTimeout(timer);
        input.off('data', read);
        input.setRawMode(raw);
        if (!listening) input.pause();
        if (buffer && !listening) input.unshift(Buffer.from(buffer, 'latin1'));

        if (match) resolve(match);
        else reject(error);
    };

    const read = (chunk: Buffer | string): void => {
        buffer += typeof chunk === 'string' ? chunk : chunk.toString('latin1');
        const match = pattern.exec(buffer);
        if (!match) return;

        buffer = buffer.slice(0, match.index) + buffer.slice(match.index + match[0].length);
        settle(undefined, match);
    };

    const timer = setTimeout(settle, timeout, new Error('Timed out waiting for the terminal to answer'));

    input.setRawMode(true);
    input.resume();
    input.on('data', read);
    write(request);

    return promise;
}

/**
 * Asks the terminal where the cursor is.
 *
 * @param options - See {@link QueryOptionsInterface}
 * @returns The 1-based row and column
 * @throws Error - When the input is not a terminal, or when the terminal does not answer in time
 *
 * @remarks
 * Every terminal answers this one, so it doubles as a check that a terminal is listening at all.
 *
 * @example
 * ```ts
 * await getCursorPosition(); // { row: 12, column: 1 }
 * ```
 *
 * @see query
 * @since 2.0.0
 */

export async function getCursorPosition(options?: QueryOptionsInterface): Promise<CursorPositionInterface> {
    const [ , row, column ] = await query('\x1b[6n', /\x1b\[(\d+);(\d+)R/, options);

    return { row: +row, column: +column };
}

/**
 * Asks the terminal for its size in cells.
 *
 * @param options - See {@link QueryOptionsInterface}
 * @returns The rows and columns
 * @throws Error - When the input is not a terminal, or when the terminal does not answer in time
 *
 * @remarks
 * `process.stdout.rows` and `columns` already hold the size when the output is a terminal.
 * Ask the terminal when the output is redirected but the input is not, or over a connection that does not pass
 * the size on.
 *
 * @example
 * ```ts
 * await getTerminalSize(); // { rows: 40, columns: 120 }
 * ```
 *
 * @since 2.0.0
 */

export async function getTerminalSize(options?: QueryOptionsInterface): Promise<TerminalSizeInterface> {
    const [ , rows, columns ] = await query('\x1b[18t', /\x1b\[8;(\d+);(\d+)t/, options);

    return { rows: +rows, columns: +columns };
}

/**
 * Asks the terminal for the size of its text area in pixels.
 *
 * @param options - See {@link QueryOptionsInterface}
 * @returns The width and height in pixels
 * @throws Error - When the input is not a terminal, or when the terminal does not answer in time
 *
 * @remarks
 * Some terminals answer with zeros instead of staying silent, so check for a zero before dividing by it.
 *
 * @example
 * ```ts
 * await getPixelSize(); // { width: 1440, height: 960 }
 * ```
 *
 * @since 2.0.0
 */

export async function getPixelSize(options?: QueryOptionsInterface): Promise<PixelSizeInterface> {
    const [ , height, width ] = await query('\x1b[14t', /\x1b\[4;(\d+);(\d+)t/, options);

    return { width: +width, height: +height };
}

/**
 * Asks the terminal for its conformance level and the optional features it supports.
 *
 * @param options - See {@link QueryOptionsInterface}
 * @returns The level and the set of features
 * @throws Error - When the input is not a terminal, or when the terminal does not answer in time
 *
 * @remarks
 * The answer lists numbers that {@link TerminalClass} and {@link DeviceFeature} name.
 * Feature detection through this answer is more reliable than reading `TERM`,
 * which many terminals set to `xterm-256color` whatever they support.
 *
 * @example
 * ```ts
 * const { features } = await getDeviceAttributes();
 * features.has(DeviceFeature.Sixel); // whether the terminal draws images
 * ```
 *
 * @since 2.0.0
 */

export async function getDeviceAttributes(options?: QueryOptionsInterface): Promise<DeviceAttributesInterface> {
    const [ terminal, ...features ] = (await query('\x1b[c', /\x1b\[\?([\d;]*)c/, options))[1].split(';').map(Number);

    return { terminal, features: new Set(features) };
}

/**
 * Asks the terminal for its background color.
 *
 * @param options - See {@link QueryOptionsInterface}
 * @returns The color, with each channel scaled to `0`-`255`
 * @throws Error - When the input is not a terminal, or when the terminal does not answer in time
 *
 * @remarks
 * Terminals answer with one to four hex digits per channel, so each channel is scaled by its own digit count.
 * The answer may end with a bell or with `ESC \`, and both are read.
 *
 * @example
 * ```ts
 * await getBackgroundColor(); // { red: 30, green: 30, blue: 46 }
 * ```
 *
 * @see isDarkBackground
 * @since 2.0.0
 */

export async function getBackgroundColor(options?: QueryOptionsInterface): Promise<ColorInterface> {
    const pattern = /\x1b]11;rgb:([\da-f]+)\/([\da-f]+)\/([\da-f]+)(?:\x07|\x1b\\)/i;
    const [ , red, green, blue ] = await query('\x1b]11;?\x07', pattern, options);
    const scale = (digits: string): number => Math.round(parseInt(digits, 16) * 255 / (16 ** digits.length - 1));

    return { red: scale(red), green: scale(green), blue: scale(blue) };
}

/**
 * Asks the terminal whether its background is dark.
 *
 * @param options - See {@link QueryOptionsInterface}
 * @returns `true` when the background reads as dark
 * @throws Error - When the input is not a terminal, or when the terminal does not answer in time
 *
 * @remarks
 * The brightness uses the standard luma weights of 299, 587, and 114 per thousand,
 * and anything below the middle of the range reads as dark.
 * Use the answer to pick a palette that stays readable on the user's theme,
 * and fall back to a default when the query throws.
 *
 * @example
 * ```ts
 * const dark = await isDarkBackground().catch(() => true);
 * const muted = dark ? xterm.gray : xterm.darkGray;
 * ```
 *
 * @see getBackgroundColor
 * @since 2.0.0
 */

export async function isDarkBackground(options?: QueryOptionsInterface): Promise<boolean> {
    const { red, green, blue } = await getBackgroundColor(options);

    return red * 299 + green * 587 + blue * 114 < 127_500;
}
