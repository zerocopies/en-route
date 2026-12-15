import type { Vehicle } from './types';

export type ChecklistItem = { id: string; label: string };

export type ChecklistSection = { id: string; title: string; items: ChecklistItem[] };

export const CHECKLIST: ChecklistSection[] = [
  {
    id: 'brakes',
    title: 'Brakes',
    items: [
      { id: 'brakes-service', label: 'Service brakes — pedal, lines, chambers' },
      { id: 'brakes-parking', label: 'Parking (hand) brake' },
      { id: 'brakes-trailer', label: 'Trailer brake connections and air lines' },
    ],
  },
  {
    id: 'coupling',
    title: 'Coupling devices',
    items: [
      { id: 'coupling-fifth', label: 'Fifth wheel / pintle — secure, locked, grease' },
      { id: 'coupling-chains', label: 'Safety chains and breakaway cable' },
    ],
  },
  {
    id: 'lights',
    title: 'Lighting & reflectors',
    items: [
      { id: 'lights-head', label: 'Headlamps — high and low beam' },
      { id: 'lights-tail', label: 'Tail lamps and brake lamps' },
      { id: 'lights-signals', label: 'Turn signals and hazard lamps' },
      { id: 'lights-marker', label: 'Marker lamps and reflectors' },
    ],
  },
  {
    id: 'steering',
    title: 'Steering & suspension',
    items: [
      { id: 'steering-mechanism', label: 'Steering — play, linkage, power assist' },
      { id: 'suspension', label: 'Suspension — springs, hangers, u-bolts' },
    ],
  },
  {
    id: 'tires',
    title: 'Tires, wheels & frame',
    items: [
      { id: 'tires', label: 'Tires — tread, pressure, cuts, recaps' },
      { id: 'wheels', label: 'Wheels and rims — lugs, cracks, leaks' },
      { id: 'frame', label: 'Frame — cracks, loose or missing parts' },
    ],
  },
  {
    id: 'visibility',
    title: 'Visibility & horn',
    items: [
      { id: 'wipers', label: 'Windshield and wipers' },
      { id: 'mirrors', label: 'Rear-view mirrors and windows' },
      { id: 'horn', label: 'Horn — electric and air' },
    ],
  },
  {
    id: 'exhaust-fuel',
    title: 'Fuel & exhaust',
    items: [
      { id: 'fuel-system', label: 'Fuel system — tanks, lines, caps, leaks' },
      { id: 'exhaust', label: 'Exhaust system — secure, no leaks' },
    ],
  },
  {
    id: 'emergency',
    title: 'Emergency equipment',
    items: [
      { id: 'extinguisher', label: 'Fire extinguisher — charged, mounted, tagged' },
      { id: 'warning-devices', label: 'Warning triangles / fuses' },
    ],
  },
  {
    id: 'trailer',
    title: 'Trailer body',
    items: [
      { id: 'landing-gear', label: 'Landing gear — crank, feet, locks' },
      { id: 'doors', label: 'Doors, hinges, and latches' },
      { id: 'kingpin', label: 'Kingpin and upper coupler plate' },
    ],
  },
];

export const ALL_ITEMS: ChecklistItem[] = CHECKLIST.flatMap((s) => s.items);

export function itemLabel(itemId: string): string {
  return ALL_ITEMS.find((i) => i.id === itemId)?.label ?? itemId;
}

export function sectionOf(itemId: string): ChecklistSection | undefined {
  return CHECKLIST.find((s) => s.items.some((i) => i.id === itemId));
}

export const SEED_VEHICLES: Vehicle[] = [
  { id: 'v-peterbilt-1042', unit: 'T-1042', kind: 'tractor', make: 'Peterbilt 579' },
  { id: 'v-freightliner-1188', unit: 'T-1188', kind: 'tractor', make: 'Freightliner Cascadia' },
  { id: 'v-kenworth-1250', unit: 'T-1250', kind: 'tractor', make: 'Kenworth T680' },
  { id: 'v-wabash-2087', unit: 'R-2087', kind: 'trailer', make: 'Wabash 53\u2032 dry van' },
  { id: 'v-great-dane-2154', unit: 'R-2154', kind: 'trailer', make: 'Great Dane 53\u2032 reefer' },
];
