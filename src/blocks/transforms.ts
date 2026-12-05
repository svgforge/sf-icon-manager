/**
 * Block transforms between the SVG Icon and the SVG Morph block.
 *
 * @package
 */

import { createBlock } from '@wordpress/blocks';
import type { BlockTransform } from '@wordpress/blocks';
import { pickSharedAttributes } from './transform-attributes';

/**
 * Builds a transform into the given block that keeps the shared attributes
 * and drops everything else.
 *
 * @param targetBlockName Name of the target block.
 * @return Block transform for the target's "Transform to" list.
 */
export function createSharedAttributesTransform(
	targetBlockName: string
): BlockTransform< Record< string, unknown > > {
	return {
		type: 'block',
		blocks: [ targetBlockName ],
		transform: ( attributes ) => {
			const source = Array.isArray( attributes )
				? ( attributes[ 0 ] ?? {} )
				: attributes;
			return createBlock(
				targetBlockName,
				pickSharedAttributes( source )
			);
		},
	};
}
