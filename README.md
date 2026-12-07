# ArchiVision 3D

Browser-based interactive house design and first-person architectural simulation built with React, TypeScript, Three.js / React Three Fiber, Zustand, and Rapier3D physics.

## Setup & Commands

```bash
npm install
npm run server     # Start Node.js + Express persistence API on :4000
npm run dev        # Start local Vite dev server on :5173 (proxies /api -> :4000)
npm run typecheck  # Run TypeScript strict type-checking
npm test           # Run Vitest geometry/schema/exporter/cost unit tests
npm run build      # Type-check and build production bundle
```

## Controls

### 3D / Dollhouse / 2D Plan Modes
- **Left-drag**: Orbit camera (or select elements in 2D/3D)
- **Right-drag**: Pan camera
- **Scroll**: Zoom
- **Click any wall, room, door, window, stair, or furniture item**: Inspect & modify properties in the Right Inspector
- **Bottom Bar**: Switch between `2D Plan`, `3D View`, `Dollhouse` (roof cutaway), and `Enter Walkthrough`, isolate floors, change lighting (`Day`, `Evening`, `Night`), and reset camera.

### First-Person Walkthrough Mode
- **Click viewport / Lock Mouse & Walk**: Enable pointer-lock mouse look (drag-to-look also works as a fallback)
- **W A S D / Arrow Keys**: Move
- **E** (or Left-Click when pointer-locked): Interact with targeted door, light switch, window sash, curtain, ceiling fan, appliance, or inspect furniture
- **Shift**: Sprint
- **Space**: Jump (configurable in Left Panel -> Sim tab)
- **R**: Reset / Unstuck to exterior front approach
- **ESC**: Release pointer lock / Pause menu

## Architecture Decisions

- **Coordinate Convention**: `X = width (East–West, metres)`, `Y = height (vertical elevation above ground Y=0, metres)`, `Z = depth (North–South, metres)`.
- **Metres Internally**: All geometry, physics, and schema values are stored in metres (`src/engine/`). Feet/inches conversion happens strictly at UI formatting/input boundaries (`src/utils/units.ts`).
- **Decoupled Procedural Engine (`src/engine/`)**:
  - `schema/`: Typed project schema, architectural defaults, schema validator, and the two-storey sample house (`Villa Meridian`).
  - `openings/`: Wall segmentation (`segmentWallWithOpenings`) that cuts real passable gaps, lintels, and sills out of walls.
  - `geometry/`: Slab-with-void subtraction (`subtractCutoutsFromSlabs`) for clean stairwell openings, staircase generator with risers/treads/handrails, and full procedural `buildHouseGeometry`.
  - `physics/`: Pure Rapier3D (`@dimforge/rapier3d-compat`) kinematic capsule character controller with gravity, autostep stair climbing, snap-to-ground descent, and colliders generated from the exact same `GeneratedHouseGeometry` rendered in 3D.
- **Synchronized Views**: 3D Viewport, Dollhouse Cutaway, 2D SVG Floor Plan, and Physics Colliders all read from the same `ProjectSchema` via Zustand (`src/store/useProjectStore.ts`).

## Current Implementation Status (Phases 1–6)

- **Implemented**:
  - Architectural studio workspace (left browser with Spaces, Openings, Catalog, Finish, and Lights tabs; center 3D/2D viewport; right inspector; bottom mode/environment bar).
  - Detailed two-storey sample house (`Villa Meridian`) plus **Phase 4 Procedural House Generator** (`Generate House` wizard in header) supporting custom plot dimensions, orientation, units (`m`/`ft`), 1 or 2 storeys, ceiling heights, exterior cladding, balcony toggle, and custom room requirements.
  - **Phase 5 Interior Customization**: asset manifest (17 items), 3D floor-plane drag with grid snapping (`Off`/`0.1m`/`0.25m`), rotation, resize, duplicate/delete, placement boundary/intersection warnings, procedural PBR surface textures, material swatches, and per-room lighting intensity + color temperature.
  - **Phase 6 Persistence, Export & Cost Estimation**:
    - Express persistence API (`server/index.mjs` at `/api/projects`, storing revisions in `server/data/projects.json`, with automatic `localStorage` fallback when offline).
    - `Projects` modal for Save Revision, Save as Copy, Load, Rename, Duplicate, and Delete.
    - `Export` modal for Project JSON export/import, 1600×1100 2D Floor Plan PNG export, verified binary `.glb` 3D export (`GLTFExporter` + magic header check), and `?share=` URL generation.
    - `Cost` modal for indicative structural, finishing, electrical/plumbing, and interior allowance estimates.
  - **Room Navigation System** (`src/engine/navigation/roomNavigation.ts`, `Nav` tab & Walkthrough `Room Navigator`):
    - Dynamic Room Directory grouped by floor, displaying dimensions, area (`m²` and `sq ft`), and connected rooms.
    - Two-level pathfinding (architectural room/door/stair connectivity graph + 0.25m furniture-aware A* grid with smoothing) driving the Rapier capsule controller naturally without clipping through walls or furniture.
    - Closed-door detection with optional auto-open or blocking prompt, live floor-switching Minimap, 3D room/route highlights, and instant cancellation (`Cancel` button or `WASD` manual override).
  - First-person Rapier capsule simulation with solid wall/furniture/closed-door collision, smooth stair climbing, and Phase 3 `[E]` interaction prompts.
- **Planned in Phase 7**:
  - Performance profiling, bundle code-splitting/LOD/asset caching, adaptive quality settings, and responsive/end-to-end hardening.

## Known Limitations
- Furniture currently uses multi-part procedural Three.js compositions rather than external `.glb` models.
- All estimates and layouts are visualization/planning aids only and are not certified construction documents.
