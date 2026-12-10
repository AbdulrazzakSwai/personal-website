---
title: "Agent lanes with guardrails: workers that cannot push"
date: 2026-12-08 19:10:00 +0400
summary: "Coding agents run fastest when they cannot hurt anything: isolated worktrees, a guard that denies commits and pushes, memory of past sessions, and a protocol that lets a follow-up correction cost 2.5k tokens instead of 34k."
note_type: tooling
tags: [ai-agents, opencode, podman]
---

## Context

Letting several AI agents edit real projects in parallel is only useful if
a bad lane cannot damage the project. The early setup had the opposite
problem everywhere: no memory between sessions, shell output flooding the
context window, and every correction requiring a fresh brief with the whole
history re-sent.

## What I did

The build work moved into a container where each agent gets its own git
worktree and branch. A guard plugin enforces the rules mechanically: lanes
may read and edit, but commits, pushes, merges and resets are denied unless
I authorize them on the host. Cross-session memory (backed by usage mining
across past sessions) means a lane can recall why a decision was made weeks
later, and output compression keeps test logs from eating the context.

The bigger unlock was protocol. Antigravity ships an Agent Client Protocol
server, so I built a small client that drives lanes over typed events with
same-session follow-ups. When my verification disagreed with a lane's
answer, the correction came back in 4 seconds using 2.5k input tokens -
against roughly 34k to re-brief the whole task from scratch.

## Result

Parallel lanes are now boring in the best way: they work unsupervised,
cannot publish anything by accident, remember previous decisions, and accept
corrections cheaply. The shell runner remains the default for overnight
waves; the protocol bridge owns its lanes, so it is used interactively.

## What's next

Resume support after a bridge restart, and a real three-lane wave through
the protocol path.
