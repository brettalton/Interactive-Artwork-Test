# Colour Loom

[Make a striped background](https://colour-loom.brettalton-web-tools-review.pages.dev/)
for a website or slide. Start from a pattern, recolour it and save an
image or a CSS background. The editor runs entirely in your browser.

## Try it on a phone

1. Tap **Shuffle** to try a different pattern. **Undo** brings the last one back.
2. Pick **Tide** to turn the same pattern blue. Try **Citrus** for warmer stripes.
3. Tap a stripe or drag across the pattern to paint. Move up or down to
   change colour. The brush width controls how many stripes you paint at once.
4. Tap **Save** to see the finished background. Pick **Save PNG** for a slide,
   **Save SVG** for a scalable graphic or **Copy CSS** for a website.

Paste the copied `background` declaration into a style rule. If clipboard
access is disabled, the editor selects the CSS for manual copying.
The canvas fits the screen. Saved images have a 2:1 aspect ratio and
the PNG is 2160 × 1080 pixels.

## Run offline

```sh
git clone https://github.com/brettalton/Interactive-Artwork-Test.git
cd Interactive-Artwork-Test
```

Open `index.html` in your browser. No server or build step is needed.
**Undo** reverses a whole stroke,
palette change, shuffle or clear. The last 40 changes are available until
the page closes or reloads.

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
| Escape | Close the help or save dialog |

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

## Test the editor

Browser tests require Node.js 20 or later, npm and an installed Google
Chrome. Playwright Core is a development dependency only.

```sh
npm ci --ignore-scripts
npm test
```

Tests cover touch, mouse and keyboard input, interrupted strokes, blocked
storage and clipboard access, independent embeds and the pixels in
SVG and PNG files captured just before download.

## Licence

[MIT](LICENSE). Keep the licence notice with the component when copying
or bundling it into a project. The notice is included in `colour-loom.js`.
