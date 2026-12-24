import {
	buildModuleBindings,
	findImportedBinding,
} from "../../shared/browser-bundles/read-module-bindings.mjs";
import { parseScript } from "../../shared/syntax/read-program.mjs";

const KEYBOARD_INITIALIZER_NAME =
	/^(?:start[A-Z][A-Za-z]*Page$|initialize[A-Z])/;

const listFunctionDeclarations = (program) =>
	program.body
		.map((node) =>
			node.type === "ExportNamedDeclaration" ? node.declaration : node,
		)
		.filter((declaration) => declaration?.type === "FunctionDeclaration");

const listInitializerExports = (program) => {
	return program.body
		.flatMap((node) => {
			if (node.type !== "ExportNamedDeclaration" || node.source) return [];
			if (node.declaration?.type === "FunctionDeclaration")
				return [{ name: node.declaration.id.name, local: node.declaration.id }];
			return node.specifiers.map(({ exported, local }) => ({
				name: exported.name,
				local,
			}));
		})
		.filter(({ name }) => KEYBOARD_INITIALIZER_NAME.test(name));
};

export const readKeyboardInitializer = (core, source, readPart) => {
	const program = parseScript(source, core);
	const exposed = listInitializerExports(program);
	if (exposed.length !== 1) return;
	const [{ name, local }] = exposed;
	const imported = findImportedBinding(
		local,
		buildModuleBindings(program, core),
	);
	const module = imported?.source ?? core;
	const declarationName = imported?.name ?? local.name;
	const owner = imported ? readPart(module) : source;
	if (owner === undefined) return;
	const declarations = imported ? parseScript(owner, module) : program;
	const declaration = listFunctionDeclarations(declarations).find(
		(candidate) => candidate.id.name === declarationName,
	);
	if (declaration) return { name, declaration, module };
};
