import type { ChecklistItem } from '@/parts/checklist-review/checklist-review';

/* Everything the flow shows, in one place. The product, the city, the studio and the building are made up. */

export const PRODUCT = 'Parcela';

export const PROJECT = {
  address: '418 Alder Street',
  city: 'Corvale',
  id: 'PRJ26-0418',
  round: 'Round 2',
};

export type SheetId = 'a1' | 'a2' | 'a3';

export interface Sheet {
  id: SheetId;
  number: string;
  name: string;
}

export const SHEETS: Sheet[] = [
  { id: 'a1', number: 'A1.0', name: 'Site plan' },
  { id: 'a2', number: 'A2.1', name: 'Ground floor' },
  { id: 'a3', number: 'A3.1', name: 'Front elevation' },
];

/** A place on a sheet, in the sheet's own units: 1200 by 800. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** What the agent measured, drawn over the sheet while its rule is open: a dimension line and what it says. */
export interface Measure {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
  /** Drawn dashed: the agent looked for a size here and found none. */
  missing?: boolean;
}

export interface PlanRule extends ChecklistItem {
  sheet?: SheetId;
  /** The place on the sheet the verdict rests on. */
  box?: Box;
  measure?: Measure;
}

export const RULES: PlanRule[] = [
  {
    id: 'lines',
    name: 'Property lines',
    verdict: 'pass',
    reason: 'All four lines are drawn and dimensioned.',
    source: 'A1.0',
    sheet: 'a1',
    box: { x: 398, y: 120, w: 244, h: 560 },
  },
  {
    id: 'front',
    name: 'Front setback',
    verdict: 'pass',
    reason: '10′-0″ to the front line. RM-2 asks for 10′ or more.',
    source: 'A1.0',
    sheet: 'a1',
    box: { x: 424, y: 606, w: 192, h: 70 },
  },
  {
    id: 'rear',
    name: 'Rear yard',
    verdict: 'fail',
    reason: '12′-0″ to the rear line. RM-2 asks for 15′-0″.',
    source: 'A1.0',
    note: 'The rear yard measures 12′-0″ on A1.0 and RM-2 asks for 15′-0″. Please pull the rear wall back 3′, or apply for a variance.',
    sheet: 'a1',
    box: { x: 424, y: 128, w: 192, h: 76 },
    measure: { x1: 520, y1: 140, x2: 520, y2: 193, label: '12′-0″, needs 15′-0″' },
  },
  {
    id: 'sides',
    name: 'Side setbacks',
    verdict: 'pass',
    reason: '5′-0″ on both sides, as RM-2 asks.',
    source: 'A1.0',
    sheet: 'a1',
    box: { x: 400, y: 440, w: 240, h: 80 },
  },
  {
    id: 'coverage',
    name: 'Lot coverage',
    verdict: 'pass',
    reason: 'The building covers 65% of the lot. The limit is 70%.',
    source: 'A1.0',
    sheet: 'a1',
    box: { x: 422, y: 184, w: 196, h: 450 },
  },
  {
    id: 'trees',
    name: 'Street trees',
    verdict: 'pass',
    reason: 'Three trees are shown on the sidewalk.',
    source: 'A1.0',
    sheet: 'a1',
    box: { x: 428, y: 664, w: 184, h: 46 },
  },
  {
    id: 'stairs',
    name: 'Exit stairs',
    verdict: 'pass',
    reason: 'Two stairs, 38′ apart. The code asks for 33′ or more.',
    source: 'A2.1',
    sheet: 'a2',
    box: { x: 318, y: 196, w: 326, h: 132 },
  },
  {
    id: 'entry',
    name: 'Step-free entry',
    verdict: 'pass',
    reason: 'Level entry from Alder Street, 3′-6″ wide.',
    source: 'A2.1',
    sheet: 'a2',
    box: { x: 52, y: 246, w: 132, h: 76 },
  },
  {
    id: 'height',
    name: 'Building height',
    verdict: 'ask',
    reason: 'The roof is at 44′-6″, under the 45′ limit, but the parapet has no height.',
    source: 'A3.1',
    note: 'Please dimension the parapet on A3.1. With it, the building may pass the 45′-0″ limit.',
    sheet: 'a3',
    box: { x: 316, y: 262, w: 500, h: 58 },
    measure: { x1: 646, y1: 306, x2: 646, y2: 280, label: 'Parapet has no height', missing: true },
  },
  {
    id: 'sprinklers',
    name: 'Sprinkler plan',
    verdict: 'na',
    reason: 'Sprinklers come in a separate fire set, so this set needs none.',
  },
];

/** The note the reviewer writes on the rule they change: the agent read three trees, one is marked to go. */
export const TREES_NOTE = 'The east tree is marked for removal. Keep it, or show a new one in its place.';

export const PROJECT_FACTS: { label: string; value: string }[] = [
  { label: 'Address', value: '418 Alder Street, Corvale' },
  { label: 'Parcel', value: '0613-027' },
  { label: 'Zoning', value: 'RM-2, mixed residential' },
  { label: 'Use', value: '12 homes over a shop' },
  { label: 'Lot', value: '50′ × 120′, 6,000 sq ft' },
  { label: 'Height limit', value: '45′-0″' },
  { label: 'Applicant', value: 'Ines Varga, Varga Studio' },
  { label: 'Submitted', value: '28 Nov, round 2' },
];
