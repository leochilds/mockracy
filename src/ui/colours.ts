import type { TraitName } from '../sim';

export type Lens = 'approval' | 'fear' | 'hunger' | TraitName;

/** One hue for each thing the tribe can be shaded by, so a glance says which one is showing. */
export const LENS_HUE: Record<Lens, string> = {
  approval: '#257de0',
  fear: '#6a4ce2',
  hunger: '#f47230',
  aggression: '#dc3c3d',
  cooperation: '#008a17',
  industry: '#d28e05',
  curiosity: '#00a888',
  conformity: '#8a5a2b',
  boldness: '#e24d8b',
};

function mix(hex: string, towards: number, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (towards - c) * amount));
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Five steps of one hue, light to dark: more of the thing is darker. */
export function ramp(lens: Lens): string[] {
  const hue = LENS_HUE[lens];
  return [mix(hue, 255, 0.78), mix(hue, 255, 0.45), hue, mix(hue, 0, 0.32), mix(hue, 0, 0.6)];
}
