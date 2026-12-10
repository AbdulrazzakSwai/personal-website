---
title: "Teaching my laptop to take dictation, then catching its sound card cheating"
date: 2026-12-09 18:00:00 +0400
summary: "Local voice dictation works beautifully - until it transcribes the other side of your call. The culprit was not the model: measurements showed the sound codec leaking playback into the microphone, electrically."
note_type: experiment
tags: [linux, audio, hex, ai-agents]
---

## Context

I wanted dictation that never leaves the laptop: press a shortcut, talk, get
text. Hex, a local voice app from the OpenCode team, does exactly that on
KDE - global shortcuts through the desktop portal, transcription on-device,
paste at the cursor. Setup took minutes.

## What I did

Dictation worked: Ctrl+Alt+Space to dictate, another chord to paste the last
clip, models running locally. Then, during a call, the transcript started
containing the other participants. Something was feeding playback into the
microphone signal.

Measuring settled it. Playback noise appeared in the jack microphone capture
about 10 dB below the sink monitor, flat to 20 kHz; the internal mic showed
the same flat spectrum about 28 dB below. A full-band mirror of the output
in every input is electrical crosstalk in the codec, not room echo. The
usual remedies fail on that shape: port switches keep the same leak ratio,
gain cuts are normalized away by the model, and echo cancellation has no
reference to subtract because apps play to the real sink while the dictation
app captures only the mic.

## Result

Dictation stays, with a hard rule: never while call audio is playing. The
setup is excellent; the hardware has an opinion. Anything that must record
cleanly around calls needs an external USB audio interface.

## What's next

An external interface, and keeping the measured numbers as the reference
test for any future audio setup.
