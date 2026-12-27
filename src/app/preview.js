// Only in previews of branches, never on the real site: a first visit finds made-up kudos to look at, and the key
// that signed some of them is trusted.

import fixture from '../../tests/fixture.json';
import { restore } from '../collection.js';
import config from '../config.js';

export async function prefill() {
  config.keys.push(fixture.key);
  if (localStorage.getItem('kudos-collection')) return;
  await restore(JSON.stringify(fixture));
}
