import { parse } from "acorn";
import { dirname, join, posix } from "node:path";

const bindFixtureNames = (pattern) => {
	switch (pattern.type) {
		case "Identifier":
			return [pattern.name];
		case "ObjectPattern":
			return pattern.properties.flatMap((property) =>
				bindFixtureNames(property.value),
			);
		default:
			throw new Error(
				`Unsupported binding in a keyboard fixture: ${pattern.type}`,
			);
	}
};

const listDeclaredNames = (node) =>
	node.type === "VariableDeclaration"
		? node.declarations.flatMap(({ id }) => bindFixtureNames(id))
		: [node.id.name];

const readFixtureModule = (source) =>
	parse(source, { ecmaVersion: "latest", sourceType: "module" });

const listFixtureExports = (source) =>
	readFixtureModule(source).body.flatMap((node) => {
		if (node.type === "ExportNamedDeclaration") {
			if (node.declaration) {
				return listDeclaredNames(node.declaration);
			}
			return node.specifiers.map(({ exported }) => exported.name);
		}
		return [];
	});

const readFixtureImport = (node, index, address) => {
	const load = `require(${JSON.stringify(address)})`;
	if (!node.specifiers.length) return `${load};`;

	const binding = `fixtureImport${index}`;
	return [
		`const ${binding} = ${load};`,
		...node.specifiers.map((specifier) => {
			const value =
				specifier.type === "ImportNamespaceSpecifier"
					? `Object.fromEntries(Object.keys(${binding}).map((key) => [key, ${binding}[key]]))`
					: binding +
						"[" +
						JSON.stringify(specifier.imported?.name ?? "default") +
						"]";
			return `const ${specifier.local.name} = ${value};`;
		}),
	].join("\n");
};

const compileFixtureModule = (source, resolveImport) =>
	readFixtureModule(source)
		.body.map((node, index) => {
			if (node.type === "ImportDeclaration")
				return readFixtureImport(node, index, resolveImport(node.source.value));
			if (node.type === "ExportNamedDeclaration") {
				const declaration = node.declaration;
				const exports = declaration
					? listDeclaredNames(declaration).map((name) => [name, name])
					: node.specifiers.map(({ local, exported }) => [
							exported.name,
							local.name,
						]);
				const output = exports.map(
					([name, value]) =>
						`module.exports[${JSON.stringify(name)}] = ${value};`,
				);
				if (declaration)
					output.unshift(source.slice(declaration.start, declaration.end));
				return output.join("\n");
			}
			return source.slice(node.start, node.end);
		})
		.join("\n");

const compileFixtureEntry = (source) =>
	compileFixtureModule(source, (path) => path);

export const buildFixtureKeyboardCompiler = (context, listParts) => ({
	readExports: listFixtureExports,
	compileEntry: compileFixtureEntry,
	readFile: context.readFileText,
	compileRefused: ({ root, entry, readInstrumented }) => {
		const modules = listParts(root, { entry }).map((part) => {
			const file = join(root, part);
			const source = readInstrumented(file) ?? context.readFileText(file);
			const compiled = compileFixtureModule(source, (path) =>
				posix.join(dirname(part), path),
			);
			return `${JSON.stringify(part)}: (module, require) => {\n${compiled}\n}`;
		});
		return `
			const fixtureModules = { ${modules.join(",\n")} };
			const loadedModules = new Map();
			const loadFixtureModule = (path) => {
				if (!loadedModules.has(path)) {
					const module = { exports: {} };
					loadedModules.set(path, module);
					fixtureModules[path](module, loadFixtureModule);
				}
				return loadedModules.get(path).exports;
			};
			globalThis.finished = loadFixtureModule(${JSON.stringify(entry)}).startPage(settings);
		`;
	},
});
