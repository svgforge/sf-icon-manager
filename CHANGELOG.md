# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.6.0] - 2026-12-05

### Added

- New `sf-icon-manager/svg-morph` block morphs between two sprite symbols: on hover and keyboard focus, continuously, or once when the icon scrolls into view.
- SVG Icon and SVG Morph convert into each other; the sprite symbol, link, label and colors are kept.
- Accessible labels on both blocks: unlinked icons are exposed as images, linked icons put the label on the link.

### Changed

- SVG Morph respects `prefers-reduced-motion: reduce` and shows the end icon without an animation.
- The SVG Morph sidebar shows start and end icon with separate pickers and previews.

### Fixed

- SVG Icon keeps its padding and drawing area in themes that set `box-sizing: border-box` globally.

## [0.5.0] - 2026-10-04

### Added

- `sfim_get_icon()` renders a sprite icon as an `<svg><use>` fragment from theme code, for classic themes and custom PHP: `echo sfim_get_icon( 'close', [ 'size' => 20, 'label' => 'Close' ] );`. Supports size, colors, padding, extra classes, an accessible label and an optional link, and accepts the same theme presets as the block. The block render and the sprite preview now share its `sfim_get_icon_href()` helper.
- Icon picker: a view-size toggle switches the icon preview between **Normal** and **Large** (double size).

### Fixed

- Icon picker: the toolbar buttons are now reachable with the keyboard (Tab) and focus the button itself instead of the whole group.
- Icon picker: the toolbar no longer scrolls out of view, and the dialog no longer shows a second, nested scrollbar.

## [0.4.0] - 2026-09-30

### Removed

- The experimental WordPress 7.1 native icon integration (icon collection, `wp_get_icon()` support). Core's SVG sanitizer was too strict for real sprite libraries.

### Changed

- WordPress' own Icon block can now be removed with a checkbox ("Disable the WordPress core Icon block"), which replaces the old "Off + disable core Icon block" mode. It only affects the editor, not the frontend.
- `sfim_url_to_path()`, `sfim_sprite_content()` and `sfim_sprite_symbols()` moved to `src/sprite.php`.
- Readme leads with the plugin's advantages: no external CSS or JavaScript on the frontend, W3C-standard SVG fragments.
- Updated npm dependencies; the test suite now runs on Vitest.

### Added

- `uninstall.php` removes the plugin's own options on uninstall. The uploaded sprite file is kept.

## [0.3.4] - 2026-09-19

### Fixed

- Readme described the sprite as "rendered on the server"; clarified that it is a static SVG fragment file loaded by the browser via `<use>` (no JS on the frontend), added the custom icon sets tutorial link and a "Cache friendly" selling point.
- Replaced the plugin screenshot with a high-resolution version.

## [0.3.3] - 2026-09-18

### Fixed

- `readme.txt`: `Tested up to: 7.1` (wp.org plugin check rejects minor versions).

## [0.3.2] - 2026-09-18

### Fixed

- Admin stylesheet is now enqueued via `wp_enqueue_style`.
- `composer.json` ships in the plugin ZIP (required when `vendor/` exists).
- Test suite upgraded to WordPress 7.1.1 with PHPUnit 12.

## [0.3.1] - 2026-09-15

### Changed

- Admin UI is branded as "SVG Forge Icon Manager" (settings menu, page title, native icons collection label) and translations were regenerated.

### Fixed

- `/i.svg` (short URL) was served as `Cache-Control: public, max-age=31536000, immutable`, so browsers kept a stale sprite for a year and the admin preview showed no icons until a hard refresh. The local-file branch now revalidates on every request (`no-cache, must-revalidate`) with actual `304 Not Modified` responses for matching `ETag`/`Last-Modified`, so a sprite change is picked up immediately.
- TypeScript sources, test files and type declarations no longer end up in the production plugin ZIP.

## [0.3.0] - 2026-09-14

### Added

- Short URL `/i.svg` via the `sfim_short_url` filter (Apache: flush permalinks once; Nginx: small config or symlink).
- SVG sanitization of uploaded sprites (scripts, event handlers, `javascript:` links).
- Automated dev releases from `main`.
- `docs/api.md` API reference.

### Changed

- Type declarations across the source (PHP 8.3+).
- Padding applies to the SVG element, not the wrapper.
- Admin code loads only in the backend; plugin ZIP ships vendored dependencies.
- Settings page shows the short URL under "Active sprite file".

## [0.2.1] - 2026-09-13

- WordPress.org plugin-check compliance: escape the rendered SVG markup through an input allowlist, add a direct-access guard to the render template, and make the readme description detect as standard English.
- Remove the discouraged `load_plugin_textdomain()` call; translations are loaded by WordPress for the plugin slug.

## [0.2.0] - 2026-09-12

- WordPress 7.1+ support (experimental): a new setting on the SVG Forge Icon Manager settings page controls whether your uploaded sprite icons are also usable in WordPress's built-in Icon block, or only in this plugin's SVG Icon block. Options: `off` (default — icons are only available in the SVG Icon block), `on` (the sprite icons are also registered for the core Icon block), `no_block` (same as `on`, but the core Icon block is additionally fully removed, so the SVG Icon block remains the only icon block).
- Icon picker opens as a modal via a new "Replace" toolbar button (like the core Icon block) instead of the sidebar dropdown.
- Colors panel respects `theme.json` (`color.custom` / `color.palette`) and hides automatically for multi-color icons (e.g. Tango sets); fill and stroke remain separate.
- SVG Icon (`<use>`) keep rendering unrestricted in the SVG Icon block — the native path applies core's strict sanitizer.
- Lots of Bugfixes and better tests.

## [0.1.0] - 2026-09-10

Initial release.

- Settings page to upload a central SVG sprite file.
- Symbol picker in the block editor with live preview, grid/list view and group filter.
- Icon linking with new-tab, rel attributes and aria-label.
- Per-block fill/stroke colours and width/height with unit selection.
- Sprite override via the `sfim_sprite_url` filter.
- SVG sanitization on upload (scripts, event handlers, `javascript:` links).
- Server-side rendering with `get_block_wrapper_attributes()`.
