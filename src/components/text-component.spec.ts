/**
 * Imports
 */

import { clusterWidth, escapeEnd, scan, strip, width, wrap } from '@components/text.component';

/**
 * Tests
 */

const RED = '\x1b[31m';
const RESET = '\x1b[39m';

describe('escapeEnd', () => {
    test.each`
        case                                  | text                       | start | expected
        ${ 'a CSI sequence' }                 | ${ '\x1b[31mred' }         | ${ 0 } | ${ 5 }
        ${ 'a CSI sequence with parameters' } | ${ '\x1b[38;5;208mx' }     | ${ 0 } | ${ 11 }
        ${ 'a CSI sequence mid-text' }        | ${ 'ab\x1b[2Jc' }          | ${ 2 } | ${ 6 }
        ${ 'an OSC ended by a bell' }         | ${ '\x1b]0;t\x07rest' }    | ${ 0 } | ${ 6 }
        ${ 'an OSC ended by ESC \\' }         | ${ '\x1b]0;t\x1b\\rest' }  | ${ 0 } | ${ 7 }
        ${ 'a two-byte sequence' }            | ${ '\x1bMx' }              | ${ 0 } | ${ 2 }
    `('should find the end of $case', ({ text, start, expected }: any) => {
        expect(escapeEnd(text, start)).toBe(expected);
    });

    test.each`
        case                              | text
        ${ 'a lone escape byte' }         | ${ '\x1b' }
        ${ 'an unterminated CSI' }        | ${ '\x1b[31' }
        ${ 'a CSI with a control byte' }  | ${ '\x1b[\x01' }
        ${ 'an unterminated OSC' }        | ${ '\x1b]0;title' }
        ${ 'an escape before a letter' }  | ${ '\x1bax' }
    `('should consume only the escape byte of $case', ({ text }: any) => {
        expect(escapeEnd(text, 0)).toBe(1);
    });
});

describe('clusterWidth', () => {
    test.each`
        case                                 | cluster              | expected
        ${ 'a control character' }           | ${ '\x01' }          | ${ 0 }
        ${ 'the delete byte' }               | ${ '\x7f' }          | ${ 0 }
        ${ 'an ASCII letter' }               | ${ 'a' }             | ${ 1 }
        ${ 'a Latin letter' }                | ${ 'é' }             | ${ 1 }
        ${ 'a lone combining mark' }         | ${ '́' }        | ${ 0 }
        ${ 'a zero-width space' }            | ${ '​' }        | ${ 0 }
        ${ 'a CJK ideograph' }               | ${ '漢' }            | ${ 2 }
        ${ 'a Hangul syllable' }             | ${ '가' }            | ${ 2 }
        ${ 'a fullwidth letter' }            | ${ 'Ａ' }            | ${ 2 }
        ${ 'an emoji' }                      | ${ '😀' }            | ${ 2 }
        ${ 'a symbol with emoji selector' }  | ${ '❤️' }  | ${ 2 }
        ${ 'a text-default symbol' }         | ${ '❤' }        | ${ 1 }
        ${ 'a symbol with text selector' }   | ${ '❤︎' }  | ${ 1 }
    `('should give $case a width of $expected', ({ cluster, expected }: any) => {
        expect(clusterWidth(cluster)).toBe(expected);
    });
});

describe('scan', () => {
    test('should hand over ASCII one character at a time', () => {
        const cells: Array<[ string, number ]> = [];
        scan('abc', (cell, size) => {
            cells.push([ cell, size ]);
        });

        expect(cells).toEqual([[ 'a', 1 ], [ 'b', 1 ], [ 'c', 1 ]]);
    });

    test('should hand over an escape sequence whole with a width of -1', () => {
        const cells: Array<[ string, number ]> = [];
        scan('\x1b[1mhi', (cell, size) => {
            cells.push([ cell, size ]);
        });

        expect(cells).toEqual([[ '\x1b[1m', -1 ], [ 'h', 1 ], [ 'i', 1 ]]);
    });

    test('should segment text above U+02FF into grapheme clusters', () => {
        const cells: Array<[ string, number ]> = [];
        scan('a\x1b[1mb́😀\x01', (cell, size) => {
            cells.push([ cell, size ]);
        });

        expect(cells).toEqual([
            [ 'a', 1 ],
            [ '\x1b[1m', -1 ],
            [ 'b', 1 ],
            [ '́', 0 ],
            [ '😀', 2 ],
            [ '\x01', 0 ]
        ]);
    });

    test('should keep a family emoji as one cluster', () => {
        const cells: Array<string> = [];
        scan('👨‍👩‍👧', cell => {
            cells.push(cell);
        });

        expect(cells).toEqual([ '👨‍👩‍👧' ]);
    });

    test('should stop as soon as the callback returns false', () => {
        const cells: Array<string> = [];
        scan('abc', cell => {
            cells.push(cell);
            if (cell === 'b') return false;
        });

        expect(cells).toEqual([ 'a', 'b' ]);
    });

    test('should stop inside a segmented run', () => {
        const cells: Array<string> = [];
        scan('漢字漢', cell => {
            cells.push(cell);

            return false;
        });

        expect(cells).toEqual([ '漢' ]);
    });

    test('should give control characters a width of 0', () => {
        const sizes: Array<number> = [];
        scan('a\tb\n', (_, size) => {
            sizes.push(size);
        });

        expect(sizes).toEqual([ 1, 0, 1, 0 ]);
    });

    test('should not call back for an empty string', () => {
        const each = xJet.fn();
        scan('', each);

        expect(each).not.toHaveBeenCalled();
    });
});

describe('width', () => {
    test.each`
        case                          | text                                    | expected
        ${ 'an empty string' }        | ${ '' }                                 | ${ 0 }
        ${ 'printable ASCII' }        | ${ 'hello' }                            | ${ 5 }
        ${ 'styled text' }            | ${ `${ RED }red${ RESET }` }            | ${ 3 }
        ${ 'wide characters' }        | ${ '漢字' }                             | ${ 4 }
        ${ 'an emoji' }               | ${ '👍' }                               | ${ 2 }
        ${ 'a combining mark' }       | ${ 'é' }                          | ${ 1 }
        ${ 'a control character' }    | ${ 'a\tb' }                             | ${ 2 }
        ${ 'a hyperlink' }            | ${ '\x1b]8;;u\x07link\x1b]8;;\x07' }   | ${ 4 }
        ${ 'mixed text' }             | ${ `${ RED }漢${ RESET }a👍` }          | ${ 5 }
    `('should measure $case as $expected columns', ({ text, expected }: any) => {
        expect(width(text)).toBe(expected);
    });
});

describe('strip', () => {
    test('should return text without an escape byte unchanged', () => {
        const text = 'plain';

        expect(strip(text)).toBe(text);
    });

    test('should remove CSI sequences', () => {
        expect(strip(`a${ RED }b${ RESET }c`)).toBe('abc');
    });

    test('should remove OSC sequences', () => {
        expect(strip('\x1b]8;;u\x07link\x1b]8;;\x07')).toBe('link');
    });

    test('should keep wide characters and combining marks', () => {
        expect(strip(`${ RED }漢é${ RESET }`)).toBe('漢é');
    });
});

describe('wrap', () => {
    test('should break at spaces to fit the width', () => {
        expect(wrap('the quick brown fox', 10)).toEqual([ 'the quick ', 'brown fox' ]);
    });

    test('should hard-break a word longer than the width', () => {
        expect(wrap('abcdefghijkl', 5)).toEqual([ 'abcde', 'fghij', 'kl' ]);
    });

    test('should drop the space after a line that fills the width', () => {
        expect(wrap('abcde fgh', 5)).toEqual([ 'abcde', 'fgh' ]);
    });

    test('should keep a line that fits exactly', () => {
        expect(wrap('ab cd', 2)).toEqual([ 'ab', 'cd' ]);
    });

    test('should break at every newline', () => {
        expect(wrap('a\nb', 5)).toEqual([ 'a', 'b' ]);
    });

    test('should keep an empty line between two newlines', () => {
        expect(wrap('one\n\ntwo', 10)).toEqual([ 'one', '', 'two' ]);
    });

    test('should keep escape sequences with the word that follows them', () => {
        expect(wrap(`aa ${ RED }bb${ RESET } cc`, 5)).toEqual([ `aa ${ RED }bb${ RESET }`, 'cc' ]);
    });

    test('should measure wide characters by their columns', () => {
        expect(wrap('漢字漢字', 4)).toEqual([ '漢字', '漢字' ]);
    });

    test('should return one empty line for an empty string', () => {
        expect(wrap('', 5)).toEqual([ '' ]);
    });
});
