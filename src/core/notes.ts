// Nuty, oktawy i częstotliwości. Notacja naukowa: A4 = 440 Hz, E2 = najniższa struna gitary.

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const FLAT_TO_SHARP: Record<string, string> = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#', Cb: 'B', Fb: 'E', 'E#': 'F', 'B#': 'C' };

/** Numer MIDI z nazwy nuty z oktawą, np. "E2", "F#1", "Eb3". Zwraca null dla niepoprawnego zapisu. */
export function midiFromName(input: string): number | null {
  const m = /^\s*([A-Ga-g])([#♯b♭]?)\s*(-?\d)\s*$/.exec(input);
  if (!m) return null;
  let name = m[1].toUpperCase() + (m[2] === '♯' ? '#' : m[2] === '♭' ? 'b' : m[2]);
  let octave = Number(m[3]);
  if (name in FLAT_TO_SHARP) {
    const mapped = FLAT_TO_SHARP[name];
    if (name === 'Cb') octave -= 1;
    if (name === 'B#') octave += 1;
    name = mapped;
  }
  const idx = NOTE_NAMES.indexOf(name as (typeof NOTE_NAMES)[number]);
  if (idx < 0) return null;
  return 12 * (octave + 1) + idx;
}

export function noteName(midi: number): string {
  return NOTE_NAMES[((midi % 12) + 12) % 12];
}
export function noteOctave(midi: number): number {
  return Math.floor(midi / 12) - 1;
}
export function nameFromMidi(midi: number): string {
  return noteName(midi) + noteOctave(midi);
}

/** f = A4 × 2^((midi − 69) / 12) */
export function frequency(midi: number, a4 = 440): number {
  return a4 * 2 ** ((midi - 69) / 12);
}
