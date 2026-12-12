// Lexical bindings and literal constant values shared by the browser source checks.
import { posix } from "node:path";

function importedBindings(module, file) {
	const imports = new Map();
	for (const statement of module.body.filter(
		(node) => node.type === "ImportDeclaration",
	)) {
		const source = posix.join(posix.dirname(file), statement.source.value);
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
}

function bindingNames(pattern) {
	if (!pattern) return [];
	if (pattern.type === "Identifier") return [pattern.name];
	if (pattern.type === "RestElement") return bindingNames(pattern.argument);
	if (pattern.type === "AssignmentPattern") return bindingNames(pattern.left);
	if (pattern.type === "ArrayPattern")
		return pattern.elements.flatMap(bindingNames);
	if (pattern.type === "ObjectPattern")
		return pattern.properties.flatMap((property) =>
			bindingNames(property.value ?? property.argument),
		);
	return [];
}

function rememberDeclarations(node, scope) {
	if (node.kind === "var")
		while (scope.parent && !scope.isFunction) scope = scope.parent;
	for (const { id, init } of node.declarations) {
		for (const name of bindingNames(id))
			scope.names.set(
				name,
				node.kind === "const" && id.type === "Identifier" ? init : null,
			);
	}
}

function rememberScopeBindings(node, scope, parent) {
	if (node.type === "FunctionDeclaration" || node.type === "ClassDeclaration")
		parent.names.set(node.id.name, null);
	if (node.type.includes("Function")) {
		if (node.id) scope.names.set(node.id.name, null);
		for (const name of node.params.flatMap(bindingNames))
			scope.names.set(name, null);
	}
	if (node.type === "CatchClause")
		for (const name of bindingNames(node.param)) scope.names.set(name, null);
	if (node.type === "VariableDeclaration") rememberDeclarations(node, scope);
}

// The scope map is complete before resolving any call: a shadowing binding never falls through
// to a same-named constant in its parent, even if the shadow is not itself a string constant.
function lexicalConstants(module) {
	const moduleScope = { names: new Map() };
	const scopes = new WeakMap();
	function visit(node, parent) {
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
			? { names: new Map(), parent, isFunction }
			: parent;
		rememberScopeBindings(node, scope, parent);
		scopes.set(node, scope);
		for (const value of Object.values(node)) {
			for (const child of Array.isArray(value) ? value : [value])
				visit(child, scope);
		}
	}
	visit(module, moduleScope);
	return {
		module: moduleScope.names,
		isModuleBinding(identifier) {
			for (let scope = scopes.get(identifier); scope; scope = scope.parent) {
				if (scope.names.has(identifier.name)) return scope === moduleScope;
			}
			return false;
		},
		local(identifier) {
			for (let scope = scopes.get(identifier); scope; scope = scope.parent) {
				if (scope.names.has(identifier.name))
					return scope.names.get(identifier.name);
			}
			return undefined;
		},
	};
}

export function moduleBindings(module, file) {
	return {
		module,
		constants: lexicalConstants(module),
		imports: importedBindings(module, file),
	};
}

export function memberProperty(node) {
	return node?.type === "MemberExpression"
		? node.computed
			? node.property.value
			: node.property.name
		: undefined;
}

export function importedBinding(identifier, bindings) {
	if (
		identifier?.type !== "Identifier" ||
		bindings.constants.local(identifier) !== undefined
	)
		return undefined;
	return bindings.imports.get(identifier.name);
}

function constantValues(argument, bindings, modules, visited = new Set()) {
	if (!argument || visited.has(argument)) return [];
	const next = new Set([...visited, argument]);
	if (argument.type === "Identifier") {
		const local = bindings.constants.local(argument);
		if (local !== undefined)
			return constantValues(local, bindings, modules, next);
		const imported = importedBinding(argument, bindings);
		const source = modules.get(imported?.source);
		return source
			? constantValues(
					source.constants.module.get(imported.name),
					source,
					modules,
					next,
				)
			: [];
	}
	if (argument.type === "MemberExpression") {
		const name = memberProperty(argument);
		if (typeof name !== "string") return [];
		const imported = importedBinding(argument.object, bindings);
		if (imported?.name === "*") {
			const source = modules.get(imported.source);
			return source
				? constantValues(
						source.constants.module.get(name),
						source,
						modules,
						next,
					)
				: [];
		}
		return constantValues(argument.object, bindings, modules, next).flatMap(
			({ node, scope }) => {
				if (node.type !== "ObjectExpression") return [];
				const property = node.properties.findLast(
					(property) =>
						property.type === "Property" &&
						(property.computed
							? property.key.value
							: (property.key.name ?? property.key.value)) === name,
				);
				return constantValues(property?.value, scope, modules, next);
			},
		);
	}
	if (argument.type === "ConditionalExpression") {
		return [argument.consequent, argument.alternate].flatMap((value) =>
			constantValues(value, bindings, modules, next),
		);
	}
	if (
		argument.type === "CallExpression" &&
		memberProperty(argument.callee) === "freeze" &&
		argument.callee.object?.name === "Object" &&
		bindings.constants.local(argument.callee.object) === undefined &&
		!bindings.imports.has("Object")
	) {
		return constantValues(argument.arguments[0], bindings, modules, next);
	}
	return [{ node: argument, scope: bindings }];
}

export function constantStrings(argument, bindings, modules) {
	return constantValues(argument, bindings, modules).flatMap(({ node }) =>
		node.type === "Literal" && typeof node.value === "string"
			? [node.value]
			: [],
	);
}
