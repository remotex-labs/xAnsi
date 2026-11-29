/**
 * Type-only imports erased during TypeScript compilation.
 */

import type { Node } from '@components/node.component';
import type { KeyInterface } from '@services/interfaces/screen-service.interface';

/**
 * Imports
 */

import { xterm } from '@services/xterm.service';
import { scan } from '@components/text.component';
import { Dialog, dialog, List, Log, navigate, Progress, Spinner } from '@components/widgets.component';

/**
 * Tests
 */

const key = (name: string, extra: Partial<KeyInterface> = {}): KeyInterface => ({ name, ctrl: false, sequence: name, ...extra });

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
        lines: (): Array<string> => grid.map(line => line.join('').trimEnd()),
        painted: (): Array<string> => fake.text.mock.calls.map((call: Array<string>) => call[2])
    };

    return fake;
}

describe('navigate', () => {
    test.each`
        name           | rows
        ${ 'up' }      | ${ -1 }
        ${ 'k' }       | ${ -1 }
        ${ 'wheelUp' } | ${ -1 }
        ${ 'down' }    | ${ 1 }
        ${ 'j' }       | ${ 1 }
        ${ 'wheelDown' } | ${ 1 }
        ${ 'pageUp' }  | ${ -9 }
        ${ 'pageDown' } | ${ 9 }
        ${ 'home' }    | ${ -Infinity }
        ${ 'end' }     | ${ Infinity }
        ${ 'enter' }   | ${ 0 }
        ${ 'x' }       | ${ 0 }
    `('should read $name as $rows rows', ({ name, rows }: any) => {
        expect(navigate(key(name), 9)).toBe(rows);
    });
});

describe('Log', () => {
    beforeEach(() => {
        xJet.restoreAllMocks();
    });

    describe('write', () => {
        test('should split the text at newlines', () => {
            const log = new Log();

            log.write('a\nb\n');

            expect(log.lines).toEqual([ 'a', 'b' ]);
        });

        test('should keep a line open until a newline arrives', () => {
            const log = new Log();

            log.write('step 1 ... ');
            log.write('done\nnext');

            expect(log.lines).toEqual([ 'step 1 ... done', 'next' ]);
        });

        test('should close an open line with a newline on its own', () => {
            const log = new Log();

            log.write('x');
            log.write('\n');
            log.write('y\n');

            expect(log.lines).toEqual([ 'x', 'y' ]);
        });

        test('should keep the newest lines up to the limit and move the offset with them', () => {
            const log = new Log().set({ limit: 5 });
            log.write('1\n2\n3\n4\n5\n');
            log.set({ offset: 3, follow: false });

            log.write('6\n7\n');

            expect(log.lines).toEqual([ '3', '4', '5', '6', '7' ]);
            expect(log.offset).toBe(1);
        });

        test('should ask for a redraw', () => {
            const log = new Log();
            log.host = host();

            log.write('a\n');

            expect(log.host!.invalidate).toHaveBeenCalled();
        });

        test('should add nothing and ask for no redraw for an empty string', () => {
            const log = new Log();
            log.host = host();

            log.write('');

            expect(log.lines).toEqual([]);
            expect(log.host!.invalidate).not.toHaveBeenCalled();
        });
    });

    describe('scrollTo', () => {
        test('should clamp the offset and follow only at the bottom', () => {
            const log = new Log();
            host(10, 3).place(log, 0, 0, 10, 3);
            log.write('0\n1\n2\n3\n4\n5\n6\n7\n8\n9\n');

            log.scrollTo(-5);
            expect([ log.offset, log.follow ]).toEqual([ 0, false ]);

            log.scrollTo(100);
            expect([ log.offset, log.follow, log.end ]).toEqual([ 7, true, 7 ]);
        });
    });

    describe('key', () => {
        test('should scroll up from the bottom and stop following', () => {
            const log = new Log();
            host(10, 3).place(log, 0, 0, 10, 3);
            log.write('0\n1\n2\n3\n4\n5\n');

            expect(log.key(key('up'))).toBe(true);
            expect([ log.offset, log.follow ]).toEqual([ 2, false ]);
        });

        test('should page by the view height less one and follow again at the end', () => {
            const log = new Log();
            host(10, 3).place(log, 0, 0, 10, 3);
            log.write('0\n1\n2\n3\n4\n5\n6\n7\n');
            log.scrollTo(0);

            log.key(key('pageDown'));
            expect(log.offset).toBe(2);

            log.key(key('end'));
            expect(log.follow).toBe(true);
        });

        test('should leave other keys unused', () => {
            expect(new Log().key(key('x'))).toBe(false);
        });
    });

    describe('draw', () => {
        test('should show the newest lines while following', () => {
            const screen = host(5, 2);
            const log = new Log();
            log.write('a\nb\nc\n');

            screen.place(log, 0, 0, 5, 2);

            expect(screen.lines()).toEqual([ 'b', 'c' ]);
        });

        test('should hold its offset when not following', () => {
            const screen = host(5, 2);
            const log = new Log();
            log.write('a\nb\nc\n');
            log.set({ follow: false, offset: 0 });

            screen.place(log, 0, 0, 5, 2);

            expect(screen.lines()).toEqual([ 'a', 'b' ]);
        });

        test('should pull the offset back when the lines no longer reach it', () => {
            const screen = host(5, 3);
            const log = new Log();
            log.write('a\nb\n');
            log.set({ follow: false, offset: 9 });

            screen.place(log, 0, 0, 5, 3);

            expect(log.offset).toBe(0);
            expect(screen.lines()).toEqual([ 'a', 'b', '' ]);
        });
    });
});

describe('List', () => {
    beforeEach(() => {
        xJet.restoreAllMocks();
    });

    describe('value', () => {
        test('should report the label of a string item and the value of an option', () => {
            const list = new List<string | number>([ 'a', { label: 'b', value: 2 }, { label: 'c' }]);

            expect(list.value).toBe('a');
            list.index = 1;
            expect(list.value).toBe(2);
            list.index = 2;
            expect(list.value).toBe('c');
        });
    });

    describe('values', () => {
        test('should report the toggled items in list order', () => {
            const list = new List([ 'a', 'b', 'c' ]);
            list.selected.add(2);
            list.selected.add(0);

            expect(list.values).toEqual([ 'a', 'c' ]);
        });
    });

    describe('move', () => {
        test('should step over disabled items in both directions', () => {
            const list = new List([ 'a', { label: 'b', disabled: true }, 'c' ]);

            list.move(1);
            expect(list.index).toBe(2);

            list.move(-1);
            expect(list.index).toBe(0);
        });

        test('should stay put at either end', () => {
            const list = new List([ 'a', 'b' ]);

            list.move(-1);
            expect(list.index).toBe(0);

            list.move(Infinity);
            list.move(1);
            expect(list.index).toBe(1);
        });

        test('should stay put when only disabled items lie ahead', () => {
            const list = new List([ 'a', 'b', { label: 'c', disabled: true }]);
            list.index = 1;

            list.move(1);

            expect(list.index).toBe(1);
        });
    });

    describe('key', () => {
        test('should move on navigation keys and leave other keys unused', () => {
            const list = new List([ 'a', 'b' ]);

            expect(list.key(key('down'))).toBe(true);
            expect(list.index).toBe(1);
            expect(list.key(key('x'))).toBe(false);
        });

        test('should toggle an item with space only in a multiple list', () => {
            const list = new List([ 'a', 'b' ]);

            expect(list.key(key('space'))).toBe(false);

            list.multiple = true;
            list.key(key('space'));
            expect(list.values).toEqual([ 'a' ]);

            list.key(key('space'));
            expect(list.values).toEqual([]);
        });

        test('should hand the list to onSubmit on enter', () => {
            const list = new List([ 'a' ]);
            const submit = xJet.fn();
            list.onSubmit = submit;

            expect(list.key(key('enter'))).toBe(true);
            expect(submit).toHaveBeenCalledWith(list);
        });

        test('should move the cursor to the clicked row', () => {
            const list = new List([ 'a', 'b', 'c', 'd' ]);
            host(10, 8).place(list, 0, 2, 10, 4);

            list.key(key('mouse', { x: 1, y: 4 }));

            expect(list.index).toBe(2);
        });
    });

    describe('draw', () => {
        test('should mark the cursor and scroll to keep it in view', () => {
            const screen = host(10, 2);
            const list = new List([ 'a', 'b', 'c', 'd' ]);
            list.index = 3;

            screen.place(list, 0, 0, 10, 2);

            expect(list.offset).toBe(2);
            expect(screen.lines()).toEqual([ '  c', '❯ d' ]);
        });

        test('should brighten the label only while the list holds the focus', () => {
            const screen = host(10, 2);
            const list = new List([ 'a' ]);

            screen.place(list, 0, 0, 10, 1);
            expect(screen.painted()[0]).toBe(xterm.cyan('❯ ') + 'a');

            screen.focused = list;
            screen.place(list, 0, 0, 10, 1);
            expect(screen.painted()[1]).toBe(xterm.cyan('❯ ') + xterm.whiteBright('a'));
        });

        test('should dim disabled items and show the check marks of a multiple list', () => {
            const screen = host(10, 2);
            const list = new List([ 'a', { label: 'b', disabled: true }]).set({ multiple: true });
            list.selected.add(0);

            screen.place(list, 0, 0, 10, 2);

            expect(screen.lines()).toEqual([ '❯ ◉ a', '  ○ b' ]);
            expect(screen.painted()[1]).toContain(xterm.darkGray('b'));
        });
    });
});

describe('Progress', () => {
    beforeEach(() => {
        xJet.restoreAllMocks();
    });

    test.each`
        value        | total      | bar
        ${ 50 }      | ${ 100 }   | ${ '█████░░░░░' }
        ${ 0 }       | ${ 100 }   | ${ '░░░░░░░░░░' }
        ${ 150 }     | ${ 100 }   | ${ '██████████' }
        ${ -5 }      | ${ 100 }   | ${ '░░░░░░░░░░' }
        ${ 0 }       | ${ 0 }     | ${ '░░░░░░░░░░' }
        ${ 5 }       | ${ 0 }     | ${ '██████████' }
        ${ NaN }     | ${ 100 }   | ${ '░░░░░░░░░░' }
    `('should fill $value of $total as $bar', ({ value, total, bar }: any) => {
        const screen = host(10, 1);

        screen.place(new Progress().set({ value, total }), 0, 0, 10, 1);

        expect(screen.lines()[0]).toBe(bar);
    });

    test('should give the label its width and the bar the rest', () => {
        const screen = host(10, 1);

        screen.place(new Progress().set({ value: 50, label: '50%' }), 0, 0, 10, 1);

        expect(screen.lines()[0]).toBe('███░░░ 50%');
    });

    test('should color the filled part with its style', () => {
        const style = xJet.fn((text: string) => text);
        const screen = host(4, 1);

        screen.place(new Progress().set({ value: 50, style }), 0, 0, 4, 1);

        expect(style).toHaveBeenCalledWith('██');
    });

    test('should be one row tall', () => {
        expect(new Progress().height).toBe(1);
    });
});

describe('Spinner', () => {
    beforeEach(() => {
        xJet.restoreAllMocks();
    });

    // A mocked clock must not outlive the suite, the runner times the suite with it
    afterEach(() => {
        xJet.restoreAllMocks();
    });

    test('should pick the frame from the clock', () => {
        xJet.spyOn(Date, 'now').mockReturnValue(80 * 13);
        const screen = host(12, 1);

        screen.place(new Spinner().set({ label: 'Working' }), 0, 0, 12, 1);

        expect(screen.lines()[0]).toBe('⠸ Working');
    });

    test('should take its own frames and interval', () => {
        xJet.spyOn(Date, 'now').mockReturnValue(250);
        const screen = host(4, 1);

        screen.place(new Spinner().set({ frames: 'ab', interval: 100 }), 0, 0, 4, 1);

        expect(screen.lines()[0]).toBe('a');
    });

    test('should schedule its next frame one interval later', () => {
        const screen = host(4, 1);

        screen.place(new Spinner().set({ interval: 120 }), 0, 0, 4, 1);

        expect(screen.invalidate).toHaveBeenLastCalledWith(120);
    });
});

describe('Dialog', () => {
    beforeEach(() => {
        xJet.restoreAllMocks();
    });

    test('should start as a round, padded, cyan box with one OK button', () => {
        const box = new Dialog('Hi');

        expect([ box.border, box.padding, box.width, box.style, box.index ]).toEqual([ 'round', 1, 54, xterm.cyan, 0 ]);
        expect(box.buttons).toEqual([ 'OK' ]);
        expect(box.focusable).toBe(true);
    });

    describe('key', () => {
        test('should move between the buttons and wrap at both ends', () => {
            const box = new Dialog('Hi', [ 'A', 'B', 'C' ]);

            box.key(key('left'));
            expect(box.index).toBe(2);

            box.key(key('right'));
            expect(box.index).toBe(0);

            box.key(key('tab'));
            expect(box.index).toBe(1);
        });

        test.each(
            { name: 'enter', index: 1 },
            { name: 'space', index: 1 },
            { name: 'escape', index: -1 }
        )('should close with $index on $name', ({ name, index }) => {
            const box = new Dialog('Hi', [ 'A', 'B' ]);
            const close = xJet.fn();
            box.onClose = close;
            box.index = 1;

            expect(box.key(key(name))).toBe(true);
            expect(close).toHaveBeenCalledWith(index);
        });

        test('should leave other keys unused and survive a missing onClose', () => {
            const box = new Dialog('Hi');

            expect(box.key(key('x'))).toBe(false);
            expect(() => box.key(key('enter'))).not.toThrow();
        });
    });

    describe('draw', () => {
        test('should center the buttons under the message', () => {
            const screen = host(30, 7);
            const box = new Dialog('Hi', [ 'Yes', 'No' ]);

            screen.place(box, 0, 0, 30, box.measure(30));

            expect(box.measure(30)).toBe(7);
            expect(screen.lines()[2]).toBe('│ Hi                         │');
            expect(screen.lines()[4]).toBe('│         Yes    No          │');
        });
    });
});

describe('dialog', () => {
    beforeEach(() => {
        xJet.restoreAllMocks();
    });

    test('should open the dialog, then close it and resolve with the chosen index', async () => {
        const close = xJet.fn();
        const screen: any = { open: xJet.fn(() => close) };

        const answer = dialog(screen, 'Save?', [ 'Yes', 'No' ], 'Confirm');
        const box = <Dialog> screen.open.mock.calls[0][0];

        expect([ box.title, box.buttons ]).toEqual([ 'Confirm', [ 'Yes', 'No' ]]);

        box.onClose!(1);

        expect(close).toHaveBeenCalledTimes(1);
        await expect(answer).resolves.toBe(1);
    });
});
