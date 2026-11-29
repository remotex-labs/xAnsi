/**
 * One item of a {@link List}.
 *
 * @typeParam T - The type of the value that the list reports for the item
 *
 * @remarks
 * A plain string item is the same as an option with only a label.
 * Use the object form when the list should report something other than the label,
 * or when an item should stay visible but out of reach.
 *
 * @example
 * ```ts
 * const list = new List<number>([ { label: 'One', value: 1 }, { label: 'Two', value: 2, disabled: true } ]);
 * list.value; // 1
 * ```
 *
 * @since 2.0.0
 */

export interface OptionInterface<T = string> {
    /**
     * The text that the list shows for the item.
     *
     * @example
     * ```ts
     * const option: OptionInterface = { label: 'Deploy' };
     * ```
     *
     * @since 2.0.0
     */

    label: string;

    /**
     * The value that the list reports, which defaults to the label.
     *
     * @example
     * ```ts
     * const option: OptionInterface<number> = { label: 'Port 80', value: 80 };
     * ```
     *
     * @since 2.0.0
     */

    value?: T;

    /**
     * Whether the cursor skips the item.
     *
     * @remarks
     * A disabled item still draws, in a dim color, so the reader sees that the choice exists.
     *
     * @example
     * ```ts
     * const option: OptionInterface = { label: 'Publish', disabled: true };
     * ```
     *
     * @since 2.0.0
     */

    disabled?: boolean;
}
