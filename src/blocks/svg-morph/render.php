<?php

/**
 * Dynamic frontend render for the SVG Morph block.
 *
 * Emits the <svg-morph> web component; the view script registers it and GSAP
 * morphs between the two selected sprite symbols.
 *
 * @var array $attributes Block attributes.
 * @var string $content    Block default content.
 * @var WP_Block $block      Block instance.
 */

if (! defined('ABSPATH')) {
    exit;
}

// PHPCS: render.php is a template executed inside the block's render callback;
// the variables below belong to this template scope.
// phpcs:disable WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedVariableFound

$symbol_id = isset($attributes['symbolId']) ? sanitize_key($attributes['symbolId']) : '';
$symbol_id2 = isset($attributes['symbolId2']) ? sanitize_key($attributes['symbolId2']) : '';

if ($symbol_id === '') {
    echo '<div class="svg-morph__placeholder">' . esc_html__('Select symbol …', 'sf-icon-manager') . '</div>';
    return '';
}

$action = isset($attributes['action']) ? (string) $attributes['action'] : 'hover';
if (! in_array($action, ['hover', 'continuously', 'viewport'], true)) {
    $action = 'hover';
}

$dimensions = sfim_block_dimensions($attributes);
$appearance = sfim_block_appearance($attributes);

// The component fetches the sprite itself, so it needs the file URL (no fragment).
$sprite_href = function_exists('sfim_sprite_url') ? sfim_sprite_url() : '';
$icons = implode(',', array_filter([$symbol_id, $symbol_id2]));

// Host styles: color/background/padding live on the element, while the inner
// SVG is sized by the width/height attributes.
$attrs = [
    'sprite-href' => $sprite_href,
    'icons'       => $icons,
    'trigger'     => $action,
    'fill'        => 'currentColor',
    'width'       => $dimensions['width'],
    'height'      => $dimensions['height'],
];

// Snappier morph for hover; continuous keeps the component default.
if ($action === 'hover') {
    $attrs['duration'] = '0.5';
}

if ($appearance['style'] !== '') {
    $attrs['style'] = $appearance['style'];
}

$url = isset($attributes['url']) ? esc_url($attributes['url']) : '';
$label = isset($attributes['label']) ? (string) $attributes['label'] : '';

$element = '<svg-morph';
foreach ($attrs as $name => $value) {
    $element .= ' ' . $name . '="' . esc_attr($value) . '"';
}
$element .= sfim_icon_aria_attrs($url !== '', $label);
$element .= '></svg-morph>';

echo sfim_block_link_markup($attributes, $element, 'svg-morph', sfim_allowed_morph_kses());
return '';
