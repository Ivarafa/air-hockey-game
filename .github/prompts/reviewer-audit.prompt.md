---
description: "Run a full (or scoped) requirements.md audit using the Requirements Reviewer agent."
agent: "Requirements Reviewer"
argument-hint: "Optional: a requirements.md section to focus on (default: full audit)"
---
Audit [requirements.md](../../requirements.md) against the codebase now, following your standard method and output format (undone requirements → discrepancies → silent gaps, grouped by section, with file/line evidence).

Scope: ${input:scope:Leave blank for a full audit, or name a section (e.g. "Physics & Collision Specifications") to focus on}
