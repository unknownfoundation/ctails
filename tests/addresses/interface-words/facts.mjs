// The data beside the build supplies facts that stay readable in the pseudo-locale.
import { join } from 'node:path';
import { read, walk } from '../../../scripts/check/lib.mjs';
import { indexFacts } from './words.mjs';

function addStrings(value, facts) {
  if (typeof value === 'string') {
    const word = value.trim();
    if (word) facts.add(word);
  } else if (value && typeof value === 'object') {
    for (const child of Object.values(value)) addStrings(child, facts);
  }
}

export function pageFacts(root, product) {
  const app = join(root, 'src/apps', product);
  const folders = [join(app, 'data'), join(app, 'content')];
  const files = folders.flatMap(folder => walk(folder, name => name.endsWith('.json') && !name.endsWith('.schema.json')));
  if (!files.length) throw new Error(product + ': no product records for the interface-word state check');
  if (product === 'cloudforest') files.push(join(app, 'config', 'site.json'));
  if (product === 'system') files.push(join(root, 'src/family', 'storage-keys.json'), join(root, 'src/family', 'tokens', 'palettes.tokens.json'));
  const facts = new Set();
  for (const file of files) addStrings(JSON.parse(read(file)), facts);
  if (product === 'cloudforest') {
    for (const { service } of JSON.parse(read(join(app, 'data/deck/pages.json')))) {
      // The collected sets and the card captions show the name without the maker's prefix.
      facts.add((service.short_name ?? service.name).replace(/^(?:Amazon|AWS) /, ''));
    }
  }
  return facts;
}

export function factsForAddress(facts, url) {
  const query = new URL(url).searchParams.get('q');
  return indexFacts(query ? [...facts, query] : facts);
}
