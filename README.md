# Daily Kettlebell Workout

A trainer-led kettlebell app: seven 20-minute AMRAP workouts (4 blocks of 5 minutes, in `src/amrap.ts`)
guided by the trainer's clips and voice, an exercise Library with pictures, and a progress streak. It is a single static page:
`index.html` + `app.js`. Each coach's session voice is in its own file (`voice-clips-female.js`,
`voice-clips.js` for the male coach), loaded after the app is on screen for the selected coach, and
exercise pictures are static files in `muscles/` (source in `src/muscles/`, copied by the build).
Coach portraits and the two-hand swing videos are static files in `coaches/` (source in
`src/coaches/`, copied by the build). To add a later clip, drop in `female-<slug>.mp4` and
`male-<slug>.mp4` with matching `.jpg` posters and register the move in `src/coach.ts`.

Progress, swaps and photos are saved in the browser's `localStorage`.

## Deploy

The repo root is deployable as-is: serve the folder with any static host (Cloudflare Pages, Netlify,
Vercel, GitHub Pages, S3, nginx). No build step is needed. Publish directory: `.` (root).

To check it locally:

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

## Rebuild

```sh
npm install
npm run build
```

This bundles `src/main.tsx` (React 18 + `src/App.tsx`) with esbuild into `dist/app.js` and
`src/voice-clips.ts` into `dist/voice-clips.js`, copies
`src/index.html` to `dist/`, and refreshes the root `index.html` and `app.js`. A host with a build
step can use build command `npm run build` and output directory `dist`.

## Check

```sh
npm run check
```

This type-checks `src/` with TypeScript, then runs every `src/*.check.ts` file. Run it before a
build. It is not part of the deploy.

## Source layout

- `src/App.tsx` - the app (unchanged from the original page source).
- `src/grok-canvas-shim.ts` - stands in for the `grok/canvas` module the original viewer provided
  (React hooks plus a dark theme object). Aliased in `build.mjs`.
- `src/main.tsx` - mounts the app into `#root`.
- `src/index.html` - page shell (mobile viewport, dark theme color, centered 480px column on desktop).
