// Open every registered address at both views and drive the product cases in one tab.
// node tests/addresses/run.mjs [<product|all>] [--port=9730] [--root=<folder>] [--shard=i/n] [--list-all]
// The address pilot uses --plan to print the selected visits and actions before launching a browser.
import '../../scripts/build/node-version.mjs';
import { statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { read, walk } from '../../scripts/check/lib.mjs';
import { readWindowShadowTokens } from '../../scripts/check/window-shadow-token.mjs';
import { PUBLIC_PRODUCTS } from '../../scripts/build/places.mjs';
import { browser } from '../lib/browser.mjs';
import { ROOT, RUN_FAILED } from '../lib/roots.mjs';
import { addressIdentity, formatAddressObservation, planAddresses } from '../lib/shards.mjs';
import { stateSelector } from '../lib/selection.mjs';
import { runInterfaceWords, stateWordSummary } from './interface-words/run.mjs';
import { addressPage } from './page.mjs';
import { borderGestures } from './visibility/border-gestures.mjs';
import { readVisibilityRecords } from './visibility/records.mjs';
import { visitRegisteredViews } from './visibility/visit.mjs';

const DEFAULT_PORT = '9730';
const LAST_PORT = 65535;
const args = process.argv.slice(2);
let port, root, selection, listAll, plansOnly, scope;
try {
  const { positionals: [product = 'all', extra], values } = parseArgs({ args, allowPositionals: true, options: {
    port: { type: 'string', default: DEFAULT_PORT },
    root: { type: 'string', default: ROOT },
    shard: { type: 'string' },
    'list-all': { type: 'boolean', default: false },
    plan: { type: 'boolean', default: false },
  } });
  listAll = values['list-all'];
  plansOnly = values.plan;
  if (extra || (product !== 'all' && !PUBLIC_PRODUCTS.includes(product))) {
    throw new Error('choose all or one of ' + PUBLIC_PRODUCTS.join(', '));
  }
  scope = product;
  port = Number(values.port);
  if (!/^\d+$/.test(values.port) || port < 1 || port > LAST_PORT) throw new Error('invalid debugging port ' + values.port);
  root = resolve(values.root);
  selection = values.shard !== undefined ? ['--shard=' + values.shard] : [];
  stateSelector(selection);
} catch (error) {
  console.error('built-addresses: ' + error.message);
  process.exit(2);
}

function printObservation(status, observation, extra = {}) {
  if (listAll || plansOnly || selection.length) console.log(formatAddressObservation(status, observation, extra));
}

function printPlan(plan) {
  for (const { reason, ...observation } of plan.observations) {
    printObservation('planned', observation);
    if (reason) printObservation('due', observation, { reason });
  }
}

async function showPlan() {
  try {
    const plan = await planAddresses(scope, { root, selection });
    printPlan(plan);
    console.log(`built-addresses plan: ${scope}, ${plan.selected} addresses, ${plan.visits.length} required visit observations`);
    return 0;
  } catch (error) {
    console.error('built-addresses plan: ' + error.message);
    return 2;
  }
}

const started = performance.now();
let reported = 0;
function report(message) {
  reported++;
  console.error('FOUND ' + message);
}

function recordObservations(observations) {
  const remaining = new Map(observations.filter(row => !row.reason).map(row => [addressIdentity(row), row]));
  function complete(observation, { status = 'measured', ...extra } = {}) {
    const key = addressIdentity(observation);
    const planned = remaining.get(key);
    if (!remaining.delete(key)) {
      report(`built-addresses: duplicate or unexpected observation ${key}`);
      return;
    }
    printObservation(status, planned, extra);
  }
  function finish() {
    for (const observation of remaining.values()) {
      printObservation('missing', observation);
      report(`built-addresses: missing observation ${addressIdentity(observation)}`);
    }
  }
  return { complete, finish };
}

async function visitAddresses({ tab, page, plan, onObservation }) {
  const records = new Map();
  const gestures = new Map();
  const shadows = readWindowShadowTokens(root, plan.products);
  if (shadows.findings.length) throw new Error(shadows.findings.join('\n'));
  for (const { product, file, address } of plan.addresses) {
    if (!statSync(file, { throwIfNoEntry: false })?.isFile()) throw new Error(`${address}: missing built page ${file}`);
    if (records.has(product)) continue;
    records.set(product, readVisibilityRecords(root, product));
    const styles = walk(join(root, 'src/apps', product, 'dist'), name => name.endsWith('.css')).map(read);
    gestures.set(product, borderGestures(styles));
  }
  return visitRegisteredViews({ tab, page, addresses: plan.addresses, records, root, shadowColors: shadows.colors,
    gestures, report, listAll, onObservation });
}

async function runActions(page, { groups, complete }) {
  const checked = new Map();
  let skipped = 0;
  for (const { origin, view, cases } of groups) {
    await page.setViewport(view);
    for (const { name, steps, skip } of cases) {
      if (skip) {
        skipped++;
        console.log('SKIP ' + name + ': ' + skip);
        continue;
      }
      checked.set(origin.product, (checked.get(origin.product) ?? 0) + 1);
      let current = view;
      let prepared;
      try {
        for (const { view: requested, run, observation } of steps) {
          printObservation('attempted', observation);
          try {
            if (requested.width !== current.width || requested.height !== current.height || requested.mobile !== current.mobile) {
              current = requested;
              await page.setViewport(current);
            }
            prepared = await run(prepared);
            page.clean();
            complete(observation, { reachedAddress: page.address });
          } catch (error) {
            const reached = page.address ?? origin.address;
            complete(observation, { status: 'failed', reachedAddress: reached, observedWidth: current.width, observedHeight: current.height });
            report(`${origin.product} ${reached} ${current.width}x${current.height} address case ${name}: ${error.message}`);
            break;
          }
        }
      } finally {
        if (current !== view) await page.setViewport(view);
      }
    }
  }
  return { checked, skipped };
}

async function runAddresses() {
  let tab;
  try {
    tab = await browser(port, { steady: true, watchConsole: true });
    const page = addressPage(tab);
    const plan = await planAddresses(scope, { root, selection, tab, page });
    printPlan(plan);
    const { complete, finish } = recordObservations(plan.observations);
    const words = await runInterfaceWords({ root, plan: plan.wordPlan, tab, report, onObservation: complete });
    console.log(stateWordSummary(words));
    const views = await visitAddresses({ tab, page, plan, onObservation: complete });
    const { checked, skipped } = await runActions(page, { groups: plan.groups, complete });
    finish();
    if (plan.soup !== undefined) console.log(`built-addresses: ${checked.get('cloudsoup') ?? 0} Cloud Soup cases checked`);

    // The grouped visitor reports one line per kind, while listed output names each occurrence.
    const extras = reported - (listAll ? views.findings : views.kinds);
    const kinds = views.kinds + extras;
    const findings = views.findings + extras;
    console.log(`built-addresses scope: ${scope}`);
    console.log(`built-addresses: ${plan.selected} addresses selected, ${views.checked} views checked, ${views.measured} views measured, ${checked.get('cloudforest') ?? 0} Forest cases checked, ${checked.get('cloudballoon') ?? 0} Balloon cases checked, ${skipped} skipped, ${kinds} kinds, ${findings} findings in ${Math.round(performance.now() - started)} ms`);
    return reported ? 1 : 0;
  } catch (error) {
    report('built-addresses browser run: ' + error.message);
    return RUN_FAILED;
  } finally {
    if (tab) await tab.close();
  }
}

process.exitCode = plansOnly ? await showPlan() : await runAddresses();
