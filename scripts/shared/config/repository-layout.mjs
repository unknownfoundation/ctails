// Tool copies use the locations the source registry names.
import {
	DATA_FOLDER,
	FAMILY_ENTRIES,
	FAMILY_FOLDER,
	SOURCE_FOLDER,
} from "../../../src/sites.mjs";
import { SOURCE_IGNORE_FILE } from "../../../src/shared/build/source-files.mjs";

export const WEIGHT_BUDGETS_FILE = "scripts/shared/config/weight-budgets.mjs";

const AUTHORED_ROOTS = Object.freeze([`${SOURCE_FOLDER}/`, `${DATA_FOLDER}/`]);

const DISTRIBUTION = "dist";

const LANDING_PAGE = "index.html";

const SITE_TESTS = "tests";

const TOOL_FOLDER = "scripts";

const TOOL_TESTS = `${TOOL_FOLDER}/tests`;

const BROWSER_TESTS = `${SITE_TESTS}/browser`;

const KEYBOARD_FILE = "keyboard.mjs";

const CONFIGURATION = "config";

export const REPOSITORY_LAYOUT = Object.freeze({
	sourceFolder: SOURCE_FOLDER,
	sourcePrefix: `${SOURCE_FOLDER}/`,
	familyFolder: FAMILY_FOLDER,
	familyScale: `${FAMILY_FOLDER}/tokens/scale.tokens.mjs`,
	dataFolder: DATA_FOLDER,
	dataPrefix: `${DATA_FOLDER}/`,
	distributionFolder: DISTRIBUTION,
	distributionPrefix: `${DISTRIBUTION}/`,
	buildInventoryFile: ".ctales-build.json",
	assembledLanding: `${DISTRIBUTION}/${LANDING_PAGE}`,
	localeFolder: "locales",
	configurationFolder: CONFIGURATION,
	pageRegistry: "page-registry.mjs",
	pageSettings: "build/config.mjs",
	assetFolder: "assets",
	landingPage: LANDING_PAGE,
	packageManifest: "package.json",
	documentationFolder: "docs",
	toolFolder: TOOL_FOLDER,
	toolTestDirectory: TOOL_TESTS,
	toolUnitPrefix: `${TOOL_TESTS}/unit/`,
	toolIntegrationPrefix: `${TOOL_TESTS}/integration/`,
	siteTests: SITE_TESTS,
	siteTestPrefix: `${SITE_TESTS}/`,
	siteUnitPrefix: `${SITE_TESTS}/unit/`,
	siteIntegrationPrefix: `${SITE_TESTS}/integration/`,
	siteBrowserTests: BROWSER_TESTS,
	siteRunnerShelf: /^tests\/(?:unit\/|integration\/)?runners\//,
	// The Forest table tests were exempt from the number check; their files now stand in this folder.
	forestBrowserTestPrefix: `${BROWSER_TESTS}/cloudforest/`,
	// The support folder of one browser site (or of the shared one) holds its helpers and the tests of those helpers.
	siteBrowserSupport: new RegExp(`^${BROWSER_TESTS}/[^/]+/support/`),
	siteTestSupport: `${SITE_TESTS}/support`,
	siteTestFixtures: `${SITE_TESTS}/fixtures`,
	supplementFolder: "supplements",
	keyboardFile: KEYBOARD_FILE,
	keyboardRegistry: `${CONFIGURATION}/${KEYBOARD_FILE}`,
	familyKeyboardRegistry: FAMILY_ENTRIES.keyboard,
	storageKeys: `${FAMILY_FOLDER}/config/storage-keys.mjs`,
	sourceIgnores: SOURCE_IGNORE_FILE,
	authoredRoots: AUTHORED_ROOTS,
	codeLicence: "LICENSE",
	contentLicence: "LICENSE-CONTENT",
});
