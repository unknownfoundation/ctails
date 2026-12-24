// A self-contained sound bundle gives each page its declared cues through one classic script.
import { basename, join, relative, resolve, sep } from "node:path";
import { buildBrowserBundle } from "./build-browser-bundle.mjs";
import { listBrowserModulePaths } from "./list-browser-modules.mjs";
import {
	buildReviewQuerySource,
	isReviewAddressMode,
} from "../../../src/shared/build/review-addresses.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { readSiteRegistry } from "../../../src/shared/build/places.mjs";
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";
import { readSoundCues } from "./read-sound-cues.mjs";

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

				const contents = `import { ${start} } from "./${entry}"; ${start}();`;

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

export const readSoundParameterName = (root, reader, registries) => {
	let pageRegistries = registries;
	if (pageRegistries === undefined) {
		const sources = buildSourceFileReader(root);
		pageRegistries = Object.values(readSiteRegistry(root).SITES)
			.filter(({ pageRegistry }) => sources.exists(pageRegistry))
			.map(({ pageRegistry }) =>
				readPageRegistry(join(root, pageRegistry), sources.read),
			);
	}
	const names = new Set();
	for (const { pages } of pageRegistries)
		for (const page of Object.values(pages))
			for (const [name, parameter] of Object.entries(page.params ?? {}))
				if (parameter.readers?.includes(reader)) names.add(name);
	if (names.size !== 1)
		throw new Error(
			"The family sound preference needs one registered parameter name",
		);
	return [...names][0];
};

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
		readSoundParameter = readSoundParameterName,
	},
) => {
	for (const entry of [
		support.soundPreference,
		...(press ? [support.press.feature] : []),
	])
		readGraph(root, entry);

	const start = `import { buildSoundPreference } from "./${support.soundPreference}";`;
	const settingSource = settingsFile
		? 'import settings from "./' +
			relative(root, resolve(root, settingsFile)).split(sep).join("/") +
			'";'
		: `const settings = ${JSON.stringify(settings)};`;
	const soundParameter = isReviewAddressMode(environment)
		? readSoundParameter(root, support.soundPreference)
		: null;
	const call = `buildSoundPreference({ settings, apiName: ${JSON.stringify(api)}, soundQuery: ${buildReviewQuerySource(environment)}, soundParameter: ${JSON.stringify(soundParameter)} })`;
	const contents = [
		start,
		settingSource,
		press ? `import { bindPress } from "./${support.press.feature}";` : "",
		press ? `bindPress(${call});` : `${call};`,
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

	return `// ${title}, built sound; nobody edits it by hand.\n${text}`;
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
