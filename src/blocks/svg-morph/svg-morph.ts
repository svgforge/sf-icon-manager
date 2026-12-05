import { gsap } from 'gsap';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

// Register once so gsap.to(..., { morphSVG }) works on every instance.
gsap.registerPlugin( MorphSVGPlugin );

interface MorphIcon {
	id: string;
	path: string;
	viewBox: string | null;
}

/** What starts a morph. */
type MorphTrigger = 'hover' | 'continuously' | 'viewport';

interface SpriteMorphConfig {
	spriteHref: string;
	icons?: string; // comma-separated icon IDs
	trigger: MorphTrigger;
	duration: number; // morph duration in seconds
	width: string; // CSS length for the SVG width
	height: string; // CSS length for the SVG height
	fill: string; // fill color
}

/** Public API of the <svg-morph> element. */
export interface SvgMorphElement extends HTMLElement {
	getCurrentIcon: () => string | null;
	getIcons: () => string[];
}

declare global {
	interface HTMLElementTagNameMap {
		'svg-morph': SvgMorphElement;
	}
}

const DEFAULT_DURATION = 2.5;
const EASE = 'power2.inOut';
/** Pause between two morphs in continuous mode, in seconds. */
const HOLD_SECONDS = 0.6;

/**
 * Normalizes a bare number to pixels; passes other CSS lengths through.
 *
 * @param value    Raw attribute value.
 * @param fallback Value used when the attribute is empty.
 * @return A CSS length.
 */
function cssLength( value: string | null, fallback: string ): string {
	const trimmed = ( value ?? '' ).trim();
	if ( trimmed === '' ) {
		return fallback;
	}
	return /^\d+(\.\d+)?$/.test( trimmed ) ? `${ trimmed }px` : trimmed;
}

/**
 * Creates the <svg-morph> element class for one window.
 *
 * A custom element class belongs to exactly one realm, so the block editor
 * preview (rendered inside the canvas iframe) needs its own class and
 * registration.
 *
 * @param win Window the class is created for.
 * @return The element class.
 */
export function createSvgMorphElementClass( win: Window & typeof globalThis ) {
	return class SpriteMorphElement extends win.HTMLElement {
		private shadow: ShadowRoot;
		private svg: SVGSVGElement | null = null;
		private morphPath: SVGPathElement | null = null;
		private config: SpriteMorphConfig = {
			spriteHref: '',
			trigger: 'continuously',
			duration: DEFAULT_DURATION,
			width: '300px',
			height: '300px',
			fill: 'currentColor',
		};
		private iconList: MorphIcon[] = [];
		private spriteDoc: Document | null = null;
		private currentIndex = 0;
		private animation: gsap.core.Tween | null = null;
		private holdTimer: ReturnType< typeof setTimeout > | null = null;
		private isPlaying = false;
		private stopAfterCycle = false;
		private spriteLoaded = false;

		// Hover trigger state.
		private hoverTarget: HTMLElement | null = null;
		private pointerIn = false;
		private focusIn = false;
		private hoverIndex = 0;

		// Viewport trigger state.
		private viewportObserver: IntersectionObserver | null = null;
		private viewportPlayed = false;

		// Motion preference state.
		private reducedMotionQuery: MediaQueryList | null = null;

		static get observedAttributes() {
			return [
				'sprite-href',
				'icons',
				'trigger',
				'duration',
				'width',
				'height',
				'fill',
			];
		}

		constructor() {
			super();
			this.shadow = this.attachShadow( { mode: 'open' } );
			this.render();
		}

		connectedCallback() {
			this.parseAttributes();
			void this.loadSprite().then( () => {
				this.currentIndex = 0;
				this.showCurrentIcon();
				this.applyTrigger();
			} );
		}

		disconnectedCallback() {
			this.pause();
			this.detachHover();
			this.unobserveViewport();
			this.unwatchReducedMotion();
			this.viewportPlayed = false;
		}

		attributeChangedCallback(
			name: string,
			_old: string | null,
			value: string | null
		) {
			this.updateConfig( name, value );
		}

		private parseAttributes() {
			const attrs: Record< string, string | null > = {};
			this.getAttributeNames().forEach( ( name ) => {
				attrs[ name ] = this.getAttribute( name );
			} );

			this.config = {
				spriteHref: attrs[ 'sprite-href' ] || '',
				icons: attrs.icons || undefined,
				trigger: this.parseTrigger( attrs.trigger ),
				duration: attrs.duration
					? parseFloat( attrs.duration )
					: DEFAULT_DURATION,
				width: cssLength( attrs.width, '300px' ),
				height: cssLength( attrs.height, '300px' ),
				fill: attrs.fill || 'currentColor',
			};
		}

		private parseTrigger( value: string | null ): MorphTrigger {
			if (
				value === 'hover' ||
				value === 'continuously' ||
				value === 'viewport'
			) {
				return value;
			}
			return 'continuously';
		}

		private updateConfig( name: string, value: string | null ) {
			if ( value === null ) {
				// Attribute removed: re-read the remaining attributes and their
				// defaults (e.g. duration falls back to the component default).
				this.parseAttributes();
				this.showCurrentIcon();
				this.applyTrigger();
				return;
			}

			const key = name.replace( /-([a-z])/g, ( _, c ) =>
				c.toUpperCase()
			) as keyof SpriteMorphConfig;
			const oldValue = this.config[ key ];

			switch ( key ) {
				case 'duration':
					this.config.duration = parseFloat( value );
					break;
				case 'width':
					this.config.width = cssLength( value, '300px' );
					break;
				case 'height':
					this.config.height = cssLength( value, '300px' );
					break;
				case 'trigger':
					this.config.trigger = this.parseTrigger( value );
					break;
				case 'spriteHref':
					this.config.spriteHref = value;
					break;
				case 'icons':
					this.config.icons = value;
					break;
				case 'fill':
					this.config.fill = value;
					break;
			}

			// Rebuild if the sprite changed.
			if ( key === 'spriteHref' && oldValue !== value ) {
				this.spriteLoaded = false;
				this.iconList = [];
				void this.loadSprite().then( () => {
					this.currentIndex = 0;
					this.showCurrentIcon();
					this.applyTrigger();
				} );
			}

			// Re-select the icons when the list changes (e.g. the block's second icon).
			if ( key === 'icons' && this.spriteLoaded ) {
				this.extractIcons();
				this.currentIndex = Math.min(
					this.currentIndex,
					this.iconList.length - 1
				);
				this.showCurrentIcon();
			}

			// Switch the trigger behavior live.
			if ( key === 'trigger' && this.spriteLoaded ) {
				this.pause();
				this.applyTrigger();
			}

			// Update visual properties immediately.
			if ( key === 'fill' && this.morphPath ) {
				this.morphPath.setAttribute( 'fill', value );
			}
			if ( ( key === 'width' || key === 'height' ) && this.svg ) {
				this.svg.style.width = this.config.width;
				this.svg.style.height = this.config.height;
			}
		}

		private async loadSprite() {
			if ( ! this.config.spriteHref ) {
				this.reportError( 'No sprite-href provided' );
				return;
			}

			try {
				const response = await win.fetch( this.config.spriteHref );
				if ( ! response.ok ) {
					this.reportError(
						`Failed to load sprite (${ response.status }): ${ this.config.spriteHref }`
					);
					return;
				}
				const text = await response.text();
				const parser = new win.DOMParser();
				const doc = parser.parseFromString( text, 'image/svg+xml' );

				// DOMParser reports invalid XML via a <parsererror> element.
				if ( doc.querySelector( 'parsererror' ) ) {
					this.reportError(
						`Invalid SVG sprite: ${ this.config.spriteHref }`
					);
					return;
				}

				this.spriteDoc = doc;
				this.extractIcons();

				// Inject the sprite into the shadow DOM for <use> references.
				const spriteContainer = win.document.createElement( 'div' );
				spriteContainer.style.display = 'none';
				spriteContainer.innerHTML = text;
				this.shadow.appendChild( spriteContainer );

				this.spriteLoaded = true;

				if ( this.iconList.length === 0 ) {
					this.reportError( 'No usable icons found in sprite' );
				}
			} catch ( err ) {
				this.reportError( 'Failed to load sprite', err );
			}
		}

		/** Builds the morphable icon list from the loaded sprite and config.icons. */
		private extractIcons() {
			const doc = this.spriteDoc;
			if ( ! doc ) {
				this.iconList = [];
				return;
			}

			let iconIds: string[] = [];
			if ( this.config.icons ) {
				iconIds = this.config.icons
					.split( ',' )
					.map( ( s ) => s.trim() )
					.filter( Boolean );
			} else {
				const symbols = doc.querySelectorAll( 'symbol[id]' );
				iconIds = Array.from( symbols ).map( ( s ) => s.id );
			}

			this.iconList = iconIds
				.map( ( id ) => {
					const symbol = doc.getElementById( id );
					if ( ! symbol ) {
						return null;
					}

					// Get ALL path elements from the symbol and combine them.
					const paths = symbol.querySelectorAll( 'path' );
					const combinedPath = Array.from( paths )
						.map( ( p ) => p.getAttribute( 'd' ) )
						.filter( Boolean )
						.join( ' ' );

					return combinedPath
						? {
								id,
								path: combinedPath,
								viewBox: symbol.getAttribute( 'viewBox' ),
							}
						: null;
				} )
				.filter( ( i ): i is MorphIcon => i !== null );

			// All symbols of a sprite normally share one viewBox; use the first
			// selected symbol's so arbitrary sprites render correctly.
			if ( this.iconList.length > 0 && this.svg ) {
				this.svg.setAttribute(
					'viewBox',
					this.iconList[ 0 ].viewBox ?? '0 -960 960 960'
				);
			}
		}

		private reportError( message: string, err?: unknown ) {
			this.spriteLoaded = false;
			this.iconList = [];
			if ( err ) {
				// eslint-disable-next-line no-console
				console.error( '[svg-morph]', message, err );
			} else {
				// eslint-disable-next-line no-console
				console.warn( '[svg-morph]', message );
			}
		}

		private render() {
			// The host carries the accessible name; the inner SVG is decorative.
			this.shadow.innerHTML = `
	      <style>
	        :host {
	          display: inline-block;
	          line-height: 0;
	        }
	        .svg-morph-svg {
	          display: block;
	        }
	      </style>
	      <svg class="svg-morph-svg" viewBox="0 -960 960 960" aria-hidden="true" focusable="false"></svg>
	    `;

			const svg =
				this.shadow.querySelector< SVGSVGElement >( '.svg-morph-svg' );
			if ( ! svg ) {
				throw new Error( 'svg-morph: template is missing its svg' );
			}
			this.svg = svg;

			// Create the single path that carries the morphing icon shape.
			this.morphPath = win.document.createElementNS(
				'http://www.w3.org/2000/svg',
				'path'
			);
			this.svg.appendChild( this.morphPath );

			this.svg.style.width = this.config.width;
			this.svg.style.height = this.config.height;
		}

		/** Sets up the behavior for the configured trigger. */
		private applyTrigger() {
			this.detachHover();
			this.unobserveViewport();
			this.watchReducedMotion();
			this.hoverIndex = this.currentIndex;
			this.viewportPlayed = false;

			if ( this.config.trigger === 'hover' ) {
				this.attachHover();
			} else if ( this.config.trigger === 'continuously' ) {
				this.play();
			} else if ( this.config.trigger === 'viewport' ) {
				this.observeViewport();
			}
		}

		/** Plays one full cycle the first time the icon scrolls into view. */
		private observeViewport() {
			if (
				this.viewportObserver ||
				typeof win.IntersectionObserver !== 'function'
			) {
				return;
			}
			this.viewportObserver = new win.IntersectionObserver(
				( entries ) => {
					if (
						this.viewportPlayed ||
						! entries.some( ( entry ) => entry.isIntersecting )
					) {
						return;
					}
					this.viewportPlayed = true;
					this.unobserveViewport();
					this.playOnce();
				},
				{ threshold: 0.5 }
			);
			this.viewportObserver.observe( this );
		}

		private unobserveViewport() {
			if ( this.viewportObserver ) {
				this.viewportObserver.disconnect();
				this.viewportObserver = null;
			}
		}

		/** Whether the user asked the system for reduced motion. */
		private prefersReducedMotion(): boolean {
			return (
				typeof win.matchMedia === 'function' &&
				win.matchMedia( '(prefers-reduced-motion: reduce)' ).matches
			);
		}

		/** Stops playback as soon as the user enables reduced motion. */
		private watchReducedMotion() {
			if (
				this.reducedMotionQuery ||
				typeof win.matchMedia !== 'function'
			) {
				return;
			}
			this.reducedMotionQuery = win.matchMedia(
				'(prefers-reduced-motion: reduce)'
			);
			this.reducedMotionQuery.addEventListener(
				'change',
				this.onReducedMotionChange
			);
		}

		private readonly onReducedMotionChange = () => {
			if ( ! this.prefersReducedMotion() ) {
				return;
			}
			this.pause();
			this.currentIndex = 0;
			this.showCurrentIcon();
		};

		private unwatchReducedMotion() {
			if ( ! this.reducedMotionQuery ) {
				return;
			}
			this.reducedMotionQuery.removeEventListener(
				'change',
				this.onReducedMotionChange
			);
			this.reducedMotionQuery = null;
		}

		private readonly onPointerEnter = () => {
			this.pointerIn = true;
			this.refreshHover();
		};
		private readonly onPointerLeave = () => {
			this.pointerIn = false;
			this.refreshHover();
		};
		private readonly onFocusIn = () => {
			this.focusIn = true;
			this.refreshHover();
		};
		private readonly onFocusOut = () => {
			this.focusIn = false;
			this.refreshHover();
		};

		/**
		 * Binds hover/focus to the whole interactive icon. When the component sits
		 * inside a link or button, that ancestor is the hover/focus target so the
		 * morph also reacts to keyboard focus on the link.
		 */
		private attachHover() {
			const target =
				( this.closest(
					'a[href], button, [tabindex]'
				) as HTMLElement ) || this;
			this.hoverTarget = target;
			target.addEventListener( 'pointerenter', this.onPointerEnter );
			target.addEventListener( 'pointerleave', this.onPointerLeave );
			target.addEventListener( 'focusin', this.onFocusIn );
			target.addEventListener( 'focusout', this.onFocusOut );
		}

		private detachHover() {
			if ( ! this.hoverTarget ) {
				return;
			}
			this.hoverTarget.removeEventListener(
				'pointerenter',
				this.onPointerEnter
			);
			this.hoverTarget.removeEventListener(
				'pointerleave',
				this.onPointerLeave
			);
			this.hoverTarget.removeEventListener( 'focusin', this.onFocusIn );
			this.hoverTarget.removeEventListener( 'focusout', this.onFocusOut );
			this.hoverTarget = null;
			this.pointerIn = false;
			this.focusIn = false;
		}

		private refreshHover() {
			if ( this.config.trigger !== 'hover' || this.iconList.length < 2 ) {
				return;
			}
			const target = this.pointerIn || this.focusIn ? 1 : 0;
			if ( target === this.hoverIndex ) {
				return;
			}
			this.hoverIndex = target;
			this.morphToIndex( target );
		}

		private morphToIndex( targetIndex: number ) {
			const path = this.morphPath;
			if ( ! path || this.iconList.length < 2 ) {
				return;
			}

			// Cancel any in-flight morph/hold so rapid hover toggles stay smooth.
			if ( this.holdTimer ) {
				win.clearTimeout( this.holdTimer );
				this.holdTimer = null;
			}
			if ( this.animation ) {
				this.animation.kill();
				this.animation = null;
			}

			const toPath = this.iconList[ targetIndex ].path;

			// Reduced motion: switch the shape without tweening.
			if ( this.prefersReducedMotion() ) {
				this.currentIndex = targetIndex;
				path.setAttribute( 'd', toPath );
				path.setAttribute( 'fill', this.config.fill );
				return;
			}

			// MorphSVGPlugin tweens the path element's d attribute directly from its
			// current state to the target shape.
			this.animation = gsap.to( path, {
				morphSVG: { shape: toPath },
				duration: this.config.duration,
				ease: EASE,
				onComplete: () => {
					this.currentIndex = targetIndex;
					path.setAttribute( 'd', toPath );
					this.animation = null;

					// Hold the target icon briefly before the next morph.
					if ( this.isPlaying ) {
						if (
							this.stopAfterCycle &&
							this.currentIndex === this.iconList.length - 1
						) {
							this.isPlaying = false;
							this.stopAfterCycle = false;
							return;
						}
						this.holdTimer = win.setTimeout(
							() => this.scheduleNext(),
							HOLD_SECONDS * 1000
						);
					}
				},
			} );
		}

		private scheduleNext() {
			this.morphToIndex(
				( this.currentIndex + 1 ) % this.iconList.length
			);
		}

		/** Renders the icon at the current index into the morph path. */
		private showCurrentIcon() {
			if ( ! this.morphPath ) {
				return;
			}
			const icon = this.iconList[ this.currentIndex ];
			if ( icon ) {
				this.morphPath.setAttribute( 'd', icon.path );
			}
			this.morphPath.setAttribute( 'fill', this.config.fill );
		}

		private play() {
			if (
				this.prefersReducedMotion() ||
				this.isPlaying ||
				! this.spriteLoaded ||
				this.iconList.length < 2
			) {
				return;
			}

			this.isPlaying = true;
			this.scheduleNext();
		}

		/** Plays each icon once, in order, then stops on the last one. */
		private playOnce() {
			if (
				this.isPlaying ||
				! this.spriteLoaded ||
				this.iconList.length < 2
			) {
				return;
			}

			// Reduced motion: show the final icon without animating.
			if ( this.prefersReducedMotion() ) {
				this.morphToIndex( this.iconList.length - 1 );
				return;
			}

			this.isPlaying = true;
			this.stopAfterCycle = true;
			this.scheduleNext();
		}

		private pause() {
			this.isPlaying = false;
			this.stopAfterCycle = false;
			if ( this.holdTimer ) {
				win.clearTimeout( this.holdTimer );
				this.holdTimer = null;
			}
			if ( this.animation ) {
				this.animation.kill();
				this.animation = null;
			}
		}

		/** ID of the icon currently shown. */
		getCurrentIcon(): string | null {
			return this.iconList[ this.currentIndex ]?.id || null;
		}

		/** IDs of all morphable icons. */
		getIcons(): string[] {
			return this.iconList.map( ( i ) => i.id );
		}
	};
}

/**
 * Registers the <svg-morph> element in the given window.
 *
 * @param win Window to register the element in.
 */
export function defineSvgMorph(
	win: Window & typeof globalThis = window
): void {
	if ( win.customElements.get( 'svg-morph' ) ) {
		return;
	}
	win.customElements.define( 'svg-morph', createSvgMorphElementClass( win ) );
}

defineSvgMorph();
