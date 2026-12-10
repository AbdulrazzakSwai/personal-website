---
title: "Scrapline Arena: a browser shooter that runs anywhere"
date: 2026-12-10 13:26:37 +0400
summary: "A no-build-step Three.js arena shooter gained five arenas, a chain-lightning weapon and bots that finally act like players - then shared as a playable build the same afternoon it was finished."
note_type: build-log
tags: [threejs, gamedev, browser]
---

## Context

Scrapline Arena is a first-person robot shooter that runs entirely in the
browser: one JavaScript file, no build step. The question for the day was
how far the feel and content could go - more arenas, better weapons,
smarter bots - without breaking the modes that already worked.

## What I did

The arena picker grew from one yard to five layouts, each with its own size,
palette and grapple range, while the parkour mode kept its original course
untouched. A sixth weapon, the Arc Lance, chains lightning to nearby
enemies. The bots learned the tricks players use: strafing against your aim,
hunting your last known position when they lose sight of you, and the sniper
relocating after every shot. Because the game is static files, it runs
anywhere with no install step.

## Result

Five arenas, a calmer swing that suits the bigger maps, and a six-slot
weapon HUD. The work landed as a pull request against the upstream repo
from my fork, with the local copy serving clean.

## What's next

More modes for the gauntlet side.
