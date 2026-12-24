// A self-contained sound bundle gives each page its declared cues through one classic script.
import { basename, relative, resolve, sep } from "node:path";
import { buildBrowserBundle } from "./build-browser-bundle.mjs";
import { listBrowserModulePaths } from "./list-browser-modules.mjs";
import { buildReviewQuerySource } from "../../../src/shared/build/review-addresses.mjs";
import { readSoundCues } from "./read-sound-cues.mjs";

// The title identifies the sound without tying the delivered file to its source location.
export const buildSoundScript = (
	{ title, settings, settingsFile, api, press = false },
	root,
	{
		bundle,
		support,
		environment,
		readGraph = listBrowserModulePaths,
		bundleScript = buildBrowserBundle,
	},
) => {
	for (const entry of [
		support.soundPreference,
		...(press ? [support.press.feature] : []),
	])
		readGraph(root, entry);

	const start =
		'import { startSound } from "./' + support.soundPreference + '";';
	const settingSource = settingsFile
		? 'import settings from "./' +
			relative(root, resolve(root, settingsFile)).split(sep).join("/") +
			'";'
		: "const settings = " + JSON.stringify(settings) + ";";
	const call =
		"startSound(settings, " +
		JSON.stringify(api) +
		", " +
		buildReviewQuerySource(environment) +
		")";
	const contents = [
		start,
		settingSource,
		press ? 'import { bindPress } from "./' + support.press.feature + '";' : "",
		press ? "bindPress(" + call + ");" : call + ";",
	].join("\n");
	const { text } = bundleScript(
		root,
		{
			contents,
			output: support.soundOutput,
			minifyWhitespace: true,
		},
		bundle,
	);

	return "// " + title + ", built sound; nobody edits it by hand.\n" + text;
};

export const buildPressScript = (root, bundle, { support, ...inputs }) => {
	return buildSoundScript(
		{
			title: support.press.title,
			settingsFile: support.press.settings,
			api: support.press.api,
			press: true,
		},
		root,
		{ ...inputs, bundle, support },
	);
};

const listBundledPages = (
	root,
	scripts,
	{ bundle, support, readGraph, bundleScript },
) => {
	const entries = [
		[scripts.entry, "startPage"],
		...(scripts.deferred ? [[scripts.deferred.entry, "startBoardViews"]] : []),
	];

	return [
		...new Set(
			entries.flatMap(([entry, start]) => {
				readGraph(root, entry);

				const contents =
					"import { " + start + ' } from "./' + entry + '"; ' + start + "();";

				return bundleScript(
					root,
					{
						contents,
						output: support.soundCheckOutput,
					},
					bundle,
				).inputs.filter((file) => file.startsWith(support.sourcePrefix));
			}),
		),
	];
};

export const checkSoundCalls = (
	scriptsManifest,
	settings,
	{
		writeWarning: warn,
		buildInputs: {
			root,
			bundle,
			support,
			readSource,
			readGraph = listBrowserModulePaths,
			bundleScript = buildBrowserBundle,
		},
	},
) => {
	for (const { file, name } of readSoundCues(
		root,
		listBundledPages(root, scriptsManifest, {
			bundle,
			support,
			readGraph,
			bundleScript,
		}),
		readSource,
	)) {
		if (!Object.hasOwn(settings.sounds, name))
			warn(
				`${basename(file)} plays the sound "${name}", which config/sounds.mjs does not hold`,
			);
	}
};
