---
title: "Rogue Forward: a five-zone game built in days, companions included"
date: 2026-12-10 12:30:00 +0400
summary: "An action-stealth game grew from one zone to a full five-zone campaign with three companions and four endings - built by agent lanes, then audited until the upgrades people could buy actually did something."
note_type: build-log
tags: [godot, gamedev, rogue-forward]
---

## Context

Rogue Forward was meant to test a bigger idea than the lighthouse game: can
agents build a whole campaign, zone by zone, boss by boss, and can they
catch their own mistakes afterwards? The design called for five zones, each
ending in a system boss, companions who change how you play, and endings
gated on choices made hours earlier.

## What I did

Lanes built zone after zone following the same boss pattern - a shield, a
weak point, a machine to interact with mid-fight - from a maglev derailment
to a flooding engine room to a hunter you have to blind with antenna dishes.
Then a read-only audit lane went through the whole game and found the kind
of bugs players find in minute one: enemies spawning at the world origin,
missing walls, and eight purchasable upgrades that quietly did nothing. A
fix pass closed them all.

The finale is the part I like most. Before the last boss you staff an
assignment board, and if a secretly compromised companion takes the critical
role, the betrayal ending fires. The party fills out with Ivo, a repair
android who cannot lie, and Nora, a hologram who can tell when your friend
is quietly rooted.

## Result

The full campaign runs crash site to Icehouse: five zones, three
companions, four endings, 19 headless test suites passing. It was committed
locally and left unpushed while the polish list gets worked through.

## What's next

Procedural audio, a Linux export, and a balance pass using the audit
baselines.
