# Colour Loom

[Open the editor](https://colour-loom.brettalton-web-tools-review.pages.dev/) or
run it locally. Paint full-height colour bands with a mouse, pen,
touchscreen or keyboard. Export a PNG, an SVG or a CSS background.
The editor works offline from a local checkout.

## Make a background

```sh
git clone -b colour-loom https://github.com/brettalton/Interactive-Artwork-Test.git
cd Interactive-Artwork-Test
```

Open `index.html` in your browser. Pick a palette and a brush width.
Tap once to place a stripe or drag to paint several. Horizontal position
selects the stripe and vertical position selects the colour. Switching
palettes recolours the same composition. **Undo** reverses a whole stroke,
palette change, shuffle or clear. The last 40 changes are available until
the page closes or reloads.

Use **Export** to save a 2160 × 1080 PNG or a scalable SVG. The preview
stretches to fit the screen. The exported image uses a 2:1 aspect ratio.
For a web page, choose **Copy CSS** and paste the resulting `background`
declaration into a style rule. With clipboard access disabled, the editor
selects the text for manual copying.

The editor keeps one draft in local browser storage when available.
It sends no artwork to a server. A private window, a different file path
or clearing site data may lose the draft. Export artwork you want to keep.

| Key | Action |
| --- | --- |
| Tab | Focus the canvas or the next control |
| Left / Right | Move one stripe, or ten with Shift |
| Up / Down | Change the colour |
| Space or Enter | Paint at the current position |
| Ctrl or Cmd + Z | Undo, or redo with Shift |
| Escape | Close the help or export dialog |

## Embed the canvas

Copy [colour-loom.js](colour-loom.js) into an existing site. This is
the whole component. It needs no framework, editor stylesheet or build
step. The host controls its size and decides whether to store anything.

```html
<colour-loom id="banner"></colour-loom>
<script src="colour-loom.js"></script>
<script>
    const banner = document.querySelector( "#banner" );
    banner.palette = "Tide";
    banner.brushWidth = 5;

    banner.addEventListener( "change", () =>
    {
        document.body.style.backgroundImage = banner.toCSS();
    } );
</script>
```

Each element has its own history. The bubbling `change` event fires
after a completed edit, including undo and redo. Reading `value` returns
a detached snapshot with a palette and 360 tones. Assign a snapshot to
restore it. A tone is an integer from 0 to 255, or -1 for an empty stripe.

```js
const saved = JSON.stringify( banner.value );
banner.shuffle();
banner.value = JSON.parse( saved );
console.log( banner.palette, banner.value.tones.length );
```

```text
Tide 360
```

| API | Behaviour |
| --- | --- |
| `palette` | `Dusk`, `Tide`, `Citrus` or `Original` |
| `brushWidth` | 1 to 9 stripes |
| `clear()`, `shuffle()` | Start blank or generate a new composition |
| `canUndo`, `canRedo`, `undo()`, `redo()` | Inspect and move through local history |
| `toCSS()` | CSS gradient value for `background-image` |
| `toSVG()` | Standalone SVG markup |
| `await banner.toPNG()` | PNG Blob |

## Background and tests

The [2012 experiment](https://github.com/brettalton/Interactive-Artwork-Test/tree/97f532c84b5fd713d5a9a0793b8b62e786e3365e)
appended a strip for each mouse movement until the viewport filled.
The Original palette preserves its green, blue and opacity mapping.
This version uses a single drawing surface and
[Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events/Using_Pointer_Events)
in place of jQuery. Individual taps and keyboard controls also work
[without dragging](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html).

Browser tests require Node.js 20 or later, npm and an installed Google
Chrome. Playwright Core is a development dependency only.

```sh
npm ci --ignore-scripts
npm test
```

Tests cover touch, mouse and keyboard input, interrupted strokes, blocked
storage and clipboard access, independent embeds and the pixels in
SVG and PNG files captured just before download.

The original repository did not specify a project licence. This branch
does not add one.
