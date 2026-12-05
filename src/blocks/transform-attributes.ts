/**
 * Attribute mapping for block transforms between SVG Icon and SVG Morph.
 *
 * @package
 */

/** Attributes the icon and the morph block handle identically. */
const SHARED_ATTRIBUTES = [
	'symbolId',
	'url',
	'opensInNewTab',
	'rel',
	'label',
	'width',
	'height',
	'style',
	'textColor',
	'backgroundColor',
	'align',
	'anchor',
	'className',
] as const;

/**
 * Copies the attributes shared by the icon and the morph block.
 *
 * Everything else — morph-only settings such as the second icon and the
 * action, plus any unknown or markup-carrying data — is dropped.
 *
 * @param attributes Source block attributes.
 * @return Attributes for the target block.
 */
export function pickSharedAttributes(
	attributes: Record< string, unknown >
): Record< string, unknown > {
	const picked: Record< string, unknown > = {};
	for ( const name of SHARED_ATTRIBUTES ) {
		if ( name in attributes ) {
			picked[ name ] = attributes[ name ];
		}
	}
	return picked;
}
