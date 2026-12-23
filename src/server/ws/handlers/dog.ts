// The pet on every floor: a dog, or the cat girl.
import type { DogClientMsg } from '../../../shared/protocol.js';
import { str } from '../../office/input.js';
import { here } from './common.js';
import { petWords } from '../../../shared/pets.js';
import type { HandlerMap, ViewPieces } from './types.js';

export const dogView: ViewPieces['dog'] = (_ctx, floor) => floor?.dog.view() ?? null;

export const dogHandlers = {
  'dog.pet'(ctx, c) {
    ctx.floorOf(c)?.dog.pet(c.peer);
  },
  'dog.name'(ctx, c, msg) {
    const who = c.peer.name;
    const floor = here(ctx, c);
    if (!floor) return;
    const name = floor.dog.rename(str(msg.name, 200));
    const { emoji, noun } = petWords(floor.dog.kind);
    ctx.toastFloor(floor, `${emoji} ${who} named the ${noun} ${name}`);
  },
  'dog.breed'(ctx, c, msg) {
    const floor = here(ctx, c);
    if (!floor) return;
    const breed = floor.dog.setBreed(msg.breed);
    if (!breed) return;
    const { emoji, a } = petWords(breed);
    ctx.toastFloor(floor, `${emoji} ${c.peer.name} made ${floor.dog.dogName} ${a}`);
  },
  'dog.coat'(ctx, c, msg) {
    const floor = here(ctx, c);
    if (!floor) return;
    if (!floor.dog.setCoat(msg.coat)) return;
    const { emoji, given } = petWords(floor.dog.kind);
    ctx.toastFloor(floor, `${emoji} ${c.peer.name} gave ${floor.dog.dogName} ${given(msg.coat)}`);
  },
} satisfies HandlerMap<DogClientMsg>;
