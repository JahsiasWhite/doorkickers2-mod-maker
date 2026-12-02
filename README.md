# Doorkickers 2 Mod Maker

A simple, web-based tool for creating and customizing mods for **Door Kickers 2**.

Build a mod out of as many items as you like, then export it as one zip
or install it straight into the game.

- **Mod projects**: every mod is saved in your browser as you work, with
  checks for missing names, clashing files and invalid XML before export.
  Import an existing mod zip to keep editing it.
- **Start from the game** _(Chrome and Edge)_: connect your Door Kickers 2
  folder to copy any weapon, ammo, armor, unit or setting into your mod, and
  install the finished mod into the game's `mods` folder.
- **Equipment**
  - Ammo
  - Armor
  - Firearms (full stats, attack types and muzzle sounds)
  - Scopes
- **Squads**: new squads with custom classes, equipment, portraits and deploy UI
- **Game settings**
  - Human Parameters
  - Sound Ranges
  - XP Tables
- **Textures**: main menu background
- **Music**: main menu, mission, win and lose tracks
- **KHM viewer and converter** _(WIP)_: view the game's 3D models and convert
  GLB models to `.khm`

Try it at: [dk2modmaker.com](https://dk2modmaker.com/)

<img src="example.png" alt="Mod Maker Screenshot" width="500"/>

## Getting Started

```bash
npm install
npm run start
```

## Tests

```bash
npm test
```

## Build for Production

```bash
npm run build
```

## Updating game data

Built-in weapon, ammo and scope data lives in `src/constants/gameData.json`.
After a game update, regenerate it from your install:

```bash
node tools/extractGameData.js "<path to>/steamapps/common/DoorKickers2"
```
