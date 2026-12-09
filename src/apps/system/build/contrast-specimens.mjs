// Contrast rows retain the chosen colour, source position and role before the plate is drawn.
import { ROLES, PAIRS } from './content.mjs';
import { resolveRoleColour } from './palettes.mjs';
import { calculateContrastRatio, isContrastEnough } from '../../../../scripts/build/palette-contrast.mjs';

const TEXT_NEED = 4.5;
const STAMP_PAIR = 'stamp-ink';
const partOf = new Map(ROLES.map(role => [role.role, role.part]));
const hasMeasuredRole = (product, role) => { const part = partOf.get(role); return !part || product.measured.includes(part); };

export function preparePalette(product) {
  return ROLES.filter(role => role.inPalette && hasMeasuredRole(product, role.role))
    .map(role => ({ role: role.role, colour: resolveRoleColour(product.id, role.role) }));
}

export function prepareContrast(product) {
  const resolveColour = role => resolveRoleColour(product.id, role);
  const rows = PAIRS.filter(pair => [...pair.fg, pair.bg].every(role => hasMeasuredRole(product, role))).map(pair => {
    const backgroundColour = resolveColour(pair.bg);
    const best = pair.fg.map(foregroundRole => {
      const foregroundColour = resolveColour(foregroundRole);
      return { foregroundRole, foregroundColour, contrastRatio: calculateContrastRatio(foregroundColour, backgroundColour) };
    }).sort((first, second) => second.contrastRatio - first.contrastRatio)[0];
    const isStamp = best.foregroundRole === STAMP_PAIR;
    return { ...pair, sourceIndex: PAIRS.indexOf(pair), foregroundIndex: pair.fg.indexOf(best.foregroundRole),
      ...best, backgroundColour, passesContrast: isContrastEnough(best.contrastRatio, pair.needs),
      isStamp, shouldShowSample: pair.needs >= TEXT_NEED || isStamp };
  });
  return { rows, passedCount: rows.filter(row => row.passesContrast).length };
}
