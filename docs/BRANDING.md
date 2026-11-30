# Nedaam images and install identity

## Source files

The owner supplied these files under `assets-input/`:

- `photo_2026-11-30_12-04-26.jpg` — 1280 × 853 landing illustration.
- `Nedaam _preview.png` — 1586 × 992 social/link preview.

The originals are untouched and are excluded from deployment by the build allowlist.

## Landing illustration

`web/hero-art.webp` is a transparent, losslessly encoded cutout of the supplied illustration. Only neutral-black matte connected to the outside is removed. All enclosed dark details and coloured shadows are retained. A protected foreground core closes tiny JPEG/shadow gaps before matting; unlike the former brightness-only key, it does not mistake brown hair or dark green clothing for background. A narrow antialiased edge is unmatted to avoid black fringes against the light theme. CSS has no border, rounded frame or background fill; only the artwork is visible against either page theme. Source dimensions and aspect ratio are preserved, and bootstrap markup reserves the same dimensions.

The corrected tick inside the small green badge is retained. That correction changes **742 opaque pixels**, all within `(160, 372)` through `(199, 397)`; every other fully opaque artwork pixel remains identical to the original. Background removal produces **508,488 transparent pixels**, **23,716 soft-edge pixels** and **559,636 opaque pixels**. The badge, note, people and scenery are not mirrored or regenerated.

`artifacts/branding/hero-edit.json` records source/output hashes, the tick correction and background-removal statistics. The corrected opaque PNG and transparent cutout PNG remain under `artifacts/branding/`, not in the deployed web assets. The final RGBA WebP is about 586 KiB; its encoding preserves all colour and alpha values exactly.

## Social preview

`web/social_preview.png` is a byte-for-byte copy of the supplied preview (SHA-256 `cfe9bb66efedc0e2abe40c0898892bf6aee68a2c0292c999217ff8eff08214d6`). Authored Open Graph and Twitter tags reference the app’s own HTTPS URL with that hash prefix as a cache version, along with the correct width/height. They override the previous host-level Holm preview. The supplied preview is retained at its original size; deploy reports an advisory for its 1.7 MB size. It is not downloaded as part of the homepage UI.

## Installed app identity

The existing `web/favicon.svg` is the source for PNG favicons, the Apple touch icon, 192/512px install icons, the maskable icon and `/logo.png`. They retain the Nedaam gold mark on its green background. `web/manifest.webmanifest` preserves the existing root start URL/app identity and declares versioned local icon URLs. The maskable icon has an opaque background and keeps the mark inside its safe zone.

`holm.symbol.svg` is the CLI-normalized, single-path 24 × 24 form of the same mark. It is explicitly included in staging so Holm also has the app’s canonical symbol rather than a platform default. Do not replace the coloured browser/install assets with the monochrome canonical source.

Already-installed operating-system icons and previously shared previews can be cached. Browsers may update an installed icon asynchronously; removing and reinstalling the shortcut/app refreshes a stale icon. Social services control their own preview caches.

## Rebuild locally

```sh
.venv/bin/python -m pip install -r scripts/branding/requirements.txt
node scripts/prepare-brand-assets.mjs
npm test
npm run validate
```

The preparation script refuses a different source-photo hash instead of applying the hard-coded tick coordinates to an unknown image. Pillow is used locally to remove the black matte, encode an exact RGBA WebP and verify identical decoded pixels; it is not deployed or needed at runtime. Browser tests independently compare the served hero against the original, verify the tick’s right-handed orientation, check preview bytes/icon dimensions and inspect responsive layouts in both languages/themes. Hair regression samples cover the lady and boy: their original RGB and full opacity must survive encoding and compositing over both light and dark page backgrounds. The image URL is versioned (`?v=hair-2`) to bypass the cached broken cutout.
