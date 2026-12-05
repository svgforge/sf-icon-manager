import { useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import {
	InspectorControls,
	BlockControls,
	useBlockProps,
} from '@wordpress/block-editor';
import { useDispatch } from '@wordpress/data';
import { ToolbarButton, ToolbarGroup } from '@wordpress/components';
import type { BlockEditProps } from '@wordpress/blocks';
import type { CSSProperties, SVGProps } from 'react';
import {
	useSpriteSymbols,
	getSpriteUrl,
	IconPickerModal,
} from '../../components/icon-picker';
import {
	IconLabelPanel,
	IconLinkPopover,
	IconLinkPreview,
	IconLinkToolbarButtons,
	useBlockAppearance,
	useIconLink,
	useIconSize,
	type IconBlockAttributes,
} from '../shared/editor';

export type IconLibraryAttributes = IconBlockAttributes & {
	symbolId: string;
};

const SPRITE_URL = getSpriteUrl();

export default function Edit( {
	attributes,
	setAttributes,
	clientId,
}: BlockEditProps< IconLibraryAttributes > ) {
	const { symbolId, url, opensInNewTab, rel, label } = attributes;
	const { symbols, error, reload } = useSpriteSymbols( SPRITE_URL );
	const [ isIconPickerOpen, setIsIconPickerOpen ] = useState( false );

	const { width: svgWidth, height: svgHeight } = useIconSize( attributes );
	const {
		style: appearanceStyle,
		hasTextColor,
		hasBackground,
	} = useBlockAppearance( attributes );
	const { isLinkPickerOpen, toggleLinkPicker, closeLinkPicker } = useIconLink(
		attributes,
		( value ) => setAttributes( { rel: value } )
	);

	// Select the first symbol by default once the sprite has loaded.
	useEffect( () => {
		if ( ! symbolId && symbols.length > 0 ) {
			setAttributes( { symbolId: symbols[ 0 ].id } );
		}
	}, [ symbolId, symbols, setAttributes ] );

	const svgStyle: CSSProperties = {
		width: svgWidth,
		height: svgHeight,
		...appearanceStyle,
	};

	const svgClasses = [ 'svg-icon__svg' ];
	if ( hasTextColor ) {
		svgClasses.push( 'has-text-color' );
	}
	if ( hasBackground ) {
		svgClasses.push( 'has-background' );
	}

	const svgProps: SVGProps< SVGSVGElement > = {
		focusable: 'false',
		className: svgClasses.join( ' ' ),
		style: svgStyle,
	};
	if ( url ) {
		svgProps[ 'aria-hidden' ] = 'true';
	} else if ( label ) {
		svgProps.role = 'img';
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
					<IconLinkToolbarButtons
						url={ url }
						onToggle={ toggleLinkPicker }
						onRemove={ () => setAttributes( { url: '' } ) }
					/>
				</ToolbarGroup>
			</BlockControls>
			<InspectorControls>
				<IconLabelPanel
					label={ label }
					linked={ !! url }
					onChange={ ( value ) => setAttributes( { label: value } ) }
				/>
				{ /* Colors + Dimensions: standard Gutenberg panels via supports.color / supports.dimensions */ }
			</InspectorControls>

			<IconPickerModal
				open={ isIconPickerOpen }
				spriteUrl={ SPRITE_URL }
				symbols={ symbols }
				onSelect={ ( id ) => setAttributes( { symbolId: id } ) }
				onClose={ () => setIsIconPickerOpen( false ) }
			/>

			<IconLinkPopover
				open={ isLinkPickerOpen }
				url={ url }
				opensInNewTab={ opensInNewTab }
				onChange={ ( next ) => setAttributes( next ) }
				onClose={ closeLinkPicker }
			/>

			<div { ...blockProps }>
				{ error ? (
					<div className="svg-icon__error">{ error }</div>
				) : null }
				{ symbolId ? (
					<div className="svg-icon__preview" data-symbol={ symbolId }>
						<IconLinkPreview
							url={ url }
							opensInNewTab={ opensInNewTab }
							rel={ rel }
							label={ label }
						>
							{ svgEl }
						</IconLinkPreview>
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
