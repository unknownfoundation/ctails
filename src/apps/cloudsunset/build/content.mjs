// The register and About credits as the site stores them, checked at the build's data boundary.
import { join } from 'node:path';
import { checkData, readJson, schemaFile } from './data-file.mjs';
import { DATA } from '../../../cloudsunset/build/paths.mjs';

const { checkedOn: CHECKED, checkedField: CHECKED_FIELD, anchors } = read('register/index.json');
const ANCHORS = Object.fromEntries(anchors.map(({ anchor, id }) => [anchor, id]));
const ENTRIES = read('register/entries.json');
const VERSIONS = read('register/versions.json');
const RENAMES = read('register/renames.json');
const SCHEDULES = read('register/schedules.json');
const SITE = read('about/site.json');

function read(file) {
  return checkData(file, readJson(join(DATA, file)), readJson(join(DATA, schemaFile(file))));
}

export { ANCHORS, CHECKED, CHECKED_FIELD, ENTRIES, RENAMES, SCHEDULES, SITE, VERSIONS };
