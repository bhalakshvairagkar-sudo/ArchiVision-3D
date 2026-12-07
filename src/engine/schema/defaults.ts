/**
 * Default architectural and simulation constants.
 * All spatial values are strictly in metres (m).
 *
 * Coordinate convention:
 *   X = Width (East-West, metres)
 *   Y = Height (Vertical elevation above ground Y=0, metres)
 *   Z = Depth (North-South, metres)
 */
export const ARCHITECTURAL_DEFAULTS = {
  doorHeight: 2.1,
  doorWidth: 0.9,
  doubleDoorWidth: 1.5,
  windowHeight: 1.35,
  windowSillHeight: 0.9,
  ceilingHeight: 3.0,
  upperCeilingHeight: 2.9,
  exteriorWallThickness: 0.22,
  interiorWallThickness: 0.14,
  slabThickness: 0.2,
  plinthHeight: 0.3,
  parapetHeight: 1.05,
  roofParapetHeight: 0.45,
  stairWidth: 1.1,
  stairMaxRiser: 0.19,
  stairMinTread: 0.27,
  handrailHeight: 0.95,
} as const;

export const WALKTHROUGH_DEFAULTS = {
  eyeHeight: 1.65,
  capsuleRadius: 0.26,
  capsuleTotalHeight: 1.75,
  walkSpeed: 3.4,
  sprintSpeed: 5.8,
  jumpVelocity: 4.5,
  gravity: 16.0,
  mouseSensitivity: 0.0022,
  fov: 72,
  allowJump: true,
} as const;
