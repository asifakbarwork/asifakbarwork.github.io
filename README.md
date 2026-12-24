# Inside the mind of Asif Akbar

A 3D portfolio: a glowing line-drawn brain; click it to dive inside a field of neurons,
each holding a memory of work; click a neuron to recall it as a cinematic flashback.
A plain résumé ("classic view") is built into the page for search engines, phones with
reduced motion, and browsers without WebGL.

Live: https://asifakbarwork.github.io

## Run it

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run preview    # serve the build
```

## Change the content

Every word and number lives in **`src/data/memories.ts`**:

- `profile`: name, headline, summary, email, GitHub, **LinkedIn** (empty hides it),
  `resumePdf` (put the PDF in `public/` and set e.g. `'/Asif_Akbar_Resume.pdf'`).
- `memories`: one entry per neuron: title, dates, the question / what I did / what came
  out, metrics (counted up on screen), tech, related memories and position in space.
- Links on a memory: `links: [{ label: 'GitHub', href: 'https://…' }]`.

### Photos, certificates and screenshots

Each memory can carry a `gallery`. Images live in `public/memories/<id>/` as WebP, each
with a small `-sm.webp` thumbnail beside it (the page shows the thumbnail and opens the
full image in a viewer):

```ts
gallery: [
  { src: '/memories/battery/hardware.webp', kind: 'photo', caption: 'The working prototype' },
  { src: '/memories/battery/certificate.webp', kind: 'document', caption: 'Certificate of Excellence' },
  { src: '/memories/nms/dashboard.webp', kind: 'screen', caption: 'The Dashboard' },
],
galleryNote: 'Screens from the NMS web app, running on generated demo data.',
```

`kind: 'screen'` draws the image in a small window frame, and the first screen is shown
large. To make the two sizes from a photo (Pillow):

```py
from PIL import Image, ImageOps
im = ImageOps.exif_transpose(Image.open('photo.jpg')).convert('RGB')
a = im.copy(); a.thumbnail((1800, 1800)); a.save('name.webp', quality=84)
b = im.copy(); b.thumbnail((720, 720)); b.save('name-sm.webp', quality=78)
```

The NMS screenshots come from the NMS web app in mock mode
(`VITE_USE_MOCKS=true npm run dev` in `web/`), so they show generated demo data only.

## Deep links

`https://asifakbarwork.github.io/#/memory/<id>` opens a flashback directly, e.g.
`#/memory/battery`, `#/memory/nms`, `#/memory/hydro`. `#/classic` opens the plain résumé.

## Deploy

Pushing to `main` on the `asifakbarwork/asifakbarwork.github.io` repository builds and
publishes the site through GitHub Actions (Settings → Pages → Source: GitHub Actions).

## Dev helpers

`node scripts/shots.mjs` screenshots every state with the local Chrome;
`node scripts/checks.mjs` checks the fallbacks and regenerates `public/og-image.png`.
