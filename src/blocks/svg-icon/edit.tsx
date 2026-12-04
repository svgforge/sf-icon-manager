import { useEffect, useMemo, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import {
	InspectorControls,
	BlockControls,
	useBlockProps,
	LinkControl,
	useSetting,
} from '@wordpress/block-editor';
import { useDispatch } from '@wordpress/data';
import {
	PanelBody,
	ToolbarGroup,
	ToolbarButton,
	Popover,
	TextControl,
} from '@wordpress/components';
import type { BlockEditProps } from '@wordpress/blocks';
import type { CSSProperties, SVGProps } from 'react';
import {
	resolveColorValue,
	resolveDimensionValue,
	resolveSpacingValue,
} from './attribute-utils';
import { toDimensionPresetEntries } from './icon-sizes';
import {
	useSpriteSymbols,
	getSpriteUrl,
	IconPickerModal,
} from '../../components/icon-picker';

export type IconLibraryAttributes = {
	symbolId: string;
	url: string;
	opensInNewTab: boolean;
	rel: string;
	label: string;
	width: string;
	height: string;
	style?: {
		color?: {
			text?: string;
			background?: string;
		};
		dimensions?: {
			width?: string;
		};
		spacing?: {
			padding?: Partial<
				Record< 'top' | 'right' | 'bottom' | 'left', string >
			>;
			margin?: Partial<
				Record< 'top' | 'right' | 'bottom' | 'left', string >
			>;
		};
	};
	textColor?: string;
	backgroundColor?: string;
};

const SPRITE_URL = getSpriteUrl();

export default function Edit( {
	attributes,
	setAttributes,
	clientId,
}: BlockEditProps< IconLibraryAttributes > ) {
	const {
		symbolId,
		url,
		opensInNewTab,
		rel,
		label,
		width,
		height,
		style,
		textColor,
		backgroundColor,
	} = attributes;
	const { symbols, error, reload } = useSpriteSymbols( SPRITE_URL );
	const [ isLinkPickerOpen, setIsLinkPickerOpen ] = useState( false );
	const [ isIconPickerOpen, setIsIconPickerOpen ] = useState( false );

	const dimensionSizes = useSetting( 'dimensions.dimensionSizes' );

	const dimensionPresets = useMemo(
		() => toDimensionPresetEntries( dimensionSizes ),
		[ dimensionSizes ]
	);
	const presetSizes = useMemo( () => {
		const map: Record< string, string > = {};
		for ( const preset of dimensionPresets ) {
			if ( preset.slug ) {
				map[ preset.slug ] = preset.size;
			}
		}
		return map;
	}, [ dimensionPresets ] );

	// Select the first symbol by default once the sprite has loaded.
	useEffect( () => {
		if ( ! symbolId && symbols.length > 0 ) {
			setAttributes( { symbolId: symbols[ 0 ].id } );
		}
	}, [ symbolId, symbols, setAttributes ] );

	// rel is computed inline on the anchor to ensure noreferrer/noopener when target is _blank

	// Keep rel synced when toggling target
	useEffect( () => {
		const parts = new Set( ( rel || '' ).split( /\s+/ ).filter( Boolean ) );
		const before = Array.from( parts ).join( ' ' );
		if ( opensInNewTab ) {
			parts.add( 'noreferrer' );
			parts.add( 'noopener' );
		} else {
			parts.delete( 'noreferrer' );
			parts.delete( 'noopener' );
		}
		const after = Array.from( parts ).join( ' ' );
		if ( before !== after ) {
			setAttributes( { rel: after } );
		}
	}, [ opensInNewTab, rel, setAttributes ] );

	const dimensionWidth = style?.dimensions?.width ?? '';
	const resolvedWidth = dimensionWidth
		? resolveDimensionValue( dimensionWidth, presetSizes )
		: '';
	const svgWidth = resolvedWidth || width || '48px';
	const svgHeight = height || svgWidth;

	const svgStyle: CSSProperties = {
		width: svgWidth,
		height: svgHeight,
	};

	const svgClasses = [ 'svg-icon__svg' ];
	const textColorAttr = style?.color?.text ?? textColor ?? '';
	const backgroundColorAttr =
		style?.color?.background ?? backgroundColor ?? '';

	if ( textColorAttr ) {
		svgStyle.color = resolveColorValue( textColorAttr );
		svgClasses.push( 'has-text-color' );
	}
	if ( backgroundColorAttr ) {
		svgStyle.backgroundColor = resolveColorValue( backgroundColorAttr );
		svgClasses.push( 'has-background' );
	}

	const padding = style?.spacing?.padding;
	if ( padding ) {
		const spacingSides = [
			[ 'top', 'paddingTop' ],
			[ 'right', 'paddingRight' ],
			[ 'bottom', 'paddingBottom' ],
			[ 'left', 'paddingLeft' ],
		] as const;
		for ( const [ side, cssProp ] of spacingSides ) {
			const value = padding[ side ];
			if ( value ) {
				svgStyle[ cssProp ] = resolveSpacingValue( value );
			}
		}
	}

	const svgProps: SVGProps< SVGSVGElement > = {
		focusable: 'false',
		className: svgClasses.join( ' ' ),
		style: svgStyle,
	};
	if ( url ) {
		svgProps[ 'aria-hidden' ] = 'true';
	} else if ( label ) {
		svgProps[ 'aria-label' ] = label;
	} else {
		svgProps[ 'aria-hidden' ] = 'true';
	}

	const svgEl = (
		<svg { ...svgProps }>
			{ symbolId ? (
				<use href={ `${ SPRITE_URL }#${ symbolId }` } />
			) : null }
		</svg>
	);

	const { selectBlock } = useDispatch( 'core/block-editor' );
	const blockProps = useBlockProps( {
		className: 'svg-icon',
		onClick: () => selectBlock( clientId ),
	} );

	return (
		<>
			<BlockControls group="inline">
				<ToolbarGroup>
					<ToolbarButton
						onClick={ () => {
							reload();
							setIsIconPickerOpen( true );
						} }
					>
						{ __( 'Replace', 'sf-icon-manager' ) }
					</ToolbarButton>
					<ToolbarButton
						icon="admin-links"
						label={ __( 'Insert/edit link', 'sf-icon-manager' ) }
						onClick={ () => setIsLinkPickerOpen( ( v ) => ! v ) }
					/>
					{ url ? (
						<ToolbarButton
							icon="editor-unlink"
							label={ __( 'Remove link', 'sf-icon-manager' ) }
							onClick={ () => setAttributes( { url: '' } ) }
						/>
					) : null }
				</ToolbarGroup>
			</BlockControls>
			<InspectorControls>
				<PanelBody title={ __( 'SVG', 'sf-icon-manager' ) }>
					<TextControl
						label={ __(
							'Aria label (for screen readers, when not linked)',
							'sf-icon-manager'
						) }
						value={ label || '' }
						onChange={ ( val ) =>
							setAttributes( { label: val || '' } )
						}
						help={ __(
							'Sets the aria-label on the SVG. For links the aria-label is set on the <a>.',
							'sf-icon-manager'
						) }
					/>
				</PanelBody>
				{ /* Colors + Dimensions: standard Gutenberg panels via supports.color / supports.dimensions */ }
			</InspectorControls>

			<IconPickerModal
				open={ isIconPickerOpen }
				spriteUrl={ SPRITE_URL }
				symbols={ symbols }
				onSelect={ ( id ) => setAttributes( { symbolId: id } ) }
				onClose={ () => setIsIconPickerOpen( false ) }
			/>

			{ isLinkPickerOpen && (
				<Popover
					position="bottom center"
					onClose={ () => setIsLinkPickerOpen( false ) }
				>
					<div style={ { width: 360 } }>
						<LinkControl
							value={ {
								url: url || '',
								opensInNewTab: !! opensInNewTab,
							} }
							onChange={ ( next ) => {
								setAttributes( {
									url: next.url || '',
									opensInNewTab: !! next.opensInNewTab,
								} );
							} }
							settings={ [ 'opensInNewTab' ] }
						/>
					</div>
				</Popover>
			) }

			<div { ...blockProps }>
				{ error ? (
					<div className="svg-icon__error">{ error }</div>
				) : null }
				{ symbolId ? (
					<div className="svg-icon__preview" data-symbol={ symbolId }>
						{ ( () => {
							let content = svgEl;
							if ( url ) {
								if ( opensInNewTab ) {
									content = (
										<a
											href={ url }
											target="_blank"
											rel="noreferrer noopener"
											aria-label={ label || undefined }
											onClick={ ( e ) => {
												e.preventDefault();
											} }
										>
											{ svgEl }
										</a>
									);
								} else {
									content = (
										<a
											href={ url }
											rel={
												( rel || '' ).trim() ||
												undefined
											}
											aria-label={ label || undefined }
											onClick={ ( e ) => {
												e.preventDefault();
											} }
										>
											{ svgEl }
										</a>
									);
								}
							}
							return content;
						} )() }
					</div>
				) : (
					<div className="svg-icon__placeholder">
						{ __( 'Select symbol …', 'sf-icon-manager' ) }
					</div>
				) }
			</div>
		</>
	);
}
