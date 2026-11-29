/**
 * Type-only imports erased during TypeScript compilation.
 */

import type { ChainInterface } from '@services/interfaces/xterm-service.interface';

/**
 * Imports
 */

import { bg, derive, fg, hexChain, restore, rgbChain, step, xterm } from '@services/xterm.service';

/**
 * Tests
 */

const styles = <Record<string, ChainInterface>> <unknown> xterm;

describe('restore', () => {
    test('should reopen the outer style after a closing sequence the chain owns', () => {
        expect(restore('\x1b[32mHello\x1b[39m World', '\x1b[31m', '\x1b[39m')).toBe('\x1b[32mHello\x1b[39m\x1b[31m World');
    });

    test('should pair each close with its own open in a multi-style chain', () => {
        const text = 'a\x1b[39mb\x1b[49mc';

        expect(restore(text, '\x1b[44m\x1b[31m', '\x1b[39m\x1b[49m')).toBe('a\x1b[39m\x1b[31mb\x1b[49m\x1b[44mc');
    });

    test('should leave a close that the chain does not own untouched', () => {
        expect(restore('a\x1b[27mb', '\x1b[31m', '\x1b[39m')).toBe('a\x1b[27mb');
    });

    test('should reopen the outer style after every occurrence of the close', () => {
        expect(restore('\x1b[39ma\x1b[39m', '\x1b[31m', '\x1b[39m')).toBe('\x1b[39m\x1b[31ma\x1b[39m\x1b[31m');
    });
});

describe('derive', () => {
    test('should wrap text in the open and close sequences it is given', () => {
        const chain = derive<ChainInterface>(xterm, '\x1b[31m', '\x1b[39m');

        expect(chain('x')).toBe('\x1b[31mx\x1b[39m');
        expect(chain.open).toBe('\x1b[31m');
        expect(chain.close).toBe('\x1b[39m');
    });

    test('should add its style inside what the parent carries', () => {
        const parent = derive<ChainInterface>(xterm, '\x1b[31m', '\x1b[39m');
        const chain = derive<ChainInterface>(parent, '\x1b[1m', '\x1b[22m');

        expect(chain('x')).toBe('\x1b[31m\x1b[1mx\x1b[22m\x1b[39m');
    });

    test('should take xterm as its prototype so every style is reachable', () => {
        const chain = derive<ChainInterface>(xterm, '\x1b[31m', '\x1b[39m');

        expect(Object.getPrototypeOf(chain)).toBe(xterm);
    });

    test('should build a new chain on every call', () => {
        expect(derive(xterm, '\x1b[31m', '\x1b[39m')).not.toBe(derive(xterm, '\x1b[31m', '\x1b[39m'));
    });
});

describe('step', () => {
    test('should reuse the chain built straight off xterm', () => {
        expect(step(xterm, '\x1b[95m', '\x1b[39m')).toBe(step(xterm, '\x1b[95m', '\x1b[39m'));
    });

    test('should build a fresh chain off any other parent', () => {
        const parent = xterm.red;

        expect(step(parent, '\x1b[1m', '\x1b[22m')).not.toBe(step(parent, '\x1b[1m', '\x1b[22m'));
    });
});

describe('fg', () => {
    test('should close a foreground color with 39', () => {
        expect(fg<ChainInterface>(xterm, '\x1b[31m')('x')).toBe('\x1b[31mx\x1b[39m');
    });
});

describe('bg', () => {
    test('should close a background color with 49', () => {
        expect(bg<ChainInterface>(xterm, '\x1b[41m')('x')).toBe('\x1b[41mx\x1b[49m');
    });
});

describe('rgbChain', () => {
    test('should emit a 24-bit foreground color', () => {
        expect(rgbChain<ChainInterface>(xterm, 38, 255, 100, 50)('x')).toBe('\x1b[38;2;255;100;50mx\x1b[39m');
    });

    test('should emit a 24-bit background color', () => {
        expect(rgbChain<ChainInterface>(xterm, 48, 0, 51, 102)('x')).toBe('\x1b[48;2;0;51;102mx\x1b[49m');
    });

    test('should round and clamp a finite component', () => {
        expect(rgbChain<ChainInterface>(xterm, 38, 300, -5, 12.6)('x')).toBe('\x1b[38;2;255;0;13mx\x1b[39m');
    });

    test.each`
        r             | g                 | b
        ${ NaN }      | ${ 0 }            | ${ 0 }
        ${ 1 }        | ${ Infinity }     | ${ 1 }
        ${ 0 }        | ${ 0 }            | ${ -Infinity }
    `('should reject r=$r, g=$g, b=$b', ({ r, g, b }: any) => {
        expect(() => rgbChain(xterm, 38, r, g, b)).toThrow(`RGB values must be numbers, received: r=${ r }, g=${ g }, b=${ b }`);
    });

    test('should not cache a color chain', () => {
        expect(rgbChain(xterm, 38, 1, 2, 3)).not.toBe(rgbChain(xterm, 38, 1, 2, 3));
    });
});

describe('hexChain', () => {
    test('should emit a six-digit color as 24-bit', () => {
        expect(hexChain<ChainInterface>(xterm, 38, '#ff5500')('x')).toBe('\x1b[38;2;255;85;0mx\x1b[39m');
    });

    test('should expand a three-digit color', () => {
        expect(hexChain<ChainInterface>(xterm, 48, 'abc')('x')).toBe('\x1b[48;2;170;187;204mx\x1b[49m');
    });

    test('should reject a malformed color', () => {
        expect(() => hexChain(xterm, 38, '#12')).toThrow('Invalid hex color format: "#12". Expected 3 or 6 hex digits.');
    });
});

describe('xterm', () => {
    describe('the modifiers', () => {
        test.each`
            name           | open            | close
            ${ 'dim' }     | ${ '\x1b[2m' }  | ${ '\x1b[22m' }
            ${ 'bold' }    | ${ '\x1b[1m' }  | ${ '\x1b[22m' }
            ${ 'reset' }   | ${ '\x1b[0m' }  | ${ '\x1b[0m' }
            ${ 'hidden' }  | ${ '\x1b[8m' }  | ${ '\x1b[28m' }
            ${ 'inverse' } | ${ '\x1b[7m' }  | ${ '\x1b[27m' }
        `('should wrap text in $name', ({ name, open, close }: any) => {
            expect(styles[name]('t')).toBe(`${ open }t${ close }`);
        });
    });

    describe('the foreground colors', () => {
        test.each`
            name                        | open
            ${ 'red' }                  | ${ '\x1b[31m' }
            ${ 'gray' }                 | ${ '\x1b[90m' }
            ${ 'blue' }                 | ${ '\x1b[34m' }
            ${ 'cyan' }                 | ${ '\x1b[36m' }
            ${ 'black' }                | ${ '\x1b[30m' }
            ${ 'white' }                | ${ '\x1b[37m' }
            ${ 'green' }                | ${ '\x1b[32m' }
            ${ 'yellow' }               | ${ '\x1b[33m' }
            ${ 'magenta' }              | ${ '\x1b[35m' }
            ${ 'redBright' }            | ${ '\x1b[91m' }
            ${ 'blueBright' }           | ${ '\x1b[94m' }
            ${ 'cyanBright' }           | ${ '\x1b[96m' }
            ${ 'whiteBright' }          | ${ '\x1b[97m' }
            ${ 'greenBright' }          | ${ '\x1b[92m' }
            ${ 'blackBright' }          | ${ '\x1b[90m' }
            ${ 'yellowBright' }         | ${ '\x1b[93m' }
            ${ 'magentaBright' }        | ${ '\x1b[95m' }
            ${ 'darkGray' }             | ${ '\x1b[38;5;238m' }
            ${ 'lightGray' }            | ${ '\x1b[38;5;252m' }
            ${ 'lightCyan' }            | ${ '\x1b[38;5;81m' }
            ${ 'lightCoral' }           | ${ '\x1b[38;5;203m' }
            ${ 'oliveGreen' }           | ${ '\x1b[38;5;149m' }
            ${ 'deepOrange' }           | ${ '\x1b[38;5;166m' }
            ${ 'brightPink' }           | ${ '\x1b[38;5;197m' }
            ${ 'lightOrange' }          | ${ '\x1b[38;5;215m' }
            ${ 'burntOrange' }          | ${ '\x1b[38;5;208m' }
            ${ 'lightYellow' }          | ${ '\x1b[38;5;230m' }
            ${ 'canaryYellow' }         | ${ '\x1b[38;5;227m' }
            ${ 'lightGoldenrodYellow' } | ${ '\x1b[38;5;221m' }
        `('should color text with $name', ({ name, open }: any) => {
            expect(styles[name]('t')).toBe(`${ open }t\x1b[39m`);
        });
    });

    describe('the background colors', () => {
        test.each`
            name                   | open
            ${ 'bgRed' }           | ${ '\x1b[41m' }
            ${ 'bgBlue' }          | ${ '\x1b[44m' }
            ${ 'bgCyan' }          | ${ '\x1b[46m' }
            ${ 'bgGray' }          | ${ '\x1b[100m' }
            ${ 'bgBlack' }         | ${ '\x1b[40m' }
            ${ 'bgGreen' }         | ${ '\x1b[42m' }
            ${ 'bgWhite' }         | ${ '\x1b[47m' }
            ${ 'bgYellow' }        | ${ '\x1b[43m' }
            ${ 'bgMagenta' }       | ${ '\x1b[45m' }
            ${ 'bgRedBright' }     | ${ '\x1b[101m' }
            ${ 'bgBlueBright' }    | ${ '\x1b[104m' }
            ${ 'bgCyanBright' }    | ${ '\x1b[106m' }
            ${ 'bgBlackBright' }   | ${ '\x1b[100m' }
            ${ 'bgWhiteBright' }   | ${ '\x1b[107m' }
            ${ 'bgGreenBright' }   | ${ '\x1b[102m' }
            ${ 'bgYellowBright' }  | ${ '\x1b[103m' }
            ${ 'bgMagentaBright' } | ${ '\x1b[105m' }
        `('should fill the background with $name', ({ name, open }: any) => {
            expect(styles[name]('t')).toBe(`${ open }t\x1b[49m`);
        });
    });

    test('should cover every style it offers in the tables above', () => {
        const methods = [ 'hex', 'bgHex', 'rgb', 'bgRgb' ];
        const getters = Object.getOwnPropertyNames(xterm).filter(name => !methods.includes(name));

        expect(getters).toHaveLength(51);
    });

    describe('the true-color methods', () => {
        test('should apply a hex foreground', () => {
            expect(xterm.hex('#ff5500')('t')).toBe('\x1b[38;2;255;85;0mt\x1b[39m');
        });

        test('should apply a hex background with three digits', () => {
            expect(xterm.bgHex('#abc')('t')).toBe('\x1b[48;2;170;187;204mt\x1b[49m');
        });

        test('should apply an RGB foreground', () => {
            expect(xterm.rgb(255, 100, 50)('t')).toBe('\x1b[38;2;255;100;50mt\x1b[39m');
        });

        test('should apply an RGB background', () => {
            expect(xterm.bgRgb(0, 51, 102)('t')).toBe('\x1b[48;2;0;51;102mt\x1b[49m');
        });

        test('should throw where the chain is built rather than where it is called', () => {
            expect(() => xterm.rgb(NaN, 0, 0)).toThrow('RGB values must be numbers');
            expect(() => xterm.hex('zz')).toThrow('Invalid hex color format: "zz". Expected 3 or 6 hex digits.');
        });
    });

    describe('chaining', () => {
        test('should nest each step inside the one before it', () => {
            expect(xterm.red.bgGreen.inverse('t')).toBe('\x1b[31m\x1b[42m\x1b[7mt\x1b[27m\x1b[49m\x1b[39m');
        });

        test('should combine a true color with a named style', () => {
            expect(xterm.bold.hex('#333')('t')).toBe('\x1b[1m\x1b[38;2;51;51;51mt\x1b[39m\x1b[22m');
        });

        test('should return the same chain for a root style read twice', () => {
            expect(xterm.red).toBe(xterm.red);
            expect(xterm.bgBlue).toBe(xterm.bgBlue);
            expect(xterm.bold).toBe(xterm.bold);
        });

        test('should build a new chain for a deeper style read twice', () => {
            expect(xterm.bold.red).not.toBe(xterm.bold.red);
        });
    });

    describe('nesting', () => {
        test('should restore the outer color where the inner one closes', () => {
            expect(xterm.red(`a ${ xterm.green('b') } c`)).toBe('\x1b[31ma \x1b[32mb\x1b[39m\x1b[31m c\x1b[39m');
        });

        test('should restore every outer style a chain carries', () => {
            expect(xterm.bgBlue.red.bold(`x${ xterm.green('y') }z`))
                .toBe('\x1b[44m\x1b[31m\x1b[1mx\x1b[32my\x1b[39m\x1b[31mz\x1b[22m\x1b[39m\x1b[49m');
        });

        test('should keep a shared reset so the inner style ends where it should', () => {
            expect(xterm.bold(`a${ xterm.dim('b') }c`)).toBe('\x1b[1ma\x1b[2mb\x1b[22m\x1b[1mc\x1b[22m');
        });

        test('should leave an inner style the outer chain never set alone', () => {
            expect(xterm.red(`a${ xterm.inverse('b') }c`)).toBe('\x1b[31ma\x1b[7mb\x1b[27mc\x1b[39m');
        });
    });

    describe('the arguments it takes', () => {
        test('should return an empty string without any sequence', () => {
            expect(xterm.red('')).toBe('');
            expect(xterm.bold.bgBlue``).toBe('');
        });

        test('should pass a single string through', () => {
            expect(xterm.red('one')).toBe('\x1b[31mone\x1b[39m');
        });

        test('should join several arguments with a space', () => {
            expect(xterm.cyan('Hello', 'world')).toBe('\x1b[36mHello world\x1b[39m');
        });

        test('should read null among several arguments as empty', () => {
            expect((<ChainInterface> <unknown> xterm.red)('a', 1, null)).toBe('\x1b[31ma 1 \x1b[39m');
        });

        test('should return an empty string when called without arguments', () => {
            expect((<ChainInterface> <unknown> xterm.red)()).toBe('');
        });

        test('should work as a tag function', () => {
            expect(xterm.green`Done in ${ 412 }ms`).toBe('\x1b[32mDone in 412ms\x1b[39m');
        });

        test('should read an undefined or null interpolation as empty', () => {
            expect(xterm.red`a${ undefined }b${ null }c${ 1 }`).toBe('\x1b[31mabc1\x1b[39m');
        });
    });

    describe('NO_COLOR', () => {
        test('should return the text unstyled while it is set', () => {
            globalThis.NO_COLOR = true;

            try {
                expect(xterm.red('plain')).toBe('plain');
                expect(xterm.bold.bgBlue`a${ 1 }`).toBe('a1');
            } finally {
                delete globalThis.NO_COLOR;
            }
        });

        test('should style again once it is removed', () => {
            expect(xterm.red('x')).toBe('\x1b[31mx\x1b[39m');
        });
    });
});
