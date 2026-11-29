/**
 * Globals
 */

declare global {
    /**
     * The global switch that turns every {@link xterm} chain into plain text.
     *
     * @defaultValue undefined
     *
     * @remarks
     * When it is `true`, every chain returns its text unstyled, following the NO_COLOR convention.
     * The chain reads this global and never reads `process.env.NO_COLOR`,
     * so a program that honors the environment variable copies it across at startup.
     *
     * @example
     * ```ts
     * globalThis.NO_COLOR = process.env.NO_COLOR ? true : undefined;
     * xterm.red('plain'); // 'plain'
     * ```
     *
     * @see https://no-color.org/
     * @since 1.0.0
     */

    var NO_COLOR: true | undefined;
}

export {};
