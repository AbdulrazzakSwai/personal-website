---
title: "Agents that finish the night shift"
date: 2026-12-10 15:00:00 +0400
summary: "Long agent waves kept dying on laptop realities - a permission prompt nobody answered, a locked screen, a container filling with zombie processes. Small guards turned overnight runs from hopeful to routine."
note_type: tooling
tags: [opencode, linux, podman]
---

## Context

The heaviest agent waves run for hours, often while I am away from the desk
or asleep. Three mundane failures kept interrupting
them, none of them model problems.

## What I did

First, a night rule for
permission prompts: anything raised between 23:00 and 08:00 and left
unanswered for five minutes is rejected with feedback in the log - never
auto-approved - so a wave stops loudly instead of hanging silently. Second,
an away guard tied to the KDE lock state: while the screen is locked it
blocks only the steps that need the physical machine (privilege escalation,
local browser review) and defers them for my return.

The strangest failure was inside the build container. Its init process never
reaped orphans, so around two thousand zombie helper processes accumulated
until the PID limit saturated and new processes failed. A small periodic
reaper plus a raised limit cleared it; recreating the container with a real
init is queued for an idle window.

## Result

Overnight waves now finish or stop with a recorded reason. The container
runs clean, and "can I leave this running?" has a boring yes for an answer.

## What's next

Recreate the container with a proper init, then retire the reaper.
