/**
 * Imports
 */

import { channel, hex, parseHex } from '@components/color.component';

/**
 * Tests
 */

describe('channel', () => {
    test.each`
        value       | expected
        ${ 0 }      | ${ 0 }
        ${ 255 }    | ${ 255 }
        ${ 127.4 }  | ${ 127 }
        ${ 127.6 }  | ${ 128 }
        ${ -20 }    | ${ 0 }
        ${ 300 }    | ${ 255 }
        ${ 254.6 }  | ${ 255 }
    `('should bring $value into the byte range as $expected', ({ value, expected }: any) => {
        expect(channel(value)).toBe(expected);
    });
});

describe('hex', () => {
    test('should pack the components into six lowercase digits', () => {
        expect(hex({ red: 255, green: 85, blue: 0 })).toBe('ff5500');
    });

    test('should pad black to six digits', () => {
        expect(hex({ red: 0, green: 0, blue: 0 })).toBe('000000');
    });

    test('should pad each small component to two digits', () => {
        expect(hex({ red: 1, green: 2, blue: 3 })).toBe('010203');
    });

    test('should clamp and round components out of range', () => {
        expect(hex({ red: 300, green: -5, blue: 12.6 })).toBe('ff000d');
    });

    test('should leave out the leading hash', () => {
        expect(hex({ red: 255, green: 255, blue: 255 })).toBe('ffffff');
    });
});

describe('parseHex', () => {
    test.each`
        color          | red      | green    | blue
        ${ '#ff5500' } | ${ 255 } | ${ 85 }  | ${ 0 }
        ${ 'ff5500' }  | ${ 255 } | ${ 85 }  | ${ 0 }
        ${ '#f50' }    | ${ 255 } | ${ 85 }  | ${ 0 }
        ${ 'abc' }     | ${ 170 } | ${ 187 } | ${ 204 }
        ${ '#FfAa00' } | ${ 255 } | ${ 170 } | ${ 0 }
        ${ '#000' }    | ${ 0 }   | ${ 0 }   | ${ 0 }
    `('should read $color into its components', ({ color, red, green, blue }: any) => {
        expect(parseHex(color)).toEqual({ red, green, blue });
    });

    test('should round-trip through hex', () => {
        expect(hex(parseHex('#3498db'))).toBe('3498db');
    });

    test.each`
        color
        ${ '' }
        ${ '#' }
        ${ '#ff55' }
        ${ '#ff550' }
        ${ '#ff55001' }
        ${ '#zzz' }
        ${ '##fff' }
    `('should reject $color', ({ color }: any) => {
        expect(() => parseHex(color)).toThrow(`Invalid hex color format: "${ color }". Expected 3 or 6 hex digits.`);
    });
});
