// Bundles use registered query keys so a page’s address and script cannot disagree.
// Usage: [<site>] [--root=<folder>]

import { join } from "node:path";
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { listBrowserScriptSourcePaths } from "../../shared/browser-bundles/list-browser-modules.mjs";
import { buildModuleBindings } from "../../shared/browser-bundles/read-module-bindings.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import {
	parseScript,
	readMemberName,
	readScriptNodes,
	readString,
} from "../../shared/syntax/read-program.mjs";
import {
	buildSettingsFailureReport,
	readCheckBuildSettings,
} from "../build-settings/read-build-settings.mjs";
import { SOUND } from "./settings.mjs";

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

const readSettingsParameterScopes = (nodes, constants) => {
	const scopes = new Set();
	for (const { node, parent } of nodes) {
		if (node.type !== "VariableDeclarator" || parent.kind !== "const") continue;
		const { id, init } = node;
		if (id.type !== "ObjectPattern" || init?.name !== "settings") continue;
		for (const property of id.properties) {
			if (
				!property.computed &&
				property.key?.name === "params" &&
				property.value?.name === "params"
			)
				scopes.add(constants.findBindingScope(property.value));
		}
	}
	return scopes;
};

const isRegisteredParameter = (node, constants, scopes) =>
	node.type === "MemberExpression" &&
	(node.object.name === "PARAM" ||
		(node.object.name === "params" &&
			scopes.has(constants.findBindingScope(node.object))));

const checkPart = (part, source, { product, reads, registered, findings }) => {
	const program = parseScript(source, part);
	const nodes = [...readScriptNodes(program)];
	const { constants } = buildModuleBindings(program, part);
	const parameterScopes = readSettingsParameterScopes(nodes, constants);
	for (const { node } of nodes) {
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
		if (!isRegisteredParameter(node, constants, parameterScopes)) continue;
		const name = readMemberName(node);
		if (!(name && PARAM_NAME.test(name))) continue;
		reads.add(name);
		if (!registered.has(name))
			findings.push(
				`${part}: reads ${node.object.name}.${name}, which src/${product}/pages.mjs does not register`,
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
