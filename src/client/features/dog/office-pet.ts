import * as THREE from 'three';
import type { DogState } from '../../../shared/dog';
import { CAT_GIRL, petKind } from '../../../shared/pets';
import type { Theme } from '../../../shared/protocol';
import type { Interactable } from '../../world/types';
import { CatGirl } from './catgirl';
import type { FloorPet } from './pet';
import type { PetSounds, Voice } from './voice';
import { Dog } from './world';

/**
 * The pet of the floor you're on: whichever one draws the kind it is (see shared/pets.ts), the dog or the cat
 * girl, who is only made once a floor has her. Each stays as it is while the other is on.
 */
export class OfficePet {
  readonly root = new THREE.Group();
  readonly dog: Dog;
  private girl: CatGirl | null = null;
  private on: FloorPet;
  private costume: Theme | null = null;

  constructor(
    private sounds: PetSounds,
    private hushed: (workerId: string) => boolean,
    /** Whether it's in the office, with its desks to get under and its lounge, or on another map. */
    private inOffice: () => boolean = () => true,
  ) {
    this.on = this.dog = new Dog(sounds, hushed);
    this.root.add(this.on.root);
    this.root.visible = false;
  }

  /** Settles the first time there's a pet to see (see Dog's; the cat girl has no model to load). */
  get firstReady(): Promise<void> {
    return this.dog.firstReady;
  }

  get interactables(): Interactable[] {
    return this.on.interactables;
  }

  get name(): string {
    return this.on.name;
  }

  get voice(): Voice {
    return this.on.voice;
  }

  sync(state: DogState | null, start: number) {
    const next = state && petKind(state.breed) === CAT_GIRL ? this.catGirl() : this.dog;
    if (next !== this.on) {
      this.on.sync(null, start);
      // Only the one that's on is there to aim at.
      this.root.remove(this.on.root);
      this.root.add(next.root);
      this.on = next;
    }
    this.on.sync(state, start);
    this.root.visible = !!state;
  }

  setCostume(theme: Theme | null) {
    this.costume = theme;
    this.dog.setCostume(theme);
    this.girl?.setCostume(theme);
  }

  doing(workerName: (id: string) => string | undefined, personName: (id: string) => string | undefined): string {
    return this.on.doing(workerName, personName, this.inOffice());
  }

  update(dt: number) {
    this.on.update(dt);
  }

  private catGirl(): CatGirl {
    if (!this.girl) {
      this.girl = new CatGirl(this.sounds, this.hushed, this.inOffice);
      this.girl.setCostume(this.costume);
    }
    return this.girl;
  }
}
