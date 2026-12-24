"use strict";

const loom = document.querySelector( "colour-loom" );
const control = id => document.getElementById( id );
const feedback = control( "feedback" );
const draftKey = "colour-loom.draft.v1";

// A host application chooses its own persistence. Only this editor stores a draft.
//
function restoreDraft()
{
    try
    {
        const saved = localStorage.getItem( draftKey );

        if ( saved )
        {
            loom.value = JSON.parse( saved );
        }
    }
    catch
    {
        // Storage can be disabled or contain a draft from a different version.
        //
    }
}

function refresh()
{
    control( "undo" ).disabled = !loom.canUndo;
    control( "redo" ).disabled = !loom.canRedo;

    for ( const input of document.querySelectorAll( "input[name=palette]" ) )
    {
        input.checked = input.value === loom.palette;
    }
}

function saveDraft()
{
    refresh();

    try
    {
        localStorage.setItem( draftKey, JSON.stringify( loom.value ) );
    }
    catch
    {
        control( "hint" ).textContent = "This browser can’t keep a draft. Use Save to keep your background.";
    }
}

function setWidth()
{
    const slider = control( "width" );
    loom.brushWidth = slider.valueAsNumber;
    document.querySelector( "output" ).value = slider.value;
    slider.style.setProperty( "--progress", ( loom.brushWidth - 1 ) * 12.5 + "%" );
}

function shortcuts( event )
{

    if ( document.querySelector( "dialog[open]" ) || !( event.ctrlKey || event.metaKey ) )
    {

        return;
    }

    if ( event.key.toLowerCase() === "z" )
    {
        event.preventDefault();
        event.shiftKey ? loom.redo() : loom.undo();
    }
}

// Object URLs keep files on the device. Give the browser time to start the download.
//
async function download( format )
{
    try
    {
        const blob = format === "png" ? await loom.toPNG() : new Blob( [ loom.toSVG() ], { type: "image/svg+xml" } );
        const link = document.createElement( "a" );
        link.href = URL.createObjectURL( blob );
        link.download = "colour-loom." + format;
        link.click();
        setTimeout( () => URL.revokeObjectURL( link.href ), 30000 );
        feedback.textContent = "Requested " + link.download;
    }
    catch
    {
        feedback.textContent = "Could not create that image. Try another format.";
    }
}

async function copyCSS()
{
    const field = control( "css" );

    try
    {
        await navigator.clipboard.writeText( field.value );
        feedback.textContent = "CSS copied.";
    }
    catch
    {
        field.hidden = false;
        field.focus();
        field.select();
        feedback.textContent = "CSS selected. Use your device’s Copy command.";
    }
}

function startEditor()
{
    restoreDraft();
    refresh();
    setWidth();
    loom.addEventListener( "change", saveDraft );
    document.addEventListener( "keydown", shortcuts );

    for ( const action of [ "undo", "redo", "shuffle", "clear" ] )
    {
        control( action ).addEventListener( "click", () => loom[action]() );
    }

    document.querySelector( "fieldset" ).addEventListener( "change", event =>
    {
        loom.palette = event.target.value;
    } );
    control( "width" ).addEventListener( "input", setWidth );
    control( "shortcuts" ).addEventListener( "click", () => control( "help" ).showModal() );

    control( "export" ).addEventListener( "click", () =>
    {
        // Show the saved aspect ratio with the same stripes that will be copied.
        //
        const gradient = loom.toCSS();
        control( "preview" ).style.backgroundImage = gradient;
        control( "css" ).value = "background: " + gradient + ";";
        control( "css" ).hidden = true;
        feedback.textContent = "";
        control( "save" ).showModal();
    } );
    control( "copy" ).addEventListener( "click", copyCSS );
    control( "png" ).addEventListener( "click", () => download( "png" ) );
    control( "svg" ).addEventListener( "click", () => download( "svg" ) );
}

startEditor();
