/**
 * The bell byte, which also ends an OSC sequence on older terminals.
 *
 * @example
 * ```ts
 * Bell.charCodeAt(0); // 7
 * ```
 *
 * @see StringTerminator
 * @since 2.0.0
 */

export const Bell = '\x07';

/**
 * The escape byte that opens every sequence.
 *
 * @example
 * ```ts
 * Escape.charCodeAt(0); // 27
 * ```
 *
 * @since 2.0.0
 */

export const Escape = '\x1b';

/**
 * The string terminator, `ESC \`, which ends an OSC sequence.
 *
 * @example
 * ```ts
 * StringTerminator; // '\x1b\\'
 * ```
 *
 * @see operatingSystemCommand
 * @since 2.0.0
 */

export const StringTerminator = '\x1b\\';

/**
 * The operating system command introducer, `ESC ]`, for titles, links, and the clipboard.
 *
 * @example
 * ```ts
 * OperatingSystemCommand; // '\x1b]'
 * ```
 *
 * @see operatingSystemCommand
 * @since 2.0.0
 */

export const OperatingSystemCommand = '\x1b]';

/**
 * The control sequence introducer, `ESC [`, for cursor, erase, style, and mode sequences.
 *
 * @example
 * ```ts
 * ControlSequenceIntroducer; // '\x1b['
 * ```
 *
 * @see controlSequence
 * @since 2.0.0
 */

export const ControlSequenceIntroducer = '\x1b[';

/**
 * The DEC private modes, toggled with `CSI ? n h` and `CSI ? n l`.
 *
 * @remarks
 * A plain object rather than an `enum`, so the module runs no code when it loads and a bundler drops it when nothing
 * reads it.
 * Unlike a `const enum`, it stays readable from a consumer that compiles with `isolatedModules`.
 * {@link privateMode} also accepts the bare number.
 *
 * @example
 * ```ts
 * privateMode(PrivateMode.BracketedPaste).open; // '\x1b[?2004h'
 * ```
 *
 * @see privateMode
 * @since 2.0.0
 */

export const PrivateMode = {
    // Cursor & display

    /**
     * The mode that makes the arrow keys send `ESC O` sequences instead of `ESC [`.
     *
     * @since 2.0.0
     */

    ApplicationCursorKeys: 1,

    /**
     * The mode that switches the screen to 132 columns.
     *
     * @since 2.0.0
     */

    Columns132: 3,

    /**
     * The mode that scrolls smoothly rather than a whole line at a time.
     *
     * @since 2.0.0
     */

    SmoothScroll: 4,

    /**
     * The mode that swaps the default foreground and background for the whole screen.
     *
     * @since 2.0.0
     */

    ReverseVideo: 5,

    /**
     * The mode that makes cursor positions count from the top of the scroll region.
     *
     * @since 2.0.0
     */

    OriginMode: 6,

    /**
     * The mode that wraps text to the next line at the right edge.
     *
     * @since 2.0.0
     */

    AutoWrap: 7,

    /**
     * The mode that repeats a key while it is held down.
     *
     * @since 2.0.0
     */

    AutoRepeat: 8,

    /**
     * The mode that makes the cursor blink.
     *
     * @since 2.0.0
     */

    CursorBlink: 12,

    /**
     * The mode that shows the cursor, which the screen turns off while it draws.
     *
     * @since 2.0.0
     */

    CursorVisible: 25,

    // Mouse tracking

    /**
     * The original X10 mouse report, button presses only.
     *
     * @since 2.0.0
     */

    MouseX10: 9,

    /**
     * The mouse report for presses and releases, which the screen turns on with `mouse` set.
     *
     * @since 2.0.0
     */

    MouseNormal: 1000,

    /**
     * The mouse report that lets the application drive text selection.
     *
     * @since 2.0.0
     */

    MouseHighlight: 1001,

    /**
     * The mouse report that adds motion while a button is held.
     *
     * @since 2.0.0
     */

    MouseButtonEvent: 1002,

    /**
     * The mouse report that adds all motion, with or without a button.
     *
     * @since 2.0.0
     */

    MouseAnyEvent: 1003,

    /**
     * The mode that reports when the terminal window gains or loses focus.
     *
     * @since 2.0.0
     */

    FocusEvents: 1004,

    /**
     * The UTF-8 encoding of mouse coordinates.
     *
     * @since 2.0.0
     */

    MouseUtf8: 1005,

    /**
     * The SGR encoding of mouse reports, which the screen parses and which has no column limit.
     *
     * @since 2.0.0
     */

    MouseSgr: 1006,

    /**
     * The mode that turns the wheel into arrow keys on the alternate screen.
     *
     * @since 2.0.0
     */

    AlternateScroll: 1007,

    /**
     * The urxvt encoding of mouse reports.
     *
     * @since 2.0.0
     */

    MouseUrxvt: 1015,

    /**
     * The SGR encoding of mouse reports, in pixels rather than cells.
     *
     * @since 2.0.0
     */

    MouseSgrPixels: 1016,

    // Screen buffers

    /**
     * The alternate screen buffer, without clearing it.
     *
     * @since 2.0.0
     */

    AlternateScreen: 47,

    /**
     * The alternate screen buffer, cleared on the way out.
     *
     * @since 2.0.0
     */

    AlternateScreenClear: 1047,

    /**
     * The mode that saves the cursor on the way in and restores it on the way out.
     *
     * @since 2.0.0
     */

    SaveCursor: 1048,

    /**
     * The alternate screen buffer together with a saved cursor, which the screen uses by default.
     *
     * @since 2.0.0
     */

    AlternateScreenSaveCursor: 1049,

    // Input / output

    /**
     * The mode that wraps pasted text in `ESC [ 200 ~` and `ESC [ 201 ~`.
     *
     * @since 2.0.0
     */

    BracketedPaste: 2004,

    /**
     * The mode that holds output until it turns off, so a frame appears all at once.
     *
     * @since 2.0.0
     */

    SynchronizedOutput: 2026
} as const;

/**
 * One of the {@link PrivateMode} numbers.
 *
 * @remarks
 * The union of the values, so a parameter typed with it accepts `PrivateMode.BracketedPaste` or `2004` alike.
 *
 * @example
 * ```ts
 * const mode: PrivateModeType = PrivateMode.MouseSgr; // 1006
 * ```
 *
 * @since 2.0.0
 */

export type PrivateModeType = typeof PrivateMode[keyof typeof PrivateMode];

/**
 * The cursor shapes that `CSI n SP q` selects.
 *
 * @remarks
 * A plain object for the same reasons as {@link PrivateMode}.
 * `Default` puts back the shape that the user configured in the terminal.
 *
 * @example
 * ```ts
 * cursor.style(CursorStyle.SteadyBar); // '\x1b[6 q'
 * ```
 *
 * @see cursor
 * @since 2.0.0
 */

export const CursorStyle = {
    /**
     * The shape that the user configured.
     *
     * @since 2.0.0
     */

    Default: 0,

    /**
     * A blinking block.
     *
     * @since 2.0.0
     */

    BlinkingBlock: 1,

    /**
     * A steady block.
     *
     * @since 2.0.0
     */

    SteadyBlock: 2,

    /**
     * A blinking underline.
     *
     * @since 2.0.0
     */

    BlinkingUnderline: 3,

    /**
     * A steady underline.
     *
     * @since 2.0.0
     */

    SteadyUnderline: 4,

    /**
     * A blinking vertical bar.
     *
     * @since 2.0.0
     */

    BlinkingBar: 5,

    /**
     * A steady vertical bar.
     *
     * @since 2.0.0
     */

    SteadyBar: 6
} as const;

/**
 * One of the {@link CursorStyle} numbers.
 *
 * @example
 * ```ts
 * const shape: CursorStyleType = CursorStyle.BlinkingBar; // 5
 * ```
 *
 * @since 2.0.0
 */

export type CursorStyleType = typeof CursorStyle[keyof typeof CursorStyle];

/**
 * The conformance levels that a terminal reports as the first number of its device attributes.
 *
 * @remarks
 * Almost every modern emulator answers as a VT220 or later, so the level says less about the terminal than the
 * features that follow it in the same report.
 *
 * @example
 * ```ts
 * (await getDeviceAttributes()).terminal === TerminalClass.VT220; // true in xterm
 * ```
 *
 * @see getDeviceAttributes
 * @since 2.0.0
 */

export const TerminalClass = {
    /**
     * A VT100.
     *
     * @since 2.0.0
     */

    VT100: 1,

    /**
     * A VT102.
     *
     * @since 2.0.0
     */

    VT102: 6,

    /**
     * A VT220.
     *
     * @since 2.0.0
     */

    VT220: 62,

    /**
     * A VT320.
     *
     * @since 2.0.0
     */

    VT320: 63,

    /**
     * A VT420.
     *
     * @since 2.0.0
     */

    VT420: 64,

    /**
     * A VT500 series terminal.
     *
     * @since 2.0.0
     */

    VT500: 65
} as const;

/**
 * The optional features that a terminal lists after its conformance level.
 *
 * @remarks
 * A feature on the list is one the terminal claims, which is a stronger signal than its name or its `TERM` value.
 * `Sixel` is the usual reason to read the list, since it says whether the terminal can draw images.
 *
 * @example
 * ```ts
 * (await getDeviceAttributes()).features.has(DeviceFeature.Sixel); // true in a terminal that draws images
 * ```
 *
 * @see getDeviceAttributes
 * @since 2.0.0
 */

export const DeviceFeature = {
    /**
     * Has 132 columns.
     *
     * @since 2.0.0
     */

    Columns132: 1,

    /**
     * Has a printer port.
     *
     * @since 2.0.0
     */

    Printer: 2,

    /**
     * Draws sixel graphics.
     *
     * @since 2.0.0
     */

    Sixel: 4,

    /**
     * Has selective erase.
     *
     * @since 2.0.0
     */

    SelectiveErase: 6,

    /**
     * Has national replacement character sets.
     *
     * @since 2.0.0
     */

    Nrcs: 9,

    /**
     * Has the technical character set.
     *
     * @since 2.0.0
     */

    TechnicalCharset: 15,

    /**
     * Has window controls.
     *
     * @since 2.0.0
     */

    Windowing: 18,

    /**
     * Scrolls horizontally.
     *
     * @since 2.0.0
     */

    HorizontalScrolling: 21,

    /**
     * Draws ANSI color.
     *
     * @since 2.0.0
     */

    AnsiColor: 22,

    /**
     * Edits rectangular areas.
     *
     * @since 2.0.0
     */

    RectangularEditing: 28
} as const;
