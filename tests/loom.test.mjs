import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";

let browser;

before( async () =>
{
    // Use a consistent colour profile even on runners without a physical display.
    //
    browser = await chromium.launch( { channel: "chrome", args: [ "--force-color-profile=srgb" ] } );
} );

after( async () =>
{
    await browser?.close();
} );

async function editor( t, options = {} )
{
    const page = await browser.newPage( options );
    page.setDefaultTimeout( 15000 );
    const errors = [];
    page.on( "pageerror", error => errors.push( error.message ) );
    page.on( "requestfailed", request => errors.push( request.url() ) );
    t.after( async () =>
    {
        await page.close();
        assert.deepEqual( errors, [] );
    } );

    await page.goto( new URL( "../index.html", import.meta.url ).href );
    const loom = page.locator( "colour-loom" );
    const value = () => loom.evaluate( element => element.value );

    return { page, loom, value };
}

test( "a fast swipe fills skipped columns and undoes as a single edit", async t =>
{
    const { page, loom, value } = await editor( t );
    const first = await value();
    await page.click( "#clear" );
    const blank = await value();
    assert.ok( blank.tones.every( tone => tone === -1 ) );

    const { x, y, width, height } = await loom.boundingBox();
    await page.mouse.move( x + 1, y + 1 );
    await page.mouse.down();
    await page.mouse.move( x + width - 1, y + height - 1 );
    await page.mouse.up();
    const drawn = await value();
    assert.ok( drawn.tones.every( tone => tone >= 0 ) );
    assert.ok( drawn.tones[0] < drawn.tones.at( -1 ) );
    await page.click( "#undo" );
    assert.deepEqual( await value(), blank );
    await page.click( "#redo" );
    assert.deepEqual( await value(), drawn );
    await page.reload();
    assert.deepEqual( await value(), drawn );
    assert.notDeepEqual( first, drawn );
} );

test( "touch, an adjustable brush and keyboard painting work at phone width", async t =>
{
    const { page, loom, value } = await editor( t, { hasTouch: true, viewport: { width: 320, height: 650 } } );
    assert.equal( await page.evaluate( () => document.documentElement.scrollWidth ), 320 );
    await page.tap( "#clear" );
    await page.locator( "#width" ).press( "End" );
    await loom.tap();
    const tapped = await value();
    assert.equal( tapped.tones.filter( tone => tone !== -1 ).length, 9 );
    await loom.press( "Shift+ArrowRight" );
    await loom.press( "ArrowDown" );
    await loom.press( "Space" );
    assert.equal( ( await value() ).tones.filter( tone => tone !== -1 ).length, 18 );
    await page.keyboard.press( "Control+z" );
    assert.deepEqual( await value(), tapped );
    await page.tap( "input[value=Tide]" );
    assert.equal( ( await value() ).palette, "Tide" );
    assert.ok( await page.isDisabled( "#redo" ) );
} );

test( "independent embeds work without the editor and reject invalid drafts", async t =>
{
    const page = await browser.newPage();
    t.after( () => page.close() );
    await page.setContent( "<colour-loom></colour-loom><colour-loom></colour-loom>" );
    await page.addScriptTag( { path: "colour-loom.js" } );

    const [ first, second ] = await page.locator( "colour-loom" ).all();
    const original = await second.evaluate( el => el.value );
    await first.evaluate( el =>
    {
        const detached = el.value;
        detached.tones[0] = 77;
    } );
    assert.deepEqual( await first.evaluate( el => el.value ), original );

    await first.evaluate( el =>
    {
        el.clear();
        el.palette = "Original";
        el.shuffle();
        el.remove();
        document.body.prepend( el );
    } );
    assert.deepEqual( await second.evaluate( el => el.value ), original );
    assert.equal( await first.evaluate( el => el.palette ), "Original" );
    await assert.rejects( first.evaluate( el => el.palette = "unknown" ), /Unknown palette/ );
    await assert.rejects( first.evaluate( el => el.palette = [ "Dusk" ] ), /Unknown palette/ );
    await assert.rejects( first.evaluate( el => el.brushWidth = 0 ), /brush width/ );
    await assert.rejects( first.evaluate( el => el.value = { palette: "Tide", tones: [ 1 ] } ), /360/ );
} );

test( "blocked storage and clipboard leave manual export usable", async t =>
{
    const { page, loom } = await editor( t );
    await page.addInitScript( () =>
    {
        Object.defineProperty( window, "localStorage", { value: null } );
        Object.defineProperty( navigator, "clipboard", { value: null } );
    } );
    await page.reload();
    await page.click( "#shuffle" );
    assert.match( await page.innerText( "#hint" ), /Export/ );
    await page.click( "#export" );
    await page.click( "#copy" );
    const selected = await page.locator( "#css" ).evaluate( el => el.value.slice( el.selectionStart, el.selectionEnd ) );
    assert.equal( selected, await loom.evaluate( el => "background: " + el.toCSS() + ";" ) );
} );

test( "an interrupted stroke leaves the last completed artwork and undo history intact", async t =>
{
    const { page, loom, value } = await editor( t );
    const before = await value();
    const { x, y } = await loom.boundingBox();
    const image = () => loom.evaluate( el => el.shadowRoot.querySelector( "canvas" ).toDataURL() );
    const initial = await image();
    await loom.evaluate( el => el.addEventListener( "pointerdown", event => el.activePointer = event.pointerId ) );
    await page.mouse.move( x + 20, y + 20 );
    await page.mouse.down();
    await page.mouse.move( x + 180, y + 180 );
    assert.notEqual( await image(), initial );
    await loom.evaluate( el => el.dispatchEvent( new PointerEvent( "pointercancel", { pointerId: el.activePointer } ) ) );
    await page.mouse.up();
    assert.equal( await image(), initial );
    assert.deepEqual( await value(), before );
    assert.ok( await page.isDisabled( "#undo" ) );
} );

// Decode the browser's download URLs without depending on the OS finishing a save.
//
test( "SVG and PNG match the canvas and CSS stays valid after clearing", { timeout: 60000 }, async t =>
{
    // Observe the real download events without starting the runner's native file saver.
    //
    const { page, loom } = await editor( t, { acceptDownloads: false } );
    await page.check( "input[value=Original]" );
    await page.click( "#export" );
    const css = await page.inputValue( "#css" );
    assert.equal( css, await loom.evaluate( el => "background: " + el.toCSS() + ";" ) );

    for ( const format of [ "png", "svg" ] )
    {
        console.log( "Requesting " + format );
        const [ download ] = await Promise.all( [
            page.waitForEvent( "download" ),
            page.click( "#" + format )
        ] );
        assert.equal( download.suggestedFilename(), "colour-loom." + format );

        // Check every horizontal pixel, including the transitions between adjacent stripes.
        //
        console.log( "Decoding " + format );
        const saved = await loom.evaluate( async ( element, url ) =>
        {
            const source = element.shadowRoot.querySelector( "canvas" );
            const expected = source.getContext( "2d" ).getImageData( 0, 0, source.width, 1 ).data;
            const image = new Image();
            image.src = url;
            await Promise.race( [
                image.decode(),
                new Promise( ( _, reject ) => setTimeout( () => reject( new Error( "Image decode timed out." ) ), 10000 ) )
            ] );

            const canvas = document.createElement( "canvas" );
            canvas.width = image.width;
            canvas.height = image.height;
            const ctx = canvas.getContext( "2d", { willReadFrequently: true } );
            ctx.drawImage( image, 0, 0 );
            const pixels = ctx.getImageData( 0, 0, canvas.width, 1 ).data;
            const index = pixels.findIndex( ( value, i ) => value !== expected[i] );

            if ( index !== -1 )
            {
                throw new Error( `Byte ${index} was ${pixels[index]}, expected ${expected[index]}.` );
            }

            return [ canvas.width, canvas.height ];
        }, download.url() );
        assert.deepEqual( saved, [ 2160, 1080 ] );
        console.log( format + " matched all 2160 pixels." );
    }

    await page.keyboard.press( "Escape" );
    await page.click( "#clear" );
    assert.ok( await loom.evaluate( el => CSS.supports( "background", el.toCSS() ) ) );
} );
