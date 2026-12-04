/**
 * Shared icon picker: loads the sprite symbols and renders the symbol-selection
 * modal (group filter, grid/list view, icon size). Reused by every block that
 * picks a sprite symbol (svg-icon, svg-morph, …).
 *
 * @package
 */

import { useEffect, useMemo, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import {
	Modal,
	Dashicon,
	SelectControl,
	__experimentalToggleGroupControl as ToggleGroupControl,
	__experimentalToggleGroupControlOptionIcon as ToggleGroupControlOptionIcon,
} from '@wordpress/components';
import {
	parseSymbols,
	type SpriteSymbol,
} from '../../blocks/svg-icon/icon-colors';
import './icon-picker.css';

export type { SpriteSymbol };

interface SymbolOption {
	label: string;
	value: string;
}

/**
 * Returns the sprite URL provided by the server.
 *
 * The URL is generated in PHP (sfim_sprite_url()) and localized as
 * window.sfimSettings.spriteUrl, so it is correct for any install layout
 * (Bedrock, subdirectory installs, custom content directories).
 *
 * @return The sprite URL, or an empty string when the editor settings are missing.
 */
export function getSpriteUrl(): string {
	return window.sfimSettings?.spriteUrl ?? '';
}

/**
 * Loads and parses the sprite symbols for a picker.
 *
 * @param spriteUrl Absolute URL of the SVG sprite.
 * @return The parsed symbols, a load error message, and a reload trigger.
 */
export function useSpriteSymbols( spriteUrl: string ) {
	const [ symbols, setSymbols ] = useState< SpriteSymbol[] >( [] );
	const [ error, setError ] = useState( '' );
	const [ reload, setReload ] = useState( 0 );

	useEffect( () => {
		if ( ! spriteUrl ) {
			setSymbols( [] );
			setError(
				__( 'The icon sprite URL is not configured', 'sf-icon-manager' )
			);
			return;
		}

		let aborted = false;
		( async () => {
			try {
				const res = await fetch( spriteUrl, {
					credentials: 'same-origin',
				} );
				if ( ! res.ok ) {
					throw new Error( `${ res.status }` );
				}
				const text = await res.text();
				if ( ! aborted ) {
					setSymbols( parseSymbols( text ) );
					setError( '' );
				}
			} catch {
				if ( ! aborted ) {
					setError(
						__(
							'Could not load the icon sprite',
							'sf-icon-manager'
						)
					);
				}
			}
		} )();
		return () => {
			aborted = true;
		};
	}, [ spriteUrl, reload ] );

	return {
		symbols,
		error,
		reload: () => setReload( ( t ) => t + 1 ),
	};
}

export interface IconPickerModalProps {
	open: boolean;
	spriteUrl: string;
	symbols: SpriteSymbol[];
	onSelect: ( symbolId: string ) => void;
	onClose: () => void;
	title?: string;
}

/*
 * The symbol-selection modal. Owns its group/view/size UI state; the calling
 * block only supplies the symbols and handles the selection.
 */
export function IconPickerModal( {
	open,
	spriteUrl,
	symbols,
	onSelect,
	onClose,
	title,
}: IconPickerModalProps ) {
	const [ activeGroup, setActiveGroup ] = useState( 'all' );
	const [ view, setView ] = useState< 'grid' | 'list' >( 'grid' );
	const [ iconSize, setIconSize ] = useState< 'normal' | 'large' >(
		'normal'
	);

	const options = useMemo< SymbolOption[] >(
		() => symbols.map( ( s ) => ( { label: s.id, value: s.id } ) ),
		[ symbols ]
	);

	const groups = useMemo( () => {
		const map = new Map< string, SpriteSymbol[] >();
		symbols.forEach( ( s ) => {
			const parts = s.id.split( '--' );
			const group = parts.length > 1 ? parts[ 0 ] : '';
			if ( ! map.has( group ) ) {
				map.set( group, [] );
			}
			map.get( group )!.push( s );
		} );
		return map;
	}, [ symbols ] );

	const groupOptions = useMemo< SymbolOption[] >( () => {
		const opts: SymbolOption[] = [
			{ value: 'all', label: __( 'All', 'sf-icon-manager' ) },
		];
		[ ...groups.keys() ]
			.filter( Boolean )
			.sort()
			.forEach( ( g ) => {
				opts.push( { value: g, label: g } );
			} );
		return opts;
	}, [ groups ] );

	const filteredOptions = useMemo< SymbolOption[] >( () => {
		if ( activeGroup === 'all' ) {
			return options;
		}
		return options.filter( ( o ) =>
			o.value.startsWith( activeGroup + '--' )
		);
	}, [ options, activeGroup ] );

	if ( ! open ) {
		return null;
	}

	const select = ( symbolId: string ) => {
		onSelect( symbolId );
		onClose();
	};

	return (
		<Modal
			title={ title ?? __( 'Select symbol', 'sf-icon-manager' ) }
			onRequestClose={ onClose }
			className="sfim-picker-modal"
			size="large"
		>
			<div className="sfim-picker sfim-picker--modal">
				<div className="sfim-picker__toolbar">
					{ groupOptions.length > 1 && (
						<SelectControl
							className="sfim-picker__group-select"
							value={ activeGroup }
							options={ groupOptions }
							onChange={ setActiveGroup }
						/>
					) }
					<ToggleGroupControl
						label={ __( 'View', 'sf-icon-manager' ) }
						value={ view }
						hideLabelFromVision
						isDeselectable
						onChange={ ( value ) => {
							if ( value === 'grid' || value === 'list' ) {
								setView( value );
							}
						} }
					>
						<ToggleGroupControlOptionIcon
							value="grid"
							label={ __( 'Grid', 'sf-icon-manager' ) }
							icon={ <Dashicon icon="grid-view" /> }
						/>
						<ToggleGroupControlOptionIcon
							value="list"
							label={ __( 'List', 'sf-icon-manager' ) }
							icon={ <Dashicon icon="list-view" /> }
						/>
					</ToggleGroupControl>
					<ToggleGroupControl
						label={ __( 'Icon size', 'sf-icon-manager' ) }
						value={ iconSize }
						hideLabelFromVision
						isDeselectable
						onChange={ ( value ) => {
							if ( value === 'normal' || value === 'large' ) {
								setIconSize( value );
							}
						} }
					>
						<ToggleGroupControlOptionIcon
							value="normal"
							label={ __( 'Normal', 'sf-icon-manager' ) }
							icon={ <Dashicon icon="minus" /> }
						/>
						<ToggleGroupControlOptionIcon
							value="large"
							label={ __( 'Large', 'sf-icon-manager' ) }
							icon={ <Dashicon icon="plus" /> }
						/>
					</ToggleGroupControl>
				</div>
				<div
					className={ `sfim-picker__list sfim-picker__list--${ view } sfim-picker__list--${ iconSize }` }
				>
					{ filteredOptions.map( ( opt ) => {
						if ( view === 'grid' ) {
							return (
								<button
									key={ opt.value }
									type="button"
									className="sfim-picker__item sfim-picker__item--grid"
									data-tip={ opt.label }
									onClick={ () => select( opt.value ) }
								>
									<svg
										className="sfim-picker__icon"
										aria-hidden="true"
									>
										{ opt.value ? (
											<use
												href={ `${ spriteUrl }#${ opt.value }` }
											/>
										) : null }
									</svg>
									<span className="screen-reader-text">
										{ opt.label }
									</span>
								</button>
							);
						}
						return (
							<button
								key={ opt.value }
								type="button"
								className="sfim-picker__item"
								onClick={ () => select( opt.value ) }
							>
								<svg
									className="sfim-picker__icon"
									aria-hidden="true"
								>
									{ opt.value ? (
										<use
											href={ `${ spriteUrl }#${ opt.value }` }
										/>
									) : null }
								</svg>
								<span className="sfim-picker__label">
									{ opt.label }
								</span>
							</button>
						);
					} ) }
				</div>
			</div>
		</Modal>
	);
}
