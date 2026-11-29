/**
 * Type-only imports erased during TypeScript compilation.
 */

import type { AnsiChainableBuilderType } from '@services/interfaces/xterm-service.interface';
import type { AnsiBgChainType, ChainInterface } from '@services/interfaces/xterm-service.interface';
import type { AnsiFgChainType, AnsiModChainType } from '@services/interfaces/xterm-service.interface';

/**
 * Imports
 */

import { channel, parseHex } from '@components/color.component';

/**
 * Reopens the outer style after every closing sequence that the chain owns.
 *
 * @param text - The text to scan, already known to hold an escape
 * @param open - The opening sequences the chain carries, in order
 * @param close - The closing sequences the chain carries, in reverse order
 * @returns The text with the outer style reopened after each of the chain's own closing sequences
 *
 * @remarks
 * A nested chain ends its styles with a reset, and that reset would otherwise run to the end of the outer text.
 * Reading `close` forward and `open` backward pairs each sequence with its partner, so the outer style is put
 * back wherever an inner one closed it.
 *
 * The inner reset stays in place and the outer opening follows it.
 * Two styles can share one reset, as `bold` and `dim` share `22`,
 * so replacing the reset would leave the inner style switched on for the rest of the outer text.
 *
 * Only a sequence the chain itself owns is touched, which leaves an inner style the chain never applied to
 * reset the way its own author wrote it.
 *
 * @example
 * ```ts
 * restore('\x1b[32mHello\x1b[39m World', '\x1b[31m', '\x1b[39m');
 * // '\x1b[32mHello\x1b[39m\x1b[31m World' - the outer red resumes after the inner reset
 * ```
 *
 * @see derive
 * @since 2.0.0
 */

export function restore(text: string, open: string, close: string): string {
    let end = open.length;
    let start = 0;

    while (start < close.length) {
        const next = close.indexOf('\x1b[', start + 2);
        const stop = next < 0 ? close.length : next;
        const prev = open.lastIndexOf('\x1b[', end - 1);

        const closing = close.slice(start, stop);

        text = text.replaceAll(closing, closing + open.slice(prev, end));
        start = stop;
        end = prev;
    }

    return text;
}

/**
 * Derives a chain that adds one style to what its parent already carries.
 *
 * @typeParam T - The chain type the caller declares, narrowed by what the new style rules out
 * @param parent - The chain the style extends, or {@link xterm} for the first step
 * @param styleOpen - The opening sequence this step contributes
 * @param styleClose - The closing sequence this step contributes
 * @returns A callable chain that also offers every style it may still take
 *
 * @remarks
 * A chain holds its state as two finished strings rather than as a list of codes, so a call concatenates three
 * strings and builds no escape of its own.
 * Its prototype is {@link xterm}, which puts every style one ordinary property lookup away and leaves the
 * function and its two strings as the whole cost of a step.
 *
 * An empty string comes back empty, so styling a blank cell writes nothing.
 * A call whose text already holds an escape goes through {@link restore} first.
 * That check runs only when an escape is present, so plain text stays on the three-string path, as does a lone
 * string argument, which is passed through rather than joined.
 *
 * @example
 * ```ts
 * const red = derive(xterm, '\x1b[31m', '\x1b[39m');
 * red('error');      // '\x1b[31merror\x1b[39m'
 * red.bold('error'); // '\x1b[31m\x1b[1merror\x1b[22m\x1b[39m'
 * ```
 *
 * @see fg
 * @see xterm
 * @see restore
 *
 * @since 2.0.0
 */

export function derive<T = AnsiChainableBuilderType>(parent: unknown, styleOpen: string, styleClose: string): T {
    const state = <ChainInterface> parent;
    const open = (state.open ?? '') + styleOpen;
    const close = styleClose + (state.close ?? '');

    const chain = <ChainInterface> function (...args: Array<unknown>): string {
        const head = args[0];
        let text: string;

        if (Array.isArray(head)) {
            text = <string> head[0];
            for (let i = 1; i < args.length; i++) text += String(args[i] ?? '') + <string> head[i];
        } else text = args.length === 1 ? <string> head : args.join(' ');

        if (text === '' || globalThis.NO_COLOR) return text;
        if (text.includes('\x1b[')) text = restore(text, open, close);

        return open + text + close;
    };

    Object.setPrototypeOf(chain, xterm);
    chain.open = open;
    chain.close = close;

    return <T> <unknown> chain;
}

/**
 * The chains already built straight off {@link xterm}, keyed by their opening sequence.
 *
 * @remarks
 * The table starts out unset and fills on the first named style that a caller reads from the root,
 * so importing the module allocates nothing.
 * Only named styles land here. A hex or RGB color can take any of sixteen million values, so it never caches.
 *
 * @since 2.0.0
 */

let roots: Record<string, unknown> | undefined;

/**
 * Derives a named style, reusing the chain when the parent is {@link xterm} itself.
 *
 * @typeParam T - The chain type the caller declares
 * @param parent - The chain the style extends
 * @param styleOpen - The opening sequence of the style
 * @param styleClose - The closing sequence of the style
 * @returns The cached root chain, or a fresh chain for a deeper parent
 *
 * @remarks
 * A getter builds a function each time someone reads it, which turns `xterm.red` inside a render loop into an
 * allocation per frame.
 * Caching the first step makes every root read after the first one free.
 * A deeper chain still derives fresh, since its parent is itself a new value.
 *
 * @example
 * ```ts
 * step(xterm, '\x1b[31m', '\x1b[39m') === step(xterm, '\x1b[31m', '\x1b[39m'); // true
 * ```
 *
 * @see derive
 * @since 2.0.0
 */

export function step<T>(parent: unknown, styleOpen: string, styleClose: string): T {
    if (parent !== xterm) return derive<T>(parent, styleOpen, styleClose);

    return <T> ((roots ??= {})[styleOpen] ??= derive(parent, styleOpen, styleClose));
}

/**
 * Derives a chain carrying a foreground color.
 *
 * @typeParam T - The chain type the caller declares, narrowed by what the color rules out
 * @param parent - The chain the color extends
 * @param open - The opening sequence for the color
 * @returns A chain carrying the color on top of what it already held
 *
 * @remarks
 * Every foreground color closes through the same sequence, so naming it once here keeps it off the accessors
 * that read it.
 * The step goes through {@link step}, so a color read straight off the root reuses one chain.
 *
 * @example
 * ```ts
 * fg(xterm, '\x1b[31m')('stop'); // '\x1b[31mstop\x1b[39m'
 * ```
 *
 * @see bg
 * @see derive
 *
 * @since 2.0.0
 */

export function fg<T>(parent: unknown, open: string): T {
    return step<T>(parent, open, '\x1b[39m');
}

/**
 * Derives a chain carrying a background color.
 *
 * @typeParam T - The chain type the caller declares, narrowed by what the color rules out
 * @param parent - The chain the color extends
 * @param open - The opening sequence for the color
 * @returns A chain carrying the color on top of what it already held
 *
 * @remarks
 * Every background color closes through the same sequence, so naming it once here keeps it off the accessors
 * that read it.
 * The step goes through {@link step}, so a color read straight off the root reuses one chain.
 *
 * @example
 * ```ts
 * bg(xterm, '\x1b[41m')('stop'); // '\x1b[41mstop\x1b[49m'
 * ```
 *
 * @see fg
 * @see derive
 *
 * @since 2.0.0
 */

export function bg<T>(parent: unknown, open: string): T {
    return step<T>(parent, open, '\x1b[49m');
}

/**
 * Derives a chain carrying a 24-bit color.
 *
 * @typeParam T - The chain type the caller declares, narrowed by what the color rules out
 * @param parent - The chain the color extends
 * @param code - `38` for a foreground color, `48` for a background one
 * @param r - The red component, rounded and clamped to `0`-`255`
 * @param g - The green component, rounded and clamped to `0`-`255`
 * @param b - The blue component, rounded and clamped to `0`-`255`
 * @returns A chain carrying the color on top of what it already held
 * @throws Error - When a component is not a finite number
 *
 * @remarks
 * The check runs where the chain is built rather than where it is called, so a bad component reports at its own
 * call site instead of surfacing as a garbled line further down.
 * A component that is finite but outside the range is clamped rather than rejected, which keeps a computed color
 * from emitting a sequence no terminal can read.
 * The chain derives directly rather than through {@link step},
 * since a cache keyed on any of sixteen million colors would only grow.
 *
 * @example
 * ```ts
 * rgbChain(xterm, 38, 255, 100, 50)('hot'); // '\x1b[38;2;255;100;50mhot\x1b[39m'
 * ```
 *
 * @see hexChain
 * @since 2.0.0
 */

export function rgbChain<T>(parent: unknown, code: 38 | 48, r: number, g: number, b: number): T {
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b))
        throw new Error(`RGB values must be numbers, received: r=${ r }, g=${ g }, b=${ b }`);

    const open = `\x1b[${ code };2;${ channel(r) };${ channel(g) };${ channel(b) }m`;

    return derive<T>(parent, open, code === 38 ? '\x1b[39m' : '\x1b[49m');
}

/**
 * Derives a chain carrying a hexadecimal color.
 *
 * @typeParam T - The chain type the caller declares, narrowed by what the color rules out
 * @param parent - The chain the color extends
 * @param code - `38` for a foreground color, `48` for a background one
 * @param hex - A 3 or 6 digit hexadecimal color, with or without the leading `#`
 * @returns A chain carrying the color on top of what it already held
 * @throws Error - When the string is not 3 or 6 hexadecimal digits
 *
 * @remarks
 * The parsing itself lives in {@link parseHex}, which the sequence builders share, so a hex color reads the same
 * way wherever the library accepts one.
 *
 * @example
 * ```ts
 * hexChain(xterm, 38, '#f50')('warm'); // '\x1b[38;2;255;85;0mwarm\x1b[39m'
 * ```
 *
 * @see rgbChain
 * @since 2.0.0
 */

export function hexChain<T>(parent: unknown, code: 38 | 48, hex: string): T {
    const { red, green, blue } = parseHex(hex);

    return rgbChain<T>(parent, code, red, green, blue);
}

/**
 * The chainable entry point for styling terminal text.
 *
 * @remarks
 * Every accessor returns a chain, and calling one wraps its argument.
 * A named style read straight off the root returns the same cached chain each time,
 * while a deeper step builds a new one, so a chain such as `xterm.bold.red` is worth naming and reusing.
 * A chain is also a tag function, which lets an interpolated string carry the styling inline.
 *
 * Every chain takes this object as its prototype, so one set of accessors serves the first step of a chain and
 * every step after it alike.
 * The escape sequences are literals inside the accessors, which keeps a lookup table out of the bundle.
 *
 * The type tracks which foreground color, which background color, and which modifiers a chain already carries,
 * and drops whatever would only repeat one.
 * That constraint lives entirely in the type and costs nothing at run time.
 *
 * A chain nests. Where its text already holds styling, the chain puts its own styles back after the inner reset
 * rather than letting that reset run to the end of the line.
 *
 * With `globalThis.NO_COLOR` set, a call returns its argument unchanged and leaves the escape sequences out.
 *
 * @example
 * ```ts
 * xterm.red('This text is red');    // '\x1b[31mThis text is red\x1b[39m'
 * xterm.bold.yellow('Bold yellow'); // '\x1b[1m\x1b[33mBold yellow\x1b[39m\x1b[22m'
 * xterm.cyan('Hello', 'world');     // '\x1b[36mHello world\x1b[39m'
 * xterm.green`Done in ${ 412 }ms`;  // '\x1b[32mDone in 412ms\x1b[39m'
 * xterm.rgb(255, 100, 50)('Warm');  // '\x1b[38;2;255;100;50mWarm\x1b[39m'
 *
 * // The outer red resumes after the inner reset rather than falling back to the default
 * xterm.bgBlue.red.bold(`${ xterm.green('Hello') } World`);
 * ```
 *
 * @see derive
 * @see AnsiChainableBuilderType
 *
 * @since 2.0.0
 */

export const xterm = {
    /* Modifiers */

    /**
     * The dim modifier.
     *
     * @example
     * ```ts
     * xterm.dim('text'); // '\x1b[2mtext\x1b[22m'
     * ```
     *
     * @since 2.0.0
     */

    get dim(): AnsiModChainType<'dim'> { return step(this, '\x1b[2m', '\x1b[22m'); },

    /**
     * The bold modifier.
     *
     * @example
     * ```ts
     * xterm.bold('text'); // '\x1b[1mtext\x1b[22m'
     * ```
     *
     * @since 2.0.0
     */

    get bold(): AnsiModChainType<'bold'> { return step(this, '\x1b[1m', '\x1b[22m'); },

    /**
     * The full reset around the text.
     *
     * @example
     * ```ts
     * xterm.reset('text'); // '\x1b[0mtext\x1b[0m'
     * ```
     *
     * @since 2.0.0
     */

    get reset(): AnsiModChainType<'reset'> { return step(this, '\x1b[0m', '\x1b[0m'); },

    /**
     * The hidden modifier.
     *
     * @example
     * ```ts
     * xterm.hidden('text'); // '\x1b[8mtext\x1b[28m'
     * ```
     *
     * @since 2.0.0
     */

    get hidden(): AnsiModChainType<'hidden'> { return step(this, '\x1b[8m', '\x1b[28m'); },

    /**
     * The inverse modifier.
     *
     * @example
     * ```ts
     * xterm.inverse('text'); // '\x1b[7mtext\x1b[27m'
     * ```
     *
     * @since 2.0.0
     */

    get inverse(): AnsiModChainType<'inverse'> { return step(this, '\x1b[7m', '\x1b[27m'); },

    /* Foreground colors */

    /**
     * The red foreground color.
     *
     * @example
     * ```ts
     * xterm.red('text'); // '\x1b[31mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get red(): AnsiFgChainType { return fg(this, '\x1b[31m'); },

    /**
     * The gray foreground color.
     *
     * @example
     * ```ts
     * xterm.gray('text'); // '\x1b[90mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get gray(): AnsiFgChainType { return fg(this, '\x1b[90m'); },

    /**
     * The blue foreground color.
     *
     * @example
     * ```ts
     * xterm.blue('text'); // '\x1b[34mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get blue(): AnsiFgChainType { return fg(this, '\x1b[34m'); },

    /**
     * The cyan foreground color.
     *
     * @example
     * ```ts
     * xterm.cyan('text'); // '\x1b[36mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get cyan(): AnsiFgChainType { return fg(this, '\x1b[36m'); },

    /**
     * The black foreground color.
     *
     * @example
     * ```ts
     * xterm.black('text'); // '\x1b[30mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get black(): AnsiFgChainType { return fg(this, '\x1b[30m'); },

    /**
     * The white foreground color.
     *
     * @example
     * ```ts
     * xterm.white('text'); // '\x1b[37mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get white(): AnsiFgChainType { return fg(this, '\x1b[37m'); },

    /**
     * The green foreground color.
     *
     * @example
     * ```ts
     * xterm.green('text'); // '\x1b[32mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get green(): AnsiFgChainType { return fg(this, '\x1b[32m'); },

    /**
     * The yellow foreground color.
     *
     * @example
     * ```ts
     * xterm.yellow('text'); // '\x1b[33mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get yellow(): AnsiFgChainType { return fg(this, '\x1b[33m'); },

    /**
     * The magenta foreground color.
     *
     * @example
     * ```ts
     * xterm.magenta('text'); // '\x1b[35mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get magenta(): AnsiFgChainType { return fg(this, '\x1b[35m'); },

    /**
     * The bright red foreground color.
     *
     * @example
     * ```ts
     * xterm.redBright('text'); // '\x1b[91mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get redBright(): AnsiFgChainType { return fg(this, '\x1b[91m'); },

    /**
     * The bright blue foreground color.
     *
     * @example
     * ```ts
     * xterm.blueBright('text'); // '\x1b[94mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get blueBright(): AnsiFgChainType { return fg(this, '\x1b[94m'); },

    /**
     * The bright cyan foreground color.
     *
     * @example
     * ```ts
     * xterm.cyanBright('text'); // '\x1b[96mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get cyanBright(): AnsiFgChainType { return fg(this, '\x1b[96m'); },

    /**
     * The bright white foreground color.
     *
     * @example
     * ```ts
     * xterm.whiteBright('text'); // '\x1b[97mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get whiteBright(): AnsiFgChainType { return fg(this, '\x1b[97m'); },

    /**
     * The bright green foreground color.
     *
     * @example
     * ```ts
     * xterm.greenBright('text'); // '\x1b[92mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get greenBright(): AnsiFgChainType { return fg(this, '\x1b[92m'); },

    /**
     * The bright black foreground color.
     *
     * @example
     * ```ts
     * xterm.blackBright('text'); // '\x1b[90mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get blackBright(): AnsiFgChainType { return fg(this, '\x1b[90m'); },

    /**
     * The bright yellow foreground color.
     *
     * @example
     * ```ts
     * xterm.yellowBright('text'); // '\x1b[93mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get yellowBright(): AnsiFgChainType { return fg(this, '\x1b[93m'); },

    /**
     * The bright magenta foreground color.
     *
     * @example
     * ```ts
     * xterm.magentaBright('text'); // '\x1b[95mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get magentaBright(): AnsiFgChainType { return fg(this, '\x1b[95m'); },

    /**
     * The dark gray foreground color.
     *
     * @example
     * ```ts
     * xterm.darkGray('text'); // '\x1b[38;5;238mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get darkGray(): AnsiFgChainType { return fg(this, '\x1b[38;5;238m'); },

    /**
     * The light gray foreground color.
     *
     * @example
     * ```ts
     * xterm.lightGray('text'); // '\x1b[38;5;252mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get lightGray(): AnsiFgChainType { return fg(this, '\x1b[38;5;252m'); },

    /**
     * The light cyan foreground color.
     *
     * @example
     * ```ts
     * xterm.lightCyan('text'); // '\x1b[38;5;81mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get lightCyan(): AnsiFgChainType { return fg(this, '\x1b[38;5;81m'); },

    /**
     * The light coral foreground color.
     *
     * @example
     * ```ts
     * xterm.lightCoral('text'); // '\x1b[38;5;203mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get lightCoral(): AnsiFgChainType { return fg(this, '\x1b[38;5;203m'); },

    /**
     * The olive green foreground color.
     *
     * @example
     * ```ts
     * xterm.oliveGreen('text'); // '\x1b[38;5;149mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get oliveGreen(): AnsiFgChainType { return fg(this, '\x1b[38;5;149m'); },

    /**
     * The deep orange foreground color.
     *
     * @example
     * ```ts
     * xterm.deepOrange('text'); // '\x1b[38;5;166mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get deepOrange(): AnsiFgChainType { return fg(this, '\x1b[38;5;166m'); },

    /**
     * The bright pink foreground color.
     *
     * @example
     * ```ts
     * xterm.brightPink('text'); // '\x1b[38;5;197mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get brightPink(): AnsiFgChainType { return fg(this, '\x1b[38;5;197m'); },

    /**
     * The light orange foreground color.
     *
     * @example
     * ```ts
     * xterm.lightOrange('text'); // '\x1b[38;5;215mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get lightOrange(): AnsiFgChainType { return fg(this, '\x1b[38;5;215m'); },

    /**
     * The burnt orange foreground color.
     *
     * @example
     * ```ts
     * xterm.burntOrange('text'); // '\x1b[38;5;208mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get burntOrange(): AnsiFgChainType { return fg(this, '\x1b[38;5;208m'); },

    /**
     * The light yellow foreground color.
     *
     * @example
     * ```ts
     * xterm.lightYellow('text'); // '\x1b[38;5;230mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get lightYellow(): AnsiFgChainType { return fg(this, '\x1b[38;5;230m'); },

    /**
     * The canary yellow foreground color.
     *
     * @example
     * ```ts
     * xterm.canaryYellow('text'); // '\x1b[38;5;227mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get canaryYellow(): AnsiFgChainType { return fg(this, '\x1b[38;5;227m'); },

    /**
     * The light goldenrod yellow foreground color.
     *
     * @example
     * ```ts
     * xterm.lightGoldenrodYellow('text'); // '\x1b[38;5;221mtext\x1b[39m'
     * ```
     *
     * @since 2.0.0
     */

    get lightGoldenrodYellow(): AnsiFgChainType { return fg(this, '\x1b[38;5;221m'); },

    /* Background colors */

    /**
     * The red background color.
     *
     * @example
     * ```ts
     * xterm.bgRed('text'); // '\x1b[41mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgRed(): AnsiBgChainType { return bg(this, '\x1b[41m'); },

    /**
     * The blue background color.
     *
     * @example
     * ```ts
     * xterm.bgBlue('text'); // '\x1b[44mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgBlue(): AnsiBgChainType { return bg(this, '\x1b[44m'); },

    /**
     * The cyan background color.
     *
     * @example
     * ```ts
     * xterm.bgCyan('text'); // '\x1b[46mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgCyan(): AnsiBgChainType { return bg(this, '\x1b[46m'); },

    /**
     * The gray background color.
     *
     * @example
     * ```ts
     * xterm.bgGray('text'); // '\x1b[100mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgGray(): AnsiBgChainType { return bg(this, '\x1b[100m'); },

    /**
     * The black background color.
     *
     * @example
     * ```ts
     * xterm.bgBlack('text'); // '\x1b[40mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgBlack(): AnsiBgChainType { return bg(this, '\x1b[40m'); },

    /**
     * The green background color.
     *
     * @example
     * ```ts
     * xterm.bgGreen('text'); // '\x1b[42mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgGreen(): AnsiBgChainType { return bg(this, '\x1b[42m'); },

    /**
     * The white background color.
     *
     * @example
     * ```ts
     * xterm.bgWhite('text'); // '\x1b[47mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgWhite(): AnsiBgChainType { return bg(this, '\x1b[47m'); },

    /**
     * The yellow background color.
     *
     * @example
     * ```ts
     * xterm.bgYellow('text'); // '\x1b[43mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgYellow(): AnsiBgChainType { return bg(this, '\x1b[43m'); },

    /**
     * The magenta background color.
     *
     * @example
     * ```ts
     * xterm.bgMagenta('text'); // '\x1b[45mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgMagenta(): AnsiBgChainType { return bg(this, '\x1b[45m'); },

    /**
     * The bright red background color.
     *
     * @example
     * ```ts
     * xterm.bgRedBright('text'); // '\x1b[101mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgRedBright(): AnsiBgChainType { return bg(this, '\x1b[101m'); },

    /**
     * The bright blue background color.
     *
     * @example
     * ```ts
     * xterm.bgBlueBright('text'); // '\x1b[104mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgBlueBright(): AnsiBgChainType { return bg(this, '\x1b[104m'); },

    /**
     * The bright cyan background color.
     *
     * @example
     * ```ts
     * xterm.bgCyanBright('text'); // '\x1b[106mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgCyanBright(): AnsiBgChainType { return bg(this, '\x1b[106m'); },

    /**
     * The bright black background color.
     *
     * @example
     * ```ts
     * xterm.bgBlackBright('text'); // '\x1b[100mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgBlackBright(): AnsiBgChainType { return bg(this, '\x1b[100m'); },

    /**
     * The bright white background color.
     *
     * @example
     * ```ts
     * xterm.bgWhiteBright('text'); // '\x1b[107mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgWhiteBright(): AnsiBgChainType { return bg(this, '\x1b[107m'); },

    /**
     * The bright green background color.
     *
     * @example
     * ```ts
     * xterm.bgGreenBright('text'); // '\x1b[102mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgGreenBright(): AnsiBgChainType { return bg(this, '\x1b[102m'); },

    /**
     * The bright yellow background color.
     *
     * @example
     * ```ts
     * xterm.bgYellowBright('text'); // '\x1b[103mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgYellowBright(): AnsiBgChainType { return bg(this, '\x1b[103m'); },

    /**
     * The bright magenta background color.
     *
     * @example
     * ```ts
     * xterm.bgMagentaBright('text'); // '\x1b[105mtext\x1b[49m'
     * ```
     *
     * @since 2.0.0
     */

    get bgMagentaBright(): AnsiBgChainType { return bg(this, '\x1b[105m'); },

    /* True color */

    /**
     * Applies a hexadecimal foreground color.
     *
     * @param color - A 3 or 6 digit hexadecimal color, with or without the leading `#`
     * @returns A chain carrying the color
     * @throws Error - When the string is not 3 or 6 hexadecimal digits
     *
     * @remarks
     * The string is read when the chain is built, so a malformed color throws at its own call site.
     * The color goes out as a 24-bit sequence, which a terminal without true color approximates.
     *
     * @example
     * ```ts
     * xterm.hex('#ff5500')('Warm'); // '\x1b[38;2;255;85;0mWarm\x1b[39m'
     * ```
     *
     * @see bgHex
     * @since 2.0.0
     */

    hex(color: string): AnsiFgChainType { return hexChain(this, 38, color); },

    /**
     * Applies a hexadecimal background color.
     *
     * @param color - A 3 or 6 digit hexadecimal color, with or without the leading `#`
     * @returns A chain carrying the color
     * @throws Error - When the string is not 3 or 6 hexadecimal digits
     *
     * @remarks
     * The string is read when the chain is built, so a malformed color throws at its own call site.
     * The color goes out as a 24-bit sequence, which a terminal without true color approximates.
     *
     * @example
     * ```ts
     * xterm.bgHex('#003366')('Cool'); // '\x1b[48;2;0;51;102mCool\x1b[49m'
     * ```
     *
     * @see hex
     * @since 2.0.0
     */

    bgHex(color: string): AnsiBgChainType { return hexChain(this, 48, color); },

    /**
     * Applies a 24-bit foreground color.
     *
     * @param r - The red component, `0`-`255`
     * @param g - The green component, `0`-`255`
     * @param b - The blue component, `0`-`255`
     * @returns A chain carrying the color
     * @throws Error - When a component is not a finite number
     *
     * @remarks
     * A finite component outside `0`-`255` is rounded and clamped rather than rejected.
     * The color goes out as a 24-bit sequence, which a terminal without true color approximates.
     *
     * @example
     * ```ts
     * xterm.rgb(255, 100, 50)('Warm'); // '\x1b[38;2;255;100;50mWarm\x1b[39m'
     * ```
     *
     * @see bgRgb
     * @since 2.0.0
     */

    rgb(r: number, g: number, b: number): AnsiFgChainType { return rgbChain(this, 38, r, g, b); },

    /**
     * Applies a 24-bit background color.
     *
     * @param r - The red component, `0`-`255`
     * @param g - The green component, `0`-`255`
     * @param b - The blue component, `0`-`255`
     * @returns A chain carrying the color
     * @throws Error - When a component is not a finite number
     *
     * @remarks
     * A finite component outside `0`-`255` is rounded and clamped rather than rejected.
     * The color goes out as a 24-bit sequence, which a terminal without true color approximates.
     *
     * @example
     * ```ts
     * xterm.bgRgb(0, 51, 102)('Cool'); // '\x1b[48;2;0;51;102mCool\x1b[49m'
     * ```
     *
     * @see rgb
     * @since 2.0.0
     */

    bgRgb(r: number, g: number, b: number): AnsiBgChainType { return rgbChain(this, 48, r, g, b); }
} as const;
