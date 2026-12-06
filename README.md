# Personal Website - Abdulrazzak Swai

Welcome to my personal website and cybersecurity portfolio! This website serves as a digital showcase for my background, credentials, projects, technical writeups, lab notes, and much more.

You can visit the live website here: [https://www.abdulrazzakswai.me](https://www.abdulrazzakswai.me)

## Lab notes

Lab notes live in `_lab_notes/*.md` as short, dated, first-person entries about daily AI and cybersecurity work. Notes should be written by hand.

### Frontmatter shape

```yaml
---
title: "Short descriptive title"
date: 2026-12-06
summary: "One or two sentences on what was tested or changed."
note_type: experiment # experiment | failure | tooling | build-log
tags:
  - ai-agents
  - linux
---
```

Required frontmatter keys: `title`, `date`, `summary`, `note_type`, `tags`. Allowed `note_type` values are `experiment`, `failure`, `tooling`, and `build-log`.

### Voice rules and pre-publish check

- No em dashes (`U+2014`).
- No emojis. Ordinary arrows and hyphens are fine.
- Avoid announcement or filler phrasing (`excited to share`, `happy to share`, `thrilled to announce`, `excited to announce`, `delighted to share`, `it's not about`, `it is not about`, `it's not just`, `it is not just`).

Run the pre-publish check before publishing:

```bash
bash scripts/check-lab-notes.sh
```

This script checks frontmatter fields and style rules only; it does not verify authorship.
