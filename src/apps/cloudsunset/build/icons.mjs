// Missing icon assets fail the build so every entry draws the artwork its record names.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { SERVICE_ICON_FILE } from '../../../../scripts/build/service-icon.mjs';
import { ENTRY_ICON_FILES } from './config.mjs';
import { FAMILY_SRC } from './paths.mjs';
import { warn } from './problems.mjs';
import { ICON_PACKAGE } from '../consts/entries.mjs';

const PACKAGE_FOLDER = join(FAMILY_SRC, 'assets', 'icons', 'aws');
const FILE_ENDING = '.svg';
// "Amazon" and "AWS" are not a name's first letter, as in Cloud Soup
const NAME_LEAD = /^(?:Amazon|AWS)\s+/;
const LETTER = /[A-Za-z0-9]/;
function letterOf(name) {
  const m = LETTER.exec(name.replace(NAME_LEAD, ''));
  return m ? m[0].toUpperCase() : '';
}

function familyIcons() {
  return new Set(readdirSync(join(FAMILY_SRC, 'assets', 'icons')).filter(file => file.endsWith(FILE_ENDING)));
}

function iconFor(item, files) {
  const { icon } = item;
  if (icon === null) return null;
  const file = icon.kind === ICON_PACKAGE ? icon.file : ENTRY_ICON_FILES[icon.value] ?? icon.value;
  if (SERVICE_ICON_FILE.test(file)) {
    if (!existsSync(join(PACKAGE_FOLDER, file))) warn(`AWS icon package: ${item.id} takes ${file}, which src/family/assets/icons/aws/ lacks`);
    return 'aws/' + file;
  }
  if (!files.has(file)) warn(`${item.id}: missing family icon ${file}`);
  return file;
}

export { familyIcons, iconFor, letterOf };
