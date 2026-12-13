# hue today.

*a little colour goes a long way.*

A daily outfit colour companion: four coordinated colours for head, top, bottom and shoes,
drawn like a gouache sketchbook. It runs entirely in your browser. There is no account, no
server, no paid service, and nothing you enter leaves your device.

## Run it

You need [Node.js](https://nodejs.org) (22 or newer). In a terminal:

```bash
cd ~/Desktop/hue-today
npm install      # first time only
npm run dev
```

Open the address it prints, usually <http://localhost:5173>.

**Stop:** press `Ctrl + C` in that terminal. **Restart:** `npm run dev` again.

**See it on your phone (same Wi-Fi):** `npm run dev -- --host`, then open the "Network" address.
Installing and offline use need the published https version, described below.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server, updates as you edit |
| `npm run build` | Type-check and build into `dist/` |
| `npm run preview` | Serve the build, including offline support |
| `npm test` | Colour engine, storage and planner tests |
| `npm run lint` | Code checks |
| `npm run check` | Lint, test and build together |

## Edit the colours

Everything lives in `src/data/colours.ts`, one line per colour:

```ts
['Dusty pink', '#D1A9B4', 'pink', 'cool', 'p'],
// name         hex        family  undertone  moods (e everyday, p pastel, t earthy, c colourful)
```

Add `s` to the moods for a sportswear-only colour. Add `, 1` at the end for a neutral that pairs with anything. Lightness and saturation are measured for
you. Renaming a colour changes its id, so people who marked it in their wardrobe need to mark it again.

- **Palette names:** `src/data/names.ts`
- **Mood labels, garments for each style:** `src/data/moods.ts`
- **Matching rules** (favourite pairs, clashes, contrast): `src/engine/harmony.ts`
- **Outfit styles** (Everyday, Sportswear, and how to add more): `src/data/lines.ts`
- **Sportswear sets, names and loading messages:** `src/data/sport.ts`
- **Explanations:** `src/engine/describe.ts`

Run `npm test` afterwards. It generates hundreds of outfits and tells you if something stops working.

## Change how it looks

- **Theme colours:** the `:root` (light) and `[data-theme='dark']` blocks at the top of `src/styles.css`
- **Fonts:** the `@font-face` lines in the same file
- **Swatch brush strokes:** `swatchShape` in `src/art/paint.ts`
- **Clothing illustrations:** `src/art/garments.ts`
- **Shareable card:** `src/art/card.ts`
- **Tap sound:** `TUNING` in `src/lib/keysound.ts` (crisp tick, deep thock, volume)
- **Loading messages and animation:** `src/components/Mixing.tsx`
- **App icons:** `public/`

## How it is organised

```
src/data        colours, moods, palette names
src/engine      harmony scoring, generation, swapping, explanations
src/state       saved data (versioned, checked on load) and every action
src/art         paint geometry, illustrations, PNG card
src/components  shared interface pieces
src/screens     Today, Planner, Saved, Wardrobe, Settings
tests           automated tests
```

Data is kept in LocalStorage under `hue-today`, with sportswear under `hue-today:sport`.
`hue-today:daily` remembers which day last painted its own palette, so each day gets one
automatically and keeps it until you tap **new outfit** or **refresh my look**. Clearing your browser's site data erases it, so use
**Settings → Export backup** now and then. Each address keeps its own data: to move from localhost to
your published app, export from one and import into the other.

## Install it on your phone or Mac

Publish it first (below), then open its https address.

- **iPhone or iPad:** Safari → Share → Add to Home Screen
- **Android:** Chrome → ⋮ → Install app
- **Mac:** Safari → File → Add to Dock, or the install icon in Chrome's or Edge's address bar

After the first visit it works offline. Updates arrive the next time you open it online.

## Put it online for free

Publishing makes the app public. Your outfits and wardrobe are not included; they stay on your device.

**Netlify Drop (easiest):** run `npm run build`, then drag the `dist` folder onto
<https://app.netlify.com/drop>.

**GitHub Pages (how this copy is published):** the live app is at
<https://kiahtajri.github.io/hue-today/>. After making changes, update it with:

```bash
npm run publish:site
```

This tests and builds the app, then replaces the `gh-pages` branch with the result. It needs the
[GitHub CLI](https://cli.github.com), signed in. Commit and push your source changes separately.

To publish your own copy, create a GitHub repository, add it as `origin`, run the command above, then
choose the `gh-pages` branch under Settings → Pages.

No settings need changing for a sub-folder address such as `name.github.io/hue-today/`.

## Licences

Fraunces, Nunito and Gaegu are used under the SIL Open Font License. Icons are from Lucide (ISC).
All illustrations, swatches, textures and the app icon are original and drawn in code.
