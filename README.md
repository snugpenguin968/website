# Personal Website

Personal website built with Astro, UnoCSS, and TypeScript, inspired by [Astro AntfuStyle Theme](https://github.com/lin-stephanie/astro-antfustyle-theme).

## Development

```bash
npm install
npm run dev
```

## Scripts

- `npm run dev` (`npm start`) — Start local development server
- `npm run build` — Build static output to `dist/`
- `npm run preview` — Preview production build locally
- `npm run check` — Run `astro check` (TypeScript + Astro diagnostics)
- `npm run check:arch` — Verify layer import boundaries
- `npm test` — Run Vitest unit tests
- `npm run test:watch` — Run Vitest in watch mode
- `npm run deploy` — Build and deploy with Wrangler

## Customization

Edit defaults in `src/models/site.model.ts` (also switchable from the header appearance menu):

- **Accent color** (`accent`): `'crimson'` (default), `'moss'`, or `'ink'`.
- **Surface texture** (`texture`): `'mist'` (default), `'waves'`, `'linen'`, `'frame'`, or `'none'`.
- **Portrait dithering** (`portraitDither`): Configure `algorithm` (`'atkinson'`, `'floyd-steinberg'`, or `'bayer4x4'`), `levels` (`2` for 1-bit, `4`–`8` for softer multi-level dithering), `targetWidth`, `contrast`, `gamma`, `brightness`, `threshold`, `inkOpacity` (`0`–`1`), `revealOnHover`, `lightInk`, and `darkInk`.

### Dithering Any Arbitrary Image

Call `ditherImageFile` from `@adapters/dither-image.adapter` on the server and pass the returned portrait data into `<DitherPortrait />`:

```astro
---
import { ditherImageFile } from '@adapters/dither-image.adapter';
import DitherPortrait from '@components/DitherPortrait.astro';
import myPhoto from '@assets/images/my-photo.png';

const dithered = await ditherImageFile({
  filePath: 'src/assets/images/my-photo.png',
  alt: 'My photo',
  originalImage: myPhoto,
  config: {
    algorithm: 'atkinson',
    levels: 5,
    targetWidth: 480,
    inkOpacity: 0.88,
    revealOnHover: true,
  },
});
---

<DitherPortrait portrait={dithered} />
```

## Adding Content

Every collection supports `draft: true` to keep unfinished entries hidden from the live site.

- **Experiences** (always visible in nav): Add `.json` files under `src/content/experiences/` with `name`, `description`, and any `category` subsection (e.g., `"Work Experience"`, `"Projects"`, `"Research"`), plus optional `role`, `period`, `location`, `link`, `repo`, `icon`, `order`, `featured`, and `draft`.
- **Blog** (always visible in nav): Add `.md` or `.mdx` files under `src/content/blog/`.
- **Highlights** (shown in nav once at least 1 published entry exists): Add `.json` files under `src/content/highlights/`.
- **Photos** (shown in nav once at least 1 published entry exists): Add `.json` files under `src/content/photos/`.
- **Shorts** (shown in nav once at least 1 published entry exists): Add `.md` or `.mdx` files under `src/content/shorts/`.
- **Notes** (shown in nav once at least 1 published entry exists): Add `.md` or `.mdx` files under `src/content/notes/`.

## Deploying to Cloudflare

Configured with `@astrojs/cloudflare` and `wrangler.jsonc` (serving static assets from `dist/`):

```bash
npm run deploy
```

## Credits & License

- Visual style inspired by [Astro AntfuStyle Theme](https://github.com/lin-stephanie/astro-antfustyle-theme) by Stephanie Lin and [antfu.me](https://github.com/antfu/antfu.me) by Anthony Fu.
- Source code is licensed under the [MIT License](./LICENSE). Personal written content, photos, and brand assets are Copyright © John Tian, all rights reserved.
