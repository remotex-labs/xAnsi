/**
 * The settings that every terminal query takes.
 *
 * @remarks
 * Every field is optional, and the defaults ask the terminal that runs the process.
 * Pass `input` and `write` to query another terminal, or a fake one in a test.
 *
 * @example
 * ```ts
 * await getCursorPosition({ timeout: 500 });
 * ```
 *
 * @since 2.0.0
 */

export interface QueryOptionsInterface {
    /**
     * Milliseconds to wait for the answer before the query rejects.
     *
     * @remarks
     * A terminal that does not know the request never answers, so the timeout is what ends the wait.
     *
     * @defaultValue 200
     *
     * @example
     * ```ts
     * await getBackgroundColor({ timeout: 50 });
     * ```
     *
     * @since 2.0.0
     */

    timeout?: number;

    /**
     * The stream that the answer arrives on.
     *
     * @defaultValue process.stdin
     *
     * @example
     * ```ts
     * await getTerminalSize({ input: tty });
     * ```
     *
     * @since 2.0.0
     */

    input?: NodeJS.ReadStream;

    /**
     * Sends the request to the terminal.
     *
     * @defaultValue a write to `process.stdout`
     *
     * @example
     * ```ts
     * await getCursorPosition({ write: data => tty.write(data) });
     * ```
     *
     * @since 2.0.0
     */

    write?: (data: string) => unknown;
}

/**
 * The cell that the cursor is in.
 *
 * @remarks
 * Both numbers are 1-based, as the terminal reports them, so they work with `cursor.to` unchanged.
 *
 * @example
 * ```ts
 * const { row, column } = await getCursorPosition(); // { row: 12, column: 1 }
 * ```
 *
 * @since 2.0.0
 */

export interface CursorPositionInterface {
    /**
     * The row, from `1`.
     *
     * @example
     * ```ts
     * (await getCursorPosition()).row; // 12
     * ```
     *
     * @since 2.0.0
     */

    row: number;

    /**
     * The column, from `1`.
     *
     * @example
     * ```ts
     * (await getCursorPosition()).column; // 1
     * ```
     *
     * @since 2.0.0
     */

    column: number;
}

/**
 * The size of the terminal in cells.
 *
 * @remarks
 * The terminal reports rows first, as it does for every position, and the interface keeps that order.
 *
 * @example
 * ```ts
 * await getTerminalSize(); // { rows: 40, columns: 120 }
 * ```
 *
 * @since 2.0.0
 */

export interface TerminalSizeInterface {
    /**
     * The number of rows.
     *
     * @example
     * ```ts
     * (await getTerminalSize()).rows; // 40
     * ```
     *
     * @since 2.0.0
     */

    rows: number;

    /**
     * The number of columns.
     *
     * @example
     * ```ts
     * (await getTerminalSize()).columns; // 120
     * ```
     *
     * @since 2.0.0
     */

    columns: number;
}

/**
 * The size of the terminal's text area in pixels.
 *
 * @remarks
 * Divided by the size in cells, it gives the size of one cell, which is what an image protocol needs.
 *
 * @example
 * ```ts
 * await getPixelSize(); // { width: 1440, height: 960 }
 * ```
 *
 * @since 2.0.0
 */

export interface PixelSizeInterface {
    /**
     * The width in pixels.
     *
     * @example
     * ```ts
     * (await getPixelSize()).width; // 1440
     * ```
     *
     * @since 2.0.0
     */

    width: number;

    /**
     * The height in pixels.
     *
     * @example
     * ```ts
     * (await getPixelSize()).height; // 960
     * ```
     *
     * @since 2.0.0
     */

    height: number;
}

/**
 * What a terminal says about itself in its device attributes.
 *
 * @remarks
 * The features are a set, so checking for one is a single `has` call however many the terminal lists.
 *
 * @example
 * ```ts
 * await getDeviceAttributes(); // { terminal: 62, features: Set { 22, 4 } }
 * ```
 *
 * @since 2.0.0
 */

export interface DeviceAttributesInterface {
    /**
     * The conformance level, one of the {@link TerminalClass} values.
     *
     * @example
     * ```ts
     * (await getDeviceAttributes()).terminal; // 62 - a VT220
     * ```
     *
     * @since 2.0.0
     */

    terminal: number;

    /**
     * The optional features that the terminal claims, as {@link DeviceFeature} values.
     *
     * @example
     * ```ts
     * (await getDeviceAttributes()).features.has(DeviceFeature.Sixel); // true or false
     * ```
     *
     * @since 2.0.0
     */

    features: Set<number>;
}
