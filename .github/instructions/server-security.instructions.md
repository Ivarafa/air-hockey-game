---
description: "Use when creating or editing the WebSocket server (server/**/*.ts). This server accepts connections from untrusted third-party AI client code — treat all incoming messages as hostile input."
applyTo: "server/**/*.ts"
---

# Server Security Guidelines

This server (port 8080) accepts WebSocket connections from **arbitrary third-party code** — contest entrants' AI bots, not just the game's own client. Every incoming message must be treated as untrusted input, the same way you'd treat a public HTTP API.

## Existing protections (keep these intact when editing)

- Per-connection rate limiting: 60 messages/second, enforced in [index.ts](../../server/index.ts) before any parsing.
- `JSON.parse` wrapped in try/catch — malformed input is dropped silently, never crashes the process.
- Action allowlisting: `VALID_ACTIONS` filters `actions` arrays in [MessageRouter.ts](../../server/MessageRouter.ts) — invalid strings are dropped, not trusted.
- Connection identity check: `msg.connectionId !== connectionId` guard prevents one connection from spoofing another's messages.

## Gaps to close / watch for when adding new message types

- **No payload size cap**: `WebSocketServer` is constructed without a `maxPayload` option — an oversized message isn't rejected before it reaches `JSON.parse`. Add `maxPayload` (bytes) to the `new WebSocketServer({ port: PORT, maxPayload: ... })` config if you touch this area.
- **No array length cap**: `rawActions` in `handleAiMessage` is filtered by content but not bounded in length before iteration — cap it (e.g. `.slice(0, 8)`) before filtering, since a client could send an arbitrarily long array.
- **Always allowlist `msg.type`**: branch on an explicit set of known string values (as done today); never dynamically dispatch based on untrusted field names.
- **Never spread/merge untrusted objects into server state**: pick specific validated fields off `msg` individually (as done today) rather than `Object.assign`/spread, to avoid prototype pollution.
- **Keep identity checks on every new AI-originated message type**, not just `actions` — spoofing another connection's `connectionId` must always be rejected.
- **No dynamic code execution or file/path access driven by client input** — this server only relays JSON; don't introduce `eval`, dynamic `import()`, or filesystem access based on message content.

For the broader physics/protocol contract these messages carry, see the `air-hockey-ai-bot` skill.
