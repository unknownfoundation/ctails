// A sound as one file a page loads: the family's sound (src/shared/sound/sound-preference.mjs) set inside a function of its
// own, strict, after its settings (SETTINGS) and the name a page reaches it by (API), and for the family's press the
// press's own feature after it. Cloud Balloon's and Cloud Forest's builds write theirs (<site>/sound.js, from their
// config/sounds.json); dist.mjs writes the shared press where a page loads it (shared/sound/press.js). Nobody edits
// a built sound by hand. Every named cue played by a module bundled into the page must exist in that site's settings.
// The cue check follows literal and conditional strings, lexical constants, named and namespace imports and
// constant-object members. It checks direct player calls; function aliases, computed members, eval and dynamic
// cue values are not inferred, because this is a source check rather than a general JavaScript interpreter.
import { openSourceFiles } from "../repository/source-files.mjs";
import { createRequire } from "node:module";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { browserBundle, browserModulePaths } from "./browser-bundle.mjs";
import { reviewQuerySource } from "./review-addresses.mjs";
import { syntaxNodes } from "./module-syntax.mjs";
import {
	constantStrings,
	importedBinding,
	memberProperty,
	moduleBindings,
} from "./module-bindings.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const require = createRequire(import.meta.url);
const CROSS_PRODUCT_ROOT = join(ROOT, "src/shared");
const PREFERENCE = "src/shared/sound/sound-preference.mjs";
// the shared press: the address a page loads it by in dist/, and what it is made of
export const PRESS = {
	at: "shared/sound/press.js",
	feature: "src/shared/press-sound.mjs",
	settings: join(CROSS_PRODUCT_ROOT, "config", "sounds.json"),
	api: "sound",
};
export function soundModulePaths(root = ROOT) {
	const entries = [PREFERENCE, PRESS.feature];
	const sources = openSourceFiles(root);
	if (entries.every((file) => !sources.exists(file))) return [];
	return [
		...new Set(entries.flatMap((entry) => browserModulePaths(root, entry))),
	];
}

// The title identifies the sound without tying the delivered file to its source location.
export function soundScript({
	title,
	settings,
	settingsFile,
	api,
	press = false,
}) {
	for (const entry of [PREFERENCE, ...(press ? [PRESS.feature] : [])])
		browserModulePaths(ROOT, entry);
	const start = 'import { startSound } from "./' + PREFERENCE + '";';
	const settingSource = settingsFile
		? 'import settings from "./' +
			relative(ROOT, settingsFile).split(sep).join("/") +
			'";'
		: "const settings = " + JSON.stringify(settings) + ";";
	const call =
		"startSound(settings, " +
		JSON.stringify(api) +
		", " +
		reviewQuerySource(process.env) +
		")";
	const contents = [
		start,
		settingSource,
		press ? 'import { bindPress } from "./' + PRESS.feature + '";' : "",
		press ? "bindPress(" + call + ");" : call + ";",
	].join("\n");
	const { text } = browserBundle(ROOT, {
		contents,
		output: "sound.js",
		minifyWhitespace: true,
	});
	return "// " + title + ", built sound; nobody edits it by hand.\n" + text;
}

export function pressScript() {
	return soundScript({
		title: "The family's press",
		settingsFile: PRESS.settings,
		api: PRESS.api,
		press: true,
	});
}

function bundledPages(root, scripts) {
	const entries = [
		[scripts.entry, "startPage"],
		...(scripts.deferred ? [[scripts.deferred.entry, "startBoardViews"]] : []),
	];
	return [
		...new Set(
			entries.flatMap(([entry, start]) => {
				browserModulePaths(root, entry);
				const contents =
					"import { " + start + ' } from "./' + entry + '"; ' + start + "();";
				return browserBundle(root, {
					contents,
					output: "sound-check.js",
				}).inputs.filter((file) => file.startsWith("src/"));
			}),
		),
	];
}

function soundBindings(root, files) {
	const { parse } = require("acorn");
	const sources = openSourceFiles(root);
	return new Map(
		files.map((file) => {
			const module = parse(sources.read(file, "utf8"), {
				ecmaVersion: "latest",
				sourceType: "module",
			});
			return [file, moduleBindings(module, file)];
		}),
	);
}

function playsSound(callee, bindings) {
	if (callee.type === "Identifier") {
		if (importedBinding(callee, bindings)?.name === "play") return true;
		if (callee.name !== "play") return false;
		if (bindings.constants.local(callee) === undefined)
			return !bindings.imports.has(callee.name);
		return (
			bindings.constants.isModuleBinding(callee) &&
			bindings.module.body.some(
				(node) =>
					node.type === "ExportNamedDeclaration" &&
					node.declaration?.type === "FunctionDeclaration" &&
					node.declaration.id.name === "play",
			)
		);
	}
	if (memberProperty(callee) !== "play" || callee.object.type !== "Identifier")
		return false;
	const owner = importedBinding(callee.object, bindings);
	return (
		owner?.name === "*" ||
		owner?.name === "sound" ||
		(callee.object.name === "sound" &&
			bindings.constants.local(callee.object) === undefined &&
			!owner)
	);
}

export function soundsPlayed(scriptsManifest, settings, warn, root = ROOT) {
	const modules = soundBindings(root, bundledPages(root, scriptsManifest));
	for (const [file, bindings] of modules) {
		for (const node of syntaxNodes(bindings.module)) {
			if (node.type !== "CallExpression" || !playsSound(node.callee, bindings))
				continue;
			for (const name of constantStrings(
				node.arguments[0],
				bindings,
				modules,
			)) {
				if (!Object.hasOwn(settings.sounds, name))
					warn(
						`${basename(file)} plays the sound "${name}", which config/sounds.json does not hold`,
					);
			}
		}
	}
}
