// Finds literal selectors and element IDs written more than once in a site's script parts.
// Usage: [<site>] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import {
	buildSettingsFailureReport,
	readCheckBuildSettings,
} from "../build-settings/read-build-settings.mjs";
import { join } from "node:path";
import { listBrowserScriptSourcePaths } from "../../shared/browser-bundles/list-browser-modules.mjs";
import { parseScript } from "../../shared/syntax/read-program.mjs";

const QUERY =
	/(\$\$?|querySelector(?:All)?|closest|matches|getElementById)\(\s*(['"])((?:(?!\2).)+)\2/g;
const CONSTANT =
	/\b(?:const|var|let)\s+[A-Z][A-Z0-9_]*\s*=\s*(['"])((?:(?!\1).)+)\1/g;
// biome-ignore lint/security/noSecrets: DOM method name.
const BY_ID = "getElementById";
const ID = /^[a-z][\w-]*$/;
const NAMES_A_HOOK = /[.#[]/;
const UNFINISHED = /(=")$|-$|^#$/;
const isHook = (call, hookName) =>
	call === BY_ID
		? ID.test(hookName)
		: NAMES_A_HOOK.test(hookName) && !UNFINISHED.test(hookName);

/** @param {string} source @param {string} part */
const blankComments = (source, part) => {
	const pieces = [];
	let endOfComment = 0;
	parseScript(source, part, (...[, , start, end]) => {
		pieces.push(source.slice(endOfComment, start), " ");
		endOfComment = end;
	});
	pieces.push(source.slice(endOfComment));
	return pieces.join("");
};

const readHooks = (texts) => {
	const hookLocations = new Map(),
		heldHooks = new Map();
	const writeHookLocation = (hook, part) =>
		hookLocations.set(hook, [
			...(hookLocations.get(hook) || []),
			part.split("/").pop(),
		]);
	for (const [part, text] of texts)
		for (const [, , value] of text.matchAll(CONSTANT))
			if (isHook("", value)) heldHooks.set(value, part);
	for (const [part, text] of texts)
		for (const [, call, , hook] of text.matchAll(QUERY))
			if (isHook(call, hook)) writeHookLocation(hook, part);
	for (const [hook, part] of heldHooks)
		if (hookLocations.has(hook)) writeHookLocation(hook, part);
	return hookLocations;
};

export const runHooks = (
	context,
	{ readSettings, listParts = listBrowserScriptSourcePaths } = {},
) => {
	const buildSettingsResult = readCheckBuildSettings(context, { readSettings });
	if ("failure" in buildSettingsResult)
		return buildSettingsFailureReport("hooks", buildSettingsResult.failure);
	const { settingsByProduct } = buildSettingsResult;
	const { root, selectedProducts, readFileText, buildCheckReport } = context;
	const findings = [];
	let partsRead = 0;
	let hooksRead = 0;

	for (const product of selectedProducts) {
		const scripts = settingsByProduct.get(product)?.scripts;
		if (!scripts) continue;
		const texts = listParts(root, scripts).map((part) => [
			part,
			blankComments(readFileText(join(root, part)), part),
		]);
		partsRead += texts.length;
		const hooks = readHooks(texts);
		hooksRead += hooks.size;
		for (const [hook, parts] of hooks)
			if (parts.length > 1)
				findings.push(
					`${product}: the hook "${hook}" is written ${parts.length} times (${[...new Set(parts)].join(", ")}): one constant in the core part`,
				);
	}
	return buildCheckReport("hooks", findings, [
		[partsRead, "script parts", "no pages/config.mjs lists a script part"],
		[hooksRead, "hooks"],
	]);
};

if (import.meta.main)
	process.exitCode = writeOutputReport(
		runHooks(buildCheckContext(process.argv.slice(2), CHECK_CONTEXT)),
	);
