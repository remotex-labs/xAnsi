/**
 * Imports
 */

import { controlSequence, escapeSequence, operatingSystemCommand, privateMode } from '@providers/escape.provider';

/**
 * Tests
 */

describe('escapeSequence', () => {
    test.each`
        character | expected
        ${ '7' }  | ${ '\x1b7' }
        ${ '8' }  | ${ '\x1b8' }
        ${ 'c' }  | ${ '\x1bc' }
    `('should prefix $character with the escape byte', ({ character, expected }: any) => {
        expect(escapeSequence(character)).toBe(expected);
    });
});

describe('controlSequence', () => {
    test('should join the parameters with semicolons before the final byte', () => {
        expect(controlSequence('H', 5, 10)).toBe('\x1b[5;10H');
    });

    test('should leave the parameters out when none are given', () => {
        expect(controlSequence('r')).toBe('\x1b[r');
    });

    test('should accept a single parameter', () => {
        expect(controlSequence('J', 2)).toBe('\x1b[2J');
    });

    test('should accept string parameters', () => {
        expect(controlSequence('m', '38', '5', '208')).toBe('\x1b[38;5;208m');
    });
});

describe('privateMode', () => {
    test('should build the set and reset pair of a mode', () => {
        expect(privateMode(2004)).toEqual({ open: '\x1b[?2004h', close: '\x1b[?2004l' });
    });

    test('should read the cursor mode as show on open and hide on close', () => {
        const { open, close } = privateMode(25);

        expect(open).toBe('\x1b[?25h');
        expect(close).toBe('\x1b[?25l');
    });

    test('should turn several modes on in order and off in reverse', () => {
        expect(privateMode(1000, 1006)).toEqual({
            open: '\x1b[?1000h\x1b[?1006h',
            close: '\x1b[?1006l\x1b[?1000l'
        });
    });

    test('should build an empty pair when given no mode', () => {
        expect(privateMode()).toEqual({ open: '', close: '' });
    });

    test('should return a new pair on every call', () => {
        expect(privateMode(1049)).not.toBe(privateMode(1049));
        expect(privateMode(1049)).toEqual(privateMode(1049));
    });
});

describe('operatingSystemCommand', () => {
    test('should end the command with the string terminator', () => {
        expect(operatingSystemCommand(0, 'build')).toBe('\x1b]0;build\x1b\\');
    });

    test('should keep empty parameters in place', () => {
        expect(operatingSystemCommand(8, '', 'https://x.dev')).toBe('\x1b]8;;https://x.dev\x1b\\');
    });

    test('should build an empty command when given nothing', () => {
        expect(operatingSystemCommand()).toBe('\x1b]\x1b\\');
    });
});
