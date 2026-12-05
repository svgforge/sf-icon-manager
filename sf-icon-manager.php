<?php

/**
 * Plugin Name:       SVG Forge Icon Manager
 * Description:       Gutenberg block that inserts SVG icons from a sprite file (ico.svg) via <use> and links them.
 * Version:           0.6.0
 * Requires at least: 6.6
 * Requires PHP:      8.3
 * Author:            svgforge
 * License:           MIT
 * License URI:       https://opensource.org/licenses/MIT
 * Text Domain:       sf-icon-manager
 * Domain Path:       /languages
 */
defined('ABSPATH') || exit;

defined('SFIM_PLUGIN_FILE') || define('SFIM_PLUGIN_FILE', __FILE__);
define('SFIM_PLUGIN_DIR', plugin_dir_path(SFIM_PLUGIN_FILE));
define('SFIM_PLUGIN_URL', plugin_dir_url(SFIM_PLUGIN_FILE));

/**
 * Loads the shared sprite helpers (frontend + admin).
 */
require_once __DIR__ . '/src/sprite.php';

/**
 * Loads the icon template helpers (frontend + admin), so themes can render
 * sprite icons from their own PHP.
 */
require_once __DIR__ . '/src/icon.php';

if (is_admin()) {
    /**
     * Loads the Composer autoloader (enshrined/svg-sanitize) for the admin
     * settings page and sanitizer; skipped on frontend requests.
     */
    if (is_readable(__DIR__ . '/vendor/autoload.php')) {
        require_once __DIR__ . '/vendor/autoload.php';
    }

    /**
     * Loads the settings page (SVG upload); admin requests only.
     */
    require_once __DIR__ . '/src/admin/admin.php';
}

/**
 * Loads the short-URL rewrite (/i.svg).
 */
require_once __DIR__ . '/src/short-url.php';

/**
 * Loads the switch that hides WordPress' own Icon block (core/icon) in the
 * editing backend.
 *
 * Backend only: wp-admin requests, plus REST requests, because the block
 * editor reads its settings through the REST API. Frontend page rendering
 * never loads it, so the stored content keeps its previous frontend output.
 */
if (is_admin() || wp_is_json_request()) {
    require_once __DIR__ . '/src/admin/hide-core-icon-block.php';
}

/**
 * Resolves the active SVG sprite source.
 *
 * Source order:
 *  1. Filter sfim_sprite_url (theme override, CDN) — has priority.
 *  2. Uploaded file from the settings (backend upload).
 *  3. Fallback: sprite.svg bundled with the plugin.
 *
 * The filter is the only supported way to override the sprite source and
 * therefore also wins over a backend upload.
 *
 * @return array{url: string, path: string, source: string, data: array}
 *               url:    Absolute sprite URL used by consumers (includes the
 *                       cache-busting m parameter for uploads).
 *               path:   Local filesystem path when WordPress can read the
 *                       source itself, otherwise ''.
 *               source: 'filter', 'upload', 'default' or 'none'.
 *               data:   Stored upload data (SFIM_SPRITE_OPTION) when
 *                       source is 'upload', otherwise [].
 */
function sfim_current_sprite(): array
{
    $none = [
        'url'    => '',
        'path'   => '',
        'source' => 'none',
        'data'   => [],
    ];

    $filtered = (string) apply_filters('sfim_sprite_url', '');

    if ($filtered !== '') {
        return [
            'url'    => $filtered,
            'path'   => sfim_url_to_path($filtered),
            'source' => 'filter',
            'data'   => [],
        ];
    }

    if (function_exists('sfim_uploaded_sprite_data')) {
        $data = sfim_uploaded_sprite_data();

        if ($data !== []) {
            $path = (string) ($data['path'] ?? '');

            if (! is_readable($path)) {
                $path = '';
            }

            return [
                'url'    => (int) ($data['time'] ?? 0) > 0
                    ? add_query_arg('m', (int) $data['time'], $data['url'])
                    : $data['url'],
                'path'   => $path,
                'source' => 'upload',
                'data'   => $data,
            ];
        }
    }

    $bundled_path = dirname(SFIM_PLUGIN_FILE) . '/sprite.svg';
    $readable    = is_readable($bundled_path);

    return $readable ? [
        'url'    => plugins_url('sprite.svg', __FILE__),
        'path'   => $bundled_path,
        'source' => 'default',
        'data'   => [],
    ] : $none;
}

/**
 * Returns the URL of the SVG sprite file.
 *
 * When the short URL is enabled (sfim_short_url filter) this returns
 * the root-relative /i.svg (prefixed with the install path on subdirectory
 * installs) regardless of the actual sprite source; the server rewrite serves
 * the file.
 *
 * @return string
 */
function sfim_sprite_url(): string
{
    if (function_exists('sfim_short_url_enabled') && sfim_short_url_enabled()) {
        $path = (string) wp_parse_url(home_url(), PHP_URL_PATH);

        return ($path !== '' ? untrailingslashit($path) : '') . '/i.svg';
    }

    return sfim_current_sprite()['url'];
}

/**
 * Resolves a block color value to a usable CSS color.
 *
 * Handles the two shapes Gutenberg stores colors in:
 *  - a preset slug in the `textColor` / `backgroundColor` attributes (e.g. `vivid-red`)
 *  - a `var:preset|color|<slug>` value or a raw CSS color in `style.color.*`
 *
 * Preset slugs are mapped to their theme CSS custom property so the value
 * always matches the theme palette.
 *
 * @param string $value Raw color value from block attributes.
 * @return string
 */
function sfim_resolve_color(string $value): string
{
    $prefix = 'var:preset|color|';

    if (str_starts_with($value, $prefix)) {
        return 'var(--wp--preset--color--' . substr($value, strlen($prefix)) . ')';
    }

    if (str_starts_with($value, 'var(') || str_starts_with($value, '#') || str_starts_with($value, 'rgb')) {
        return $value;
    }

    return 'var(--wp--preset--color--' . $value . ')';
}

/**
 * Resolves a block dimension value to a usable CSS length.
 *
 * Handles the shapes Gutenberg stores dimension values in:
 *  - a `var:preset|dimension|<slug>` preset reference resolved against the
 *    theme's `settings.dimensions.dimensionSizes`
 *  - any raw CSS length (e.g. `42px`, `2em`)
 *
 * @param string       $value   Raw dimension value from block attributes.
 * @param array|null   $presets Optional dimension size presets (origin-keyed).
 *                              Defaults to the theme settings lookup. Injectable
 *                              for unit tests.
 * @return string The resolved size (e.g. `64px`) or an empty string when unknown.
 */
function sfim_resolve_dimension(string $value, ?array $presets = null): string
{
    $prefix = 'var:preset|dimension|';

    if (str_starts_with($value, $prefix)) {
        $slug = substr($value, strlen($prefix));

        if (! is_array($presets)) {
            // Per-block dimensionSizes first (the usual place for these presets),
            // then the global settings as a fallback.
            $presets = wp_get_global_settings(['blocks', 'sf-icon-manager/svg-icon', 'dimensions', 'dimensionSizes']);
            if (! is_array($presets)) {
                $presets = wp_get_global_settings(['dimensions', 'dimensionSizes']);
            }
        }

        if (is_array($presets)) {
            foreach ($presets as $entries) {
                if (! is_array($entries)) {
                    continue;
                }
                foreach ($entries as $entry) {
                    if (! is_array($entry) || ! isset($entry['slug'], $entry['size'])) {
                        continue;
                    }
                    if ($entry['slug'] === $slug) {
                        $size = is_array($entry['size']) ? reset($entry['size']) : $entry['size'];
                        return (string) $size;
                    }
                }
            }
        }

        return '';
    }

    return (string) $value;
}

/**
 * Resolves a block spacing value to a usable CSS length.
 *
 * Spacing presets are stored by Gutenberg as `var:preset|spacing|<slug>`
 * references and map to the theme spacing CSS custom property; raw CSS values
 * pass through unchanged.
 *
 * @param string $value Raw spacing value from block attributes.
 * @return string The resolved CSS value (e.g. `var(--wp--preset--spacing--30)`).
 */
function sfim_resolve_spacing(string $value): string
{
    $prefix = 'var:preset|spacing|';

    if (str_starts_with($value, $prefix)) {
        return 'var(--wp--preset--spacing--' . substr($value, strlen($prefix)) . ')';
    }

    return (string) $value;
}

/**
 * Resolves the width and height an icon block renders with.
 *
 * Prefers the standard Dimensions width, falls back to the legacy width
 * attribute and then to a square 48px icon.
 *
 * @param array $attributes Block attributes.
 * @return array{width: string, height: string}
 */
function sfim_block_dimensions(array $attributes): array
{
    $dimensions = isset($attributes['style']['dimensions']) && is_array($attributes['style']['dimensions'])
        ? $attributes['style']['dimensions']
        : [];

    $width = '';
    if (isset($dimensions['width']) && $dimensions['width'] !== '') {
        $width = sfim_resolve_dimension(sanitize_text_field((string) $dimensions['width']));
    }

    // Legacy fallback for blocks saved before the standard Dimensions support.
    if ($width === '') {
        $width = isset($attributes['width']) ? sanitize_text_field((string) $attributes['width']) : '';
    }
    if ($width === '') {
        $width = '48px';
    }

    $height = isset($attributes['height']) ? sanitize_text_field((string) $attributes['height']) : '';

    return [
        'width'  => $width,
        'height' => $height !== '' ? $height : $width,
    ];
}

/**
 * Builds the color and padding declarations for an icon block.
 *
 * Reports whether a text or background color is set so the caller can add the
 * matching `has-*` classes.
 *
 * @param array $attributes Block attributes.
 * @return array{style: string, has_text_color: bool, has_background: bool}
 */
function sfim_block_appearance(array $attributes): array
{
    $color = isset($attributes['style']['color']) && is_array($attributes['style']['color'])
        ? $attributes['style']['color']
        : [];

    $text_color = isset($color['text'])
        ? (string) $color['text']
        : (isset($attributes['textColor']) ? (string) $attributes['textColor'] : '');

    $background_color = isset($color['background'])
        ? (string) $color['background']
        : (isset($attributes['backgroundColor']) ? (string) $attributes['backgroundColor'] : '');

    $style = '';

    if ($text_color !== '') {
        $style .= 'color:' . esc_attr(sfim_resolve_color($text_color)) . ';';
    }

    if ($background_color !== '') {
        $style .= 'background-color:' . esc_attr(sfim_resolve_color($background_color)) . ';';
    }

    $padding = isset($attributes['style']['spacing']['padding']) && is_array($attributes['style']['spacing']['padding'])
        ? $attributes['style']['spacing']['padding']
        : [];

    foreach (['top', 'right', 'bottom', 'left'] as $side) {
        if (isset($padding[$side]) && $padding[$side] !== '') {
            $style .= 'padding-' . $side . ':' . esc_attr(sfim_resolve_spacing((string) $padding[$side])) . ';';
        }
    }

    return [
        'style'          => $style,
        'has_text_color' => $text_color !== '',
        'has_background' => $background_color !== '',
    ];
}

/**
 * Returns the accessibility attributes for the icon markup itself.
 *
 * Linked icons hide the icon and put the label on the link. Unlinked icons
 * carry the label as an image role, or are hidden when they have none.
 *
 * @param bool   $linked Whether the icon is wrapped in a link.
 * @param string $label  Accessible label.
 * @return string
 */
function sfim_icon_aria_attrs(bool $linked, string $label): string
{
    if ($linked || $label === '') {
        return ' aria-hidden="true"';
    }

    return ' role="img" aria-label="' . esc_attr($label) . '"';
}

/**
 * Renders the block wrapper around icon markup, linked when the block has a URL.
 *
 * The link always gets noopener/noreferrer when it opens in a new tab.
 *
 * @param array  $attributes Block attributes.
 * @param string $inner      Icon markup.
 * @param string $class      Block wrapper class.
 * @param array  $allowed    kses allowlist for the markup.
 * @return string
 */
function sfim_block_link_markup(array $attributes, string $inner, string $class, array $allowed): string
{
    $url = isset($attributes['url']) ? esc_url($attributes['url']) : '';
    $label = isset($attributes['label']) ? (string) $attributes['label'] : '';
    $rel = isset($attributes['rel']) ? (string) $attributes['rel'] : '';
    $opens_in_new_tab = ! empty($attributes['opensInNewTab']);
    $wrapper = get_block_wrapper_attributes(['class' => $class]);

    if ($url === '') {
        return wp_kses('<div ' . $wrapper . '>' . $inner . '</div>', $allowed);
    }

    $computed_rel = $rel;
    if ($opens_in_new_tab) {
        $parts = preg_split('/\s+/', $rel, -1, PREG_SPLIT_NO_EMPTY);
        $parts[] = 'noopener';
        $parts[] = 'noreferrer';
        $computed_rel = implode(' ', array_unique($parts));
    }

    $rel_attr = trim($computed_rel) !== '' ? ' rel="' . esc_attr(trim($computed_rel)) . '"' : '';
    $target = $opens_in_new_tab ? ' target="_blank"' : '';
    $aria = $label !== '' ? ' aria-label="' . esc_attr($label) . '"' : '';

    return wp_kses(
        '<a ' . $wrapper . ' href="' . $url . '"' . $target . $rel_attr . $aria . '>' . $inner . '</a>',
        $allowed,
    );
}

/**
 * Registers every block from its block.json in /build/blocks.
 *
 * Each block lives in its own folder under src/blocks/<slug>/, and the build
 * mirrors that layout, so adding a block needs no change here.
 */
function sfim_register_blocks(): void
{
    $block_dirs = glob(__DIR__ . '/build/blocks/*', GLOB_ONLYDIR) ?: [];

    foreach ($block_dirs as $block_dir) {
        if (is_readable($block_dir . '/block.json')) {
            register_block_type($block_dir);
        }
    }
}
add_action('init', 'sfim_register_blocks');

/**
 * Returns the kses-allowlist for the SVG markup the block renders.
 *
 * The render template composes the `<svg>`/`<use>` fragment (and the optional
 * link) from already escaped values and passes the final markup through
 * wp_kses() before output.
 *
 * @since 0.2.1
 * @return array<string, array<string, true>>
 */
function sfim_allowed_svg_kses(): array
{
    $svg_attrs = [
        'aria-hidden' => true,
        'aria-label'  => true,
        'class'       => true,
        'focusable'   => true,
        'role'        => true,
        'style'       => true,
        'viewbox'     => true,
    ];

    return [
        'a'   => array_merge(
            [
                'href'   => true,
                'target' => true,
                'rel'    => true,
                'id'     => true,
                'style'  => true,
            ],
            $svg_attrs,
        ),
        'div' => [
            'class' => true,
            'id'    => true,
            'style' => true,
        ],
        'svg' => $svg_attrs,
        'use' => [
            'href'       => true,
            'xlink:href' => true,
            'xlink'      => true,
        ],
    ];
}

/**
 * Returns the kses-allowlist for the SVG Morph block markup.
 *
 * Extends the SVG allowlist with the <svg-morph> web component and the
 * attributes the render template sets.
 *
 * @since 0.6.0
 * @return array<string, array<string, true>>
 */
function sfim_allowed_morph_kses(): array
{
    $allowed = sfim_allowed_svg_kses();

    $allowed['svg-morph'] = [
        'sprite-href' => true,
        'icons'       => true,
        'trigger'     => true,
        'fill'        => true,
        'width'       => true,
        'height'      => true,
        'duration'    => true,
        'class'       => true,
        'id'          => true,
        'style'       => true,
        'role'        => true,
        'aria-label'  => true,
        'aria-hidden' => true,
    ];

    return $allowed;
}

/**
 * Provides the sprite URL to the editor as window.sfimSettings.spriteUrl.
 *
 * Runs on enqueue_block_editor_assets so that the editorScript handles
 * generated by register_block_type are already registered. Every plugin block
 * gets the setting, so new blocks need no change here.
 */
function sfim_editor_assets(): void
{
    $settings = ['spriteUrl' => sfim_sprite_url()];
    $block_names = array_keys(WP_Block_Type_Registry::get_instance()->get_all_registered());

    foreach ($block_names as $block_name) {
        if (str_starts_with($block_name, 'sf-icon-manager/')) {
            wp_localize_script(
                generate_block_asset_handle($block_name, 'editorScript'),
                'sfimSettings',
                $settings,
            );
        }
    }
}
add_action('enqueue_block_editor_assets', 'sfim_editor_assets');
