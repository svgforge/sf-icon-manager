/**
 * Unit tests for the icon/morph transform attribute mapping.
 *
 * @package
 */

import { pickSharedAttributes } from './transform-attributes';

describe( 'pickSharedAttributes', () => {
	it( 'keeps the attributes both blocks share', () => {
		const attributes = {
			symbolId: 'actions--check',
			url: 'https://example.com',
			opensInNewTab: true,
			rel: 'noopener',
			label: 'Check',
			width: '48px',
			height: '48px',
			style: { color: { text: 'vivid-red' } },
			textColor: 'vivid-red',
			backgroundColor: 'white',
			align: 'center',
			anchor: 'logo',
			className: 'is-style-large',
		};

		expect( pickSharedAttributes( attributes ) ).toEqual( attributes );
	} );

	it( 'drops the morph-only attributes', () => {
		expect(
			pickSharedAttributes( {
				symbolId: 'actions--check',
				symbolId2: 'actions--close',
				action: 'continuously',
			} )
		).toEqual( { symbolId: 'actions--check' } );
	} );

	it( 'drops markup and unknown data', () => {
		expect(
			pickSharedAttributes( {
				symbolId: 'actions--check',
				content: '<span>old markup</span>',
				originalContent: '<!-- wp:sf-icon-manager/svg-icon /-->',
				customUnknown: { nested: true },
			} )
		).toEqual( { symbolId: 'actions--check' } );
	} );

	it( 'ignores attributes the source block does not have', () => {
		expect( pickSharedAttributes( {} ) ).toEqual( {} );
	} );
} );
