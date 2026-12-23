// ⚙️ Settings' Office pet, under Building: its name, which pet it is (a dog of some breed, or the cat girl)
// and its colors as buttons, for everyone on the floor (see server/dog.ts and shared/pets.ts).
import type { Net } from '../net';
import { store } from '../state';
import { DOG_NAME_MAX, cleanDogName } from '../../shared/dog';
import { CAT_GIRL, PET_KINDS, PET_KIND_NAMES, petKind, petWords } from '../../shared/pets';
import { h } from './dom';

/** The setting, made by `frame` from what goes in it, and how to paint it afresh when the dog changes. */
export function dogSetting(net: Net, frame: (body: Node[]) => HTMLElement): { section: HTMLElement; paint: () => void } {
  const dogInput = h('input', { type: 'text', maxlength: DOG_NAME_MAX, 'aria-label': 'The pet’s name', spellcheck: 'false', autocomplete: 'off' }) as HTMLInputElement;
  const dogSave = h('button.btn.primary', { type: 'button' }, 'Rename');
  const dogNote = h('p.setting-note');
  const breedRow = h('div.seg', { role: 'radiogroup', 'aria-label': 'Pet' });
  const coatRow = h('div.swatches', { role: 'radiogroup', 'aria-label': 'Coat' });
  const dogSection = frame([h('div.webhook', {}, dogInput, dogSave), breedRow, coatRow, dogNote]);
  const paintDog = () => {
    const dog = store.dog;
    dogSection.classList.toggle('hidden', !dog);
    if (!dog) return;
    dogInput.placeholder = dog.name;
    const kind = petKind(dog.breed);
    const { calls, colors, colorNames, colorsOf } = petWords(kind);
    const [them, whose] = kind === CAT_GIRL ? ['her', 'Her name and hair color'] : ['it', 'Its name, breed and coat'];
    dogNote.textContent = `${dog.name} lives on this floor. When a worker needs input, ${dog.name} runs to its desk and ${calls}. Walk up and press E to pet ${them}. ${whose} are for everyone on this floor.`;
    coatRow.setAttribute('aria-label', colorsOf);
    breedRow.replaceChildren(
      ...PET_KINDS.map((b) =>
        h(
          'button.btn',
          {
            type: 'button',
            role: 'radio',
            'aria-checked': String(b === kind),
            class: b === kind ? 'on' : '',
            onclick: () => b !== petKind(store.dog?.breed) && net.send({ t: 'dog.breed', breed: b }),
          },
          PET_KIND_NAMES[b],
        ),
      ),
    );
    coatRow.replaceChildren(
      ...colors.map(([body, light], i) =>
        h('button.swatch', {
          type: 'button',
          role: 'radio',
          title: colorNames[i],
          'aria-label': colorNames[i],
          'aria-checked': String(i === dog.coat),
          class: i === dog.coat ? 'sel' : '',
          style: `background:linear-gradient(135deg, ${body} 55%, ${light} 55%)`,
          onclick: () => i !== store.dog?.coat && net.send({ t: 'dog.coat', coat: i }),
        }),
      ),
    );
  };
  paintDog();
  const renameDog = () => {
    const name = cleanDogName(dogInput.value);
    if (!name) return dogInput.focus();
    net.send({ t: 'dog.name', name });
    dogInput.value = '';
  };
  dogSave.addEventListener('click', renameDog);
  dogInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') renameDog();
  });

  return { section: dogSection, paint: paintDog };
}
