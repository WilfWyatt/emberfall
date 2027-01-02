# Emberfall — Chronicles of the Sundered Realm

A single-player fantasy text RPG that runs in the browser. Travel a living world map,
fight tactical d20 battles, take jobs from town boards, reforge the Sundered Crown,
and keep going after the ending with **The Crown's Vigil**.

**Play now:** https://wilfwyatt.github.io/emberfall/

The game saves in your browser after every action. It also works offline after the
first visit, keeps its music and sounds on your device, and has backup save codes
in the menu.

## Features

- Five classes, five ancestries and twelve levels with boons
- d20 battles with status effects, bonus actions and enemy intents
- A freshly generated world for every journey: towns, shrines, ruins, lairs, waystones
- Shareable world seeds: copy your seed from the menu, then paste it when you begin a new journey to play the same map
- Main quest with a full ending, plus an epilogue with rematches and Crown's Hunts
- Local music and sound effects, a menu sound section and a mute button
- Installable as a web app, with offline play
- Keyboard shortcuts (`C` character, `I` pack, `J` journal) and three text sizes

## Run locally

```bash
npm install
npm run dev
```

Open the address that Vite prints. For a production build:

```bash
npm run build
npm run preview
```

The build writes to `dist/`.

## Deploy

Pushing to `main` runs the workflow in `.github/workflows/deploy.yml`, which builds
the game and publishes it to GitHub Pages.
