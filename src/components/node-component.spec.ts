/**
 * Imports
 */

import { xterm } from '@services/xterm.service';
import { scan, wrap } from '@components/text.component';
import { Box, column, Node, row, Text } from '@components/node.component';

/**
 * Tests
 */

const realWrap = wrap;

class Probe extends Node {
    drawn = 0;
    natural?: number;

    draw(): void {
        this.drawn++;
    }

    paint(line: number, text: string, at?: number, keep?: boolean): number {
        return this.line(line, text, at, keep);
    }
}

class Measured extends Probe {
    measure(): number {
        return this.natural ?? 0;
    }
}

function host(columns = 20, rows = 6): any {
    const grid = Array.from({ length: rows }, () => new Array<string>(columns).fill(' '));
    const fake: any = {
        focused: undefined,
        invalidate: xJet.fn(),
        text: xJet.fn((x: number, y: number, text: string, right: number = columns): number => {
            let at = x;
            scan(text, (cell, size) => {
                if (size <= 0) return;
                if (at + size > Math.min(right, columns)) return false;
                if (y >= 0 && y < rows && at >= 0) grid[y][at] = cell;
                at += size;
            });

            return at;
        }),
        place: xJet.fn((node: Node, x: number, y: number, w: number, h: number): void => {
            node.host = fake;
            node.x = x;
            node.y = y;
            node.w = Math.max(0, w);
            node.h = Math.max(0, h);
            if (node.w > 0 && node.h > 0) node.draw();
        }),
        lines: (): Array<string> => grid.map(line => line.join(''))
    };

    return fake;
}

const rect = (node: Node): Array<number> => [ node.x, node.y, node.w, node.h ];

describe('Node', () => {
    beforeEach(() => {
        xJet.restoreAllMocks();
    });

    describe('set', () => {
        test('should assign the fields and return the node itself', () => {
            const node = new Probe();

            expect(node.set({ width: 4, grow: 2 })).toBe(node);
            expect([ node.width, node.grow ]).toEqual([ 4, 2 ]);
        });

        test('should ask the host for a redraw on the next frame', () => {
            const node = new Probe();
            node.host = host();

            node.set({ height: 3 });

            expect(node.host!.invalidate).toHaveBeenCalledTimes(1);
            expect(node.host!.invalidate).toHaveBeenCalledWith(undefined);
        });

        test('should leave a node without a host quiet', () => {
            expect(() => new Probe().set({ height: 1 })).not.toThrow();
        });
    });

    describe('update', () => {
        test('should hand the delay to the host', () => {
            const node = new Probe();
            node.host = host();

            node.update(250);

            expect(node.host!.invalidate).toHaveBeenCalledWith(250);
        });

        test('should do nothing before the first draw', () => {
            expect(() => new Probe().update()).not.toThrow();
        });
    });

    describe('focused', () => {
        test('should report the focus only for the node the host focused', () => {
            const node = new Probe();
            const other = new Probe();
            const screen = host();
            screen.focused = node;
            node.host = other.host = screen;

            expect(node.focused).toBe(true);
            expect(other.focused).toBe(false);
            expect(new Probe().focused).toBe(false);
        });
    });

    describe('line', () => {
        test('should paint at its rectangle and return the column inside the node', () => {
            const screen = host();
            const node = new Probe();
            screen.place(node, 2, 1, 5, 2);

            expect(node.paint(1, 'abc', 1)).toBe(4);
            expect(screen.text).toHaveBeenCalledWith(3, 2, 'abc', 7, false);
        });

        test('should pass the keep flag through', () => {
            const screen = host();
            const node = new Probe();
            screen.place(node, 0, 0, 5, 2);

            node.paint(0, 'a', 0, true);

            expect(screen.text.mock.calls[0][4]).toBe(true);
        });

        test('should clip at the right edge of the node', () => {
            const screen = host();
            const node = new Probe();
            screen.place(node, 0, 0, 3, 1);

            node.paint(0, 'abcdef');

            expect(screen.lines()[0].slice(0, 6)).toBe('abc   ');
        });

        test.each(
            { case: 'a row above the node', line: -1 },
            { case: 'a row below the node', line: 2 }
        )('should skip $case and return the column unchanged', ({ line }) => {
            const screen = host();
            const node = new Probe();
            screen.place(node, 0, 0, 5, 2);

            expect(node.paint(line, 'abc', 3)).toBe(3);
            expect(screen.text).not.toHaveBeenCalled();
        });

        test('should return the column unchanged without a host', () => {
            const node = new Probe();
            node.h = 1;

            expect(node.paint(0, 'abc', 2)).toBe(2);
        });
    });
});

describe('Text', () => {
    beforeEach(() => {
        xJet.restoreAllMocks();
    });

    test('should split at newlines without wrapping', () => {
        const text = new Text('a\nb\nc');

        expect(text.measure(1)).toBe(3);
    });

    test('should break at spaces with wrap set', () => {
        const text = new Text('the quick brown fox').set({ wrap: true });
        const screen = host(10, 3);

        screen.place(text, 0, 0, 10, 3);

        expect(text.measure(10)).toBe(2);
        expect(screen.lines()).toEqual([ 'the quick ', 'brown fox ', '          ' ]);
    });

    test('should split again only when the width or the text changed', () => {
        xJet.mock(wrap).mockImplementation(realWrap);
        const text = new Text('a b c').set({ wrap: true });

        text.measure(3);
        text.measure(3);
        expect(wrap).toHaveBeenCalledTimes(1);

        text.measure(5);
        expect(wrap).toHaveBeenCalledTimes(2);

        text.set({ text: 'd e f' });
        text.measure(5);
        expect(wrap).toHaveBeenCalledTimes(3);
    });

    test('should paint only the lines that fit and carry the style past the first', () => {
        const screen = host(5, 2);
        const text = new Text('one\ntwo\nthree');

        screen.place(text, 0, 0, 5, 2);

        expect(screen.lines()).toEqual([ 'one  ', 'two  ' ]);
        expect(screen.text.mock.calls.map((call: Array<unknown>) => call[4])).toEqual([ false, true ]);
    });

    test('should start empty', () => {
        expect(new Text().text).toBe('');
    });
});

describe('Box', () => {
    beforeEach(() => {
        xJet.restoreAllMocks();
    });

    describe('the room it shares in a column', () => {
        test('should give fixed and measured heights first and share the rest by grow', () => {
            const fixed = new Probe().set({ height: 2 });
            const text = new Text('x\ny');
            const wide = new Probe().set({ grow: 2 });
            const narrow = new Probe().set({ grow: 1 });

            host().place(column(fixed, text, wide, narrow), 0, 0, 10, 11);

            expect([ rect(fixed), rect(text), rect(wide), rect(narrow) ]).toEqual([[ 0, 0, 10, 2 ], [ 0, 2, 10, 2 ], [ 0, 4, 10, 5 ], [ 0, 9, 10, 2 ]]);
        });

        test('should clamp fixed sizes to the room and leave nothing for flexible children', () => {
            const first = new Probe().set({ height: 5 });
            const second = new Probe().set({ height: 5 });
            const rest = new Probe();

            host().place(column(first, second, rest), 0, 0, 4, 6);

            expect([ first.h, second.h, rest.h ]).toEqual([ 5, 1, 0 ]);
            expect(rest.drawn).toBe(0);
        });

        test('should treat a child with grow as flexible even when it can measure', () => {
            const text = new Text('a\nb').set({ grow: 1 });
            const fixed = new Probe().set({ height: 1 });

            host().place(column(text, fixed), 0, 0, 4, 6);

            expect(text.h).toBe(5);
        });

        test('should treat an infinite measure as flexible', () => {
            const endless = new Measured().set({ natural: Infinity });
            const fixed = new Probe().set({ height: 1 });

            host().place(column(endless, fixed), 0, 0, 4, 6);

            expect(endless.h).toBe(5);
        });
    });

    describe('the room it shares in a row', () => {
        test('should give fixed widths first and share the rest evenly', () => {
            const fixed = new Probe().set({ width: 4 });
            const left = new Probe();
            const right = new Probe();

            host().place(row(fixed, left, right), 0, 0, 10, 3);

            expect([ rect(fixed), rect(left), rect(right) ]).toEqual([[ 0, 0, 4, 3 ], [ 4, 0, 3, 3 ], [ 7, 0, 3, 3 ]]);
        });

        test('should ignore a fixed height when it sizes across', () => {
            const tall = new Probe().set({ height: 9 });
            const other = new Probe();

            host().place(row(tall, other), 0, 0, 10, 3);

            expect([ tall.w, tall.h ]).toEqual([ 5, 3 ]);
        });
    });

    describe('the border', () => {
        test.each(
            { border: 'single', top: '┌────┐', side: '│    │', bottom: '└────┘' },
            { border: 'round', top: '╭────╮', side: '│    │', bottom: '╰────╯' },
            { border: 'double', top: '╔════╗', side: '║    ║', bottom: '╚════╝' },
            { border: 'heavy', top: '┏━━━━┓', side: '┃    ┃', bottom: '┗━━━━┛' }
        )('should draw the $border style', ({ border, top, side, bottom }: any) => {
            const screen = host(6, 3);

            screen.place(new Box().set({ border }), 0, 0, 6, 3);

            expect(screen.lines()).toEqual([ top, side, bottom ]);
        });

        test('should set the title into the top edge', () => {
            const screen = host(10, 2);

            screen.place(new Box().set({ border: 'round', title: 'Hi' }), 0, 0, 10, 2);

            expect(screen.lines()[0]).toBe('╭ Hi ────╮');
        });

        test('should color the border and the title with the style', () => {
            const screen = host(6, 3);

            screen.place(new Box().set({ border: 'single', title: 'T', style: xterm.red }), 0, 0, 6, 3);

            const painted = screen.text.mock.calls.map((call: Array<string>) => call[2]);
            expect(painted).toContain(xterm.red('│'));
            expect(painted[0]).toBe(xterm.red('┌ T ─┐'));
        });

        test('should place the children inside the border and the padding', () => {
            const child = new Probe();

            host().place(new Box([ child ]).set({ border: 'single', padding: 1 }), 1, 1, 10, 8);

            expect(rect(child)).toEqual([ 3, 3, 6, 4 ]);
        });
    });

    describe('measure', () => {
        test('should add the heights of a column and its edges', () => {
            const box = column(new Text('a\nb'), new Probe().set({ height: 3 })).set({ border: 'single', padding: 1 });

            expect(box.measure(20)).toBe(9);
        });

        test('should take the tallest child of a row at its share of the width', () => {
            const box = row(new Text('ab cd').set({ wrap: true }), new Probe().set({ width: 3, height: 1 }));

            expect(box.measure(6)).toBe(2);
            expect(new Text('ab cd').set({ wrap: true }).measure(6)).toBe(1);
        });

        test('should report Infinity when a child only fills the room', () => {
            expect(column(new Text('a'), new Probe()).measure(10)).toBe(Infinity);
        });
    });
});

describe('column', () => {
    test('should build a box that stacks the children in order', () => {
        const first = new Probe();
        const second = new Probe();
        const box = column(first, second);

        expect(box).toBeInstanceOf(Box);
        expect(box.direction).toBe('column');
        expect(box.children).toEqual([ first, second ]);
    });
});

describe('row', () => {
    test('should build a box that sets the children side by side', () => {
        const box = row(new Probe());

        expect(box.direction).toBe('row');
        expect(box.children).toHaveLength(1);
    });
});
