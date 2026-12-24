import type { MapPlan } from '../../../shared/maps';
import type { Ctx } from '../../core/context';
import { aside, hintTitle, key, onE } from '../../core/hint';
import { noOutline } from '../../core/outline';
import { store } from '../../state';
import { OfficePet } from './office-pet';

// The kinds of thing you can use that this defines (see InteractKinds in world/types.ts).
declare module '../../world/types' {
  interface InteractKinds {
    dog: true;
  }
}

/** The floor's pet (a dog, or the cat girl), on whichever map the building's on: it walks about, calls at workers waiting on someone, and E pets it. */
export function installDog(ctx: Ctx): OfficePet {
  // It goes quiet once someone has the terminal of the worker it's calling at open.
  const dog = new OfficePet(ctx.sound, (id) => (store.workers.get(id)?.viewers.length ?? 0) > 0, () => ctx.inOffice());
  ctx.scene.add(dog.root);
  noOutline(dog.root);
  // The dog walks about on its own, not on the building: it's there to aim at by itself.
  ctx.usables.add({ usable: () => dog.interactables, pickable: () => dog.root, everywhere: true });
  /** The map it was on when the office last said where it is. */
  let on: MapPlan | null = null;
  store.on('dog', () => {
    on = store.plan();
    dog.sync(store.dog, store.dogStart);
  });
  // On another map, where it was means nothing: it's gone until the office says where it is there (which
  // comes right after the map, see Dog.mapChanged in server/dog.ts).
  store.on('map', () => {
    if (on !== store.plan()) dog.sync(null, 0);
  });
  ctx.ticks.add('others', ({ dt }) => dog.update(dt));
  ctx.interactions.define('dog', {
    reach: 3.2,
    hint: () => {
      const doing = dog.doing(
        (id) => store.workers.get(id)?.name,
        (id) => (id === store.you ? 'you' : store.peers.get(id)?.name),
      );
      const { emoji, pet } = dog.voice;
      return { k: `${emoji}${dog.name}|${doing}`, parts: [hintTitle(`${emoji} ${dog.name}`), doing ? aside(doing) : '', key('E', pet)] };
    },
    use: onE(() => ctx.net.send({ t: 'dog.pet' })),
  });
  return dog;
}
