---
title: "A haunted lighthouse game, playable by bedtime"
date: 2026-12-06 23:40:00 +0400
summary: "I described a story-based 3D lighthouse game in the morning and had a complete first night to play by the end of the day - three lamps to light, three logbook entries to find, and a storm that only arrives when you finish."
note_type: build-log
tags: [godot, gamedev, ai-agents]
---

## Context

The Lighthouse Keeper started as a simple question: could an AI agent build a
real, playable 3D game from a short design brief, without me touching the
engine? The idea was a keeper alone on an island at night, lighting lamps
and finding pages from a logbook while something moves in the fog.

## What I did

The brief went to an agent lane running in an isolated container with its
own copy of the Godot engine. By evening there was a walkable island, a
lighthouse you can climb, a first-person controller with interactions, and
the full first night: three lamps to light and three logbook notes to find
before the storm and the ghost sequence trigger. I verified it the boring
way - headless engine runs that must exit cleanly - and the agent had done
the work properly.

## Result

A complete, playable first night, built the same day it was designed. The
storm only comes when the last lamp is lit, which is a small rule that makes
the whole night feel authored.

## What's next

More nights, and an export preset so it can be played outside the editor.
