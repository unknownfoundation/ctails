// Validate a selected file against the local copy of the package before a build can use it.
import { statSync } from 'node:fs';
import { join } from 'node:path';

export const SERVICE_ICON_FILE = /^Arch_[A-Za-z0-9._&-]+_64\.svg$/;
const ICON_FOLDER = 'src/family/assets/icons/aws';

export function requireServiceIconAsset(root, file, id) {
  if (!SERVICE_ICON_FILE.test(file)) throw new Error(id + ': invalid service icon filename ' + file);
  const path = join(root, ICON_FOLDER, file);
  if (!statSync(path, { throwIfNoEntry: false })?.isFile()) throw new Error(id + ': missing service icon ' + file);
  return path;
}
