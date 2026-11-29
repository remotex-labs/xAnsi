# Events

Everything that happens on a [Screen](/guide/screen) goes out on one typed stream: keys, focus changes, resizes,
overlays, captured output, every frame, and the close.

## Listening

`screen.on(type, listener)` listens for one type of event, with its fields typed for that type.

```ts
screen.on('key', ({ key, used }) => {
    if (!used && key.name === 'q') screen.close();
});

screen.on('resize', ({ columns, rows }) => layout(columns, rows));
screen.on('exit', () => process.exit(0));
```

It returns a function that stops listening, which also works with `using`:

```ts
const stop = screen.on('render', ({ ms }) => samples.push(ms));
stop();
```

## The events

| `type`    | When                                                    | Fields                                      |
|-----------|---------------------------------------------------------|---------------------------------------------|
| `key`     | Every key, after a node had the chance to handle it.    | `key`, `target`, `used`                     |
| `focus`   | Tab, a click, the first frame, or `screen.focus()`.     | `node`, `previous`                          |
| `resize`  | The terminal changed size, reported on the next frame.  | `columns`, `rows`                           |
| `render`  | A frame went out.                                       | `ms`, `cells` that changed, `bytes` written |
| `overlay` | `screen.open()` showed a node, or its close removed it. | `node`, `open`                              |
| `output`  | Console output that the screen captured.                | `text`                                      |
| `exit`    | The screen closed and the terminal is back.             | none                                        |

`used` is `true` when the target node handled the key, or when Tab moved the focus. Keys that no node used are the
place for an app's own shortcuts.

## Types

Every event is a member of the `ScreenEventType` union, told apart by its `type` field. `ScreenEventOfType<K>` picks
one member out of it, which is the type that `screen.on(K, ...)` hands to its listener.

```ts
import type { ScreenEventOfType, ScreenEventType } from '@remotex-labs/xansi';

const describe = (event: ScreenEventType): string => event.type;
const shortcut = ({ key, used }: ScreenEventOfType<'key'>): boolean => !used && key.ctrl;

screen.on('key', event => {
    if (shortcut(event)) run(event.key.name);
});
```

## The whole stream

`screen.events$` is an [xObservable](https://remotex-labs.github.io/xObservable/) `Subject` of every event.
Narrowing on `type` gives each event its own fields, and `pipe` takes the xObservable operators.

```ts
import { filter, map } from '@remotex-labs/xobservable';

screen.events$.subscribe(event => debug.write(`${ event.type }\n`));

screen.events$.pipe(
    filter(event => event.type === 'key' && !event.used),
    map(event => event.type === 'key' ? event.key.name : '')
).subscribe(name => shortcuts[name]?.());
```

The stream completes right after the `exit` event.

## Order

A `key` event goes out after the key was handled, so `used` and `target` are final. Anything the handling caused,
such as a `focus` event from Tab or an `output` event from a `console.log` in `onSubmit`, arrives just before the
`key` event that caused it.

## Pitfalls

::: danger 🔁 Never draw a `render` event
A `render` event that writes into a widget asks for another frame, which sends another `render` event, and the
screen redraws at full speed forever. Sum the numbers and show them on a timer instead:

```ts
let frames = 0;
screen.on('render', () => frames++);
setInterval(() => {
    status.set({ text: `${ frames } frames/s` });
    frames = 0;
}, 1000);
```

:::

::: tip 🧹 Print after `exit`
The `exit` listener runs after the terminal is restored and the capture is undone, so a `console.log` there reaches
the shell history. That is the place for a final report.
:::

## See also

- [Screen](/guide/screen)
- [Live Test Runner](/guide/test-runner)
