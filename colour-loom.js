/*!
 * MIT License
 *
 * Copyright (c) 2026 Brett Alton
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

// The only file needed to embed <colour-loom>. Loading it twice is harmless.
//
( () =>
{
    "use strict";

    if ( customElements.get( "colour-loom" ) )
    {

        return;
    }

    const columns = 360;
    const historyLimit = 40;
    const colours = {
        Dusk:   [ "100e3c", "1423a1", "1036d2", "4945df", "a180ef", "f4cefb", "360e78", "fa371e", "c21349", "fa6148", "ff9010", "ffdc57", "ffab45", "e65573", "a60959", "600637", "240d29" ],
        Tide:   [ "081b38", "064276", "126bb8", "0090b4", "009f9c", "36c2ba", "a1e9cd", "fceec3", "ffcea5", "87d5e5", "328cd8", "045e95", "023a59" ],
        Citrus: [ "063b2e", "00863a", "68b92b", "c3e516", "fff141", "ffc000", "ff8000", "ff461b", "dc0e2d", "930636" ]
    };

    function clamp( number, maximum )
    {

        return Math.max( 0, Math.min( maximum, Math.round( number ) ) );
    }

    // Preserve the 2012 green/blue position mapping and composite its opacity on white.
    //
    function original( column, tone )
    {
        const green = Math.ceil( column * 255 / ( columns - 1 ) );
        const opacity = ( green + tone ) / 510;
        const rgb = [ 0, green, tone ].map( channel => Math.round( 255 + ( channel - 255 ) * opacity ) );

        return "#" + rgb.map( channel => channel.toString( 16 ).padStart( 2, "0" ) ).join( "" );
    }

    function colourAt( palette, column, tone )
    {

        if ( tone < 0 )
        {

            return "#ffffff";
        }

        if ( palette === "Original" )
        {

            return original( column, tone );
        }

        const stops = colours[palette];

        return "#" + stops[Math.round( tone * ( stops.length - 1 ) / 255 )];
    }

    // Start with an editable print. Each pair gives a band width and a Dusk swatch.
    //
    function firstPrint()
    {
        const bands = [
            [13,0], [6,1], [7,2], [1,4], [3,0], [2,3], [1,1], [1,4], [2,1], [1,0], [2,3], [14,2],
            [1,4], [8,3], [1,2], [2,4], [1,0], [13,4], [1,3], [8,5], [4,4], [3,5], [1,12], [4,5],
            [1,8], [1,5], [5,6], [6,5], [15,7], [1,11], [6,7], [1,15], [1,7], [1,8], [2,7],
            [6,8], [1,13], [1,5], [2,9], [5,8], [11,10], [2,14], [14,9], [4,11], [5,7], [7,10],
            [1,7], [2,10], [1,8], [1,10], [1,7], [3,10], [1,8], [14,10], [3,11], [1,9], [5,12],
            [1,7], [3,10], [5,12], [19,11], [1,12], [1,11], [2,12], [1,11], [1,12], [1,11], [4,12],
            [3,13], [1,11], [2,13], [1,5], [2,13], [1,11], [6,13], [9,14], [1,12], [2,14], [1,9],
            [2,14], [1,11], [5,15], [1,7], [9,14], [4,15], [1,16], [1,14], [5,15], [1,14],
            [9,15], [2,16], [1,14], [3,15], [1,14], [9,16]
        ];
        const tones = bands.flatMap( ( [ width, index ] ) => Array( width ).fill( Math.round( index * 255 / 16 ) ) );

        return Array.from( { length: columns }, ( _, i ) => tones[Math.floor( i * tones.length / columns )] );
    }

    function shuffle()
    {
        const result = [];
        const phase = Math.random();

        while ( result.length < columns )
        {
            const thin = Math.random() < 0.45;
            const size = thin ? 1 : Math.ceil( 15 * Math.random() ) + 1;
            const tone = ( phase + result.length / columns + Math.random() * ( thin ? 0.8 : 0.14 ) ) % 1;
            result.push( ...Array( size ).fill( Math.round( 255 * tone ) ) );
        }

        return result.slice( 0, columns );
    }

    // All formats use the same runs, with integer boundaries on the backing canvas.
    //
    function runs( { palette, tones } )
    {
        const result = [];

        for ( const [ column, tone ] of tones.entries() )
        {
            const colour = colourAt( palette, column, tone );
            const last = result.at( -1 );

            if ( last?.colour === colour )
            {
                last.end++;
            }

            else
            {
                result.push( { start: column, end: column + 1, colour } );
            }
        }

        return result;
    }

    class ColourLoom extends HTMLElement
    {
        #state = { palette: "Dusk", tones: firstPrint() };
        #past = [];
        #future = [];
        #stroke = null;
        #position = { column: 180, tone: 128 };
        #canvas;
        #cursor;
        #description;
        #width = 3;

        constructor()
        {
            super();
            const root = this.attachShadow( { mode: "open" } );
            root.innerHTML = `
                <style>
                    :host { display: block; position: relative; touch-action: none; user-select: none; }
                    canvas { display: block; width: 100%; height: 100%; cursor: crosshair; border-radius: inherit; }
                    span { position: absolute; clip-path: inset(50%); width: 1px; height: 1px; overflow: hidden; }
                    i { display: none; position: absolute; top: 0; bottom: 0; pointer-events: none;
                        outline: 2px solid white; box-shadow: 0 0 0 4px black; }
                    :host(:focus-visible) i { display: block; }
                    i::after { content: ""; position: absolute; left: 50%; top: var(--height);
                        transform: translate(-50%, -50%); width: 16px; height: 16px; background: var(--swatch);
                        border: 2px solid white; box-shadow: 0 0 0 2px black; border-radius: 50%; }
                </style>
                <canvas width="2160" height="1080" aria-hidden="true"></canvas>
                <i aria-hidden="true"></i>
                <span role="status"></span>`;
            this.#canvas = root.querySelector( "canvas" );
            this.#cursor = root.querySelector( "i" );
            this.#description = root.querySelector( "span" );

            this.addEventListener( "pointerdown", event => this.#begin( event ) );
            this.addEventListener( "pointermove", event => this.#move( event ) );
            this.addEventListener( "pointerup", event => this.#finish( event ) );
            this.addEventListener( "pointercancel", event => this.#cancel( event ) );
            this.addEventListener( "lostpointercapture", event => this.#cancel( event ) );
            this.addEventListener( "keydown", event => this.#key( event ) );
            this.addEventListener( "focus", () => this.#showCursor() );
        }

        connectedCallback()
        {

            if ( !this.hasAttribute( "tabindex" ) )
            {
                this.tabIndex = 0;
            }

            if ( !this.hasAttribute( "role" ) )
            {
                this.setAttribute( "role", "application" );
            }

            if ( !this.hasAttribute( "aria-label" ) && !this.hasAttribute( "aria-labelledby" ) )
            {
                this.setAttribute( "aria-label", "Colour Loom. Move with arrow keys and paint with Space." );
            }

            this.#render();
        }

        disconnectedCallback()
        {
            this.#stroke = null;
        }

        get value()
        {

            return { palette: this.#state.palette, tones: this.#state.tones.slice() };
        }

        set value( { palette, tones } )
        {
            const valid = tone => Number.isInteger( tone ) && tone >= -1 && tone <= 255;

            if ( typeof palette !== "string" || ( palette !== "Original" && !Object.hasOwn( colours, palette ) ) )
            {
                throw new TypeError( "Unknown palette." );
            }

            if ( !Array.isArray( tones ) || tones.length !== columns || !Array.from( tones ).every( valid ) )
            {
                throw new TypeError( "Expected 360 integer tones from -1 to 255." );
            }

            this.#commit( { palette, tones: Array.from( tones ) } );
        }

        get palette()
        {

            return this.#state.palette;
        }

        set palette( palette )
        {
            this.value = { ...this.#state, palette };
        }

        get brushWidth()
        {

            return this.#width;
        }

        set brushWidth( width )
        {

            if ( !Number.isInteger( width ) || width < 1 || width > 9 )
            {
                throw new RangeError( "Choose a brush width from 1 to 9." );
            }

            this.#width = width;
            this.#showCursor();
        }

        get canUndo()
        {

            return this.#past.length > 0;
        }

        get canRedo()
        {

            return this.#future.length > 0;
        }

        undo()
        {
            this.#restore( this.#past, this.#future );
        }

        redo()
        {
            this.#restore( this.#future, this.#past );
        }

        clear()
        {
            this.#commit( { palette: this.palette, tones: Array( columns ).fill( -1 ) } );
        }

        shuffle()
        {
            this.#commit( { palette: this.palette, tones: shuffle() } );
        }

        // Keep only completed gestures in history, never individual pointer events.
        //
        #commit( next )
        {
            this.#stroke = null;

            if ( this.palette === next.palette && next.tones.every( ( tone, i ) => tone === this.#state.tones[i] ) )
            {
                this.#render();

                return;
            }

            this.#past.push( this.#state );

            if ( this.#past.length > historyLimit )
            {
                this.#past.shift();
            }

            this.#future = [];
            this.#change( next );
        }

        #restore( from, to )
        {

            if ( from.length )
            {
                to.push( this.#state );
                this.#change( from.pop() );
            }
        }

        #change( state )
        {
            this.#state = state;
            this.#stroke = null;
            this.#render();
            this.#showCursor();
            this.dispatchEvent( new Event( "change", { bubbles: true } ) );
        }

        #render( canvas = this.#canvas, state = this.#stroke?.draft ?? this.#state )
        {
            const context = canvas.getContext( "2d" );
            const scale = canvas.width / columns;

            for ( const { start, end, colour } of runs( state ) )
            {
                context.fillStyle = colour;
                context.fillRect( start * scale, 0, ( end - start ) * scale, canvas.height );
            }
        }

        #point( event )
        {
            const bounds = this.#canvas.getBoundingClientRect();

            return {
                column: clamp( ( event.clientX - bounds.left ) / bounds.width * ( columns - 1 ), columns - 1 ),
                tone: clamp( ( event.clientY - bounds.top ) / bounds.height * 255, 255 )
            };
        }

        #begin( event )
        {

            if ( event.button !== 0 || !event.isPrimary || this.#stroke )
            {

                return;
            }

            this.setPointerCapture( event.pointerId );
            this.#stroke = { id: event.pointerId, draft: this.value, last: this.#point( event ) };
            this.#move( event );
        }

        #move( event )
        {

            if ( this.#stroke?.id !== event.pointerId )
            {

                return;
            }

            // Fill the space between samples so quick swipes cannot leave gaps.
            //
            const { draft, last } = this.#stroke;
            const point = this.#point( event );
            const distance = Math.abs( point.column - last.column );

            for ( let step = 0; step <= distance; step++ )
            {
                const column = last.column + step * Math.sign( point.column - last.column );
                const fraction = distance ? step / distance : 1;
                const tone = Math.round( last.tone + ( point.tone - last.tone ) * fraction );
                this.#stamp( draft, { column, tone } );
            }

            this.#position = this.#stroke.last = point;
            this.#render();
        }

        #finish( event )
        {

            if ( this.#stroke?.id === event.pointerId )
            {
                this.#move( event );
                this.#commit( this.#stroke.draft );
            }
        }

        #cancel( event )
        {

            if ( this.#stroke?.id === event.pointerId )
            {
                this.#stroke = null;
                this.#render();
            }
        }

        #stamp( state, { column, tone } )
        {
            const start = column - Math.floor( this.#width / 2 );
            state.tones.fill( tone, Math.max( 0, start ), Math.min( columns, start + this.#width ) );
        }

        #showCursor()
        {
            const { column, tone } = this.#position;
            const swatch = colourAt( this.palette, column, tone );
            this.#cursor.style.left = ( column - Math.floor( this.#width / 2 ) ) * 100 / columns + "%";
            this.#cursor.style.width = this.#width * 100 / columns + "%";
            this.#cursor.style.setProperty( "--height", tone * 100 / 255 + "%" );
            this.#cursor.style.setProperty( "--swatch", swatch );
            this.#description.textContent = `Column ${column + 1} of ${columns}. Brush ${swatch}.`;
        }

        #key( event )
        {

            if ( event.metaKey || event.ctrlKey || event.altKey || this.#stroke )
            {

                return;
            }

            const point = this.#position;
            const step = event.shiftKey ? 10 : 1;

            switch ( event.key )
            {
                case "ArrowLeft":
                    point.column = clamp( point.column - step, columns - 1 );
                    break;
                case "ArrowRight":
                    point.column = clamp( point.column + step, columns - 1 );
                    break;
                case "ArrowUp":
                    point.tone = clamp( point.tone - 8, 255 );
                    break;
                case "ArrowDown":
                    point.tone = clamp( point.tone + 8, 255 );
                    break;
                case "Enter":
                case " ":
                {
                    const draft = this.value;
                    this.#stamp( draft, point );
                    this.#commit( draft );
                    break;
                }
                default:

                    return;
            }

            event.preventDefault();
            this.#showCursor();
        }

        toCSS()
        {
            const percent = index => Number( ( index * 100 / columns ).toFixed( 6 ) ) + "%";
            const stops = runs( this.#state ).map( ( { start, end, colour } ) =>
                `${colour} ${percent( start )} ${percent( end )}` );

            return `linear-gradient(90deg, ${stops.join( ", " )})`;
        }

        toSVG()
        {
            const rectangles = runs( this.#state ).map( ( { start, end, colour } ) =>
                `<rect x="${start}" width="${end - start}" height="180" fill="${colour}"/>` );

            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 180" width="2160" height="1080" shape-rendering="crispEdges">${rectangles.join( "" )}</svg>`;
        }

        toPNG()
        {
            // Export the last complete gesture, even when a second finger taps Export.
            //
            const canvas = this.#canvas.cloneNode();
            this.#render( canvas, this.#state );

            return new Promise( ( resolve, reject ) =>
            {
                canvas.toBlob( blob => blob ? resolve( blob ) : reject( new Error( "PNG export failed." ) ) );
            } );
        }
    }

    customElements.define( "colour-loom", ColourLoom );
} )();
