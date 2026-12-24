// Lexical bindings and literal constant values shared by the browser source checks.
import { posix } from "node:path";

const readImportedBindings = (module, file) => {
	const imports = new Map();

	for (const statement of module.body.filter(
		(node) => node.type === "ImportDeclaration",
	)) {
		const address = statement.source.value;
		const source = address.startsWith(".")
			? posix.join(posix.dirname(file), address)
			: address;
		for (const specifier of statement.specifiers) {
			imports.set(specifier.local.name, {
				source,
				name:
					specifier.imported?.name ??
					(specifier.type === "ImportNamespaceSpecifier" ? "*" : "default"),
			});
		}
	}

	return imports;
};

const listBindingNames = (pattern) => {
	if (!pattern) return [];
	if (pattern.type === "Identifier") return [pattern.name];
	if (pattern.type === "RestElement") return listBindingNames(pattern.argument);
	if (pattern.type === "AssignmentPattern")
		return listBindingNames(pattern.left);
	if (pattern.type === "ArrayPattern")
		return pattern.elements.flatMap(listBindingNames);
	if (pattern.type === "ObjectPattern")
		return pattern.properties.flatMap((property) =>
			listBindingNames(property.value ?? property.argument),
		);

	return [];
};

const writeDeclarationBindings = (node, scope) => {
	let functionScope = scope;

	if (node.kind === "var")
		while (functionScope.parent && !functionScope.isFunction)
			functionScope = functionScope.parent;
	for (const { id, init: initializer } of node.declarations) {
		for (const name of listBindingNames(id))
			functionScope.names.set(
				name,
				node.kind === "const" && id.type === "Identifier" ? initializer : null,
			);
	}
};

const writeScopeBindings = (node, scope, parent) => {
	if (
		node.id &&
		(node.type === "FunctionDeclaration" || node.type === "ClassDeclaration")
	)
		parent.names.set(node.id.name, null);
	if (node.type.includes("Function")) {
		if (node.id) scope.names.set(node.id.name, null);
		for (const name of node.params.flatMap(listBindingNames))
			scope.names.set(name, null);
	}
	if (node.type === "CatchClause")
		for (const name of listBindingNames(node.param))
			scope.names.set(name, null);
	if (node.type === "VariableDeclaration")
		writeDeclarationBindings(node, scope);
};

// Resolve calls against the complete scope map so a shadowing binding hides its parent.
const buildLexicalConstants = (module) => {
	const moduleScope = { names: new Map(), node: module };
	const scopes = new WeakMap();
	const readBranch = (node, parent) => {
		if (!node || typeof node.type !== "string") return;

		const isFunction = node.type.includes("Function");
		const createsScope =
			isFunction ||
			[
				"BlockStatement",
				"CatchClause",
				"ForStatement",
				"ForInStatement",
				"ForOfStatement",
				"SwitchStatement",
			].includes(node.type);
		const scope = createsScope
			? { names: new Map(), parent, isFunction, node }
			: parent;

		writeScopeBindings(node, scope, parent);
		scopes.set(node, scope);
		for (const value of Object.values(node)) {
			for (const child of Array.isArray(value) ? value : [value])
				readBranch(child, scope);
		}
	};

	readBranch(module, moduleScope);

	const findDeclarationScope = (identifier) => {
		for (let scope = scopes.get(identifier); scope; scope = scope.parent) {
			if (scope.names.has(identifier.name)) return scope;
		}
	};

	return {
		module: moduleScope.names,
		isModuleBinding(identifier) {
			return findDeclarationScope(identifier) === moduleScope;
		},
		readLocalConstant(identifier) {
			return findDeclarationScope(identifier)?.names.get(identifier.name);
		},
		findBindingScope(identifier) {
			return findDeclarationScope(identifier)?.node;
		},
	};
};

export const buildModuleBindings = (module, file) => {
	return {
		module,
		constants: buildLexicalConstants(module),
		imports: readImportedBindings(module, file),
	};
};

export const readMemberProperty = (node) => {
	if (node?.type === "MemberExpression") {
		if (node.computed) {
			return node.property.value;
		}
		return node.property.name;
	}
};

export const findImportedBinding = (identifier, bindings) => {
	if (
		identifier?.type !== "Identifier" ||
		bindings.constants.readLocalConstant(identifier) !== undefined
	)
		return;

	return bindings.imports.get(identifier.name);
};

const listConstantValues = (
	argument,
	bindings,
	{ modules, visited = new Set() },
) => {
	if (!argument || visited.has(argument)) return [];

	const visitedArguments = new Set([...visited, argument]);

	if (argument.type === "Identifier") {
		const local = bindings.constants.readLocalConstant(argument);
		if (local !== undefined)
			return listConstantValues(local, bindings, {
				modules,
				visited: visitedArguments,
			});
		const imported = findImportedBinding(argument, bindings);
		const source = modules.get(imported?.source);

		return source
			? listConstantValues(source.constants.module.get(imported.name), source, {
					modules,
					visited: visitedArguments,
				})
			: [];
	}
	if (argument.type === "MemberExpression") {
		const name = readMemberProperty(argument);
		if (typeof name !== "string") return [];
		const imported = findImportedBinding(argument.object, bindings);
		if (imported?.name === "*") {
			const source = modules.get(imported.source);

			return source
				? listConstantValues(source.constants.module.get(name), source, {
						modules,
						visited: visitedArguments,
					})
				: [];
		}

		return listConstantValues(argument.object, bindings, {
			modules,
			visited: visitedArguments,
		}).flatMap(({ node, scope }) => {
			if (node.type !== "ObjectExpression") return [];

			const property = node.properties.findLast(
				(memberProperty) =>
					memberProperty.type === "Property" &&
					(memberProperty.computed
						? memberProperty.key.value
						: (memberProperty.key.name ?? memberProperty.key.value)) === name,
			);

			return listConstantValues(property?.value, scope, {
				modules,
				visited: visitedArguments,
			});
		});
	}
	if (argument.type === "ConditionalExpression") {
		return [argument.consequent, argument.alternate].flatMap((value) =>
			listConstantValues(value, bindings, {
				modules,
				visited: visitedArguments,
			}),
		);
	}
	if (
		argument.type === "CallExpression" &&
		readMemberProperty(argument.callee) === "freeze" &&
		argument.callee.object?.name === "Object" &&
		bindings.constants.readLocalConstant(argument.callee.object) ===
			undefined &&
		!bindings.imports.has("Object")
	) {
		return listConstantValues(argument.arguments[0], bindings, {
			modules,
			visited: visitedArguments,
		});
	}

	return [{ node: argument, scope: bindings }];
};

export const listConstantStrings = (argument, bindings, modules) => {
	return listConstantValues(argument, bindings, { modules }).flatMap(
		({ node }) =>
			node.type === "Literal" && typeof node.value === "string"
				? [node.value]
				: [],
	);
};
