/**
 * Imports
 */

import { privateMode } from '@providers/escape.provider';
import {
    Bell,
    Escape,
    CursorStyle,
    PrivateMode,
    DeviceFeature,
    TerminalClass,
    StringTerminator,
    OperatingSystemCommand,
    ControlSequenceIntroducer
} from '@constants/escape.constant';

/**
 * Tests
 */

describe('Bell', () => {
    test('should be the BEL control byte', () => {
        expect(Bell).toBe('\x07');
    });
});

describe('Escape', () => {
    test('should be the ESC control byte', () => {
        expect(Escape).toBe('\x1b');
        expect(Escape.charCodeAt(0)).toBe(27);
    });
});

describe('StringTerminator', () => {
    test('should be ESC followed by a backslash', () => {
        expect(StringTerminator).toBe('\x1b\\');
    });
});

describe('OperatingSystemCommand', () => {
    test('should be ESC followed by a closing bracket', () => {
        expect(OperatingSystemCommand).toBe('\x1b]');
    });
});

describe('ControlSequenceIntroducer', () => {
    test('should be ESC followed by an opening bracket', () => {
        expect(ControlSequenceIntroducer).toBe('\x1b[');
    });

    test('should start with the escape byte', () => {
        expect(ControlSequenceIntroducer.startsWith(Escape)).toBe(true);
    });
});

describe('PrivateMode', () => {
    test.each`
        mode                                        | number
        ${ PrivateMode.AutoWrap }                   | ${ 7 }
        ${ PrivateMode.CursorVisible }              | ${ 25 }
        ${ PrivateMode.MouseNormal }                | ${ 1000 }
        ${ PrivateMode.MouseSgr }                   | ${ 1006 }
        ${ PrivateMode.AlternateScreenSaveCursor }  | ${ 1049 }
        ${ PrivateMode.BracketedPaste }             | ${ 2004 }
        ${ PrivateMode.SynchronizedOutput }         | ${ 2026 }
    `('should inline mode $number into the sequence', ({ mode, number }: any) => {
        expect(mode).toBe(number);
        expect(privateMode(mode).open).toBe(`\x1b[?${ number }h`);
    });

    test('should be a plain object rather than an enum', () => {
        expect(Object.getPrototypeOf(PrivateMode)).toBe(Object.prototype);
        expect(Object.keys(PrivateMode)).toHaveLength(26);
        expect(Object.values(PrivateMode).every(value => typeof value === 'number')).toBe(true);
    });
});

describe('CursorStyle', () => {
    test.each`
        name                     | number
        ${ 'Default' }           | ${ 0 }
        ${ 'BlinkingBlock' }     | ${ 1 }
        ${ 'SteadyBlock' }       | ${ 2 }
        ${ 'BlinkingUnderline' } | ${ 3 }
        ${ 'SteadyUnderline' }   | ${ 4 }
        ${ 'BlinkingBar' }       | ${ 5 }
        ${ 'SteadyBar' }         | ${ 6 }
    `('should number $name as $number', ({ name, number }: any) => {
        expect((<any> CursorStyle)[name]).toBe(number);
    });

    test('should hold exactly the seven shapes', () => {
        expect(Object.keys(CursorStyle)).toHaveLength(7);
    });
});

describe('TerminalClass', () => {
    test.each`
        name         | number
        ${ 'VT100' } | ${ 1 }
        ${ 'VT102' } | ${ 6 }
        ${ 'VT220' } | ${ 62 }
        ${ 'VT320' } | ${ 63 }
        ${ 'VT420' } | ${ 64 }
        ${ 'VT500' } | ${ 65 }
    `('should number $name as $number', ({ name, number }: any) => {
        expect((<any> TerminalClass)[name]).toBe(number);
    });

    test('should hold exactly the six levels', () => {
        expect(Object.keys(TerminalClass)).toHaveLength(6);
    });
});

describe('DeviceFeature', () => {
    test.each`
        name                       | number
        ${ 'Columns132' }          | ${ 1 }
        ${ 'Printer' }             | ${ 2 }
        ${ 'Sixel' }               | ${ 4 }
        ${ 'SelectiveErase' }      | ${ 6 }
        ${ 'Nrcs' }                | ${ 9 }
        ${ 'TechnicalCharset' }    | ${ 15 }
        ${ 'Windowing' }           | ${ 18 }
        ${ 'HorizontalScrolling' } | ${ 21 }
        ${ 'AnsiColor' }           | ${ 22 }
        ${ 'RectangularEditing' }  | ${ 28 }
    `('should number $name as $number', ({ name, number }: any) => {
        expect((<any> DeviceFeature)[name]).toBe(number);
    });

    test('should hold exactly the ten features', () => {
        expect(Object.keys(DeviceFeature)).toHaveLength(10);
    });
});
