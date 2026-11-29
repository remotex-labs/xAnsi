/**
 * The three components of a 24-bit color.
 *
 * @remarks
 * Each component is a byte from `0` to `255`.
 * {@link parseHex} produces this shape and {@link hex} consumes it,
 * and a computed value goes through {@link channel} before it reaches a sequence.
 *
 * @example
 * ```ts
 * const orange: ColorInterface = { red: 255, green: 85, blue: 0 };
 * hex(orange); // 'ff5500'
 * ```
 *
 * @see hex
 * @see parseHex
 *
 * @since 2.0.0
 */

export interface ColorInterface {
    /**
     * The red component, from `0` to `255`.
     *
     * @example
     * ```ts
     * parseHex('#f50').red; // 255
     * ```
     *
     * @since 2.0.0
     */

    red: number;

    /**
     * The green component, from `0` to `255`.
     *
     * @example
     * ```ts
     * parseHex('#f50').green; // 85
     * ```
     *
     * @since 2.0.0
     */

    green: number;

    /**
     * The blue component, from `0` to `255`.
     *
     * @example
     * ```ts
     * parseHex('#f50').blue; // 0
     * ```
     *
     * @since 2.0.0
     */

    blue: number;
}
