<?php

/**
 * Dynamic frontend render for the SVG Icon block.
 *
 * @var array $attributes Block attributes.
 * @var string $content    Block default content.
 * @var WP_Block $block      Block instance.
 */

if (! defined('ABSPATH')) {
    exit;
}

// PHPCS: render.php is a template executed inside the block's render callback;
// the plain variable names are part of this template scope, not globals.
// phpcs:disable WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedVariableFound

$symbol_id = isset($attributes['symbolId']) ? sanitize_key($attributes['symbolId']) : '';

if ($symbol_id === '') {
    echo '<div class="svg-icon__placeholder">' . esc_html__('Select symbol …', 'sf-icon-manager') . '</div>';
    return '';
}

$dimensions = sfim_block_dimensions($attributes);
$appearance = sfim_block_appearance($attributes);

// Sprite href: short URL, filter, upload or fallback (sfim_get_icon_href()).
$svg_href = function_exists('sfim_get_icon_href')
    ? esc_url(sfim_get_icon_href($symbol_id))
    : esc_url(plugins_url('sprite.svg', dirname(__DIR__, 3) . '/sf-icon-manager.php') . '#' . $symbol_id);

$style = 'width:' . esc_attr($dimensions['width']) . ';height:' . esc_attr($dimensions['height']) . ';';
$style .= $appearance['style'];

$svg_classes = ['svg-icon__svg'];
if ($appearance['has_text_color']) {
    $svg_classes[] = 'has-text-color';
}
if ($appearance['has_background']) {
    $svg_classes[] = 'has-background';
}

$url = isset($attributes['url']) ? esc_url($attributes['url']) : '';
$label = isset($attributes['label']) ? (string) $attributes['label'] : '';

$svg = '<svg' . sfim_icon_aria_attrs($url !== '', $label) . ' focusable="false"'
    . ' class="' . esc_attr(implode(' ', $svg_classes)) . '"'
    . ' style="' . $style . '">'
    . '<use href="' . $svg_href . '"></use></svg>';

echo sfim_block_link_markup($attributes, $svg, 'svg-icon', sfim_allowed_svg_kses());
return '';
