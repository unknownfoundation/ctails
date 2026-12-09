// What sets the page: config/site.json, read here alone (docs/cloudsunset/config.md names each key).
import { openSourceFiles } from '../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { SOURCE_ROOT, CONFIG_DIR } from './paths.mjs';

const read = name => JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(CONFIG_DIR, name + '.json'), 'utf8'));
const CONFIG = read('site');
const ENTRY_ICONS = settingsByKey('entry-icons', 'id', 'icon');
const ENTRY_ICON_FILES = settingsByKey('entry-icon-files', 'id', 'file');
const RENAME_ANCHORS = settingsByKey('rename-anchors', 'anchor', 'id');

function settingsByKey(file, key, value) {
  const rows = read(file);
  const settings = Object.fromEntries(rows.map(row => [row[key], row[value]]));
  if (Object.keys(settings).length !== rows.length || rows.some(row => !row[key] || !row[value])) {
    throw new Error('Invalid or duplicate entry in config/' + file + '.json');
  }
  return settings;
}

export { CONFIG, ENTRY_ICONS, ENTRY_ICON_FILES, RENAME_ANCHORS };
