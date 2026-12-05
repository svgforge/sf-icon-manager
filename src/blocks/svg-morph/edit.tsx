import { createElement, useCallback, useState } from '@wordpress/element';
import './editor.css';
import { defineSvgMorph } from './svg-morph';
import { __ } from '@wordpress/i18n';
import {
	InspectorControls,
	BlockControls,
	useBlockProps,
} from '@wordpress/block-editor';
import { useDispatch } from '@wordpress/data';
import {
	PanelBody,
	Button,
	ToolbarGroup,
	ToolbarButton,
	SelectControl,
} from '@wordpress/components';
import type { BlockEditProps } from '@wordpress/blocks';
import type { ReactNode } from 'react';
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

export type SvgMorphAction = 'hover' | 'continuously' | 'viewport';

export type SvgMorphAttributes = IconBlockAttributes & {
	symbolId: string;
	symbolId2: string;
	action: SvgMorphAction;
};

const SPRITE_URL = getSpriteUrl();

/** Snappier morph for the hover trigger; continuous keeps the component default. */
const HOVER_DURATION = '0.5';

type PickerTarget = 'primary' | 'secondary' | null;

export default function Edit( {
	attributes,
	setAttributes,
	clientId,
}: BlockEditProps< SvgMorphAttributes > ) {
	const { symbolId, symbolId2, action, url, opensInNewTab, rel, label } =
		attributes;
	const { symbols, error, reload } = useSpriteSymbols( SPRITE_URL );
	const [ pickerTarget, setPickerTarget ] = useState< PickerTarget >( null );

	const { width: svgWidth, height: svgHeight } = useIconSize( attributes );
	const hostStyle = useBlockAppearance( attributes ).style;
	const { isLinkPickerOpen, toggleLinkPicker, closeLinkPicker } = useIconLink(
		attributes,
		( value ) => setAttributes( { rel: value } )
	);

	const icons = [ symbolId, symbolId2 ].filter( Boolean ).join( ',' );

	const morphProps: Record< string, unknown > = {
		'sprite-href': SPRITE_URL,
		icons,
		trigger: action,
		fill: 'currentColor',
		width: svgWidth,
		height: svgHeight,
		style: hostStyle,
	};

	if ( action === 'hover' ) {
		morphProps.duration = HOVER_DURATION;
	}

	if ( url ) {
		morphProps[ 'aria-hidden' ] = 'true';
	} else if ( label ) {
		morphProps.role = 'img';
		morphProps[ 'aria-label' ] = label;
	} else {
		morphProps[ 'aria-hidden' ] = 'true';
	}

	const morphEl = createElement( 'svg-morph', morphProps );

	// The editor canvas is an iframe, i.e. a separate realm with its own
	// custom element registry. Register the component there for the live
	// preview; on the frontend view.ts already did it.
	const registerPreviewRealm = useCallback(
		( node: HTMLDivElement | null ) => {
			const view = node?.ownerDocument.defaultView;
			if ( view ) {
				defineSvgMorph( view );
			}
		},
		[]
	);

	const { selectBlock } = useDispatch( 'core/block-editor' );
	const blockProps = useBlockProps( {
		className: 'svg-morph',
		onClick: () => selectBlock( clientId ),
	} );

	const openPicker = ( target: Exclude< PickerTarget, null > ) => {
		reload();
		setPickerTarget( target );
	};

	const selectSymbol = ( id: string ) => {
		if ( pickerTarget === 'secondary' ) {
			setAttributes( { symbolId2: id } );
		} else {
			setAttributes( { symbolId: id } );
		}
	};

	return (
		<>
			<BlockControls group="inline">
				<ToolbarGroup>
					<ToolbarButton onClick={ () => openPicker( 'primary' ) }>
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
				<PanelBody title={ __( 'Morph', 'sf-icon-manager' ) }>
					<div className="svg-morph-editor__icon-row">
						<span className="svg-morph-editor__icon-preview">
							<svg aria-hidden="true" focusable="false">
								{ symbolId ? (
									<use
										href={ `${ SPRITE_URL }#${ symbolId }` }
									/>
								) : null }
							</svg>
						</span>
						<Button
							variant="secondary"
							onClick={ () => openPicker( 'primary' ) }
						>
							{ symbolId
								? __( 'Replace start icon', 'sf-icon-manager' )
								: __( 'Select start icon', 'sf-icon-manager' ) }
						</Button>
					</div>
					<div className="svg-morph-editor__icon-row">
						<span className="svg-morph-editor__icon-preview">
							<svg aria-hidden="true" focusable="false">
								{ symbolId2 ? (
									<use
										href={ `${ SPRITE_URL }#${ symbolId2 }` }
									/>
								) : null }
							</svg>
						</span>
						<Button
							variant="secondary"
							onClick={ () => openPicker( 'secondary' ) }
						>
							{ symbolId2
								? __( 'Replace end icon', 'sf-icon-manager' )
								: __( 'Select end icon', 'sf-icon-manager' ) }
						</Button>
					</div>
					<SelectControl
						label={ __( 'Action', 'sf-icon-manager' ) }
						value={ action }
						options={ [
							{
								label: __( 'Hover', 'sf-icon-manager' ),
								value: 'hover',
							},
							{
								label: __( 'Continuously', 'sf-icon-manager' ),
								value: 'continuously',
							},
							{
								label: __( 'Viewport', 'sf-icon-manager' ),
								value: 'viewport',
							},
						] }
						onChange={ ( value ) =>
							setAttributes( {
								action: value as SvgMorphAction,
							} )
						}
						help={ __(
							'Hover morphs on pointer and keyboard focus. Continuously loops. Viewport morphs once when the icon scrolls into view.',
							'sf-icon-manager'
						) }
					/>
				</PanelBody>
				<IconLabelPanel
					label={ label }
					linked={ !! url }
					onChange={ ( value ) => setAttributes( { label: value } ) }
				/>
				{ /* Colors + Dimensions: standard Gutenberg panels via supports.color / supports.dimensions */ }
			</InspectorControls>

			<IconPickerModal
				open={ pickerTarget !== null }
				title={
					pickerTarget === 'secondary'
						? __( 'Select end icon', 'sf-icon-manager' )
						: __( 'Select start icon', 'sf-icon-manager' )
				}
				spriteUrl={ SPRITE_URL }
				symbols={ symbols }
				onSelect={ selectSymbol }
				onClose={ () => setPickerTarget( null ) }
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
					<div className="svg-morph__error">{ error }</div>
				) : null }
				{ symbolId ? (
					<div
						className="svg-morph__preview"
						data-symbol={ symbolId }
						ref={ registerPreviewRealm }
					>
						<IconLinkPreview
							url={ url }
							opensInNewTab={ opensInNewTab }
							rel={ rel }
							label={ label }
						>
							{ morphEl as ReactNode }
						</IconLinkPreview>
					</div>
				) : (
					<div className="svg-morph__placeholder">
						{ __( 'Select symbol …', 'sf-icon-manager' ) }
					</div>
				) }
			</div>
		</>
	);
}
