// Judge source extensions against actual joined-part membership and module declarations.
import { lexemes } from '../interface-words/lexemes.mjs';

const PART_PATH = /^(?:src|scripts)\/[^\\]+\.m?js$/;

// Static module declarations identify dual-use modules, unlike a dynamic import or words in a string.
function hasModuleDeclaration(source) {
  const tokens = lexemes(source);
  return tokens.some((token, index) => token.kind === 'code' &&
    !['.', '?.'].includes(tokens[index - 1]?.value) &&
    (token.value === 'export' || (token.value === 'import' && tokens[index + 1]?.value !== '(')));
}

function collectParts(paths, subject, members, findings, allowsEmpty = false) {
  if (!Array.isArray(paths) || (!allowsEmpty && !paths.length)) {
    findings.push(`${subject}: expected ${allowsEmpty ? 'an array' : 'a nonempty array'} of script paths`);
    return false;
  }
  const valid = paths.filter(path => typeof path === 'string' && PART_PATH.test(path));
  for (const path of valid) if (path.startsWith('src/')) members.add(path);
  if (valid.length === paths.length) return true;
  findings.push(`${subject}: invalid script paths`);
  return false;
}

function collectDeferred({path,scripts,modules,deferredModules}, deferred, findings) {
  const paths = modules ? deferredModules : scripts?.deferredLayoutParts;
  const field = modules ? 'scripts.deferred.entry' : 'scripts.deferredLayoutParts';
  return collectParts(paths, `${path}: ${field}`, deferred, findings, !modules);
}

export function scriptMembership(manifests, soundParts, standaloneModules = []) {
  const joined = new Set(soundParts);
  const deferred = new Set();
  const bundled = new Set(standaloneModules);
  const findings = [];
  let joinedKnown = true;
  let deferredKnown = true;
  for (const { product, path, scripts, modules, deferredModules, error } of manifests) {
    if (error) findings.push(`${path}: cannot read manifest: ${error}`);
    if (modules) {
      if (!collectParts(modules, `${path}: scripts.entry`, bundled, findings)) joinedKnown = false;
    } else if (!collectParts(scripts?.parts, `${path}: scripts.parts`, joined, findings)) joinedKnown = false;
    if (product === 'cloudforest' && !collectDeferred({path,scripts,modules,deferredModules},deferred,findings)) deferredKnown = false;
  }
  return { joined, deferred, bundled, joinedKnown, deferredKnown, findings };
}

function scriptKind(path, source, joined, { deferred, bundled, joinedKnown, deferredKnown }) {
  if (deferred.has(path) || bundled?.has(path) || hasModuleDeclaration(source)) return 'module';
  if (!deferredKnown) return null;
  if (joined.has(path)) return 'joined classic part';
  return joinedKnown ? 'module' : null;
}

export function scriptKindFindings(files, joined, membership = {
  deferred: new Set(), joinedKnown: true, deferredKnown: true, findings: [],
}) {
  const findings = [...membership.findings];
  for (const part of joined) {
    if (!files.has(part)) findings.push(`${part}: joined source is missing; restore it or update the build inputs`);
  }
  for (const part of membership.deferred) {
    if (!files.has(part)) findings.push(`${part}: deferred module is missing; restore it or update the build inputs`);
  }
  for (const part of membership.bundled ?? []) {
    if (!files.has(part)) findings.push(`${part}: bundled module is missing; restore it or update the build inputs`);
  }
  for (const [path, source] of files) {
    const kind = scriptKind(path, source, joined, membership);
    if (!kind) findings.push(`${path}: extension unassessed because script membership is incomplete`);
    else {
      const extension = kind === 'module' ? '.mjs' : '.js';
      if (!path.endsWith(extension)) findings.push(`${path}: ${kind}; use ${extension}`);
    }
  }
  return findings.sort();
}
