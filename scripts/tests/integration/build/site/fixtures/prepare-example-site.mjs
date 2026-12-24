import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { listBrowserModulePaths } from "../../../../../shared/browser-bundles/list-browser-modules.mjs";
import { DELIVERY_SUPPORT } from "../../../../../shared/config/delivery-support.mjs";
import {
	buildPageSettingsSource,
	writeBuildFixtureTools,
} from "../../../../../shared/testing/fixtures/check-tree.mjs";
import { writeFixtureSiteRegistry } from "../../../../../shared/testing/site-registry.mjs";
import { renderSourceRecord } from "../../../../../../src/shared/build/source-record.mjs";
import { ROOT } from "../../../../../../src/shared/build/source-files.mjs";

export const EXAMPLE_NAME = "Example Reference";

export const PRODUCT = "cloudsoup";

export const ENTRY = "src/cloudsoup/app.mjs";

export const PART_SOURCE = "src/cloudsoup/reference.js";

export const PART_TEXT =
	'window.CTales.parts.register("reference", { name: "Example" });\n';

const PAGE =
	'<!doctype html><html><head><meta charset="utf-8"><title>Example</title><link rel="stylesheet" href="cloudsoup.css"><link rel="stylesheet" href="../shared/fonts/fonts.css"></head><body data-loader="../shared/features/loader.js" data-part-list=""><script src="app.js"></script><script src="../shared/sound/press.js"></script></body></html>\n';

const RENDER = `import { mkdirSync, writeFileSync } from "node:fs";
import { ROOT } from "../../shared/build/source-files.mjs";
import { join } from "node:path";
export const renderPages = ({ settings }) => {
	const folder = join(ROOT, settings.distributionFolder, "${PRODUCT}");
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(folder, "index.html"), ${JSON.stringify(PAGE)});
	return 0;
};`;

const pageSettings = {
	scripts: { entry: ENTRY, out: `${PRODUCT}/app.js` },
	styles: {
		entry: "src/cloudsoup/main.css",
		layer: "cloud",
		out: `${PRODUCT}/cloudsoup.css`,
	},
	dist: { files: ["shared/features/loader.js"] },
	parts: {
		out: `${PRODUCT}/parts`,
		files: [{ name: "reference", source: PART_SOURCE }],
	},
};

const authoredFiles = {
	".gitignore": "/dist/\n",
	"src/cloudsoup/build/config.mjs": buildPageSettingsSource(pageSettings),
	"src/cloudsoup/build/render-pages.mjs": RENDER,
	"src/cloudsoup/page-registry.json": JSON.stringify({
		pages: { "cloudsoup/index.html": {} },
		states: [],
	}),
	"src/cloudsoup/app.mjs":
		'export function startPage() { document.title = "Example reference"; }\n',
	"src/cloudsoup/config/keyboard.json": '{"keys":[]}',
	"src/cloudsoup/main.css": '@import "./reference.css";\n',
	"src/cloudsoup/reference.css": "body { color: green; }\n",
	"src/cloudsoup/reference.js": PART_TEXT,
	"src/shared/config/keyboard.mjs": renderSourceRecord({ keys: [] }),
	"src/shared/config/robots-agents.mjs": renderSourceRecord({
		allowed: ["ExampleBot"],
	}),
	"src/shared/locales/masthead.mjs": renderSourceRecord({ cloud: "Example" }),
	"src/shared/locales/bar.mjs": renderSourceRecord({
		products: { cloudsoup: "Reference" },
	}),
	"src/shared/assets/fonts/fonts.css": "body { font-family: serif; }\n",
	LICENSE: "Code licence\n",
	"LICENSE-CONTENT": "Content licence\n",
};

export const prepareExampleSite = (root) => {
	writeBuildFixtureTools(root);
	for (const family of ["consts", "markup", "words"]) {
		const path = `src/shared/${family}`;
		cpSync(
			new URL(`../../../../../../${path}`, import.meta.url),
			join(root, path),
			{ recursive: true },
		);
	}
	const { soundPreference, press, loader } = DELIVERY_SUPPORT;
	const modules = new Set(
		[soundPreference, press.feature, press.settings, loader.entry].flatMap(
			(entry) => listBrowserModulePaths(ROOT, entry),
		),
	);
	for (const path of modules) {
		const destination = join(root, path);
		mkdirSync(dirname(destination), { recursive: true });
		cpSync(join(ROOT, path), destination);
	}
	for (const [file, bytes] of Object.entries(authoredFiles)) {
		const destination = join(root, file);
		mkdirSync(dirname(destination), { recursive: true });
		writeFileSync(destination, bytes);
	}
	writeFixtureSiteRegistry(root);
};
