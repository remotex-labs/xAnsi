/**
 * Type-only imports erased during TypeScript compilation.
 */

import type { KeyInterface, ScreenEventType, ScreenOptionsInterface } from '@services/interfaces/screen-service.interface';

/**
 * Imports
 */

import { EventEmitter } from 'events';
import { xterm } from '@services/xterm.service';
import { scan } from '@components/text.component';
import { Screen } from '@services/screen.service';
import { Log } from '@components/widgets.component';
import { Node, Text } from '@components/node.component';

/**
 * Tests
 */

class Paint extends Node {
    drawn = 0;
    calls: Array<number> = [];

    constructor(private readonly paint: (node: Paint) => void = (): void => undefined) {
        super();
    }

    draw(): void {
        this.drawn++;
        this.paint(this);
    }

    print(line: number, text: string, at = 0, keep = false): number {
        const end = this.line(line, text, at, keep);
        this.calls.push(end);

        return end;
    }
}

class Keyed extends Paint {
    override focusable = true;
    keys: Array<string> = [];
    takes = true;

    key(key: KeyInterface): boolean {
        this.keys.push(key.name);

        return this.takes;
    }
}

interface TerminalInterface {
    input: any;
    output: any;
    screen: Screen;
    events: Array<ScreenEventType>;
    grid(): Array<string>;
    style(row: number, column: number): string;
}

const open: Array<Screen> = [];

// xJet hands a spec a frozen copy of process without the EventEmitter methods,
// so for this suite process is a copy whose exit and signal listeners land on a local emitter
const realProcess = globalThis.process;

beforeAll(() => {
    if (typeof realProcess.on === 'function') return;
    (<any> globalThis).process = Object.assign(Object.create(new EventEmitter()), realProcess);
});

afterAll(() => {
    (<any> globalThis).process = realProcess;
});

function terminal(root: Node, options: ScreenOptionsInterface = {}, columns = 20, rows = 5): TerminalInterface {
    const output: any = new EventEmitter();
    const input: any = new EventEmitter();
    const chars = Array.from({ length: rows }, () => new Array<string>(columns).fill(' '));
    const styles = Array.from({ length: rows }, () => new Array<string>(columns).fill(''));
    let read = 0;

    output.columns = columns;
    output.rows = rows;
    output.data = '';
    output.writes = [];
    output.write = (data: string): boolean => {
        output.data += data;
        output.writes.push(data);

        return true;
    };
    input.isTTY = false;

    const screen = new Screen(root, { input, output, capture: false, exitOnCtrlC: false, ...options });
    const events: Array<ScreenEventType> = [];
    screen.events$.subscribe(event => events.push(event));
    open.push(screen);

    // Replays everything written since the last call into a small cell grid
    const replay = (): void => {
        let line = 0;
        let at = 0;
        let pen = '';

        scan(output.data.slice(read), (cell, size) => {
            if (size < 0) {
                const move = /^\x1b\[(\d+);(\d+)H$/.exec(cell);
                if (move) [ line, at ] = [ +move[1] - 1, +move[2] - 1 ];
                else if (/^\x1b\[[\d;]*m$/.test(cell)) pen = cell;
            } else if (size === 0) {
                if (at > 0 && line < rows) chars[line][at - 1] += cell;
            } else if (line < rows && at < columns) {
                chars[line][at] = cell;
                styles[line][at] = pen;
                if (size === 2) chars[line][at + 1] = '';
                at += size;
            }
        });
        read = output.data.length;
    };

    return {
        input,
        output,
        screen,
        events,
        grid: (): Array<string> => {
            replay();

            return chars.map(cells => cells.join(''));
        },
        style: (line: number, at: number): string => {
            replay();

            return styles[line][at];
        }
    };
}

const text = (lines: Array<string>): Paint => new Paint(node => lines.forEach((line, index) => node.print(index, line)));
const named = (events: Array<ScreenEventType>, type: string): Array<any> => events.filter(event => event.type === type);

describe('Screen', () => {
    beforeEach(() => {
        xJet.restoreAllMocks();
    });

    afterEach(() => {
        for (const screen of open.splice(0)) screen.close();
        xJet.useRealTimers();
        xJet.restoreAllMocks();
    });

    describe('taking over the terminal', () => {
        test('should enter the alternate screen and hide the cursor', () => {
            const { output } = terminal(text([]));

            expect(output.writes).toEqual([ '\x1b[?1049h', '\x1b[?25l' ]);
        });

        test('should turn mouse reporting on between the two when asked', () => {
            const { output } = terminal(text([]), { mouse: true });

            expect(output.writes).toEqual([ '\x1b[?1049h', '\x1b[?1000h\x1b[?1006h', '\x1b[?25l' ]);
        });

        test('should stay on the main screen when the alternate one is off', () => {
            const { output } = terminal(text([]), { alternate: false });

            expect(output.writes).toEqual([ '\x1b[?25l' ]);
        });

        test('should switch a terminal input to raw mode and back', () => {
            const input: any = new EventEmitter();
            input.isTTY = true;
            input.setRawMode = xJet.fn();
            input.resume = xJet.fn();
            input.pause = xJet.fn();
            const { screen } = terminal(text([]), { input });

            expect(input.setRawMode).toHaveBeenCalledWith(true);
            expect(input.resume).toHaveBeenCalled();

            screen.close();

            expect(input.setRawMode.mock.calls).toEqual([[ true ], [ false ]]);
            expect(input.pause).toHaveBeenCalled();
        });
    });

    describe('drawing', () => {
        test('should draw the root on the first frame inside one synchronized update', () => {
            const { output, screen, grid } = terminal(text([ 'hello', 'world' ]));

            screen.render();

            expect(grid().slice(0, 2)).toEqual([ 'hello' + ' '.repeat(15), 'world' + ' '.repeat(15) ]);
            expect(output.writes[2].startsWith('\x1b[?2026h')).toBe(true);
            expect(output.writes[2].endsWith('\x1b[0m\x1b[?2026l')).toBe(true);
        });

        test('should move the cursor at the start of every row', () => {
            const { output, screen } = terminal(text([ 'a', 'b' ]), {}, 3, 2);

            screen.render();

            expect(output.data).toContain('\x1b[1;1H');
            expect(output.data).toContain('\x1b[2;1H');
        });

        test('should write nothing for a frame that did not change', () => {
            const { output, screen } = terminal(text([ 'same' ]));
            screen.render();
            const count = output.writes.length;

            screen.render();

            expect(output.writes.length).toBe(count);
        });

        test('should write only the cells that changed', () => {
            let label = 'abc';
            const { output, screen, grid } = terminal(new Paint(node => node.print(0, label)));
            screen.render();
            grid();
            const before = output.data.length;

            label = 'abd';
            screen.render();

            expect(output.data.slice(before)).toBe('\x1b[?2026h\x1b[1;3H\x1b[0md\x1b[0m\x1b[?2026l');
            expect(grid()[0].slice(0, 3)).toBe('abd');
        });

        test('should report each frame with its changed cells and its bytes', () => {
            const { output, screen, events } = terminal(text([ 'é' ]), {}, 2, 1);

            screen.render();

            const [ frame ] = named(events, 'render');
            expect(frame.cells).toBe(2);
            expect(frame.bytes).toBe(Buffer.byteLength(output.writes[2]));
            expect(frame.bytes).toBeGreaterThan(output.writes[2].length);
            expect(typeof frame.ms).toBe('number');
        });

        test('should give a wide character two cells and skip its tail', () => {
            const { screen, grid } = terminal(text([ '漢x' ]), {}, 4, 1);

            screen.render();

            expect(grid()[0]).toBe('漢x ');
        });

        test.each(
            { case: 'tail', wide: '漢字', cell: 'a', at: 1, line: ' a字' },
            { case: 'head', wide: '漢', cell: 'b', at: 0, line: 'b   ' }
        )('should blank the other half when a cell lands on the $case of a wide character', ({ wide, cell, at, line }) => {
            const { screen, grid } = terminal(new Paint(node => {
                node.print(0, wide);
                node.print(0, cell, at);
            }), {}, 4, 1);

            screen.render();

            expect(grid()[0]).toBe(line);
        });

        test('should join a combining mark to the cell before it', () => {
            const { screen, grid } = terminal(text([ 'éx' ]), {}, 3, 1);

            screen.render();

            expect(grid()[0]).toBe('éx ');
        });

        test('should drop escape sequences that are not colors', () => {
            const { screen, grid } = terminal(text([ 'a\x1b[2Kb' ]), {}, 3, 1);

            screen.render();

            expect(grid()[0]).toBe('ab ');
        });
    });

    describe('text', () => {
        test.each`
            input                                        | cell   | style
            ${ xterm.red('a') + 'b' }                    | ${ 0 } | ${ '\x1b[0;31m' }
            ${ xterm.red('a') + 'b' }                    | ${ 1 } | ${ '\x1b[0m' }
            ${ '\x1b[38;5;208ma' }                       | ${ 0 } | ${ '\x1b[0;38;5;208m' }
            ${ xterm.rgb(1, 2, 3)('a') }                 | ${ 0 } | ${ '\x1b[0;38;2;1;2;3m' }
            ${ xterm.bgRgb(4, 5, 6)('a') }               | ${ 0 } | ${ '\x1b[0;48;2;4;5;6m' }
            ${ '\x1b[48;5;17ma' }                        | ${ 0 } | ${ '\x1b[0;48;5;17m' }
            ${ '\x1b[1;2ma\x1b[22mb' }                   | ${ 0 } | ${ '\x1b[0;1;2m' }
            ${ '\x1b[1;2ma\x1b[22mb' }                   | ${ 1 } | ${ '\x1b[0m' }
            ${ '\x1b[3;4ma\x1b[23mb' }                   | ${ 1 } | ${ '\x1b[0;4m' }
            ${ '\x1b[31;41ma\x1b[39mb\x1b[49mc' }        | ${ 1 } | ${ '\x1b[0;41m' }
            ${ '\x1b[31;41ma\x1b[39mb\x1b[49mc' }        | ${ 2 } | ${ '\x1b[0m' }
            ${ '\x1b[92;104ma' }                         | ${ 0 } | ${ '\x1b[0;92;104m' }
            ${ '\x1b[1;31ma\x1b[0mb' }                   | ${ 1 } | ${ '\x1b[0m' }
            ${ '\x1b[1;31ma\x1b[mb' }                    | ${ 1 } | ${ '\x1b[0m' }
        `('should paint cell $cell of $input in the style $style', ({ input, cell, style }: any) => {
            const terminalState = terminal(text([ input ]), {}, 4, 1);

            terminalState.screen.render();

            expect(terminalState.style(0, cell)).toBe(style);
        });

        test('should carry the style to the next line only with keep', () => {
            const { screen, style } = terminal(new Paint(node => {
                node.print(0, '\x1b[31mab');
                node.print(1, 'cd', 0, true);
                node.print(2, 'ef');
            }), {}, 4, 3);

            screen.render();

            expect([ style(1, 0), style(2, 0) ]).toEqual([ '\x1b[0;31m', '\x1b[0m' ]);
        });

        test('should read the sequences past the right edge with keep', () => {
            const node = new Paint(paint => {
                paint.print(0, xterm.red('abcdef'), 0, true);
                paint.print(1, 'x', 0, true);
            });
            const { screen, grid, style } = terminal(node, {}, 3, 2);

            screen.render();

            expect(node.calls[0]).toBe(3);
            expect(grid()[0]).toBe('abc');
            expect(style(1, 0)).toBe('\x1b[0m');
        });

        test('should stop at the right edge without keep and leave the style open', () => {
            const { screen, style } = terminal(new Paint(paint => {
                paint.print(0, xterm.red('abcdef'));
                paint.print(1, 'x', 0, true);
            }), {}, 3, 2);

            screen.render();

            expect(style(1, 0)).toBe('\x1b[0;31m');
        });

        test('should return the start column for a row outside the grid', () => {
            let result = -1;
            const { screen } = terminal(new Paint(paint => {
                result = paint.host!.text(2, 9, 'abc');
            }), {}, 4, 2);

            screen.render();

            expect(result).toBe(2);
        });
    });

    describe('invalidate', () => {
        test('should batch every request inside one frame into a single draw', () => {
            xJet.useFakeTimers();
            const root = text([ 'a' ]);
            const { screen } = terminal(root);
            xJet.advanceTimersByTime(0);
            expect(root.drawn).toBe(1);

            screen.invalidate();
            screen.invalidate();
            screen.invalidate();
            xJet.advanceTimersByTime(20);

            expect(root.drawn).toBe(2);
        });

        test('should let a sooner request replace a later one', () => {
            xJet.useFakeTimers();
            const root = text([ 'a' ]);
            const { screen } = terminal(root);
            xJet.advanceTimersByTime(0);

            screen.invalidate(500);
            screen.invalidate(10);
            xJet.advanceTimersByTime(10);
            expect(root.drawn).toBe(2);

            xJet.advanceTimersByTime(600);
            expect(root.drawn).toBe(2);
        });

        test('should space frames by the fps option', () => {
            xJet.useFakeTimers();
            const root = text([ 'a' ]);
            const { screen } = terminal(root, { fps: 10 });
            xJet.advanceTimersByTime(0);

            screen.invalidate();
            xJet.advanceTimersByTime(99);
            expect(root.drawn).toBe(1);

            xJet.advanceTimersByTime(1);
            expect(root.drawn).toBe(2);
        });

        test('should do nothing once the screen is closed', () => {
            xJet.useFakeTimers();
            const root = text([ 'a' ]);
            const { screen } = terminal(root);

            screen.close();
            screen.invalidate(0);
            xJet.advanceTimersByTime(100);
            screen.render();

            expect(root.drawn).toBe(0);
        });
    });

    describe('resizing', () => {
        test('should report a new size and redraw every cell, but not on the first frame', () => {
            const root = text([ 'ab' ]);
            const { output, screen, events } = terminal(root, {}, 4, 2);
            screen.render();
            expect(named(events, 'resize')).toEqual([]);

            output.columns = 6;
            output.data = '';
            screen.render();

            expect(named(events, 'resize')).toEqual([{ type: 'resize', columns: 6, rows: 2 }]);
            expect([ screen.columns, root.w ]).toEqual([ 6, 6 ]);
            expect(output.data).toContain('\x1b[2;1H');
        });

        test('should fall back to 80 by 24 when the stream reports no size', () => {
            const { output, screen } = terminal(text([]));
            output.columns = 0;
            output.rows = undefined;

            screen.render();

            expect([ screen.columns, screen.rows ]).toEqual([ 80, 24 ]);
        });

        test('should schedule a draw on the resize event of the output', () => {
            xJet.useFakeTimers();
            const root = text([ 'a' ]);
            const { output } = terminal(root);
            xJet.advanceTimersByTime(0);

            output.emit('resize');
            xJet.advanceTimersByTime(0);

            expect(root.drawn).toBe(2);
        });
    });

    describe('open', () => {
        test('should draw an overlay centered over the root and report it', () => {
            const { screen, grid, events } = terminal(text([ '#'.repeat(20), '#'.repeat(20), '#'.repeat(20) ]));
            const overlay = text([ 'hi' ]).set({ width: 6, height: 1 });

            screen.open(overlay);
            screen.render();

            expect([ overlay.x, overlay.y, overlay.w, overlay.h ]).toEqual([ 7, 2, 6, 1 ]);
            expect(grid()[2]).toBe('#######hi    #######');
            expect(named(events, 'overlay').map(event => [ event.node === overlay, event.open ])).toEqual([[ true, true ]]);
        });

        test('should size an overlay from the screen width less four and its measured height', () => {
            const { screen } = terminal(text([]));
            const overlay = new Text('a\nb');

            screen.open(overlay);
            screen.render();

            expect([ overlay.w, overlay.h ]).toEqual([ 16, 2 ]);
        });

        test('should give an overlay without a measure the full height', () => {
            const { screen } = terminal(text([]));
            const overlay = text([]);

            screen.open(overlay);
            screen.render();

            expect(overlay.h).toBe(5);
        });

        test('should draw an overlay on a screen narrower than four columns without throwing', () => {
            const { screen } = terminal(text([]), {}, 3, 2);
            const overlay = new Text('hi');

            screen.open(overlay);

            expect(() => screen.render()).not.toThrow();
            expect(overlay.w).toBe(0);
        });

        test('should remove the overlay once and ignore a second close', () => {
            const { screen, grid, events } = terminal(text([ 'root' ]), {}, 10, 1);
            const close = screen.open(text([ 'top' ]).set({ width: 10, height: 1 }));
            screen.render();
            expect(grid()[0]).toBe('top       ');

            close();
            close();
            screen.render();

            expect(grid()[0]).toBe('root      ');
            expect(named(events, 'overlay').map(event => event.open)).toEqual([ true, false ]);
        });
    });

    describe('reading keys', () => {
        test.each`
            sequence          | name
            ${ '\r' }         | ${ 'enter' }
            ${ '\n' }         | ${ 'enter' }
            ${ '\t' }         | ${ 'tab' }
            ${ ' ' }          | ${ 'space' }
            ${ '\x7f' }       | ${ 'backspace' }
            ${ '\b' }         | ${ 'backspace' }
            ${ '\x1b' }       | ${ 'escape' }
            ${ '\x1b[Z' }     | ${ 'shiftTab' }
            ${ '\x1b[2~' }    | ${ 'insert' }
            ${ '\x1b[3~' }    | ${ 'delete' }
            ${ '\x1b[5~' }    | ${ 'pageUp' }
            ${ '\x1b[6~' }    | ${ 'pageDown' }
            ${ '\x1b[1~' }    | ${ 'home' }
            ${ '\x1b[7~' }    | ${ 'home' }
            ${ '\x1b[4~' }    | ${ 'end' }
            ${ '\x1b[8~' }    | ${ 'end' }
            ${ '\x1b[A' }     | ${ 'up' }
            ${ '\x1bOB' }     | ${ 'down' }
            ${ '\x1b[1;5C' }  | ${ 'right' }
            ${ '\x1b[D' }     | ${ 'left' }
            ${ '\x1b[H' }     | ${ 'home' }
            ${ '\x1bOF' }     | ${ 'end' }
            ${ 'q' }          | ${ 'q' }
            ${ '😀' }         | ${ '😀' }
        `('should name $sequence as $name', ({ sequence, name }: any) => {
            const { input, events } = terminal(text([]));

            input.emit('data', sequence);

            expect(named(events, 'key').map(event => [ event.key.name, event.key.sequence ])).toEqual([[ name, sequence ]]);
        });

        test('should read a control chord as its letter', () => {
            const { input, events } = terminal(text([]));

            input.emit('data', Buffer.from('\x13a'));

            expect(named(events, 'key').map(event => [ event.key.name, event.key.ctrl ])).toEqual([[ 's', true ], [ 'a', false ]]);
        });

        test('should split a chunk that holds several keys', () => {
            const { input, events } = terminal(text([]));

            input.emit('data', 'ab\x1b[A😀\x1bOH');

            expect(named(events, 'key').map(event => event.key.name)).toEqual([ 'a', 'b', 'up', '😀', 'home' ]);
        });

        test.each`
            sequence             | name           | x      | y
            ${ '\x1b[<0;5;3M' }  | ${ 'mouse' }   | ${ 4 } | ${ 2 }
            ${ '\x1b[<0;5;3m' }  | ${ 'mouseUp' } | ${ 4 } | ${ 2 }
            ${ '\x1b[<32;1;1M' } | ${ 'mouseMove' } | ${ 0 } | ${ 0 }
            ${ '\x1b[<64;2;2M' } | ${ 'wheelUp' } | ${ 1 } | ${ 1 }
            ${ '\x1b[<65;2;2M' } | ${ 'wheelDown' } | ${ 1 } | ${ 1 }
        `('should read $sequence as $name at $x, $y', ({ sequence, name, x, y }: any) => {
            const { input, events } = terminal(text([]));

            input.emit('data', sequence);

            expect(named(events, 'key')[0].key).toEqual({ name, ctrl: false, sequence, x, y });
        });
    });

    describe('terminal reports', () => {
        test.each`
            report
            ${ '\x1b]11;rgb:1e1e/1e1e/2e2e\x07' }
            ${ '\x1b[12;34R' }
            ${ '\x1b[8;40;120t' }
            ${ '\x1b[?62;22c' }
        `('should skip $report rather than read it as a key', ({ report }: any) => {
            const node = new Keyed();
            const { input, screen, events } = terminal(node);
            screen.render();

            input.emit('data', `a${ report }b`);

            expect(node.keys).toEqual([ 'a', 'b' ]);
            expect(named(events, 'key').map(event => event.key.name)).toEqual([ 'a', 'b' ]);
        });

        test('should still read a key that ends in c without the question mark', () => {
            const { input, events } = terminal(text([]));

            input.emit('data', '\x1b[c');

            expect(named(events, 'key')).toHaveLength(1);
        });
    });

    describe('routing keys', () => {
        test('should focus the first focusable node on the first frame and send it keys', () => {
            const first = new Keyed();
            const second = new Keyed();
            const { input, screen, events } = terminal(new Paint(() => {
                screen.place(first, 0, 0, 10, 2);
                screen.place(second, 10, 0, 10, 2);
            }));

            screen.render();
            input.emit('data', 'x');

            expect(screen.focused).toBe(first);
            expect(first.keys).toEqual([ 'x' ]);
            expect(named(events, 'key')[0].target).toBe(first);
            expect(named(events, 'key')[0].used).toBe(true);
        });

        test('should report a key that the node left unused', () => {
            const node = new Keyed().set({ takes: false });
            const { input, screen, events } = terminal(node);
            screen.render();

            input.emit('data', 'x');

            expect(named(events, 'key')[0].target).toBe(node);
            expect(named(events, 'key')[0].used).toBe(false);
        });

        test('should cycle the focus with Tab and Shift+Tab when the node leaves them unused', () => {
            const nodes = [ new Keyed(), new Keyed(), new Keyed() ].map(node => node.set({ takes: false }));
            const { input, screen, events } = terminal(new Paint(() => nodes.forEach((node, index) => screen.place(node, index * 5, 0, 5, 1))));
            screen.render();

            input.emit('data', '\t');
            expect(screen.focused).toBe(nodes[1]);

            input.emit('data', '\x1b[Z\x1b[Z');
            expect(screen.focused).toBe(nodes[2]);
            expect(named(events, 'key').every(event => event.used)).toBe(true);
        });

        test('should leave the focus alone when the node uses Tab itself', () => {
            const nodes = [ new Keyed(), new Keyed() ];
            const { input, screen } = terminal(new Paint(() => nodes.forEach((node, index) => screen.place(node, index * 5, 0, 5, 1))));
            screen.render();

            input.emit('data', '\t');

            expect(screen.focused).toBe(nodes[0]);
            expect(nodes[0].keys).toEqual([ 'tab' ]);
        });

        test('should focus the node under a click and send the wheel to the node under the pointer', () => {
            const left = new Keyed();
            const right = new Keyed();
            const { input, screen } = terminal(new Paint(() => {
                screen.place(left, 0, 0, 10, 5);
                screen.place(right, 10, 0, 10, 5);
            }), { mouse: true });
            screen.render();

            input.emit('data', '\x1b[<64;15;2M');
            expect(screen.focused).toBe(left);
            expect(right.keys).toEqual([ 'wheelUp' ]);

            input.emit('data', '\x1b[<0;15;2M');
            expect(screen.focused).toBe(right);
            expect(right.keys).toEqual([ 'wheelUp', 'mouse' ]);
        });

        test('should send every key to the top overlay and never cycle under it', () => {
            const below = new Keyed();
            const first = new Keyed();
            const top = new Keyed().set({ takes: false });
            const { input, screen } = terminal(below);
            screen.open(first);
            screen.open(top);
            screen.render();

            input.emit('data', '\t\x1b[<0;1;1M');

            expect(top.keys).toEqual([ 'tab', 'mouse' ]);
            expect([ first.keys, below.keys ]).toEqual([[], []]);
            expect(screen.focused).toBe(below);
        });
    });

    describe('focus', () => {
        test('should report the move with the node before it and ignore the same node', () => {
            const node = new Keyed();
            const { screen, events } = terminal(text([]));

            screen.focus(node);
            screen.focus(node);
            screen.focus();

            const moves = named(events, 'focus');
            expect(moves).toHaveLength(2);
            expect([ moves[0].node, moves[0].previous ]).toEqual([ node, undefined ]);
            expect([ moves[1].node, moves[1].previous ]).toEqual([ undefined, node ]);
        });
    });

    describe('on', () => {
        test('should call the listener for its type only until it stops listening', () => {
            const { screen, input } = terminal(text([]));
            const listener = xJet.fn();

            const stop = screen.on('key', listener);
            screen.focus(new Keyed());
            input.emit('data', 'a');
            stop();
            input.emit('data', 'b');

            expect(listener).toHaveBeenCalledTimes(1);
            expect((<any> listener.mock.calls[0][0]).key.name).toBe('a');
        });
    });

    describe('close', () => {
        test('should undo every mode in reverse and remove its listeners', () => {
            const before = process.listenerCount('exit');
            const { screen, input, output } = terminal(text([]), { mouse: true });
            output.writes.length = 0;

            screen.close();

            expect(output.writes).toEqual([ '\x1b[0m\x1b[?25h', '\x1b[?1006l\x1b[?1000l', '\x1b[?1049l' ]);
            expect([ input.listenerCount('data'), output.listenerCount('resize') ]).toEqual([ 0, 0 ]);
            expect(process.listenerCount('exit')).toBe(before);
        });

        test('should report the exit, then complete the stream, and do nothing the second time', () => {
            const { screen, output } = terminal(text([]));
            const order: Array<string> = [];
            screen.events$.subscribe({ next: event => order.push(event.type), complete: () => order.push('complete') });

            screen.close();
            const count = output.writes.length;
            screen.close();

            expect(order).toEqual([ 'exit', 'complete' ]);
            expect(output.writes.length).toBe(count);
        });

        test('should move the cursor below the frame on the main screen', () => {
            const { screen, output } = terminal(text([]), { alternate: false });
            screen.render();
            output.writes.length = 0;

            screen.close();

            expect(output.writes).toEqual([ '\x1b[0m\x1b[?25h', '\x1b[5;1H\n' ]);
        });

        test('should close at the end of a using block', () => {
            const { screen, events } = terminal(text([]));

            screen[Symbol.dispose]();

            expect(named(events, 'exit')).toHaveLength(1);
        });
    });

    describe('Ctrl+C', () => {
        test('should close and raise SIGINT again with exitOnCtrlC', () => {
            const kill = xJet.spyOn(process, 'kill').mockImplementation(<any> (() => true));
            const { input, events } = terminal(text([]), { exitOnCtrlC: true });

            input.emit('data', '\x03');

            expect(named(events, 'exit')).toHaveLength(1);
            expect(kill).toHaveBeenCalledWith(process.pid, 'SIGINT');
        });

        test('should listen for SIGINT only with exitOnCtrlC', () => {
            const before = process.listenerCount('SIGINT');
            terminal(text([]));
            expect(process.listenerCount('SIGINT')).toBe(before);

            terminal(text([]), { exitOnCtrlC: true });
            expect(process.listenerCount('SIGINT')).toBe(before + 1);
        });

        test('should pass Ctrl+C on as a key without exitOnCtrlC', () => {
            const kill = xJet.spyOn(process, 'kill').mockImplementation(<any> (() => true));
            const { input, events } = terminal(text([]));

            input.emit('data', '\x03');

            expect(kill).not.toHaveBeenCalled();
            expect(named(events, 'key')[0].key).toMatchObject({ name: 'c', ctrl: true });
        });
    });

    describe('capturing console output', () => {
        test('should hold the output back and print it after the screen closes', () => {
            const done = xJet.fn();
            const { screen, output, events } = terminal(text([]), { capture: true });

            try {
                expect(process.stdout.write('out ')).toBe(true);
                process.stderr.write('err\n', done);
                process.stdout.write('more', 'utf8', done);
            } finally {
                screen.close();
            }

            expect(done).toHaveBeenCalledTimes(2);
            expect(output.writes[output.writes.length - 1]).toBe('out err\nmore');
            expect(named(events, 'output').map(event => event.text)).toEqual([ 'out ', 'err\n', 'more' ]);
        });

        test('should show the output live inside a log', () => {
            const log = new Log();
            const { screen } = terminal(text([]), { capture: log });

            try {
                process.stdout.write('line\n');
            } finally {
                screen.close();
            }

            expect(log.lines).toEqual([ 'line' ]);
        });

        test('should put the original writes back on close', () => {
            const stdout = process.stdout.write;
            const stderr = process.stderr.write;
            const { screen } = terminal(text([]), { capture: true });

            screen.close();

            expect(process.stdout.write).toBe(stdout);
            expect(process.stderr.write).toBe(stderr);
        });
    });
});
