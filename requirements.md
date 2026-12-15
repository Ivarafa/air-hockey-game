# Air Hockey Game Requirements

## User Stories & Technical Requirements

### Core Gameplay

**As a player, I want to control my paddle so I can hit the puck**
- [ ] Action-based input system with four directional actions: "left", "right", "up", "down"
- [ ] Keyboard mapping to actions:
  - Player 1 (WASD): W→up, A→left, S→down, D→right
  - Player 2 (Arrows): ↑→up, ←→left, ↓→down, →→right
- [ ] Action processing: Each active action applies acceleration in corresponding direction
  - "left" action: Apply acceleration in negative x-direction (-1800px/s²)
  - "right" action: Apply acceleration in positive x-direction (+1800px/s²)
  - "up" action: Apply acceleration in negative y-direction (-1800px/s²)
  - "down" action: Apply acceleration in positive y-direction (+1800px/s²)
- [ ] Multiple simultaneous actions: Multiple actions can be active per frame (diagonal movement)
- [ ] Player paddle movement with smooth acceleration (consistent across all input types)
- [ ] Player movement restricted to their half of the field
- [ ] Red paddle for Player 1, Blue paddle for Player 2

**As a player, I want realistic puck physics so the game feels authentic**
- [ ] Puck momentum and velocity system
- [ ] Puck-to-paddle collision detection and response
- [ ] Puck-to-wall collision detection and bouncing
- [ ] Brown puck visual representation

**As a player, I want to score goals to win the game**
- [ ] Goal pocket openings (black openings) at each end of the rink
- [ ] Goal detection system based on puck entering wall openings
- [ ] Score tracking and display
- [ ] Game end condition when target score is reached

### Visual Design (2D Top-Down View)

**As a player, I want clear visual feedback so I can easily understand the game state**
- [ ] White playing field background
- [ ] Gray rink boundaries and faded green center line (vertical line dividing left/right sides)
- [ ] 2D top-down perspective rendering (left-right orientation)
- [ ] Clear visual distinction between player areas (left side vs right side)
- [ ] Black goal pocket openings on left and right ends of the field
- [ ] White dashed net lines across goal openings for better goal visualization

### Game Modes (Contest Focus)

**As a contest organizer, I want to select humans or connected bots for each side**
- [x] Support two bots, a human and a bot on either side, or two humans
- [x] Human 1 uses WASD and Human 2 uses arrow keys, regardless of selected side

### User Interface

**As a player, I want easy navigation so I can quickly start playing**
- [x] Main menu with two independent selectors listing Human 1, Human 2 and connected bots
- [x] Prevent the same player from occupying both slots
- [ ] Pause menu accessible during gameplay
- [ ] Resume/Restart/Main Menu options in pause menu

### Game States (During Active Game)

**As a player, I want clear game state feedback during active gameplay**
- [ ] **"ongoing"** state: Active gameplay with physics running
- [ ] **"paused"** state: Game temporarily stopped, overlay menu shown
- [ ] **"done"** state: Game completed, final score displayed
- [ ] ESC key toggles between "ongoing" and "paused" states
- [ ] "done" state triggered when any player reaches 7 points

**Note**: Menu navigation, game mode selection, and API connection setup happen before game starts and use separate menu system (not game states).

### Game Initialization & Startup
- [ ] Page load behavior: Start in main menu immediately (separate from game states)
- [ ] Initial game values when game starts:
  - Player 1 position: x = 200, y = 300, vx = 0, vy = 0
  - Player 2 position: x = 600, y = 300, vx = 0, vy = 0  
  - Puck position: x = 400, y = 300, vx = 0, vy = 0 (dead center, stationary)
  - Score: Player 1 = 0, Player 2 = 0
  - Game state: "ongoing" (gameplay active)
- [ ] Menu navigation controls (before game starts):
  - Mouse: Click on menu options to select
  - Keyboard: Arrow keys (↑/↓) to navigate, Enter to select
  - ESC key: Return to previous menu or main menu
- [ ] Game completion sequence:
  - Game state changes to "done" when player reaches 7 points
  - Display "GAME OVER" message for 2 seconds
  - Show final score summary: "PLAYER X WINS! Final Score: X - Y"
  - Display "Press Enter for Main Menu" option
  - Return to main menu on Enter key (exits game state system)

## Game Constants & Specifications

### Field Dimensions & Objects
- [ ] Canvas size: 800x600 pixels (4:3 aspect ratio)
- [ ] Playing field: 700x500 pixels (centered with 50px margin)
- [ ] Goal pocket openings: 120px tall openings in the field walls (true openings in wall)
  - Left goal opening: No wall collision in area x = 50, y = 240-360 (opening in left wall, centered in field)
  - Right goal opening: No wall collision in area x = 750, y = 240-360 (opening in right wall, centered in field)
- [ ] Goal pocket depth: 30px deep pockets behind wall openings (x = 20-50 left, x = 750-780 right)
- [ ] Player paddles: 40px diameter circles (20px radius)
- [ ] Puck: 20px diameter circle (10px radius)
- [ ] Center line: 2px wide faded green line across field height (vertical line at x = 400)
- [ ] Field wall structure with goal pocket openings:
  - Left wall: x = 50, y = 50-240 and y = 360-550 (gap at y = 240-360 for goal opening)
  - Right wall: x = 750, y = 50-240 and y = 360-550 (gap at y = 240-360 for goal opening)
  - Top wall: x = 50-750, y = 50 (continuous)
  - Bottom wall: x = 50-750, y = 550 (continuous)
  - Goal pocket walls: Back walls at x = 20 (left) and x = 780 (right), side walls connecting openings

### Movement & Physics Constants
- [ ] Paddle max speed: 300 pixels/second
- [ ] Base action acceleration: 1800 pixels/second² (single action reaches max speed in one sixth of a second)
- [ ] Action-based input handling: All input types (keyboard, AI, API) use same action system
- [ ] Movement smoothing: All players use same acceleration-based movement from actions

#### Action-to-Physics Processing (Normalized for Fair Diagonal Movement)
- [ ] Base action acceleration vectors:
  - "left": direction = (-1, 0)
  - "right": direction = (+1, 0)
  - "up": direction = (0, -1)
  - "down": direction = (0, +1)
- [ ] Multiple action combination with normalization:
  1. Sum all active action direction vectors
  2. Normalize the resulting vector to unit length (if non-zero)
  3. Apply base acceleration magnitude (1800 px/s²) to normalized direction
  - Example: ["left", "up"] = (-1, -1) → normalize to (-0.707, -0.707) → (-1273, -1273) px/s²
  - Result: All movement (cardinal and diagonal) has same acceleration magnitude of 1800 px/s²
- [ ] Physics integration: Apply normalized acceleration vector to paddle velocity each frame
- [ ] Velocity clamping: After acceleration, clamp paddle velocity magnitude to max speed (300 px/s)
- [ ] Friction application: Apply friction (0.85^deltaTime) when no actions are active
- [ ] Puck max speed: 600 pixels/second
- [ ] Puck burst speed: The puck gains speed from paddle impacts, not motor acceleration; a head-on hit from a 300 px/s paddle would reach 675 px/s before friction and is clamped to the 600 px/s puck speed limit
- [ ] Puck min speed: 5 pixels/second (below this, puck stops)
- [ ] Friction coefficient: Retain 85% of speed per second (applied as 0.85^deltaTime each physics step); always applies to the puck and only applies to paddles when no actions are active
- [ ] Collision energy transfer: 0.85 for paddle-puck, 0.95 for wall-puck
- [ ] Player movement restrictions:
  - Player 1 (red): x ≤ 400 (cannot cross center line), x ≥ 100 (cannot enter own goal area), y: 70-530 (field boundaries with paddle radius)
  - Player 2 (blue): x ≥ 400 (cannot cross center line), x ≤ 700 (cannot enter own goal area), y: 70-530 (field boundaries with paddle radius)
  - Goal area exclusion: Paddles cannot enter goal opening areas (x=50-100 for Player 1, x=700-750 for Player 2)
  - Boundary enforcement: Paddle center must stay within bounds to keep entire paddle visible and out of goals
- [ ] Minimum collision force: 20 pixels/second (prevents micro-bounces)
- [ ] Puck boundary restrictions: 
  - Standard play area: x = 60-740, y = 60-540 (accounting for 10px radius)
  - Goal areas: Puck can enter x = 40-90 (left goal), x = 710-760 (right goal) when y = 240-360
  - Goal depth limit: Puck stops/resets if it goes beyond x = 40 (left) or x = 760 (right)

### Game Rules
- [x] Winning score: 7 points (first to 7 wins)
- [ ] Target frame rate: 60 FPS
  - Physics runs at a fixed 120 Hz timestep, independent of display frame rate
- [x] Match duration: The lobby's game page picks a time limit (1-10 minutes) or no limit before each match; the server validates it (10-3600 whole seconds, or null for no limit).
  - The remaining time is sent as `timeRemaining` (seconds, `null` without a limit) and counts down above the game. Paused time does not count.
  - When time is up, the leader wins. On a draw, golden goal begins: the field resets, `goldenGoal` becomes `true`, and the first goal wins.
  - During golden goal, puck speed is doubled: the puck leaves paddle hits at twice its speed, the speed cap is 1200 px/s and idle kicks are 500 px/s.
- [ ] Goal celebration: 2-second pause showing "GOAL!" message
- [ ] After goal reset: Puck starts at center of the side that conceded the goal
- [ ] Puck reset position: Center vertically, 25% from the conceding player's goal line
  - If Player 1 scored: Puck at x = 550, y = 300 (Player 2's side, safe distance from boundary)
  - If Player 2 scored: Puck at x = 250, y = 300 (Player 1's side, safe distance from boundary)
- [ ] Puck activation: Becomes active (stationary) after 1 second countdown post-reset
- [ ] Paddle reset positions: Both paddles return to starting positions after goal
  - Player 1 (red): x = 200, y = 300 (safely in front of their goal, outside goal area)
  - Player 2 (blue): x = 600, y = 300 (safely in front of their goal, outside goal area)

## Physics & Collision Specifications

### Collision Detection Mathematics
### Collision Detection Methods (Unified System)

#### Standard Collision Detection
- [ ] Circle-to-circle collision (paddle-puck): Distance between centers < (radius1 + radius2)
- [ ] Circle-to-rectangle collision (puck-wall): AABB collision with circle radius compensation
- [ ] Paddle-to-paddle collision: Distance between centers < 40px (sum of radii)
- [ ] Puck-to-field-boundary collision: Circle edge touches wall boundary (only where walls exist)

#### Goal Pocket System (Opening-Based Detection)
- [ ] Goal pocket openings: Gaps in field walls at y = 240-360 (no wall collision in openings)
- [ ] Goal detection trigger: Puck center crosses wall opening threshold
  - Left goal: Puck center crosses x = 50 AND y is within 240-360 (entering pocket through opening)
  - Right goal: Puck center crosses x = 750 AND y is within 240-360 (entering pocket through opening)
- [ ] Goal pocket physics: Puck can enter pocket area behind wall opening (x = 20-50 left, x = 750-780 right)
- [ ] No wall bounce at openings: Puck passes through wall openings without collision
- [ ] Goal pocket boundaries: Puck collides with pocket back wall (x = 20 left, x = 780 right) and side walls
- [ ] Goal trigger point: At wall opening threshold (x = 50/750), not inside pocket

#### General Collision Processing
- [ ] Collision response: Separate overlapping objects before applying physics
- [ ] Collision normal calculation for accurate bounce angles

### Collision Response Physics (Realistic Physics)
- [ ] Paddle-puck collision: 
  - **Puck cannot push paddles** (paddles have infinite mass relative to puck)
  - Only puck velocity affected by collision, paddle velocity unchanged
  - Reflect puck velocity based on collision normal
  - Add 40% of paddle velocity component to puck velocity after the collision impulse, then enforce the 600 px/s puck speed cap
  - Energy transfer coefficient applied (0.85)
  - Collision angle affects puck direction realistically
- [ ] Paddle-paddle collision: Elastic collision with equal mass assumption and 0.7 energy transfer
- [ ] Wall-puck collision: Perfect elastic reflection (angle of incidence = angle of reflection)
- [ ] Goal pocket collision system:
  - Goal detection: Puck center crosses wall opening threshold (x = 50/750) within y = 240-360
  - No wall collision: Puck passes through goal openings without bouncing
  - Pocket physics: Puck can move freely in pocket area, collides with pocket walls normally
  - Goal scoring: Immediate when puck center crosses opening threshold in correct y range
- [ ] Field boundary collision: Standard wall reflection when puck hits walls (excluding goal openings)
- [ ] Collision validation: Prevent multiple collisions per frame with same objects
- [ ] Collision processing priority:
  1. Goal pocket crossing (highest priority - ends play immediately when entering opening)
  2. Paddle collision (affects puck trajectory)  
  3. Wall collision (simple reflection, but not at goal openings)
- [ ] Tunneling prevention: Fixed 120 Hz physics substeps keep puck movement at ≤ 5px per step (max 600px/s), well below collider size, so fast pucks cannot skip past paddles or walls
- [ ] Goal opening behavior: No collision detection at x = 50 (y = 240-360) and x = 750 (y = 240-360)
- [ ] Realistic physics: Paddle movement direction and speed significantly affects puck trajectory

## Technical Architecture Requirements

### Core Systems
- [ ] Canvas-based 2D renderer
- [ ] Game loop with consistent frame rate (rendering per animation frame, physics in fixed-size steps)
- [ ] Input manager for keyboard controls
- [ ] Collision detection system
- [ ] Physics engine (simple momentum-based)

### Game Objects
- [ ] Player paddle entities (position, movement, collision bounds)
- [ ] Puck entity (position, velocity, collision bounds)
- [ ] Goal zones (collision detection areas)
- [ ] Game boundaries (wall collision areas)

### External Integration
- [ ] API interface for external AI opponents
- [ ] Network communication layer (for API mode)

## Error Handling & Edge Cases

### Input & Validation

#### Action System Specifications
- [ ] Four directional actions: "left", "right", "up", "down" (strings or enums)
- [ ] Action state tracking: Each action has binary state (active/inactive) per frame
- [ ] Multiple action support: Multiple actions can be active simultaneously for diagonal movement
- [ ] Action processing order: All active actions processed in single frame, accelerations combined vectorially
- [ ] No action state: When no actions active, only friction affects paddle velocity

#### Keyboard Input Processing
- [ ] Key-to-action mapping: Direct mapping from physical keys to action states
- [ ] Key state tracking: Track key down/up events, maintain action state per frame
- [ ] Key repeat handling: Sustained key presses maintain action state (no rate limiting needed)
- [ ] Multiple key support: Handle simultaneous key presses (W+A = up+left actions)
- [ ] Focus loss handling: Clear all action states when window loses focus

#### API Input Processing
- [ ] Action validation: Verify incoming actions are valid strings ("left"|"right"|"up"|"down")
- [ ] Action array format: Accept array of active actions per API message
- [ ] Invalid action handling: Ignore invalid actions, process valid ones
- [ ] Missing action handling: Empty array or missing actions = no movement acceleration
- [ ] Boundary validation: Apply actions first, then clamp resulting position to boundaries
- [ ] Goal area validation: Prevent movement that would enter goal areas
- [ ] Movement clamping: Stop paddle at boundary rather than allowing out-of-bounds or goal entry

### Physics Edge Cases
- [x] Idle puck recovery anywhere on the field, including corners: After 6 consecutive seconds at or below the minimum speed (5 px/s), kick the puck at 250 px/s in a uniformly random direction.
  - Count active simulation time only; paused time does not count and no kick occurs after the match ends.
  - Reset the timer whenever speed exceeds 5 px/s, after a goal resets play, and after each recovery kick.
  - Check speed after collision handling so a paddle hit can cancel recovery; normal wall/post/paddle collisions and goal scoring still apply.
- [ ] Puck-paddle overlap prevention (separate the puck to a valid non-overlapping position)
  - When squeezed between paddles or against a wall, separate the puck to the nearest position clear of both paddles and field walls; do not push it into another collider or move paddles to make room.
- [ ] Paddle-paddle overlap prevention (separate paddles fully while keeping both within their movement bounds; if one is pinned against a boundary, the other moves)
- [ ] High-speed collision accuracy (prevent puck tunneling through objects)
- [ ] Boundary collision precision (prevent puck escaping field)
- [x] Goal post collision: Puck collides with the rounded end of each field wall at the goal opening corners and reflects before crossing the goal line; once its center crosses the line, it may enter the pocket.
- [x] Goal opening physics: No wall collision in the clear opening; post collisions apply within one puck radius of the opening corners.
- [ ] Goal depth boundaries: Puck hitting back of goal (x=40 for left, x=760 for right) stops and triggers goal
- [ ] Goal line vs post distinction: Line crossing for scoring, edge collision for post bouncing, no collision in openings
- [ ] Puck velocity clamping: Ensure puck never exceeds max speed after collisions

### API & Network Error Handling
- [ ] WebSocket connection timeout (5 second handshake limit)
- [ ] WebSocket message validation and error recovery
- [ ] AI disconnection handling: Pause game, show "Reconnecting..." message
- [ ] Connection retry mechanism (3 attempts max, 2-second intervals)
- [ ] Forfeit rules: AI disconnected >30 seconds = automatic loss
- [ ] Invalid move handling: Ignore invalid moves, AI keeps current position

### Game State Recovery
- [ ] Pause game during API disconnection
- [ ] Resume game when connection restored
- [ ] Save game state for crash recovery
- [ ] Reset to known good state on critical errors

## API Integration Specifications

### WebSocket Communication Format
- [ ] WebSocket server endpoint: `ws://localhost:8080` (configurable via environment variable)
- [ ] JSON message format for all communications
- [ ] Connection establishment and ID management:
  - Server generates unique connection ID when AI connects
  - Server assigns player ID (1 or 2) when the game host selects a bot for a match
  - Server stores connection ID → player ID mapping for security
- [ ] Initial handshake sequence:
  1. AI connects and sends `{ type: "aiConnect", lobbyCode: "code", name: "bot name" }` (name is optional, maximum 40 characters)
  2. Server sends: `{ type: "connected", connectionId: "uuid-string", playerId: null, config: null }`
  3. AI stores connectionId for future message authentication
  4. Selected bots receive `reassigned` with their player ID, then `gameStart` with config
- [ ] Game state broadcast: `{ type: "gameState", ...state }`, where `state.gameState` is the match status
- [x] Game config distribution: static geometry and physics/size constants are sent once per game, not per frame
  - Game client sends `{ type: "startGame", players: [player1, player2], timeLimitSeconds: 180 | null }`, with player values `human1`, `human2`, or bot connection IDs. The server creates the simulation and builds config from `GAME_CONFIG` (`BOT_CONFIG` in `src/types.ts`).
  - Field bounds, goal lines and per-player paddle bounds are defined once (`FIELD_BOUNDS`, `GOALS`, `PADDLE_BOUNDS` in `src/types.ts`) and used by both the game and `config`, so they cannot diverge
  - Server sends config in `gameStart` only to selected bots. Browser-supplied state and config are not used.
  - The server keeps running bot-only matches if the game client disconnects. Matches with humans pause and clear human actions on disconnect; reconnecting resumes them unless manually paused.
  - Geometry: `fieldBounds` `{ left, right, top, bottom }`, `goals.player1|player2.goalLine` `{ x, y1, y2 }`, `paddleBounds["1"|"2"]` `{ minX, maxX, minY, maxY }`
  - Physics/size: `paddleRadius`, `puckRadius`, `paddleMaxSpeed`, `baseAcceleration`, `frictionCoefficient`, `puckMaxSpeed`, `puckMinSpeed`, `paddleVelocityTransfer`, `puckIdleTimeout`, `puckIdleKickSpeed`, `physicsTimestep`
  - Bots export synchronous `setup(config, playerId)` and `getActions(gameState)`. Setup stores static geometry/physics, computes derived values and resets per-game state; frame decisions receive only the current game state.
  - Runners call setup when valid config and assignment are available at game start or when switching bots. Each new game runs setup again; a reassignment without config waits for the next game start.
  - No bot actions run before setup succeeds. Disconnects or missing/invalid config clear readiness; setup failures are logged and block actions. Switching/deactivating bots clears held actions.
  - This replaces the previous `getActions(gameState, playerId, config)` bot contract; custom bots must migrate. Bots must not hardcode geometry or constants. The `fieldBounds`, `goals` and `players[].bounds` fields stay in per-frame `gameState` for backward compatibility only.
- [ ] AI action format: `{ type: "actions", connectionId: "uuid-string", actions: ["left", "up"], timestamp: number }`
- [ ] Action state management:
  - Server stores current active actions per connected player
  - New action messages replace entire action list (not additive)
  - AIs only send when they want to change actions (not every frame)
  - Server applies stored actions every physics frame until updated
- [ ] Security validation:
  - All incoming messages must include valid connectionId
  - Unknown connectionIds are silently ignored
  - Actions from wrong connectionId are silently ignored
  - Invalid action names are silently ignored
- [ ] Heartbeat messages every 30 seconds to maintain connection
- [ ] Action response flexibility: AIs can send actions at any frequency up to 1 second intervals

### Connection Management & Security
- [ ] Connection ID generation: UUID v4 for each new WebSocket connection
- [x] Player assignment: The game host selects connected bots for player slots
- [ ] Connection tracking: Server maintains map of connectionId → playerId
- [x] Allow more than two bot connections; route game data and actions only to selected bots
- [x] Isolated lobbies: create or join with a code; each lobby has one game client, its own bots and one match. Empty lobbies expire after five minutes.
- [x] Tournament organizer: password-protected tournament lobby, manual bot matchups, named persistent tournaments, completed results, and one point per win. Bot names identify entrants and are not authenticated.
- [ ] Action authentication: All action messages validated against stored connectionId
- [ ] Silent failure policy: Invalid/unknown messages discarded without error response
- [ ] Connection state tracking: "waiting", "connected", "ready", "disconnected"
- [ ] Message rate limiting: Max 60 messages/second per connection (prevent spam)
- [ ] Input sanitization: Validate all incoming JSON and action strings

### Game State Data Structure
```json
{
  "players": [
    { 
      "id": 1, 
      "x": 200, "y": 300, "vx": 0, "vy": 0, 
      "bounds": { "minX": 100, "maxX": 400, "minY": 70, "maxY": 530 },
      "connectionId": "uuid-string-player1",
      "connected": true,
      "activeActions": ["left", "up"]
    },
    { 
      "id": 2, 
      "x": 600, "y": 300, "vx": 0, "vy": 0, 
      "bounds": { "minX": 400, "maxX": 700, "minY": 70, "maxY": 530 },
      "connectionId": "uuid-string-player2", 
      "connected": true,
      "activeActions": []
    }
  ],
  "puck": { "x": 400, "y": 300, "vx": 0, "vy": 0 },
  "score": { "player1": 0, "player2": 0 },
  "gameState": "ongoing" | "paused" | "done",
  "timeRemaining": 142.5 | null,
  "goldenGoal": false,
  "timestamp": 1635724800000,
  "frameNumber": 3600,
  "lastGoalBy": 1 | 2 | null,
  "fieldBounds": { "left": 50, "right": 750, "top": 50, "bottom": 550 },
  "goals": {
    "player1": { 
      "goalLine": { "x": 65, "y1": 240, "y2": 360 },
      "visualBounds": { "x": 50, "y": 240, "width": 30, "height": 120 }
    },
    "player2": { 
      "goalLine": { "x": 735, "y1": 240, "y2": 360 },
      "visualBounds": { "x": 720, "y": 240, "width": 30, "height": 120 }
    }
  }
}
```

### Message Protocol Examples
```json
// AI Connection Response
{
  "type": "connected",
  "connectionId": "550e8400-e29b-41d4-a716-446655440000",
  "playerId": 1,
  "message": "Connected as Player 1. Waiting for opponent..."
}

// AI Action Update
{
  "type": "actions", 
  "connectionId": "550e8400-e29b-41d4-a716-446655440000",
  "actions": ["left", "up"],
  "timestamp": 1635724800000
}

// Game Start Notification (config is supplied by the server)
{
  "type": "gameStart",
  "message": "Game starting!",
  "gameState": { /* full game state */ },
  "config": {
    "fieldBounds": { "left": 50, "right": 750, "top": 50, "bottom": 550 },
    "goals": {
      "player1": { "goalLine": { "x": 50, "y1": 240, "y2": 360 } },
      "player2": { "goalLine": { "x": 750, "y1": 240, "y2": 360 } }
    },
    "paddleBounds": {
      "1": { "minX": 70, "maxX": 400, "minY": 70, "maxY": 530 },
      "2": { "minX": 400, "maxX": 730, "minY": 70, "maxY": 530 }
    },
    "paddleRadius": 20, "puckRadius": 10,
    "paddleMaxSpeed": 300, "baseAcceleration": 1800,
    "frictionCoefficient": 0.85,
    "puckMaxSpeed": 600, "puckMinSpeed": 5,
    "paddleVelocityTransfer": 0.4,
    "puckIdleTimeout": 6, "puckIdleKickSpeed": 250,
    "physicsTimestep": 0.008333333333333333
  }
}
```

### Game Master Control & Startup
- [ ] Game master interface: UI controls for managing API vs API matches
- [ ] Connection status display: Show "Player 1: Connected/Waiting", "Player 2: Connected/Waiting"
- [ ] Start game control: "Start Game" button appears when both AIs connected
- [ ] Game start sequence:
  1. Both AIs connect and receive connectionId/playerId
  2. Game master sees "Both players connected" status
  3. Game master clicks "Start Game" button
  4. Server broadcasts: `{ type: "gameStart", gameState: {...}, config: {...} }`
  5. Gameplay begins with initial positions and physics active
- [ ] Manual game control:
  - "Reset Game" button: Return to initial positions, clear scores
  - "Stop Game" button: End current match, return to waiting state
  - Game automatically ends when player reaches 7 points

### AI Contest Specific Requirements
- [ ] Action state persistence: Server stores active actions per player between messages
- [ ] Asynchronous action updates: AIs can update actions at any frequency (not tied to frame rate)
- [ ] Fair information sharing: Game state broadcast to both AIs simultaneously
- [ ] Connection-based security: Actions validated against stored connectionId mappings
- [ ] Silent error handling: Invalid messages ignored without feedback to prevent AI confusion
- [ ] Visual spectator mode: Watch API vs API games in browser with connection status
- [ ] Basic performance display: Show AI response times and action update frequency
- [ ] Timeout enforcement: Handle slow/unresponsive AIs with forfeit rules
- [ ] Simple match results: Display winner and final score prominently

## User Experience Requirements

## Visual & UI Specifications

### Design Philosophy
- [ ] Old school pixelated aesthetic with crisp, clean lines
- [ ] High contrast colors for maximum readability
- [ ] Minimal animations - functionality over flash
- [ ] Lightweight rendering - prioritize performance
- [ ] Retro game feel with modern usability

### Color Palette & Visual Constants
- [ ] Background colors:
  - Canvas background: #000000 (pure black)
  - Playing field: #FFFFFF (pure white)
  - Field boundaries: #808080 (medium gray)
  - Center line: #90EE90 (faded green / light green)
- [ ] Game object colors:
  - Player 1 paddle: #FF0000 (pure red)
  - Player 2 paddle: #0000FF (pure blue)  
  - Puck: #8B4513 (saddle brown)
  - Goal openings: #000000 (pure black)
- [ ] UI text colors:
  - Primary text: #FFFFFF (white on dark backgrounds)
  - Secondary text: #C0C0C0 (light gray)
  - Error text: #FF4444 (bright red)
  - Success text: #44FF44 (bright green)

### Typography Specifications
- [ ] Font family: Monospace system font ("Courier New", "Monaco", "Consolas", monospace)
- [ ] Font rendering: Crisp, no anti-aliasing for pixelated look
- [ ] Font sizes:
  - Large text (titles): 24px bold
  - Medium text (UI elements): 16px normal
  - Small text (details): 12px normal
  - Score display: 24px bold for player names, 28px bold for score numbers
- [ ] Text alignment: Left-aligned by default, center for titles and scores

### Game Field Visual Elements
- [ ] Field rendering:
  - Sharp rectangular boundaries (no rounded corners)
  - 2px solid lines for all boundaries
  - Clean geometric shapes only
- [ ] Game objects:
  - Paddles: Solid filled circles, no gradients or effects
  - Puck: Solid filled circle, no shadows or highlights
  - No particle effects or trails (performance priority)
- [ ] Goal areas:
  - Rendered as pure black rectangles (absence of field background)
  - White dashed net lines (cross-hatch pattern) for goal visualization
  - Sharp edges, no visual depth effects

### UI Layout & Positioning
- [ ] Score display:
  - Position: Centered above the game canvas (outside canvas area)
  - Format: "Player 1 X - Y Player 2" with player names in darker background sections
  - Layout: Three-section horizontal bar (Player 1 name | Score numbers | Player 2 name)
  - Styling: Large, bold monospace font with contrasting backgrounds for readability
- [ ] Game mode indicator:
  - Position: Top left corner (x=10, y=20)
  - Format: "MODE: [Player vs Player | Player vs API | API vs API]"
  - Small text, unobtrusive
- [ ] Status messages:
  - Position: Center of canvas (x=400, y=300)
  - Messages: "GOAL!", "GAME OVER", "CONNECTING...", "ERROR"
  - Large text, temporarily overlaid on game field

### Menu System Design
- [ ] Main menu layout:
  - Centered vertically on canvas
  - Simple list of options with clear spacing
  - No background images or complex layouts
- [ ] Menu structure:
  ```
  AIR HOCKEY
  
  [Player 1: Human 1 / Human 2 / connected bot]
  [Player 2: Human 1 / Human 2 / connected bot]
  [Start game]
  [Instructions]
  ```
- [ ] Menu styling:
  - Black background with white text
  - Selected option: Inverted colors (white background, black text)
  - 20px vertical spacing between options
  - Simple rectangular selection indicator
- [ ] Menu interaction:
  - Mouse: Hover to highlight, click to select
  - Keyboard: Arrow keys ↑/↓ to navigate, Enter to select
  - Visual feedback: Highlighted option shows inverted colors immediately

### Pause Menu Design
- [ ] Overlay design:
  - Semi-transparent dark overlay (rgba(0,0,0,0.7)) over game field
  - Centered menu box with black background and white border
- [ ] Menu options:
  ```
  PAUSED
  
  [Resume]
  [Restart]
  [Main Menu]
  ```
- [ ] Same styling as main menu but smaller scale

### Game Over Screen Design
- [ ] Game over display sequence:
  1. "GAME OVER" message (large text, center screen, 2 seconds)
  2. Winner announcement: "PLAYER 1 WINS!" or "PLAYER 2 WINS!" (large text, center)
  3. Final score: "Final Score: X - Y" (medium text, below winner)
  4. Return prompt: "Press Enter for Main Menu" (small text, bottom)
- [ ] Game over screen styling:
  - Black background overlay
  - White text with same font family as menus
  - Winner text in bright green (#44FF44) for emphasis
  - Score in standard white
- [ ] Game over input handling:
  - Enter key: Immediate return to main menu
  - Any other key: Ignored
  - Mouse clicks: Ignored (keyboard only)

### Visual Feedback Specifications
- [ ] Paddle collision feedback:
  - Brief color flash to white for 100ms on puck collision
  - No complex animations or effects
- [ ] Score change feedback:
  - Score text briefly flashes green (winner) for 500ms
  - No bouncing or scaling animations
- [ ] Connection status indicators:
  - "CONNECTED" in green text next to API player indicators
  - "DISCONNECTED" in red text when API connection lost
  - Simple text-based indicators only

### Loading & Status Indicators
- [ ] Loading indicator:
  - Simple text: "CONNECTING..." with blinking period
  - No spinning graphics or complex animations
  - Position: Center of screen during connection attempts
- [ ] Error messages:
  - Red text on black background
  - Clear, concise error descriptions
  - "Connection Failed", "Invalid Move", etc.

### Animation & Transition Specifications
- [ ] Minimal animations philosophy:
  - No sliding, bouncing, or easing animations
  - Instant state changes for menus and UI
  - Only essential feedback animations (collision flash)
- [ ] Game state transitions:
  - Instant menu switches (no fade effects)
  - Goal reset: Instant positioning (no smooth movement)
  - Score updates: Immediate (no counting animations)
- [ ] Performance priority:
  - All UI rendering in single draw call where possible
  - No complex transformations or effects
  - Static text rendering (pre-calculated positions)

### Accessibility & Usability
- [ ] High contrast ratios: All text meets WCAG standards
- [ ] Clear visual hierarchy: Size and color indicate importance
- [ ] Consistent spacing: 10px minimum between interactive elements
- [ ] Keyboard navigation visible: Clear selection indicators
- [ ] No flashing effects: Avoid seizure triggers (collision flash <3Hz)

### Performance Constraints
- [ ] UI rendering budget: <2ms per frame for all UI elements
- [ ] Text rendering: Pre-calculate text positions, avoid dynamic layout
- [ ] Color changes only: No texture loading or complex graphics
- [ ] Canvas optimization: Use fillRect and fillText primitives only
- [ ] No external assets: All visuals generated programmatically

### Accessibility & Usability
- [ ] Clear visual contrast for all game elements
- [ ] Keyboard navigation in menus
- [ ] ESC key always accessible for pause/menu
- [ ] Visual indicators for active player in single-player modes
- [ ] Game instructions available in main menu

## Development Phases

### Phase 1: Core Game Mechanics
1. Canvas setup and rendering system
2. Player paddle controls and movement
3. Puck physics and basic collision
4. Field boundaries and collision
5. Game constants implementation

### Phase 2: Complete Gameplay
1. Goal detection and scoring
2. Game states (menu, playing, paused)
3. Error handling for core gameplay

### Phase 3: Advanced Features
1. API integration for external AI
2. Menu system and UI polish
3. Game flow improvements
4. Performance optimization

## Acceptance Criteria

### Minimum Viable Product (MVP)
- Two players can control paddles with keyboard
- Puck bounces realistically off paddles and walls
- Players can score goals
- Basic score tracking works
- Visual design matches specified colors and layout

### Complete Game
- All game modes functional (Player vs Player, Player vs API, API vs API)
- Full menu system with pause functionality
- Smooth game state transitions
- External AI integration working

## Contest Architecture & Integration

### Simple Match Model
- [ ] **Single match per instance**: Run one game at a time manually
- [ ] **Manual AI setup**: AIs connect via WebSocket to known endpoints
- [ ] **Visual game display**: Show match progress in browser for observation
- [ ] **Match completion**: Display final results on screen
- [ ] **Simple restart**: Refresh page or restart button for new match
- [ ] **No automation needed**: Manual tournament management outside the game

### Slow AI Handling Strategy
- [ ] **1 second action timeout**: AIs can take up to 1 second to send action updates (async, doesn't block game)
- [ ] **Connection timeout**: 5 seconds to establish WebSocket connection
- [ ] **Forfeit rules**: >30 seconds unresponsive = automatic loss
- [ ] **Outdated state handling**: Slow AIs receive and act on outdated game state (their problem)
- [ ] **Invalid move handling**: Invalid commands ignored, paddle maintains last valid action state
- [ ] **Resource limits**: Kill game instance if memory/CPU limits exceeded

## Browser Compatibility & Technical Requirements

### Minimum Browser Support
- [ ] Chrome 80+ (WebSocket and Canvas 2D support)
- [ ] Firefox 75+ (WebSocket and Canvas 2D support)  
- [ ] Safari 13+ (WebSocket and Canvas 2D support)
- [ ] Edge 80+ (Chromium-based)
- [ ] No Internet Explorer support (discontinued)

### Technical Performance Requirements
- [ ] Memory usage: <100MB for contest environment
- [ ] CPU usage: <50% on modern hardware during gameplay
- [ ] Network bandwidth: <1KB/s per AI connection
- [ ] Canvas optimization: Use requestAnimationFrame with frame skipping if needed
- [ ] Garbage collection: Minimize object creation in game loop

### Development & Deployment
- [ ] TypeScript strict mode enabled
- [ ] Vite build system for development and production
- [ ] Environment variables for WebSocket endpoints (default ports)
- [ ] Simple web deployment (serve static files + WebSocket server)
- [ ] Optional Docker containerization for consistent contest environment
- [ ] Basic resource monitoring in browser dev tools

## Non-Requirements (YAGNI)
- Sound effects (can be added later)
- Advanced graphics/particle effects
- Mobile/touch support (contest is desktop-focused)
- Tournament tool integration (manual management)
- Command-line interface or automation
- JSON export or file output
- Replay system (Phase 4 feature)
- Customizable controls (not needed for API players)
- Multiple simultaneous games
- Headless mode (visual observation needed)
