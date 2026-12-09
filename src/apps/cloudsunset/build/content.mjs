// The register and About credits as the site stores them, checked at the build's data boundary.
import { join } from 'node:path';
import { checkDataAgainstSchema, readJsonFile, resolveSchemaFile } from './data-file.mjs';
import { DATA_FOLDER } from '../../../cloudsunset/build/paths.mjs';

const { checkedOn: CHECKED_DAY, checkedField: CHECKED_DAY_FIELD, anchors } = readCheckedRecord('register/index.json');
const ENTRY_IDS_BY_ANCHOR = Object.fromEntries(anchors.map(({ anchor, id }) => [anchor, id]));
const ENTRIES = readCheckedRecord('register/entries.json');
const VERSIONS = readCheckedRecord('register/versions.json');
const RENAMES = readCheckedRecord('register/renames.json');
const SCHEDULES = readCheckedRecord('register/schedules.json');
const ABOUT_RECORD = readCheckedRecord('about/site.json');

function readCheckedRecord(file) {
  return checkDataAgainstSchema(file, readJsonFile(join(DATA_FOLDER, file)), readJsonFile(join(DATA_FOLDER, resolveSchemaFile(file))));
}

export { ENTRY_IDS_BY_ANCHOR, CHECKED_DAY, CHECKED_DAY_FIELD, ENTRIES, RENAMES, SCHEDULES, ABOUT_RECORD, VERSIONS };
