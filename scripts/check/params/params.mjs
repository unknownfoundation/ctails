// Bundles use registered query keys so a page’s address and script cannot disagree.
// Usage: [<site>] [--root=<folder>]
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { SOUND } from "./settings.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import {
	buildSettingsFailureReport,
	readCheckBuildSettings,
} from "../build-settings/read-build-settings.mjs";
import { join } from "node:path";
import {
	parseScript,
	readScriptNodes,
	readString,
	readMemberName,
} from "../../shared/syntax/read-program.mjs";
import { listBrowserScriptSourcePaths } from "../../shared/browser-bundles/list-browser-modules.mjs";

const HTTP_URL_PREFIX = /^https?:\/\//;

const PARAM_NAME = /^[A-Za-z]+$/;
const ADDRESS_PARAM = /[?&]([a-z]+)=/;
const ADDRESS_OBJECTS = new Set(["params", "address", "p"]);
const READ_METHODS = new Set(["get", "has"]);
const readSoundParam = ({ root, hasPath, readFileText }) => {
	const path = join(root, SOUND);

	if (!hasPath(path)) return;
	for (const { node } of readScriptNodes(
		parseScript(readFileText(path), SOUND),
	)) {
		if (
			node.type !== "VariableDeclarator" ||
			node.id.name !== "SOUND_PARAMETER"
		)
			continue;
		const name = readString(node.init);
		if (name && PARAM_NAME.test(name)) return name;
	}
};

const checkPart = (part, source, { product, reads, registered, findings }) => {
	const program = parseScript(source, part);

	for (const { node } of readScriptNodes(program)) {
		if (
			node.type === "CallExpression" &&
			ADDRESS_OBJECTS.has(node.callee.object?.name) &&
			READ_METHODS.has(readMemberName(node.callee))
		) {
			const name = readString(node.arguments[0]);
			if (name && PARAM_NAME.test(name))
				findings.push(
					`${part}: reads the parameter "${name}" by a name it writes; read PARAM.${name}`,
				);
		}
		const literal = readString(node);
		const written =
			literal &&
			!HTTP_URL_PREFIX.test(literal) &&
			ADDRESS_PARAM.exec(literal)?.[1];
		if (written)
			findings.push(
				`${part}: builds an address with the parameter "${written}" written in; use PARAM.${written}`,
			);
		if (node.type !== "MemberExpression" || node.object.name !== "PARAM")
			continue;
		const name = readMemberName(node);
		if (!(name && PARAM_NAME.test(name))) continue;
		reads.add(name);
		if (!registered.has(name))
			findings.push(
				`${part}: reads PARAM.${name}, which src/${product}/pages.mjs does not register`,
			);
	}
};

export const runParams = (
	checkContext,
	{ readSettings, listParts = listBrowserScriptSourcePaths } = {},
) => {
	const buildSettingsResult = readCheckBuildSettings(checkContext, {
		readSettings,
	});
	if ("failure" in buildSettingsResult)
		return buildSettingsFailureReport("params", buildSettingsResult.failure);
	const { settingsByProduct: buildSettings } = buildSettingsResult;
	const { hasPath, root, selectedProducts, readFileText, buildCheckReport } =
		checkContext;
	const findings = [];
	let parametersRead = 0;
	let partsRead = 0;
	const soundParam = readSoundParam(checkContext);
	if (!soundParam)
		findings.push(
			`${SOUND}: holds no SOUND_PARAMETER, the name of the parameter the family's sound reads`,
		);
	for (const product of selectedProducts) {
		const pagesPath = resolveSourceRecordPath(
			join(
				root,
				REPOSITORY_LAYOUT.sourceFolder,
				product,
				REPOSITORY_LAYOUT.pageRegistry,
			),
			hasPath,
		);
		if (!hasPath(pagesPath)) continue;
		const registeredParameters = new Set(
			Object.values(readSourceRecord(readFileText(pagesPath)).pages).flatMap(
				(page) => Object.keys(page.params || {}),
			),
		);
		const scripts = buildSettings.get(product)?.scripts;
		const parts = scripts ? listParts(root, scripts) : [];
		parametersRead += registeredParameters.size;
		partsRead += parts.length;
		const readParameters = new Set();
		for (const part of parts)
			checkPart(part, readFileText(join(root, part)), {
				product,
				reads: readParameters,
				registered: registeredParameters,
				findings,
			});
		if (soundParam && !registeredParameters.has(soundParam))
			findings.push(
				`src/${product}/pages.mjs: registers no "${soundParam}", which the family's sound reads`,
			);
		if (soundParam) readParameters.add(soundParam);
		for (const name of registeredParameters)
			if (!readParameters.has(name))
				findings.push(
					`src/${product}/pages.mjs: registers "${name}", which no part of its script reads`,
				);
	}
	return buildCheckReport("params", findings, [
		[
			parametersRead,
			"registered parameters",
			"no pages.mjs registers a parameter",
		],
		[partsRead, "script parts", "no pages/config.mjs lists a script part"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runParams(context));
}
