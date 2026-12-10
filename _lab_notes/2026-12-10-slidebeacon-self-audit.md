---
title: "SlideBeacon: the app that kept auditing itself"
date: 2026-12-10 12:30:00 +0400
summary: "An AI-built slide tutor went through three security audits in two days - and the third one found bypasses in the fixes from the second. Each round closed with regression tests."
note_type: build-log
tags: [slidebeacon, security, ai-agents]
---

## Context

SlideBeacon turns PDF, PPTX and Word decks into AI tutoring sessions. It is
also a nearly perfect audit target: it fetches user-supplied URLs, converts
documents with LibreOffice, uploads files, and holds an API key. The first
written assessment listed five real risks, from SSRF to a local API anyone
could call.

## What I did

Round one closed the five findings with tests named after the behavior each
one proves. Round two, after Word support and full-text search landed, found
21 more problems - the sharpest being a dev server that inlined the backend
API token into client JavaScript. Round three attacked the fixes themselves
and found bypasses: a proxy trick that could leak the token cross-site, an
encoded-URL trick that smuggled query strings past SSRF checks, and a
crafted Word table that could exhaust the parser's memory through an
absurd column span.

## Result

Three audit rounds, each closed behind regression tests: 224 backend and 84
frontend tests passing, including live LibreOffice probes proving the old
attacks worked and the new code refuses them. The honest lesson: auditing
your own fixes is where the interesting bugs live.

## What's next

A cooling-off period, then packaging the app for easier installs.
