/**
 * Imports
 */

import { EventEmitter } from 'events';
import { DeviceFeature, TerminalClass } from '@constants/escape.constant';
import { getBackgroundColor, getCursorPosition, getDeviceAttributes, getPixelSize, getTerminalSize, isDarkBackground, query } from '@providers/query.provider';

/**
 * Tests
 */

function tty(raw = false): any {
    const input: any = new EventEmitter();

    input.isTTY = true;
    input.isRaw = raw;
    input.setRawMode = xJet.fn((mode: boolean) => {
        input.isRaw = mode;

        return input;
    });
    input.resume = xJet.fn();
    input.pause = xJet.fn();
    input.unshift = xJet.fn();

    return input;
}

// Starts a query and answers it with the given chunks once the request went out
function answer<T>(ask: (options: any) => Promise<T>, ...chunks: Array<Buffer | string>): { result: Promise<T>; input: any; write: any } {
    const input = tty();
    const write = xJet.fn();
    const result = ask({ input, write, timeout: 50 });

    for (const chunk of chunks) input.emit('data', chunk);

    return { result, input, write };
}

describe('query', () => {
    beforeEach(() => {
        xJet.restoreAllMocks();
    });

    test('should reject when the input is not a terminal', async () => {
        const input = tty();
        input.isTTY = false;

        await expect(query('\x1b[6n', /R/, { input, write: xJet.fn() })).rejects.toThrow('The terminal can only be queried from a TTY');
        expect(input.setRawMode).not.toHaveBeenCalled();
    });

    test('should write the request once it listens', async () => {
        const { result, write } = answer(options => query('\x1b[6n', /\x1b\[(\d+);(\d+)R/, options), '\x1b[3;4R');

        await expect(result).resolves.toBeDefined();
        expect(write).toHaveBeenCalledWith('\x1b[6n');
        expect(write).toHaveBeenCalledTimes(1);
    });

    test('should resolve on an answer split across chunks', async () => {
        const { result } = answer(options => query('\x1b[6n', /\x1b\[(\d+);(\d+)R/, options), '\x1b[1', '2;3', '4R');
        const match = await result;

        expect([ match[1], match[2] ]).toEqual([ '12', '34' ]);
    });

    test('should read Buffer and string chunks alike', async () => {
        const { result } = answer(options => query('\x1b[6n', /\x1b\[(\d+);(\d+)R/, options), Buffer.from('\x1b[5;'), '6R');

        expect((await result)[0]).toBe('\x1b[5;6R');
    });

    test('should cut the answer out and put the rest back as latin1 bytes when nothing else listened', async () => {
        const typed = Buffer.from('aé', 'utf8');
        const { result, input } = answer(
            options => query('\x1b[6n', /\x1b\[(\d+);(\d+)R/, options),
            Buffer.concat([ Buffer.from('x\x1b[1;'), Buffer.from('2R'), typed ])
        );

        await result;

        expect(input.unshift).toHaveBeenCalledTimes(1);
        expect(Buffer.compare(input.unshift.mock.calls[0][0], Buffer.concat([ Buffer.from('x'), typed ]))).toBe(0);
        expect(input.pause).toHaveBeenCalled();
    });

    test('should leave the rest alone when another listener was there before it', async () => {
        const input = tty();
        const keys: Array<string> = [];
        input.on('data', (chunk: string) => keys.push(chunk));

        const result = query('\x1b[6n', /\x1b\[(\d+);(\d+)R/, { input, write: xJet.fn(), timeout: 50 });
        input.emit('data', 'q\x1b[1;2R');
        await result;

        expect(input.unshift).not.toHaveBeenCalled();
        expect(input.pause).not.toHaveBeenCalled();
        expect(keys).toEqual([ 'q\x1b[1;2R' ]);
    });

    test('should turn raw mode on and put the previous mode back', async () => {
        const input = tty(true);
        const result = query('\x1b[6n', /R/, { input, write: xJet.fn(), timeout: 50 });
        input.emit('data', 'R');
        await result;

        expect(input.setRawMode.mock.calls).toEqual([[ true ], [ true ]]);
        expect(input.resume).toHaveBeenCalled();
    });

    test('should restore raw mode off when it was off', async () => {
        const { result, input } = answer(options => query('\x1b[6n', /R/, options), 'R');
        await result;

        expect(input.setRawMode.mock.calls).toEqual([[ true ], [ false ]]);
        expect(input.isRaw).toBe(false);
    });

    test('should remove its own listener once it settles', async () => {
        const { result, input } = answer(options => query('\x1b[6n', /R/, options), 'R');
        await result;

        expect(input.listenerCount('data')).toBe(0);
    });

    test('should reject when no answer arrives before the timeout', async () => {
        const input = tty();

        await expect(query('\x1b[6n', /R/, { input, write: xJet.fn(), timeout: 5 }))
            .rejects.toThrow('Timed out waiting for the terminal to answer');
        expect(input.listenerCount('data')).toBe(0);
        expect(input.setRawMode.mock.calls).toEqual([[ true ], [ false ]]);
    });

    test('should keep unanswered input when it times out', async () => {
        const input = tty();
        const result = query('\x1b[6n', /R/, { input, write: xJet.fn(), timeout: 5 });
        input.emit('data', 'ab');

        await expect(result).rejects.toThrow('Timed out waiting for the terminal to answer');
        expect(input.unshift.mock.calls[0][0].toString('latin1')).toBe('ab');
    });

    test('should send the request to stdout by default', async () => {
        const write = xJet.spyOn(process.stdout, 'write').mockReturnValue(true);
        const input = tty();

        try {
            const result = query('\x1b[6n', /R/, { input, timeout: 50 });
            input.emit('data', 'R');
            await result;

            expect(write).toHaveBeenCalledWith('\x1b[6n');
        } finally {
            write.mockRestore();
        }
    });
});

describe('getCursorPosition', () => {
    test('should read the row and the column', async () => {
        const { result, write } = answer(getCursorPosition, '\x1b[12;34R');

        await expect(result).resolves.toEqual({ row: 12, column: 34 });
        expect(write).toHaveBeenCalledWith('\x1b[6n');
    });
});

describe('getTerminalSize', () => {
    test('should read the rows and the columns', async () => {
        const { result, write } = answer(getTerminalSize, '\x1b[8;40;120t');

        await expect(result).resolves.toEqual({ rows: 40, columns: 120 });
        expect(write).toHaveBeenCalledWith('\x1b[18t');
    });
});

describe('getPixelSize', () => {
    test('should read the height first and the width second', async () => {
        const { result, write } = answer(getPixelSize, '\x1b[4;960;1440t');

        await expect(result).resolves.toEqual({ width: 1440, height: 960 });
        expect(write).toHaveBeenCalledWith('\x1b[14t');
    });
});

describe('getDeviceAttributes', () => {
    test('should read the conformance level and the feature set', async () => {
        const { result, write } = answer(getDeviceAttributes, '\x1b[?62;22;4c');
        const { terminal, features } = await result;

        expect(write).toHaveBeenCalledWith('\x1b[c');
        expect(terminal).toBe(TerminalClass.VT220);
        expect([ ...features ]).toEqual([ DeviceFeature.AnsiColor, DeviceFeature.Sixel ]);
    });

    test('should read a report without features as an empty set', async () => {
        const { result } = answer(getDeviceAttributes, '\x1b[?1c');

        await expect(result).resolves.toEqual({ terminal: 1, features: new Set() });
    });
});

describe('getBackgroundColor', () => {
    const scales = async ({ report, red, green, blue }: any): Promise<void> => {
        const { result, write } = answer(getBackgroundColor, report);

        await expect(result).resolves.toEqual({ red, green, blue });
        expect(write).toHaveBeenCalledWith('\x1b]11;?\x07');
    };

    test.each`
        report                                       | red      | green    | blue
        ${ '\x1b]11;rgb:1e1e/1e1e/2e2e\x07' }        | ${ 30 }  | ${ 30 }  | ${ 46 }
        ${ '\x1b]11;rgb:ffff/8080/0000\x1b\\' }      | ${ 255 } | ${ 128 } | ${ 0 }
        ${ '\x1b]11;rgb:1e/1e/2e\x07' }              | ${ 30 }  | ${ 30 }  | ${ 46 }
        ${ '\x1b]11;RGB:FF/80/00\x1b\\' }            | ${ 255 } | ${ 128 } | ${ 0 }
    `('should scale $report to 0-255', <any> scales);
});

describe('isDarkBackground', () => {
    const reads = async ({ report, dark }: any): Promise<void> => {
        const { result } = answer(isDarkBackground, report);

        await expect(result).resolves.toBe(dark);
    };

    test.each`
        report                                  | dark
        ${ '\x1b]11;rgb:1e1e/1e1e/2e2e\x07' }   | ${ true }
        ${ '\x1b]11;rgb:ffff/ffff/ffff\x07' }   | ${ false }
        ${ '\x1b]11;rgb:7f/7f/7f\x07' }         | ${ true }
        ${ '\x1b]11;rgb:80/80/80\x07' }         | ${ false }
    `('should read $report as dark: $dark', <any> reads);
});
