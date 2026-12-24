// Resolve only static cue references so the check can link each call to a declared sound.
import { createRequire } from "node:module";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { listSyntaxNodes } from "./list-syntax-nodes.mjs";
import {
	listConstantStrings,
	findImportedBinding,
	readMemberProperty,
	buildModuleBindings,
} from "./read-module-bindings.mjs";

const require = createRequire(import.meta.url);

const readSoundBindings = (files, readSource) => {
	const { parse } = require("acorn");

	return new Map(
		files.map((file) => {
			const module = parse(readSource(file), {
				ecmaVersion: "latest",
				sourceType: "module",
			});

			return [file, buildModuleBindings(module, file)];
		}),
	);
};

const isSoundCall = (callee, bindings) => {
	if (callee.type === "Identifier") {
		if (findImportedBinding(callee, bindings)?.name === "play") return true;
		if (callee.name !== "play") return false;
		if (bindings.constants.readLocalConstant(callee) === undefined)
			return !bindings.imports.has(callee.name);

		if (!bindings.constants.isModuleBinding(callee)) return false;
		const declaration = bindings.module.body.find((node) => {
			const declared =
				node.type === "ExportNamedDeclaration" ? node.declaration : node;
			return (
				(declared?.type === "FunctionDeclaration" &&
					declared.id.name === "play") ||
				(declared?.type === "VariableDeclaration" &&
					declared.kind === "const" &&
					declared.declarations.some(
						({ id, init }) =>
							id.type === "Identifier" &&
							id.name === "play" &&
							init?.type === "ArrowFunctionExpression",
					))
			);
		});
		return Boolean(
			declaration &&
				(declaration.type === "ExportNamedDeclaration" ||
					bindings.module.body.some(
						(node) =>
							node.type === "ExportNamedDeclaration" &&
							node.source === null &&
							node.specifiers.some(({ local }) => local.name === "play"),
					)),
		);
	}
	if (
		readMemberProperty(callee) !== "play" ||
		callee.object.type !== "Identifier"
	)
		return false;

	const owner = findImportedBinding(callee.object, bindings);

	return (
		owner?.name === "*" ||
		owner?.name === "sound" ||
		(callee.object.name === "sound" &&
			bindings.constants.readLocalConstant(callee.object) === undefined &&
			!owner)
	);
};

export function* readSoundCues(
	root,
	files,
	readSource = (file) => buildSourceFileReader(root).read(file, "utf8"),
) {
	const modules = readSoundBindings(files, readSource);

	for (const [file, bindings] of modules) {
		for (const node of listSyntaxNodes(bindings.module)) {
			if (node.type !== "CallExpression" || !isSoundCall(node.callee, bindings))
				continue;
			for (const name of listConstantStrings(
				node.arguments[0],
				bindings,
				modules,
			)) {
				yield { file, name };
			}
		}
	}
}
