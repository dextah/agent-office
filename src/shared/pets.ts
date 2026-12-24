// What a floor's pet can be: a dog of any breed (see dog.ts), or the cat girl. She's a kind of her own, not
// a breed: she has no dog-<breed>.glb, is drawn by features/dog/catgirl/, and wears hair colors where a dog
// wears a coat. Her day is the dog's (server/dog.ts) and so are her messages, `breed` saying which it is.
import { DOG_BREEDS, DOG_BREED_NAMES, DOG_COATS, DOG_COAT_NAMES, type DogBreed } from './dog.js';

export const CAT_GIRL = 'catgirl';
export type PetKind = DogBreed | typeof CAT_GIRL;

/** Everything ⚙️ Settings offers. No floor is dealt the cat girl (see dogDefaults): someone picks her. */
export const PET_KINDS: readonly PetKind[] = [...DOG_BREEDS, CAT_GIRL];
export const PET_KIND_NAMES: Record<PetKind, string> = { ...DOG_BREED_NAMES, [CAT_GIRL]: '🐱 Cat girl' };

/** One of PET_KINDS, or undefined for anything else. */
export function knownPet(kind: unknown): PetKind | undefined {
  return PET_KINDS.find((k) => k === kind);
}

/** A kind as the office sent it, or the pup when there's none (an older office) or it's one this page doesn't know (a newer one). */
export function petKind(kind: unknown): PetKind {
  return knownPet(kind) ?? 'pup';
}

/** Her colors: [hair, ears and tail; their light tips; hoodie; eyes]. As many as DOG_COATS, so a coat's number is good for either. */
export const HAIR_COLORS: [string, string, string, string][] = [
  ['#ff9cc8', '#fff0f7', '#a5e0d8', '#3f9fd8'], // bubblegum pink
  ['#b79af0', '#f3ebff', '#ffe39a', '#d8568f'], // lavender
  ['#74c4f5', '#ecf9ff', '#ffbfd0', '#7a5bd0'], // sky blue
  ['#7fdcb6', '#effff8', '#fff1dc', '#e07a3a'], // mint
  ['#ff9270', '#fff0dc', '#b4cdf7', '#2f9d78'], // coral
  ['#46509a', '#c9d2ff', '#ffb8c6', '#e0a52c'], // midnight blue
  ['#f6f2ff', '#ffc9de', '#c8b4f5', '#d8486a'], // snow white
];
const HAIR_COLOR_NAMES = ['Bubblegum pink', 'Lavender', 'Sky blue', 'Mint', 'Coral', 'Midnight blue', 'Snow white'];

/** What the page and the office call a pet, by what kind it is. */
export interface PetWords {
  /** In front of its name. */
  emoji: string;
  noun: string;
  /** What it's called when someone turns the pet into one: "made Biscuit a Corgi". */
  a: string;
  /** What its colors are of, its colors ([main, light] for each swatch) and their names. */
  colorsOf: string;
  colors: readonly (readonly string[])[];
  colorNames: readonly string[];
  /** What it's given with color `n`: "gave Biscuit a cream coat". */
  given(n: number): string;
  /** What it does at the desk of a worker that needs input. */
  calls: string;
}

export function petWords(kind: PetKind): PetWords {
  if (kind === CAT_GIRL) {
    return {
      emoji: '🐱',
      noun: 'cat girl',
      a: 'a cat girl',
      colorsOf: 'Hair color',
      colors: HAIR_COLORS,
      colorNames: HAIR_COLOR_NAMES,
      given: (n) => `${(HAIR_COLOR_NAMES[n] ?? '').toLowerCase()} hair`,
      calls: 'waves, calling “Nya!”',
    };
  }
  return {
    emoji: '🐶',
    noun: 'dog',
    a: `a ${DOG_BREED_NAMES[kind].replace(/^\S+ /, '')}`,
    colorsOf: 'Coat',
    colors: DOG_COATS,
    colorNames: DOG_COAT_NAMES,
    given: (n) => `a ${(DOG_COAT_NAMES[n] ?? '').toLowerCase()} coat`,
    calls: 'barks',
  };
}
