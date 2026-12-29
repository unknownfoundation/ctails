import { resolveSourcePath } from "../../../../../../scripts/shared/testing/roots.mjs";
import { readFileSync } from "node:fs";
import { buildCheckFixtureTree } from "../../../../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { writeFixtureSiteRegistry } from "../../../../../../scripts/shared/testing/site-registry.mjs";

export const addressTree = (product, states, addressWork = {}) => {
	const page = `${product}/index.html`;
	const files = Object.fromEntries(
		[
			"tests/browser/shared/support/addresses/run.mjs",
			"tests/browser/shared/support/addresses/run.mjs",
			"tests/browser/shared/support/addresses/plan.mjs",
			"tests/browser/shared/support/addresses/registered.mjs",
			"tests/browser/shared/support/addresses/registered-addresses.mjs",
			"tests/browser/shared/support/addresses/forest-state-labels.mjs",
			"tests/browser/cloudforest/support/board-observations.mjs",
			"tests/browser/cloudforest/support/forest-board-presentation.mjs",
			"tests/browser/cloudballoon/support/balloon-question-measurements.mjs",
			"tests/browser/shared/support/family-rules/visit.mjs",
			"tests/browser/shared/support/addresses/page-keys.mjs",
			"tests/browser/shared/support/addresses/interface-words/run.mjs",
			"src/cloudforest/config/table-layout/table.mjs",
			"src/cloudforest/locales/clock.mjs",
			"src/cloudforest/locales/score.mjs",
			"scripts/shared/testing/roots.mjs",
			"scripts/shared/build-comparison/build-reference.mjs",
			"tests/browser/shared/support/selection.mjs",
			"tests/browser/shared/support/browser-session.mjs",
			"tests/browser/shared/support/score.mjs",
			"tests/browser/shared/support/browser-animations.mjs",
			"tests/browser/shared/support/viewports.mjs",
			"tests/browser/shared/support/look/action-positions.mjs",
			"scripts/shared/repository/product-discovery.mjs",
		].map((path) => [path, readFileSync(resolveSourcePath(path), "utf8")]),
	);
	Object.assign(files, {
		[`src/${product}/page-registry.json`]: {
			pages: { [page]: {} },
			states: states.map((state) => ({ page, state })),
		},
		[`dist/${page}`]: "<h1>Example</h1>",
		"scripts/shared/require-node-version.mjs": "",
		"scripts/shared/repository/build-check-context.mjs": `
      export const buildCheckContext = () => ({
        readFileText: () => "", listCheckFiles: () => [], listGeneratedFiles: () => [],
      });
    `,
		"scripts/shared/config/check-context.mjs":
			"export const CHECK_CONTEXT = {};",
		"scripts/check/built-evidence/settings.mjs":
			"export const BUILT_EVIDENCE = {};",
		"scripts/build/pseudo-locale/settings.mjs":
			"export const PSEUDO_BUILD = {};",
		"scripts/shared/config/repository-layout.mjs":
			"export const WEIGHT_BUDGETS_FILE = '';",

		"tests/browser/shared/support/family-rules/read-shadow-tokens.mjs": `
      export const PALETTE_FILES = ["palettes.json"];
      export const readWindowShadowTokens = () => ({ findings: [] });
    `,
		"scripts/check/interface-words/read-source-words.mjs":
			"export const readContentAttributes = () => [];",
		"scripts/check/texts/read-records.mjs":
			"export const buildRecordReader = () => () => null;",
		"scripts/build/pseudo-locale/pseudo-locale.mjs": `
      import { join } from 'node:path';
      export const buildPseudoLocaleTree = ({ root, site }) => ({ root, dist: join(root, 'dist'), close() {} });
    `,
		"tests/browser/shared/support/browser-session.mjs": `
      export let activeView;
      export const viewsOf = () => [['360', 360, 740], ['1440', 1440, 900]];
      export const browser = async port => ({
        async send(method, options) { if (method === 'Emulation.setDeviceMetricsOverride') activeView = options; return {}; },
        async settle() {}, async close() {},
      });
    `,
		"tests/browser/shared/support/addresses/page.mjs": `
      import { runInNewContext } from 'node:vm';
      import { activeView } from '../browser-session.mjs';
      export const setAddressViewport = (tab, view) => tab.send('Emulation.setDeviceMetricsOverride', view);
      export function addressPage(tab) {
        let planted;
        return {
          async open(url) { this.address = url; planted = false; },
          async until(reader, reason, product, address = '', phone) {
            if (product !== 'cloudsoup' || !address.includes('#')) return;
            const location = new URL(this.address);
            const document = {
              title: 'Example',
              querySelector(selector) {
                return selector === 'main :is(h1, h2):not(#search-status, #results *)' ? { textContent: 'Example' } : null;
              },
              getElementById(id) { return ['exact target', 'unreadable'].includes(id) ? { id } : null; },
            };
            if (!runInNewContext('(' + reader + ')(product, address, phone)', { URL, document, location, product, address, phone })) {
              throw new Error(reason);
            }
          },
          async read(operation) {
            if (this.address.endsWith('?screen=table&game=last-card&state=question&pause=pressed') && operation.toString().includes('dataset.cover')) return 'paused';
            if (this.address.endsWith('?screen=table&game=last-card&state=question&pause=pressed') && operation.toString().includes('.sleep.is-awake')) return true;
            if (operation.name === 'forestBoardMeasures' && this.address.endsWith('?screen=table&game=last-card&state=question&pause=pressed')) {
              return ['pause-owl-and-clock','pause-bubble-placement','pause-actions','play-on-words'].map(id=>({id,holds:true}));
            }
            if (operation.name === 'plantWords') planted = true;
            if (operation.name !== 'observeInterfaceWords') return [];
            if (this.address.endsWith('#unreadable') && activeView.mobile) return [];
            return [{ selector: 'h1' }, ...(planted ? [{ selector: '#word-plant' }] : [])];
          },
          async key(key) { process.stdout.write('key ' + JSON.stringify(key) + ' ' + activeView.width + ' ' + new URL(this.address).search + '\\n'); },
          clean() {},
          get observedViewport() { return activeView; },
          setViewport: view => setAddressViewport(tab, view),
        };
      }
    `,
		"tests/browser/cloudballoon/support/balloon-address-findings.mjs":
			"export const balloonAddressFindings = () => [];",
		"tests/browser/cloudballoon/support/quiz-actions.mjs": `
      export const wholeBalloonControl = () => true;
      export const balloonActionCases = ({ page, url, width }) => [['play a quiz', () => page.open(url + '?screen=table&game=last-card&state=question')]];
      export const checkBalloonReading = (_tab, page, url) => page.open(url);
    `,
		"tests/browser/shared/support/windows.mjs":
			"export const balloonWindowCases = () => [];",
		"tests/browser/cloudsoup/support/reading-and-search.mjs":
			addressWork.soup ?? "export const soupCases = () => [];",
		"tests/browser/cloudforest/support/play-and-keep.mjs":
			addressWork.forest ?? "export const forestCases = () => [];",
		"tests/browser/shared/support/addresses/interface-words/observe.mjs":
			"export function observeInterfaceWords() {}",
		"tests/browser/shared/support/addresses/interface-words/facts.mjs":
			"export const pageFacts = () => []; export const factsForAddress = () => [];",
		"tests/browser/shared/support/addresses/interface-words/words.mjs": `
      export const findStateWords = ({ observations: words, pageState: { page, state, width } }) => words.some(word => word.selector === '#word-plant')
        ? [['text', 'Literal runtime word'], ['aria-label', 'Literal runtime attribute'], ['::before content', 'Literal generated word']]
          .map(([target, text]) => page + state + ' [state ' + JSON.stringify(state) + ', width ' + width + '] #word-plant ' + target + ' "' + text + '"')
        : [];
    `,
		"tests/browser/cloudsunset/support/register-reading.mjs":
			"export const checkSunsetAddress = async () => {}; export const checkSunsetWithoutScripts = async () => {};",
		"tests/browser/shared/support/family-rules/measure.mjs": `
      export function measureVisibility({ page, view }) {
        if (view.mobile && page.address.endsWith('?case=broken')) throw new Error('measurement unavailable');
        return { elements: [] };
      }
    `,
		"tests/browser/shared/support/family-rules/border-gestures.mjs":
			"export const borderGestures = () => null;",
		"tests/browser/shared/support/family-rules/records.mjs":
			"export const readVisibilityRecords = () => ({ fieldNames: [], readList() {} });",
		"tests/browser/shared/support/family-rules/kinds.mjs":
			'export const groupFindingKinds = () => []; export const formatFindingKind = () => "";',
		"tests/browser/shared/support/family-rules/rules.mjs":
			'export const findVisibilityFindings = () => []; export const formatVisibilityFinding = () => "";',
	});
	const root = buildCheckFixtureTree(files);
	writeFixtureSiteRegistry(root, { includeAllSites: true, refresh: true });
	return root;
};
