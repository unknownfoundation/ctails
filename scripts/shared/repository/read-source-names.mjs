// Read source names and binding facts with their owning file and source line.
import { basename } from "node:path";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import {
	buildModuleBindings,
	listConstantStrings,
} from "../browser-bundles/read-module-bindings.mjs";
import { readSourceRole } from "./read-source-role.mjs";
import {
	readMarkupClassNames,
	readSelectorClassNames,
} from "../syntax/read-class-names.mjs";
import {
	parseScript,
	readMemberName,
	readScriptNodes,
	readString,
} from "../syntax/read-program.mjs";

const SCRIPT = /\.m?js$/;

const SETTINGS = /\/config\/|\/(?:[^/]+-)?(?:settings|config)\.mjs$/;

const PROPERTY_NAME = /--[a-zA-Z][\w-]*/g;

const EVENT_METHODS = new Set(["addEventListener", "removeEventListener"]);

const EVENT_CONSTRUCTORS = new Set(["Event", "CustomEvent"]);

const CALLABLE =
	/FunctionExpression|ArrowFunctionExpression|FunctionDeclaration/;

const STYLE_COMMENT = /\/\*[\s\S]*?\*\//g;

const LANGUAGE_METHODS = new Set([
	"constructor",
	"toString",
	"toJSON",
	"valueOf",
]);

const STORAGE_METHODS = ["getItem", "setItem", "removeItem", "key"];

const PATH_STRING_OPERATIONS = new Set([
	"resolve",
	"dirname",
	"join",
	"basename",
	"relative",
	"normalize",
	"extname",
]);

const readSite = (path) =>
	path.split("/").length > 2 ? path.split("/")[1] : "shared";

const readName = (node) => node?.name ?? readString(node);

function* readBindingNames(node) {
	if (!node) return;
	if (node.type === "Identifier") yield node;
	else if (node.type === "ObjectPattern") {
		for (const property of node.properties)
			yield* readBindingNames(property.value ?? property.argument);
	} else if (node.type === "ArrayPattern") {
		for (const value of node.elements) yield* readBindingNames(value);
	} else if (node.type === "AssignmentPattern" || node.type === "RestElement") {
		yield* readBindingNames(node.left ?? node.argument);
	}
}

const buildName = (path, kind, { name, line = 1, detail = "" }) => ({
	site: readSite(path),
	kind,
	name,
	path,
	line,
	role: readSourceRole(path),
	detail,
});

const isFrozenValue = (node, bindings) => {
	if (!node) return false;
	if (node.type === "Literal") return !node.regex;
	if (
		["TemplateLiteral", "UnaryExpression", "BinaryExpression"].includes(
			node.type,
		)
	)
		return true;
	if (
		node.type === "CallExpression" &&
		node.callee.type === "Identifier" &&
		bindings.constants.readLocalConstant(node.callee) === undefined
	) {
		const imported = bindings.imports.get(node.callee.name);
		if (
			imported?.source === "node:path" &&
			PATH_STRING_OPERATIONS.has(imported.name)
		)
			return true;
		if (imported?.source === "node:url" && imported.name === "fileURLToPath")
			return true;
	}
	if (node.type === "CallExpression" && node.callee.object?.name === "Object")
		return (
			readMemberName(node.callee) === "freeze" &&
			bindings.constants.readLocalConstant(node.callee.object) === undefined &&
			!bindings.imports.has("Object") &&
			["ArrayExpression", "ObjectExpression"].includes(node.arguments[0]?.type)
		);
	return false;
};

const readVariableShape = (variable, kind, bindings) => {
	if (CALLABLE.test(variable.init?.type ?? "")) return "callable";
	if (
		kind === "const" &&
		variable.id.type === "Identifier" &&
		isFrozenValue(variable.init, bindings)
	)
		return "frozen";
	return kind;
};

const readDeclarationNames = (declaration, isExported, { path, bindings }) => {
	const rows = [];
	const kind = isExported ? "export" : "binding";
	if (
		declaration.type === "FunctionDeclaration" ||
		declaration.type === "ClassDeclaration"
	) {
		if (declaration.id)
			rows.push(
				buildName(path, kind, {
					name: declaration.id.name,
					line: declaration.loc.start.line,
					detail:
						declaration.type === "FunctionDeclaration" ? "callable" : "class",
				}),
			);
	}
	for (const variable of declaration.declarations ?? []) {
		for (const identifier of readBindingNames(variable.id)) {
			const shape = readVariableShape(variable, declaration.kind, bindings);
			rows.push(
				buildName(path, kind, {
					name: identifier.name,
					line: identifier.loc.start.line,
					detail: shape,
				}),
			);
		}
	}
	return rows;
};

const readEvents = (node, bindings, modules) => {
	if (
		(node.type === "CallExpression" &&
			EVENT_METHODS.has(readMemberName(node.callee))) ||
		(node.type === "NewExpression" && EVENT_CONSTRUCTORS.has(node.callee.name))
	) {
		const argument = node.arguments[0];
		const names = [
			...new Set(
				[
					readString(argument),
					...listConstantStrings(argument, bindings, modules),
				].filter(Boolean),
			),
		];
		return names.length ? names : ["<computed event>"];
	}
	return [];
};

const isProtocolMethod = (name, parent) =>
	LANGUAGE_METHODS.has(name) ||
	(STORAGE_METHODS.includes(name) &&
		STORAGE_METHODS.every((method) =>
			parent.properties?.some(({ key }) => readName(key) === method),
		));

const readNamedMethod = (path, node, parent) => {
	if (
		!["Property", "MethodDefinition"].includes(node.type) ||
		node.computed ||
		!CALLABLE.test(node.value?.type ?? "") ||
		["get", "set"].includes(node.kind)
	)
		return [];
	const name = readName(node.key);
	return name && !isProtocolMethod(name, parent)
		? [
				buildName(
					path,
					node.type === "MethodDefinition" || node.method
						? "method"
						: "callback-field",
					{ name, line: node.loc.start.line, detail: "callable" },
				),
			]
		: [];
};

const readNodeBindings = ({ node, parent }, { path, bindings }) => {
	const line = node.loc.start.line;
	const rows = [];
	if (
		["VariableDeclaration", "FunctionDeclaration", "ClassDeclaration"].includes(
			node.type,
		)
	)
		rows.push(
			...readDeclarationNames(node, parent.type === "ExportNamedDeclaration", {
				path,
				bindings,
			}),
		);
	if (node.type === "ExportSpecifier")
		rows.push(
			buildName(path, "export", {
				name: readName(node.exported),
				line,
				detail: "alias",
			}),
		);
	if (node.type === "ExportDefaultDeclaration")
		rows.push(
			buildName(path, "export", { name: "default", line, detail: "default" }),
		);
	if (node.type === "FunctionExpression" && node.id)
		rows.push(
			buildName(path, "binding", {
				name: node.id.name,
				line,
				detail: "callable",
			}),
		);
	rows.push(...readNamedMethod(path, node, parent));
	if (node.type.includes("Function")) {
		for (const parameter of node.params.flatMap((pattern) => [
			...readBindingNames(pattern),
		]))
			rows.push(
				buildName(path, "binding", {
					name: parameter.name,
					line: parameter.loc.start.line,
					detail: "parameter",
				}),
			);
	}
	return rows;
};

const readNodeNames = (path, node, { bindings, modules }) => {
	const line = node.loc.start.line;
	const rows = readEvents(node, bindings, modules).map((name) =>
		buildName(path, "event", { name, line }),
	);
	if (SETTINGS.test(path) && node.type === "Property" && !node.computed) {
		const name = readName(node.key);
		if (name) rows.push(buildName(path, "setting", { name, line }));
	}
	if (node.type === "Literal" || node.type === "TemplateElement") {
		const value = readString(node) ?? node.value?.cooked;
		if (value)
			for (const [name] of value.matchAll(PROPERTY_NAME))
				rows.push(buildName(path, "custom-property", { name, line }));
	}
	return rows;
};

const readMarkupNames = ({ path, source }) =>
	[...readMarkupClassNames(source, path)].map(({ name, line, reason }) =>
		buildName(path, name ? "class" : "class-unresolved", {
			name: name ?? "<computed class>",
			line,
			detail: reason,
		}),
	);

const readScriptNames = (file, modules) => {
	const { path } = file;
	const bindings = modules.get(path);
	const rows = [];
	for (const { node, parent } of readScriptNodes(bindings.module))
		rows.push(
			...readNodeBindings({ node, parent }, { path, bindings }),
			...readNodeNames(path, node, { bindings, modules }),
		);
	return rows.concat(readMarkupNames(file));
};

const readStyleNames = ({ path, source }) => {
	const cleaned = source.replace(STYLE_COMMENT, (comment) =>
		comment.replace(/[^\n]/g, " "),
	);
	return [
		...[...readSelectorClassNames(source)].map(({ name, line }) =>
			buildName(path, "class", { name, line }),
		),
		...[...cleaned.matchAll(PROPERTY_NAME)].map(({ 0: name, index }) =>
			buildName(path, "custom-property", {
				name,
				line: cleaned.slice(0, index).split("\n").length,
			}),
		),
	];
};

const readStorageNames = ({ path, source }) =>
	readSourceRecord(source).keys.flatMap((entry) => {
		const site = entry.key.startsWith("cloud")
			? entry.key.split(".")[0]
			: "shared";
		return [
			{
				...buildName(path, "storage-key", {
					name: entry.key,
					detail: entry.holds,
				}),
				site,
			},
			...(entry.retired ?? []).map((name) => ({
				...buildName(path, "storage-retired-key", { name, detail: entry.key }),
				site,
			})),
		];
	});

const readFileNames = (file, modules) => {
	const { path } = file;
	if (SCRIPT.test(path)) return readScriptNames(file, modules);
	if (path.endsWith(".css")) return readStyleNames(file);
	if (path.endsWith(".html") || path.endsWith(".svg"))
		return readMarkupNames(file);
	return [];
};

export const readSourceNames = (files, storageRegistry) => {
	const modules = new Map(
		files
			.filter(({ path }) => SCRIPT.test(path))
			.map(({ path, source }) => [
				path,
				buildModuleBindings(parseScript(source, path), path),
			]),
	);
	const rows = [];
	for (const file of files) {
		const { path } = file;
		rows.push(
			buildName(path, "file", { name: basename(path) }),
			...readFileNames(file, modules),
		);
		if (path === storageRegistry) rows.push(...readStorageNames(file));
	}
	return rows;
};
