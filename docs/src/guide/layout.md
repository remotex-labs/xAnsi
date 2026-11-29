# Layout

Everything a [Screen](/guide/screen) draws is a `Node`: a rectangle that paints itself. Boxes arrange nodes in rows
and columns, and a custom widget is a class with one `draw()` method.

## Import

```ts
import { Node, Text, Box, row, column } from '@remotex-labs/xansi';
```

## Building a layout

```ts
const screen = new Screen(column(
    new Text(xterm.bold(' Deploy ')),
    row(
        list.set({ width: 24 }),
        log
    ).set({ border: 'round', title: 'Steps', grow: 1 }),
    new Progress()
));
```

`column(...)` stacks its children top to bottom and `row(...)` sets them side by side. Both return a
[`Box`](#box), so a border, a title, or padding goes on with `set()`.

## Sizing

A box shares its room along its direction in two passes.

1. **Fixed sizes first.** A child's `width` in a row, or `height` in a column, takes its cells first.
   In a column, a child with a natural height, such as a `Text` or a box of them, counts as fixed at that height.
2. **Then the rest by weight.** What remains goes to the other children in proportion to `grow`, which
   defaults to `1`.

| Field    | Effect                                                                           |
|----------|----------------------------------------------------------------------------------|
| `width`  | A fixed width inside a row.                                                      |
| `height` | A fixed height inside a column. `0` hides the node.                              |
| `grow`   | The share of the free room. Setting it also makes a measured node fill the room. |

```ts
row(sidebar.set({ width: 20 }), main);                   // 20 columns, then the rest
column(header, body.set({ grow: 2 }), footer.set({ grow: 1 })); // header at its height, then 2:1
```

The sizes are worked out again on every frame from the current terminal size, so a layout needs no resize code.

## Changing a node

Every node changes the same way:

```ts
bar.set({ value: 4, label: '4/10' }); // assigns the fields and redraws on the next frame
```

`set()` returns the node, so it also works inside a layout expression. To change a field directly, assign it and
call `node.update()`, which asks for the same redraw.

## `Text`

Static or wrapped text, created with `new Text(text?)`. Lines split at `\n`, and with `wrap` set they also break at
spaces to fit the width.

| Field  | Default | Effect                                     |
|--------|---------|--------------------------------------------|
| `text` | `''`    | The text, which may hold color sequences.  |
| `wrap` | `false` | Whether long lines break at spaces to fit. |

```ts
const note = new Text('Press q to quit').set({ wrap: true });
note.set({ text: xterm.red('Failed') });
```

A color carries on from one line to the next, so a colored paragraph keeps its color when it wraps.

## `Box`

A container created with `new Box(children?)`, or with `column(...)` and `row(...)`.

| Field       | Default    | Effect                                                           |
|-------------|------------|------------------------------------------------------------------|
| `children`  | `[]`       | The nodes inside, in order.                                      |
| `direction` | `'column'` | `'column'` stacks the children, `'row'` sets them side by side.  |
| `border`    | none       | A `BorderType`: `'single'`, `'round'`, `'double'`, or `'heavy'`. |
| `title`     | none       | Text set into the top border.                                    |
| `style`     | none       | Colors the border and the title, for example `xterm.cyan`.       |
| `padding`   | `0`        | Blank cells inside the border on every side.                     |

The direction can change at run time, which is how a layout moves a panel from below to beside the main content
on a wide terminal.

## Writing a widget

Extend `Node`, implement `draw()`, and paint with `this.line(row, text, column?)`. The parent sets `x`, `y`, `w`, and
`h` before each draw, and `line()` clips to that rectangle.

```ts
class Clock extends Node {
    override height = 1;

    draw(): void {
        this.line(0, xterm.gray(new Date().toLocaleTimeString()));
        this.update(1000);    // draw again in a second
    }
}
```

Two optional methods complete a widget:

- `measure(columns)` returns the height that the node wants at a width, so a column can size it to its content.
- `key(key)` handles a key and returns `true` when it used it. Set `focusable = true` so the node joins the Tab
  order and receives keys.

::: tip 🔁 Read state in `draw()`
A widget that reads its data when it draws never goes stale. Keep state changes to updating data and calling
`update()`, and let `draw()` work out what to show. The whole tree draws on every frame, and the diff keeps the cost
to the cells that changed.
:::

A small node that turns a function into text covers most status lines:

```ts
class Live extends Node {
    render: (width: number) => string;

    constructor(render: (width: number) => string) {
        super();
        this.render = render;
    }

    draw(): void {
        this.line(0, this.render(this.w));
    }
}

const status = new Live(() => `${ done } of ${ total } done`).set({ height: 1 });
```

## `Node` fields

| Field                     | Description                                                     |
|---------------------------|-----------------------------------------------------------------|
| `x`, `y`                  | The top-left cell, set by the parent before each draw.          |
| `w`, `h`                  | The width and height from the last draw.                        |
| `width`, `height`, `grow` | The sizing hints described in [Sizing](#sizing).                |
| `focusable`               | Whether the node takes keys and the Tab order.                  |
| `focused`                 | Whether the node holds the focus now.                           |
| `host`                    | The screen that drew the node last, unset until the first draw. |

## See also

- [Widgets](/guide/widgets)
- [Screen](/guide/screen)
- [Live Test Runner](/guide/test-runner)
