/**
 * Imports
 */

import { CursorStyle } from '@constants/escape.constant';
import { cursor, edit, erase, osc, resetTerminal, scroll } from '@providers/sequence.provider';

/**
 * Tests
 */

const counts = [
    { case: 'no count', count: undefined, times: '1' },
    { case: 'a count of 3', count: 3, times: '3' },
    { case: 'a fractional count', count: 2.9, times: '2' }
];

describe('cursor', () => {
    describe('to', () => {
        test('should move to a row and a column', () => {
            expect(cursor.to(5, 10)).toBe('\x1b[5;10H');
        });

        test('should default the column to the first one', () => {
            expect(cursor.to(1)).toBe('\x1b[1;1H');
        });
    });

    describe('column', () => {
        test('should move to a column on the current row', () => {
            expect(cursor.column(7)).toBe('\x1b[7G');
        });
    });

    describe.each(
        { method: 'up', final: 'A' },
        { method: 'down', final: 'B' },
        { method: 'forward', final: 'C' },
        { method: 'back', final: 'D' },
        { method: 'nextLine', final: 'E' },
        { method: 'previousLine', final: 'F' }
    )('$method', ({ method, final }: any) => {
        const move = (<any> cursor)[method];

        test.each(...counts)('should repeat $case', ({ count, times }: any) => {
            expect(move(count)).toBe(`\x1b[${ times }${ final }`);
        });

        test.each`
            count
            ${ 0 }
            ${ -2 }
            ${ 0.5 }
        `('should drop a count of $count', ({ count }: any) => {
            expect(move(count)).toBe('');
        });
    });

    describe('save and restore', () => {
        test('should save and restore the position with its style', () => {
            expect(cursor.save()).toBe('\x1b7');
            expect(cursor.restore()).toBe('\x1b8');
        });
    });

    describe('show and hide', () => {
        test('should toggle the cursor mode', () => {
            expect(cursor.show()).toBe('\x1b[?25h');
            expect(cursor.hide()).toBe('\x1b[?25l');
        });
    });

    describe('style', () => {
        test.each`
            style                            | expected
            ${ CursorStyle.Default }         | ${ '\x1b[0 q' }
            ${ CursorStyle.BlinkingBlock }   | ${ '\x1b[1 q' }
            ${ CursorStyle.SteadyBar }       | ${ '\x1b[6 q' }
        `('should select shape $style', ({ style, expected }: any) => {
            expect(cursor.style(style)).toBe(expected);
        });
    });
});

describe('erase', () => {
    test.each`
        method          | expected
        ${ 'screen' }   | ${ '\x1b[2J' }
        ${ 'below' }    | ${ '\x1b[J' }
        ${ 'above' }    | ${ '\x1b[1J' }
        ${ 'scrollback' } | ${ '\x1b[3J' }
        ${ 'line' }     | ${ '\x1b[2K' }
        ${ 'lineRight' } | ${ '\x1b[K' }
        ${ 'lineLeft' } | ${ '\x1b[1K' }
    `('should build $method as its sequence', ({ method, expected }: any) => {
        expect((<any> erase)[method]()).toBe(expected);
    });

    describe('chars', () => {
        test.each(...counts)('should blank characters for $case', ({ count, times }: any) => {
            expect(erase.chars(count)).toBe(`\x1b[${ times }X`);
        });

        test('should drop a count below one', () => {
            expect(erase.chars(0)).toBe('');
        });
    });
});

describe('scroll', () => {
    describe.each(
        { method: 'up', final: 'S' },
        { method: 'down', final: 'T' }
    )('$method', ({ method, final }: any) => {
        test.each(...counts)('should scroll for $case', ({ count, times }: any) => {
            expect((<any> scroll)[method](count)).toBe(`\x1b[${ times }${ final }`);
        });

        test('should drop a negative count', () => {
            expect((<any> scroll)[method](-1)).toBe('');
        });
    });

    describe('region', () => {
        test('should set a band of rows', () => {
            expect(scroll.region(2, 20)).toBe('\x1b[2;20r');
        });

        test.each`
            top          | bottom
            ${ undefined } | ${ undefined }
            ${ 2 }       | ${ undefined }
            ${ undefined } | ${ 20 }
        `('should reset the region when top is $top and bottom is $bottom', ({ top, bottom }: any) => {
            expect(scroll.region(top, bottom)).toBe('\x1b[r');
        });
    });
});

describe('edit', () => {
    describe.each(
        { method: 'insertLines', final: 'L' },
        { method: 'deleteLines', final: 'M' },
        { method: 'insertChars', final: '@' },
        { method: 'deleteChars', final: 'P' }
    )('$method', ({ method, final }: any) => {
        test.each(...counts)('should edit for $case', ({ count, times }: any) => {
            expect((<any> edit)[method](count)).toBe(`\x1b[${ times }${ final }`);
        });

        test('should drop a count of zero', () => {
            expect((<any> edit)[method](0)).toBe('');
        });
    });
});

describe('osc', () => {
    describe('title', () => {
        test.each`
            target       | expected
            ${ undefined } | ${ '\x1b]0;build\x07' }
            ${ 0 }       | ${ '\x1b]0;build\x07' }
            ${ 1 }       | ${ '\x1b]1;build\x07' }
            ${ 2 }       | ${ '\x1b]2;build\x07' }
        `('should set the title for target $target', ({ target, expected }: any) => {
            expect(osc.title('build', target)).toBe(expected);
        });
    });

    describe('hyperlink', () => {
        test('should wrap the text between the open and close link sequences', () => {
            expect(osc.hyperlink('docs', 'https://x.dev')).toBe('\x1b]8;;https://x.dev\x07docs\x1b]8;;\x07');
        });
    });

    describe('notify', () => {
        test('should post the message', () => {
            expect(osc.notify('Tests finished')).toBe('\x1b]9;Tests finished\x07');
        });
    });

    describe('clipboard', () => {
        test('should send the text as base64', () => {
            expect(osc.clipboard('hi')).toBe('\x1b]52;c;aGk=\x07');
        });

        test('should encode non-ASCII text as UTF-8 before base64', () => {
            expect(osc.clipboard('漢✓')).toBe(`\x1b]52;c;${ Buffer.from('漢✓', 'utf8').toString('base64') }\x07`);
            expect(osc.clipboard('漢✓')).toBe('\x1b]52;c;5ryi4pyT\x07');
        });
    });

    describe('mark', () => {
        test('should set a mark', () => {
            expect(osc.mark()).toBe('\x1b]1337;SetMark\x07');
        });
    });

    describe('attention', () => {
        test.each`
            kind              | expected
            ${ undefined }    | ${ 'yes' }
            ${ 'yes' }        | ${ 'yes' }
            ${ 'once' }       | ${ 'once' }
            ${ 'no' }         | ${ 'no' }
            ${ 'fireworks' }  | ${ 'fireworks' }
        `('should request attention of kind $kind', ({ kind, expected }: any) => {
            expect(osc.attention(kind)).toBe(`\x1b]1337;RequestAttention=${ expected }\x07`);
        });
    });

    describe('badge', () => {
        test('should send the badge as base64', () => {
            expect(osc.badge('build')).toBe('\x1b]1337;SetBadgeFormat=YnVpbGQ=\x07');
        });

        test('should clear the badge by default', () => {
            expect(osc.badge()).toBe('\x1b]1337;SetBadgeFormat=\x07');
        });
    });

    describe('tabColor', () => {
        test('should reset the tab color when given no color', () => {
            expect(osc.tabColor()).toBe('\x1b]6;1;bg;*;default\x07');
        });

        test('should set the three channels in order', () => {
            expect(osc.tabColor({ red: 255, green: 128, blue: 0 })).toBe(
                '\x1b]6;1;bg;red;brightness;255\x07' +
                '\x1b]6;1;bg;green;brightness;128\x07' +
                '\x1b]6;1;bg;blue;brightness;0\x07'
            );
        });

        test('should round and clamp each channel', () => {
            expect(osc.tabColor({ red: 300, green: 12.6, blue: -5 })).toBe(
                '\x1b]6;1;bg;red;brightness;255\x07' +
                '\x1b]6;1;bg;green;brightness;13\x07' +
                '\x1b]6;1;bg;blue;brightness;0\x07'
            );
        });
    });
});

describe('resetTerminal', () => {
    test('should turn off everything a program commonly turns on, in one string', () => {
        expect(resetTerminal()).toBe(
            '\x1b[?25h\x1b[0 q\x1b[0m\x1b[r' +
            '\x1b[?1006l\x1b[?1003l\x1b[?1002l\x1b[?1000l\x1b[?1004l\x1b[?2004l\x1b[?2026l\x1b[?1049l' +
            '\x1b[?7h'
        );
    });
});
