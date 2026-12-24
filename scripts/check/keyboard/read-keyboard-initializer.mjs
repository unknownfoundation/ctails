import {
	buildModuleBindings,
	findImportedBinding,
} from "../../shared/browser-bundles/read-module-bindings.mjs";
import { parseScript } from "../../shared/syntax/read-program.mjs";

const KEYBOARD_INITIALIZER_NAME =
	/^(?:start[A-Z][A-Za-z]*Page$|initialize[A-Z]|writeQuizPageBindings$|buildReferencePageBindings$)/;

const readCallableDeclarations = (declaration) => {
	if (declaration?.type === "FunctionDeclaration") return [declaration];
	if (
		declaration?.type !== "VariableDeclaration" ||
		declaration.kind !== "const"
	)
		return [];
	return declaration.declarations.flatMap(({ id, init }) =>
		id.type === "Identifier" && init?.type === "ArrowFunctionExpression"
			? [{ id, body: init.body }]
			: [],
	);
};

const listInitializerExports = (program) => {
	return program.body
		.flatMap((node) => {
			if (node.type !== "ExportNamedDeclaration" || node.source) return [];
			if (node.declaration)
				return readCallableDeclarations(node.declaration).map(({ id }) => ({
					name: id.name,
					local: id,
				}));
			return node.specifiers.map(({ exported, local }) => ({
				name: exported.name,
				local,
			}));
		})
		.filter(({ name }) => KEYBOARD_INITIALIZER_NAME.test(name));
};

export const listCallableDeclarations = (program) =>
	program.body.flatMap((node) =>
		readCallableDeclarations(
			node.type === "ExportNamedDeclaration" ? node.declaration : node,
		),
	);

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
	const declaration = listCallableDeclarations(declarations).find(
		(candidate) => candidate.id.name === declarationName,
	);
	if (declaration) return { name, declaration, module };
};
