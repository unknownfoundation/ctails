// Parsed program facts are shared by checks that must not depend on source formatting.
import { parse } from "acorn";

const CONSTANT_NAME = /^[A-Z][A-Z0-9_]*$/;

export function parseScript(source, path) {
	try {
		return parse(source, {
			ecmaVersion: "latest",
			sourceType: path.endsWith(".mjs") ? "module" : "script",
			allowReturnOutsideFunction: true,
			locations: true,
		});
	} catch (error) {
		throw new Error(`cannot parse ${path}: ${error.message}`, { cause: error });
	}
}

export function* scriptNodes(node, parent, path = "") {
	yield { node, parent, path };
	for (const [field, member] of Object.entries(node)) {
		if (Array.isArray(member)) {
			for (const [index, child] of member.entries()) {
				if (child?.type)
					yield* scriptNodes(child, node, `${path}.${field}[${index}]`);
			}
		} else if (member?.type)
			yield* scriptNodes(member, node, `${path}.${field}`);
	}
}

export function readString(node) {
	if (node?.type === "Literal" && typeof node.value === "string")
		return node.value;
	if (node?.type === "TemplateLiteral" && !node.expressions.length)
		return node.quasis[0].value.cooked;
	return undefined;
}

export function isNamedConstant(node) {
	if (!node) return false;
	if (node.type === "Identifier") return CONSTANT_NAME.test(node.name);
	return node.type === "ArrayPattern" && node.elements.every(isNamedConstant);
}

export function readMemberName(node) {
	if (node?.type !== "MemberExpression") return undefined;
	return node.computed ? readString(node.property) : node.property.name;
}
