/**
 * The pair of sequences that turn a private mode on and off.
 *
 * @remarks
 * It has the same `open` and `close` shape as an {@link xterm} chain.
 * Writing `open` now and keeping `close` for later is all that it takes to undo a mode,
 * which is how a {@link Screen} restores the terminal.
 *
 * @example
 * ```ts
 * const paste: TogglePrivateModeInterface = privateMode(2004);
 * paste.open;  // '\x1b[?2004h'
 * paste.close; // '\x1b[?2004l'
 * ```
 *
 * @see privateMode
 * @since 2.0.0
 */

export interface TogglePrivateModeInterface {
    /**
     * The sequence that turns the mode on, `CSI ? n h`.
     *
     * @example
     * ```ts
     * privateMode(25).open; // '\x1b[?25h' - shows the cursor
     * ```
     *
     * @since 2.0.0
     */

    readonly open: string;

    /**
     * The sequence that turns the mode off, `CSI ? n l`.
     *
     * @example
     * ```ts
     * privateMode(25).close; // '\x1b[?25l' - hides the cursor
     * ```
     *
     * @since 2.0.0
     */

    readonly close: string;
}
