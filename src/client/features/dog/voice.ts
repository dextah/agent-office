// How the floor's pet sounds and carries on, by what it is. What it does and when is the same for all of
// them (server/dog.ts, pet.ts); this is what differs on the page: what it calls out, the sounds it makes and
// what the hint bar says it's up to.
// (Telling the pets apart by a voice each is after JCPetrelli's cat, AgentSystemLabs/agent-office#374.)
import type { DogAct } from '../../../shared/dog';
import { CAT_GIRL, petWords } from '../../../shared/pets';

/** What a pet can be heard doing (OfficeSound has them all). */
export interface PetSounds {
  bark(x: number, z: number, times: number): void;
  /** A happy little yip, when someone pets the dog. */
  yip(x: number, z: number): void;
  /** The cat girl's meows. */
  nya(x: number, z: number, times: number): void;
  /** A chirp and a purr, when someone pets the cat girl. */
  purr(x: number, z: number): void;
}

export interface Voice {
  /** In front of its name on its tag and in the hint bar. */
  emoji: string;
  /** What E does to it. */
  pet: string;
  /** In the bubble when it calls, `times` over. */
  word: string;
  call(sounds: PetSounds, x: number, z: number, times: number): void;
  /** Someone just petted it: its sound, and what's in the bubble. */
  petted(sounds: PetSounds, x: number, z: number): void;
  happy: string;
  /** What it's up to, for the hint bar: "napping under Ada's desk". `w` is the worker's name. Only the office has desks to get under and a lounge. */
  doing(act: DogAct, moving: boolean, w: string, petBy?: string, inOffice?: boolean): string;
}

export const DOG_VOICE: Voice = {
  emoji: petWords('pup').emoji,
  pet: 'Pet',
  word: 'Woof!',
  call: (s, x, z, times) => s.bark(x, z, times),
  petted: (s, x, z) => s.yip(x, z),
  happy: '❤️',
  doing(act, moving, w, petBy, inOffice = true) {
    switch (act) {
      case 'bark':
        return moving ? `running to ${w}, who needs input` : `barking at ${w}: needs input`;
      case 'nap':
        return moving ? 'off for a nap' : inOffice ? `napping under ${w}'s desk` : `napping behind ${w}`;
      case 'wag':
        return petBy ? `wagging at ${petBy}` : 'wagging';
      case 'lie':
        return moving ? (inOffice ? 'trotting to the lounge' : 'off for a lie-down') : 'lounging';
      case 'sniff':
        return moving ? 'trotting about' : 'sniffing around';
      case 'sit':
        return 'sitting';
      default:
        return '';
    }
  },
};

export const CAT_GIRL_VOICE: Voice = {
  emoji: petWords(CAT_GIRL).emoji,
  pet: 'Headpat',
  word: 'Nya!',
  call: (s, x, z, times) => s.nya(x, z, times),
  petted: (s, x, z) => s.purr(x, z),
  happy: '💕 Purr…',
  doing(act, moving, w, petBy, inOffice = true) {
    switch (act) {
      case 'bark':
        return moving ? `running to ${w}, who needs input` : `calling “Nya!” at ${w}: needs input`;
      case 'nap':
        return moving ? 'off for a cat nap' : inOffice ? `curled up under ${w}'s desk` : `curled up behind ${w}`;
      case 'wag':
        return petBy ? `purring at ${petBy}` : 'purring';
      case 'lie':
        return moving ? (inOffice ? 'strolling to the lounge' : 'off for a lie-down') : 'lounging';
      case 'sniff':
        return moving ? 'strolling about' : 'looking around curiously';
      case 'sit':
        return 'sitting';
      default:
        return '';
    }
  },
};
