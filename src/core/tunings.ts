// Stroje. Tablice nut od struny 1 (najcieńszej, najwyższej) do najgrubszej.
import { midiFromName } from './notes';

export interface TuningPreset {
  id: string;
  name: string;
  strings: 6 | 7 | 8;
  notes: string[];
}

const SIX: Array<[string, string, string]> = [
  ['e-std', 'E standard', 'E4 B3 G3 D3 A2 E2'],
  ['eb-std', 'E♭ standard (pół tonu w dół)', 'D#4 A#3 F#3 C#3 G#2 D#2'],
  ['d-std', 'D standard', 'D4 A3 F3 C3 G2 D2'],
  ['cs-std', 'C# standard', 'C#4 G#3 E3 B2 F#2 C#2'],
  ['c-std', 'C standard', 'C4 G3 D#3 A#2 F2 C2'],
  ['b-std', 'B standard', 'B3 F#3 D3 A2 E2 B1'],
  ['drop-d', 'Drop D', 'E4 B3 G3 D3 A2 D2'],
  ['drop-cs', 'Drop C#', 'D#4 A#3 F#3 C#3 G#2 C#2'],
  ['drop-c', 'Drop C', 'D4 A3 F3 C3 G2 C2'],
  ['drop-b', 'Drop B', 'C#4 G#3 E3 B2 F#2 B1'],
  ['drop-a', 'Drop A', 'B3 F#3 D3 A2 E2 A1'],
  ['open-g', 'Open G', 'D4 B3 G3 D3 G2 D2'],
  ['open-d', 'Open D', 'D4 A3 F#3 D3 A2 D2'],
  ['dadgad', 'DADGAD', 'D4 A3 G3 D3 A2 D2'],
];

const SEVEN: Array<[string, string, string]> = [
  ['7-b-std', 'B standard (7 strun)', 'E4 B3 G3 D3 A2 E2 B1'],
  ['7-bb-std', 'B♭ standard (pół tonu w dół)', 'D#4 A#3 F#3 C#3 G#2 D#2 A#1'],
  ['7-a-std', 'A standard', 'D4 A3 F3 C3 G2 D2 A1'],
  ['7-gs-std', 'G# standard', 'C#4 G#3 E3 B2 F#2 C#2 G#1'],
  ['7-g-std', 'G standard', 'C4 G3 D#3 A#2 F2 C2 G1'],
  ['7-drop-a', 'Drop A', 'E4 B3 G3 D3 A2 E2 A1'],
  ['7-drop-gs', 'Drop G#', 'D#4 A#3 F#3 C#3 G#2 D#2 G#1'],
  ['7-drop-g', 'Drop G', 'D4 A3 F3 C3 G2 D2 G1'],
  ['7-drop-fs', 'Drop F#', 'C#4 G#3 E3 B2 F#2 C#2 F#1'],
];

const EIGHT: Array<[string, string, string]> = [
  ['8-fs-std', 'F# standard (8 strun)', 'E4 B3 G3 D3 A2 E2 B1 F#1'],
  ['8-f-std', 'F standard (pół tonu w dół)', 'D#4 A#3 F#3 C#3 G#2 D#2 A#1 F1'],
  ['8-e-std', 'E standard (cały ton w dół)', 'D4 A3 F3 C3 G2 D2 A1 E1'],
  ['8-drop-e', 'Drop E', 'E4 B3 G3 D3 A2 E2 B1 E1'],
  ['8-drop-ds', 'Drop D#', 'D#4 A#3 F#3 C#3 G#2 D#2 A#1 D#1'],
  ['8-drop-d', 'Drop D', 'D4 A3 F3 C3 G2 D2 A1 D1'],
];

const build = (list: Array<[string, string, string]>, strings: 6 | 7 | 8): TuningPreset[] =>
  list.map(([id, name, notes]) => ({ id, name, strings, notes: notes.split(' ') }));

export const TUNINGS: TuningPreset[] = [...build(SIX, 6), ...build(SEVEN, 7), ...build(EIGHT, 8)];

export function tuningsFor(strings: number): TuningPreset[] {
  return TUNINGS.filter((t) => t.strings === strings);
}
export function tuningMidi(t: TuningPreset): number[] {
  return t.notes.map((n) => {
    const m = midiFromName(n);
    if (m === null) throw new Error('Zła nuta w stroju ' + t.id + ': ' + n);
    return m;
  });
}
export function defaultTuning(strings: number): TuningPreset {
  return tuningsFor(strings)[0];
}
/** Znajdź preset o identycznych nutach (do pokazania nazwy własnego stroju). */
export function matchTuning(midi: number[]): TuningPreset | undefined {
  return TUNINGS.find((t) => t.strings === midi.length && tuningMidi(t).every((m, i) => m === midi[i]));
}

export interface ScalePreset {
  inches: number;
  label: string;
}
export const SCALES: ScalePreset[] = [
  { inches: 24.75, label: '24,75″' },
  { inches: 25, label: '25″' },
  { inches: 25.5, label: '25,5″' },
  { inches: 26.5, label: '26,5″ (rozszerzona)' },
  { inches: 27, label: '27″ (barytonowa)' },
  { inches: 28, label: '28″ (barytonowa)' },
  { inches: 29.75, label: '29,75″ (barytonowa)' },
  { inches: 30, label: '30″ (barytonowa)' },
];
