import { SCHEMA_STUDIO_PROFILE } from './schemaProfile.ts';
import { SKETCH_STUDIO_PROFILE } from './sketchProfile.ts';
import { WORKSHOP_STUDIO_PROFILE } from './workshopProfile.ts';
import type { StudioModeKey, StudioProfile } from './types.ts';

export type { StudioModeKey, StudioProfile };
export { SCHEMA_STUDIO_PROFILE, SKETCH_STUDIO_PROFILE, WORKSHOP_STUDIO_PROFILE };

export const STUDIO_PROFILES: Readonly<Record<StudioModeKey, StudioProfile>> = Object.freeze({
  pro: SCHEMA_STUDIO_PROFILE,
  sketch: SKETCH_STUDIO_PROFILE,
  workshop: WORKSHOP_STUDIO_PROFILE,
});

export function getStudioProfile(mode: StudioModeKey | string | undefined): StudioProfile {
  if (mode === 'sketch') return SKETCH_STUDIO_PROFILE;
  if (mode === 'workshop') return WORKSHOP_STUDIO_PROFILE;
  return SCHEMA_STUDIO_PROFILE;
}
