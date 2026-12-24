import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { BUNDLE_SETTINGS } from "../../../../../shared/config/bundles.mjs";
import { DELIVERY_SUPPORT } from "../../../../../shared/config/delivery-support.mjs";
import { checkSoundCalls } from "../../../../../shared/browser-bundles/build-sound-script.mjs";
import { listBrowserModulePaths } from "../../../../../shared/browser-bundles/list-browser-modules.mjs";

export const SOUND_ROOT = "/sound-values";

const ENTRY_IMPORT = / from "\.\/([^"]+)"/;

export const prepareCueWarnings = (files, entry, sounds = {}) => {
	const byPath = new Map(Object.entries(files));
	const warnings = [];
	const readSource = (file) => {
		assert.ok(byPath.has(file), file);
		return byPath.get(file);
	};
	const readGraph = (root, path) =>
		listBrowserModulePaths(root, path, { sourceFolder: "src", readSource });
	const bundleScript = (root, { contents }) => {
		const [, path] = ENTRY_IMPORT.exec(contents);
		return { inputs: readGraph(root, path) };
	};

	checkSoundCalls(
		{ entry },
		{ sounds },
		{
			writeWarning: (warning) => warnings.push(warning),
			buildInputs: {
				root: SOUND_ROOT,
				bundle: BUNDLE_SETTINGS,
				support: DELIVERY_SUPPORT,
				readSource,
				readGraph,
				bundleScript,
			},
		},
	);
	return warnings;
};

export const prepareSoundCompiler = (settingsByPath = {}, environment = {}) => {
	const { soundPreference, press } = DELIVERY_SUPPORT;
	const requestedSources = [];
	const importedSettings = [];
	const programs = [];
	const inputs = {
		bundle: BUNDLE_SETTINGS,
		support: DELIVERY_SUPPORT,
		environment,
		readSoundParameter: () => "audio-preview",
		readGraph(root, entry) {
			requestedSources.push([root, entry]);
		},
		bundleScript(root, { contents }) {
			const body = contents.replace(
				/^import (.*?) from "\.\/([^"]+)";$/gm,
				(line, name, path) => {
					if (name === "{ buildSoundPreference }") {
						assert.equal(path, soundPreference);
						return "";
					}
					if (name === "{ bindPress }") {
						assert.equal(path, press.feature);
						return "";
					}
					assert.equal(name, "settings", line);
					const resolved = `${root}/${path}`;
					assert.ok(Object.hasOwn(settingsByPath, resolved), resolved);
					importedSettings.push(resolved);
					return `const settings = ${JSON.stringify(settingsByPath[resolved])};`;
				},
			);
			programs.push(body);
			return { text: body };
		},
	};
	const observe = (search = "") => {
		const family = {};
		const pressed = [];
		const buildSoundPreference = ({
			settings,
			apiName,
			soundQuery,
			soundParameter,
		}) => {
			const player = { settings, reviewQuery: soundQuery, soundParameter };
			family[apiName] = player;
			return player;
		};
		const bindPress = (player) => pressed.push(player);
		for (const program of programs)
			runInNewContext(program, {
				buildSoundPreference,
				bindPress,
				URLSearchParams,
				location: { search },
			});
		return { family, pressed };
	};
	return { inputs, requestedSources, importedSettings, observe };
};
