// The data beside the build supplies facts that stay readable in the pseudo-locale.
import { join } from 'node:path';
import { openSourceFiles } from '../../../scripts/repository/source-files.mjs';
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
  const sources = openSourceFiles(root);
  const listRecords = folder => sources.entries(folder).flatMap(entry => {
    const path = join(folder, entry.name);
    return entry.isDirectory() ? listRecords(path) : entry.name.endsWith('.json') && !entry.name.endsWith('.schema.json') ? [path] : [];
  });
  const app = join(root, 'src/apps', product);
  const folders = [join(app, 'data'), join(app, 'content')];
  const files = folders.flatMap(listRecords);
  if (!files.length) throw new Error(product + ': no product records for the interface-word state check');
  if (product === 'cloudforest') files.push(join(app, 'config', 'site.json'));
  if (product === 'system') files.push(join(root, 'src/family', 'storage-keys.json'), join(root, 'src/family', 'tokens', 'palettes.tokens.json'));
  const facts = new Set();
  for (const file of files) addStrings(JSON.parse(sources.read(file, 'utf8')), facts);
  if (product === 'cloudforest') {
    for (const { service } of JSON.parse(sources.read(join(app, 'data/deck/pages.json'), 'utf8'))) {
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
