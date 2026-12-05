/**
 * Shared editor pieces for the icon blocks.
 *
 * Both blocks expose the same size, color, padding and link controls; these
 * hooks and components keep that behavior in one place.
 *
 * @package
 */

import { useEffect, useMemo, useState } from '@wordpress/element';
import { LinkControl, useSetting } from '@wordpress/block-editor';
import {
	Notice,
	PanelBody,
	Popover,
	TextControl,
	ToolbarButton,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import type { CSSProperties, ReactNode } from 'react';
import {
	resolveColorValue,
	resolveDimensionValue,
	resolveSpacingValue,
} from './attribute-utils';
import { toDimensionPresetEntries } from './icon-sizes';

type SpacingSides = Partial<
	Record< 'top' | 'right' | 'bottom' | 'left', string >
>;

/** Attributes every icon block shares through Gutenberg supports. */
export type IconBlockAttributes = {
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
			padding?: SpacingSides;
			margin?: SpacingSides;
		};
	};
	textColor?: string;
	backgroundColor?: string;
};

/**
 * Resolves the rendered icon size from the Dimensions support and the legacy
 * width/height attributes.
 *
 * @param attributes Block attributes carrying size values.
 * @return Width and height as CSS lengths.
 */
export function useIconSize(
	attributes: Pick< IconBlockAttributes, 'width' | 'height' | 'style' >
): { width: string; height: string } {
	const dimensionSizes = useSetting( 'dimensions.dimensionSizes' );

	const presetSizes = useMemo( () => {
		const map: Record< string, string > = {};
		for ( const preset of toDimensionPresetEntries( dimensionSizes ) ) {
			if ( preset.slug ) {
				map[ preset.slug ] = preset.size;
			}
		}
		return map;
	}, [ dimensionSizes ] );

	const dimensionWidth = attributes.style?.dimensions?.width ?? '';
	const resolvedWidth = dimensionWidth
		? resolveDimensionValue( dimensionWidth, presetSizes )
		: '';
	const width = resolvedWidth || attributes.width || '48px';

	return { width, height: attributes.height || width };
}

/**
 * Builds the color and padding styles for the editor preview.
 *
 * @param attributes Block attributes carrying color and spacing values.
 * @return CSS properties plus whether a text/background color is set.
 */
export function useBlockAppearance(
	attributes: Pick<
		IconBlockAttributes,
		'style' | 'textColor' | 'backgroundColor'
	>
): { style: CSSProperties; hasTextColor: boolean; hasBackground: boolean } {
	const { style, textColor, backgroundColor } = attributes;

	return useMemo( () => {
		const css: CSSProperties = {};
		const text = style?.color?.text ?? textColor ?? '';
		const background = style?.color?.background ?? backgroundColor ?? '';

		if ( text ) {
			css.color = resolveColorValue( text );
		}
		if ( background ) {
			css.backgroundColor = resolveColorValue( background );
		}

		const padding = style?.spacing?.padding;
		if ( padding ) {
			const sides = [
				[ 'top', 'paddingTop' ],
				[ 'right', 'paddingRight' ],
				[ 'bottom', 'paddingBottom' ],
				[ 'left', 'paddingLeft' ],
			] as const;
			for ( const [ side, property ] of sides ) {
				const value = padding[ side ];
				if ( value ) {
					css[ property ] = resolveSpacingValue( value );
				}
			}
		}

		return {
			style: css,
			hasTextColor: text !== '',
			hasBackground: background !== '',
		};
	}, [ style, textColor, backgroundColor ] );
}

/**
 * Manages the link popover state and keeps `rel` in sync with the target.
 *
 * @param attributes               Link attributes of the block.
 * @param attributes.opensInNewTab
 * @param attributes.rel
 * @param onRelChange              Writes the recomputed rel value back to the block.
 * @return Popover state and handlers.
 */
export function useIconLink(
	{
		opensInNewTab,
		rel,
	}: Pick< IconBlockAttributes, 'opensInNewTab' | 'rel' >,
	onRelChange: ( rel: string ) => void
): {
	isLinkPickerOpen: boolean;
	toggleLinkPicker: () => void;
	closeLinkPicker: () => void;
} {
	const [ isLinkPickerOpen, setIsLinkPickerOpen ] = useState( false );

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
			onRelChange( after );
		}
	}, [ opensInNewTab, rel, onRelChange ] );

	return {
		isLinkPickerOpen,
		toggleLinkPicker: () => setIsLinkPickerOpen( ( open ) => ! open ),
		closeLinkPicker: () => setIsLinkPickerOpen( false ),
	};
}

/**
 * Link and unlink buttons for the block toolbar.
 * @param root0
 * @param root0.url
 * @param root0.onToggle
 * @param root0.onRemove
 */
export function IconLinkToolbarButtons( {
	url,
	onToggle,
	onRemove,
}: {
	url: string;
	onToggle: () => void;
	onRemove: () => void;
} ) {
	return (
		<>
			<ToolbarButton
				icon="admin-links"
				label={ __( 'Insert/edit link', 'sf-icon-manager' ) }
				onClick={ onToggle }
			/>
			{ url ? (
				<ToolbarButton
					icon="editor-unlink"
					label={ __( 'Remove link', 'sf-icon-manager' ) }
					onClick={ onRemove }
				/>
			) : null }
		</>
	);
}

/**
 * Link editor popover used by both blocks.
 * @param root0
 * @param root0.open
 * @param root0.url
 * @param root0.opensInNewTab
 * @param root0.onChange
 * @param root0.onClose
 */
export function IconLinkPopover( {
	open,
	url,
	opensInNewTab,
	onChange,
	onClose,
}: {
	open: boolean;
	url: string;
	opensInNewTab: boolean;
	onChange: ( value: { url: string; opensInNewTab: boolean } ) => void;
	onClose: () => void;
} ) {
	if ( ! open ) {
		return null;
	}

	return (
		<Popover position="bottom center" onClose={ onClose }>
			<div style={ { width: 360 } }>
				<LinkControl
					value={ {
						url: url || '',
						opensInNewTab: !! opensInNewTab,
					} }
					onChange={ ( next ) =>
						onChange( {
							url: next.url || '',
							opensInNewTab: !! next.opensInNewTab,
						} )
					}
					settings={ [ 'opensInNewTab' ] }
				/>
			</div>
		</Popover>
	);
}

const preventNavigation = ( event: { preventDefault: () => void } ) => {
	event.preventDefault();
};

/**
 * Wraps the editor preview in a link when the block has a URL.
 *
 * Clicks never navigate in the editor; the link only exists for layout.
 * @param root0
 * @param root0.url
 * @param root0.opensInNewTab
 * @param root0.rel
 * @param root0.label
 * @param root0.children
 */
export function IconLinkPreview( {
	url,
	opensInNewTab,
	rel,
	label,
	children,
}: {
	url: string;
	opensInNewTab: boolean;
	rel: string;
	label: string;
	children: ReactNode;
} ) {
	if ( ! url ) {
		return <>{ children }</>;
	}

	return (
		<a
			href={ url }
			target={ opensInNewTab ? '_blank' : undefined }
			rel={
				opensInNewTab
					? 'noreferrer noopener'
					: ( rel || '' ).trim() || undefined
			}
			aria-label={ label || undefined }
			onClick={ preventNavigation }
		>
			{ children }
		</a>
	);
}

/**
 * Inspector panel for the accessible label.
 * @param root0
 * @param root0.label
 * @param root0.linked
 * @param root0.onChange
 */
export function IconLabelPanel( {
	label,
	linked,
	onChange,
}: {
	label: string;
	linked: boolean;
	onChange: ( label: string ) => void;
} ) {
	return (
		<PanelBody title={ __( 'SVG', 'sf-icon-manager' ) }>
			<TextControl
				label={ __(
					'Aria label (for screen readers, when not linked)',
					'sf-icon-manager'
				) }
				value={ label || '' }
				onChange={ ( value ) => onChange( value || '' ) }
				help={ __(
					'Sets the aria-label on the SVG. For links the aria-label is set on the <a>.',
					'sf-icon-manager'
				) }
			/>
			{ linked && ! label ? (
				<Notice status="warning" isDismissible={ false }>
					{ __(
						'This icon is linked. Add an aria label so screen readers can announce the link.',
						'sf-icon-manager'
					) }
				</Notice>
			) : null }
		</PanelBody>
	);
}
