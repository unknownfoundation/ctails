// Compare the cascade in two built trees under the build mode recorded in the receipt.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { foldersOverlap } from '../build/places.mjs';
import { REVIEW_CASES_FILE } from '../build/review-addresses.mjs';
import { readBuildLayout, readDistributions } from './build-distributions.mjs';
import { describeCondition } from './css-conditions.mjs';
import { compareScriptChanges } from './css-script-changes.mjs';
import { cssPopulation, inspectCssSource, ScriptGeneratedStylesheetError } from './css-sources.mjs';

const INVALID_INPUT_EXIT = 3;
const EXCERPT_BEFORE = 42;
const EXCERPT_AFTER = 88;
const exits = { equal: 0, different: 1, incomplete: 2, 'invalid-input': INVALID_INPUT_EXIT };
const sourceTypes = new Set(['.css', '.js', '.mjs', '.cjs', '.html', '.htm', '.svg']);
// Active documents can inspect stylesheet bytes or CSSOM order. Only the inspected delivery contexts admit equivalent CSS.
const inspectedContexts = new Set([
  '7712a5392644c78fd29a1fd5e29065c3ac5aab39094378393745e54ec3982051',
  'cb42377a67a3babf2b4c4205c9be7a0588be71509e0f8e8af683fa30c981a2c1',
]);
const scriptWriteCounts = ['scriptCssTextWrites', 'scriptPropertyWrites', 'scriptStyleAttributes', 'scriptStyleElements'];
const normalizations = [
  'Equivalent CSS is admitted in passive markup or an inspected delivery context. Other active contexts require identical bytes.',
  'The assembled ownership manifest is derived from all other members. Its entries must match their actual hashes.',
  'External CSS rule lists discard CSS whitespace and comments between complete rules.',
  'Within a rule list, adjacent plain lowercase type selectors with declaration bodies may commute. The sort is stable for the same type.',
  'Declarations, selector text, at-rule headers, unknown blocks and statement order retain their text. Encoding-sensitive or escaped sheets retain their bytes.',
  'HTML admits a permutation of unique attributes on an element. Other markup bytes outside executable sections retain their spelling. SVG files keep their bytes.',
  'Documented binding renames and attribute-order-only edits in script literals preserve a line. Each file reports its accepted rename pairs.',
  'Changed script lines are inspected for style tokens, computed writes and new quoted literals. Script style-write counts must agree in each distribution.',
];

function readSide(tree, mode, side, result, cache) {
  const identity = realpathSync(tree);
  const { layout, roots } = readBuildLayout(identity, mode, 'npm run build');
  const missing = [];
  const distributions = readDistributions(identity, roots, new Set(), missing);
  result.missing.push(...missing.map(entry => ({ side, ...entry })));
  const summary = { identity, layout, roots, mode, population: Object.create(null), census: Object.create(null) };
  result[side] = summary;
  const files = new Map();
  let needsContextReview = false;
  const context = [];
  const programs = new Set();
  for (const { id, root } of roots) {
    const members = distributions.get(id);
    if (!members) continue;
    if (layout === 'legacy' && ['site','cloudforest'].includes(id)) {
      if (!members.has('cloudforest/index.html')) {
        result.missing.push({ side, distribution: id, path: 'cloudforest/index.html', reason: 'missing mode witness' });
        continue;
      }
      if (members.has('cloudforest/' + REVIEW_CASES_FILE) !== (mode === 'review')) {
        throw Error('review page disagrees with requested build mode in ' + id);
      }
    }
    const population = cssPopulation();
    const conditions = new Set();
    for (const [path, digest] of members) {
      const extension = extname(path).toLowerCase();
      const address = join(identity, root, path);
      if (id === 'site' && path === '.ctales-build.json') {
        const manifest = JSON.parse(readFileSync(address, 'utf8'));
        const inventory = Object.fromEntries([...members].filter(([member]) => member !== path));
        if (!isDeepStrictEqual(manifest, inventory)) result.missing.push({ side, distribution: id, path, reason: 'ownership manifest disagrees with delivered bytes' });
        files.set(JSON.stringify([id,path]), { distribution: id, path, digest: 'derived ownership inventory' });
        continue;
      }
      if (extension !== '.css') context.push(JSON.stringify([id,path,digest]));
      if (!sourceTypes.has(extension)) {
        needsContextReview = true;
        files.set(JSON.stringify([id,path]), { distribution: id, path, digest, address });
        continue;
      }
      const key = extension + digest;
      let content;
      try {
        if (!cache.has(key)) {
          const bytes = readFileSync(address);
          if (createHash('sha256').update(bytes).digest('hex') !== digest) throw Error('source changed during comparison');
          content = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
          cache.set(key, { ...inspectCssSource(extension, content), content });
        }
        const source = cache.get(key);
        for (const reference of source.stylesheetAddresses) {
          const baseUrl = new URL(path.split('/').map(encodeURIComponent).join('/'), 'https://distribution.invalid/');
          const target = new URL(reference,baseUrl);
          const member = decodeURIComponent(target.pathname.slice(1));
          if (target.origin !== baseUrl.origin || !member.toLowerCase().endsWith('.css') || !members.has(member)) {
            throw Error('unread stylesheet reference: '+reference);
          }
        }
        for (const field of Object.keys(population)) population[field] += source.population[field];
        for (const query of source.conditions) conditions.add(query);
        if (source.needsContextReview) needsContextReview = true;
        for (const program of source.programs) programs.add(program);
        files.set(JSON.stringify([id,path]), { distribution: id, path, digest, address, source });
      } catch (error) {
        result.missing.push({ side, distribution: id, path, reason: error.message });
        if (error instanceof ScriptGeneratedStylesheetError) {
          files.set(JSON.stringify([id,path]), { distribution: id, path, digest, address, source: { content, programs: [] } });
        }
      }
    }
    if (!population.htmlDocuments || !(population.stylesheets || population.styleElements || population.styleAttributes)) {
      result.missing.push({ side, distribution: id, reason: 'missing HTML or CSS population' });
    }
    summary.population[id] = population;
    summary.census[id] = [...conditions].sort().flatMap(describeCondition);
  }
  summary.contextDigest = createHash('sha256').update(context.sort().join('\n')).digest('hex');
  summary.programDigest = createHash('sha256').update([...programs].sort().join('\n')).digest('hex');
  summary.compareRuleLists = !needsContextReview || inspectedContexts.has(summary.contextDigest);
  return { files, programs, compareRuleLists: summary.compareRuleLists };
}

function excerpt(before, after) {
  let index = 0;
  while (index < before.length && index < after.length && before[index] === after[index]) index++;
  const start = Math.max(0,index - EXCERPT_BEFORE);
  return { offset: index, before: before.slice(start,index + EXCERPT_AFTER), after: after.slice(start,index + EXCERPT_AFTER) };
}

function ruleDifference(left, right, conditions = []) {
  for (let index = 0; index < Math.max(left.length, right.length); index++) {
    const before = left[index], after = right[index];
    if (isDeepStrictEqual(before, after)) continue;
    if (before && after && before.header === after.header && Array.isArray(before.body) && Array.isArray(after.body)) {
      return ruleDifference(before.body, after.body, [...conditions, before.header.trim()]);
    }
    return { conditions, rule: index + 1, ...excerpt(JSON.stringify(before ?? null), JSON.stringify(after ?? null)) };
  }
}

function compareSources(base, candidate, result) {
  for (const key of new Set([...base.files.keys(), ...candidate.files.keys()])) {
    const before = base.files.get(key), after = candidate.files.get(key);
    const { distribution, path } = before ?? after;
    if (!before || !after) {
      result[before ? 'removed' : 'added'].push({ distribution, path });
      const side = before ? 'base' : 'candidate';
      const opposite = before ? candidate : base;
      for (const digest of (before ?? after).source?.programs ?? []) {
        if (!opposite.programs.has(digest)) {
          result.missing.push({ side, distribution, path, reason: 'script population needs inspection for generated CSS', digest });
        }
      }
    } else if (before.digest !== after.digest) {
      let difference;
      if (before.source?.records && after.source?.records) {
        difference = ruleDifference(before.source.records, after.source.records);
        if (!difference && (!base.compareRuleLists || !candidate.compareRuleLists)) {
          difference = { reason: 'stylesheet bytes changed in an unverified active delivery context' };
        }
      } else if (before.source && after.source) {
        const left = before.source.content, right = after.source.content;
        const script = compareScriptChanges(extname(path).toLowerCase(), left, right);
        if (!script || script.markupChanged) difference = excerpt(left, right);
        if (script?.removedLines.length || script?.addedLines.length) {
          difference = { ...difference, removedLines: script.removedLines, addedLines: script.addedLines };
        }
        const names = script?.renames ? { renames: script.renames } : {};
        if (script?.attributeOrderOnly && !difference) result.attributeOrderOnly.push({ distribution, path });
        else if (script && !difference) result.scriptsChangedWithoutStyle.push({ distribution, path, ...script.counts, ...names });
        if (difference && script?.renames) difference.renames = script.renames;
        if (difference) {
          for (const digest of after.source.programs) {
            if (!before.source.programs.includes(digest)) {
              result.missing.push({ side: 'candidate', distribution, path, reason: 'script population needs inspection for generated CSS', digest });
            }
          }
        }
      } else {
        difference = { before: before.digest, after: after.digest };
      }
      if (difference) result.changed.push({ distribution, path, ...difference });
    }
  }
  for (const [distribution, before] of Object.entries(result.base.population)) {
    const after = result.candidate.population[distribution];
    if (!after) continue;
    for (const count of scriptWriteCounts) {
      if (before[count] !== after[count]) result.changed.push({ distribution, count, before: before[count], after: after[count] });
    }
  }
}

function compare(options) {
  const { base, candidate, mode } = options;
  const result = { schemaVersion: 1, status: 'invalid-input', mode, normalizations,
    base: null, candidate: null, added: [], removed: [], changed: [], scriptsChangedWithoutStyle: [], attributeOrderOnly: [], missing: [], refusals: [] };
  if (!['ordinary','review'].includes(mode)) result.refusals.push({ side: 'both', reason: 'expected ordinary or review mode' });
  const cache = new Map();
  const sides = {};
  if (!result.refusals.length) {
    for (const [side, tree] of Object.entries({ base, candidate })) {
      try {
        if (!tree || !isAbsolute(tree)) throw Error('built tree must be absolute');
        sides[side] = readSide(tree, mode, side, result, cache);
      } catch (error) {
        result.refusals.push({ side, reason: error.message });
      }
    }
  }
  if (result.refusals.length) return result;
  compareSources(sides.base, sides.candidate, result);
  if (result.missing.length) result.status = 'incomplete';
  else {
    result.status = result.added.length || result.removed.length || result.changed.length ? 'different' : 'equal';
  }
  return result;
}

function main(args) {
  const options = Object.create(null);
  for (const arg of args) {
    const match = /^--(base|candidate|mode|receipt)=(.+)$/.exec(arg);
    if (!match || Object.hasOwn(options,match[1])) throw Error('invalid option: '+arg);
    options[match[1]] = match[2];
  }
  const { receipt } = options;
  if (!receipt || !isAbsolute(receipt)) throw Error('expected --receipt=<absolute file>');
  for (const tree of [options.base,options.candidate]) {
    if (tree && isAbsolute(tree) && foldersOverlap(tree,receipt)) throw Error('receipt overlaps input');
  }
  const result = compare(options);
  mkdirSync(dirname(receipt), { recursive: true });
  const staging = mkdtempSync(join(dirname(receipt),'css-receipt-'));
  try {
    const draft = join(staging,'receipt.json');
    writeFileSync(draft, JSON.stringify(result,null,2)+'\n');
    renameSync(draft,receipt);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
  for (const rule of normalizations) console.log(rule);
  for (const side of ['base','candidate']) {
    for (const [id, counts] of Object.entries(result[side]?.population ?? {})) {
      console.log(side, id, 'population', JSON.stringify(counts));
      for (const edge of result[side].census[id]) console.log(side, id, edge.query, '|', edge.matches, '|', edge.otherSide);
    }
  }
  for (const finding of [...result.missing,...result.refusals,...result.changed]) console.log(JSON.stringify(finding));
  console.log('CSS comparison: '+result.status+', '+result.added.length+' added, '+result.removed.length+' removed, '+result.changed.length+' changed, '+result.missing.length+' missing, '+result.refusals.length+' refusals');
  return exits[result.status];
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = exits['invalid-input']; }
}
