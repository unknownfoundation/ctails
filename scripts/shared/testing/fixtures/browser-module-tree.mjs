// The fixture presents an entry, site initializer and feature module to browser graph readers.
import { join } from "node:path";
import { listBrowserScriptSourcePaths } from "../../browser-bundles/list-browser-modules.mjs";

const SUNSET_SOURCE_FOLDER = "src/cloudsunset/";

const ENTRY = `${SUNSET_SOURCE_FOLDER}register-entry.mjs`;

const CORE = `${SUNSET_SOURCE_FOLDER}features/register/register.mjs`;

const FEATURE = `${SUNSET_SOURCE_FOLDER}managers/register/find.mjs`;

export const KEYBOARD = "src/shared/keyboard/keyboard.mjs";

const SOUND = "src/shared/sound/sound-preference.mjs";

export const buildModuleValues = (
	feature,
	start = "if (!initializeRegister()) return; bindKeyboard(); bindFind();",
) => {
	return {
		[`${SUNSET_SOURCE_FOLDER}build/config.mjs`]: {
			scripts: { out: "cloudsunset/sunset.js", entry: ENTRY },
		},
		[`${SUNSET_SOURCE_FOLDER}config/keyboard.json`]: {
			keys: [{ keys: ["f"], action: "find" }],
		},
		[`${SUNSET_SOURCE_FOLDER}page-registry.json`]: {
			pages: {
				"cloudsunset/index.html": {
					params: {
						sound: { values: "Sound", readers: [SOUND], writers: [] },
						find: { values: "Find", readers: [CORE], writers: [] },
					},
				},
			},
			states: [],
		},
		"src/shared/config/keyboard.json": {
			keys: [{ keys: ["Escape"], action: "closeTopLayer" }],
		},
		[ENTRY]:
			'import { initializeRegister } from "./features/register/register.mjs"; import { bindKeyboard } from "../shared/keyboard/keyboard.mjs"; import { bindFind } from "./managers/register/find.mjs"; export function startPage() { ' +
			start +
			" }",
		[CORE]:
			'export const PARAM = { find: "find" }; export function initializeRegister() { if (!document.querySelector("#filter")) return false; return true; }',
		[FEATURE]:
			'import { PARAM } from "../../features/register/register.mjs"; import { bindKeyAction } from "../../../shared/keyboard/keyboard.mjs"; export function bindFind() { bindKeyAction("find", () => PARAM.find); ' +
			feature +
			" }",
		[KEYBOARD]:
			'export function bindKeyboard() { document.addEventListener("keydown", () => {}); } export function bindKeyAction() {}',
		[SOUND]: "export function buildSoundPreference({ soundParameter }) {}",
	};
};

export const readFixtureScriptPaths = (context) => (root, scripts) =>
	listBrowserScriptSourcePaths(root, scripts, {
		sourceFolder: context.sourceFolder,
		readSource: (file) => context.readFileText(join(root, file)),
	});
