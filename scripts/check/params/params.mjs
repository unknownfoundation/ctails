// Bundles use registered query keys so a page’s address and script cannot disagree.
// Usage: [<site>] [--root=<folder>]
import { readSoundParameterName } from "../../shared/browser-bundles/build-sound-script.mjs";
import { findAddressProblem } from "../../../src/shared/build/review-addresses.mjs";
import { join } from "node:path";
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";
import { resolveSourceRecordPath } from "../../../src/shared/build/source-record.mjs";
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
import { readParameterUses } from "./read-parameter-uses.mjs";
import { SOUND } from "./settings.mjs";

const HTTP_URL_PREFIX = /^https?:\/\//;

const PARAM_NAME = /^[A-Za-z][A-Za-z-]*$/;

const ADDRESS_PARAM = /[?&]([a-z][a-z-]*)=/;

const ADDRESS_OBJECTS = new Set(["params", "parameters", "address", "p"]);

const READ_METHODS = new Set(["get", "has"]);

const hasParameterValues = (values) => {
	if (typeof values === "string") return Boolean(values.trim());
	return (
		values !== null &&
		typeof values === "object" &&
		!Array.isArray(values) &&
		Object.keys(values).length > 0 &&
		Object.entries(values).every(
			([name, word]) => name && typeof word === "string" && word.trim(),
		)
	);
};

const checkRegistryEntries = (pages, registry, { findings, hasSource }) => {
	for (const [page, declaration] of Object.entries(pages)) {
		for (const [name, contract] of Object.entries(declaration.params ?? {})) {
			if (
				!(
					hasParameterValues(contract?.values) &&
					Array.isArray(contract.readers) &&
					contract.readers.length &&
					Array.isArray(contract.writers)
				)
			) {
				findings.push(
					`${registry}: ${page} parameter "${name}" needs values, readers and writers`,
				);
				continue;
			}
			for (const source of [...contract.readers, ...contract.writers]) {
				if (typeof source !== "string" || !hasSource(source.split("#")[0]))
					findings.push(
						`${registry}: ${page} parameter "${name}" names a missing reader or writer: ${source}`,
					);
			}
		}
	}
};

const checkSourceUses = (part, modules, { product, registered, findings }) => {
	for (const { name, line } of readParameterUses(modules.get(part), modules)) {
		if (!registered.has(name))
			findings.push(
				`${part}:${line}: query parameter "${name}" is absent from src/${product}/page-registry.mjs`,
			);
	}
};

const readSoundParam = ({
	root,
	hasPath,
	readFileText,
	discoveredProducts,
}) => {
	const registries = [];
	for (const product of discoveredProducts) {
		const path = resolveSourceRecordPath(
			join(
				root,
				REPOSITORY_LAYOUT.sourceFolder,
				product,
				REPOSITORY_LAYOUT.pageRegistry,
			),
			hasPath,
		);
		if (hasPath(path)) registries.push(readPageRegistry(path, readFileText));
	}
	return readSoundParameterName(root, SOUND, registries);
};

const readSettingsParameterScopes = (nodes, constants) => {
	const scopes = new Map();
	for (const { node, parent } of nodes) {
		if (node.type !== "VariableDeclarator" || parent.kind !== "const") continue;
		const { id, init } = node;
		if (id.type !== "ObjectPattern" || init?.name !== "settings") continue;
		for (const property of id.properties) {
			if (
				!property.computed &&
				property.key?.name === "params" &&
				property.value?.type === "Identifier"
			) {
				const name = property.value.name;
				if (!scopes.has(name)) scopes.set(name, new Set());
				scopes.get(name).add(constants.findBindingScope(property.value));
			}
		}
	}
	return scopes;
};

const isRegisteredParameter = (node, constants, scopes) =>
	node.type === "MemberExpression" &&
	(["PARAM", "reviewParameters", "parameterNames"].includes(node.object.name) ||
		scopes.get(node.object.name)?.has(constants.findBindingScope(node.object)));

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
				`${part}: reads ${node.object.name}.${name}, which src/${product}/page-registry.mjs does not register`,
			);
	}
};

const readParameterModules = (context, { productFolder, pagesPath, parts }) => {
	const { root, listCheckFiles, resolveRelativePath, readFileText } = context;
	const sources = listCheckFiles(productFolder, (name) =>
		name.endsWith(".mjs"),
	).map(resolveRelativePath);
	return new Map(
		[...new Set([...sources, ...parts])]
			.filter((path) => path !== resolveRelativePath(pagesPath))
			.map((path) => [
				path,
				buildModuleBindings(
					parseScript(readFileText(join(root, path)), path),
					path,
				),
			]),
	);
};

const PARAMETER_READER = /^read[A-Z]\w+ParameterNames$/;

const checkRecordedAddresses = (pages, records, { path, findings }) => {
	for (const { page, state } of records) {
		const query = new URL(state || "", "https://site.invalid/").searchParams;
		const parameters = Object.entries(pages[page]?.params ?? {}).map(
			([name, contract]) => ({ ...contract, name }),
		);
		const problem = findAddressProblem(query, parameters);
		if (problem) findings.push(`${path}: ${page}${state}: ${problem}`);
	}
};

const checkPreparedReads = (path, module, { reads, registered, findings }) => {
	if (!path.includes("/build/")) return;
	// Prepared positions consume some registered parameters only while the site is built.
	for (const { node } of readScriptNodes(module)) {
		if (
			node.type !== "MemberExpression" ||
			!PARAMETER_READER.test(node.object.callee?.name)
		)
			continue;
		const name = readMemberName(node);
		if (!name) continue;
		reads.add(name);
		if (!registered.has(name))
			findings.push(`${path}: reads unregistered parameter "${name}"`);
	}
};

const checkProductParameters = (
	product,
	context,
	{ findings, soundParam, listParts, scripts },
) => {
	const { root, hasPath, readFileText, resolveRelativePath } = context;
	const productFolder = join(root, REPOSITORY_LAYOUT.sourceFolder, product);
	const pagesPath = resolveSourceRecordPath(
		join(productFolder, REPOSITORY_LAYOUT.pageRegistry),
		hasPath,
	);
	if (!hasPath(pagesPath)) return { parameters: 0, parts: 0 };
	const {
		pages,
		states,
		animations = [],
	} = readPageRegistry(pagesPath, readFileText);
	checkRegistryEntries(pages, resolveRelativePath(pagesPath), {
		findings,
		hasSource: (path) => hasPath(join(root, path)),
	});
	checkRecordedAddresses(pages, [...states, ...animations], {
		path: resolveRelativePath(pagesPath),
		findings,
	});
	const registered = new Set(
		Object.values(pages).flatMap((page) => Object.keys(page.params || {})),
	);
	const parts = scripts ? listParts(root, scripts) : [];
	const reads = new Set();
	for (const part of parts)
		checkPart(part, readFileText(join(root, part)), {
			product,
			reads,
			registered,
			findings,
		});
	const modules = readParameterModules(context, {
		productFolder,
		pagesPath,
		parts,
	});
	for (const path of modules.keys()) {
		checkSourceUses(path, modules, { product, registered, findings });
		checkPreparedReads(path, modules.get(path).module, {
			reads,
			registered,
			findings,
		});
	}
	if (
		soundParam &&
		!Object.values(pages).some((page) =>
			page.params?.[soundParam]?.readers?.includes(SOUND),
		)
	)
		findings.push(
			`src/${product}/page-registry.mjs: registers no "${soundParam}", which the family's sound reads`,
		);
	if (soundParam) reads.add(soundParam);
	for (const name of registered)
		if (!reads.has(name))
			findings.push(
				`src/${product}/page-registry.mjs: registers "${name}", which no part of its script reads`,
			);
	return { parameters: registered.size, parts: parts.length };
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
	const { selectedProducts, buildCheckReport } = checkContext;
	const findings = [];
	let parametersRead = 0;
	let partsRead = 0;
	let soundParam;
	try {
		soundParam = readSoundParam(checkContext);
	} catch (error) {
		findings.push(
			error.message.charAt(0).toLowerCase() + error.message.slice(1),
		);
	}
	for (const product of selectedProducts) {
		const counts = checkProductParameters(product, checkContext, {
			findings,
			soundParam,
			listParts,
			scripts: buildSettings.get(product)?.scripts,
		});
		parametersRead += counts.parameters;
		partsRead += counts.parts;
	}
	return buildCheckReport("params", findings, [
		[
			parametersRead,
			"registered parameters",
			"no page-registry.mjs registers a parameter",
		],
		[partsRead, "script parts", "no build/config.mjs lists a script part"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runParams(context));
}
