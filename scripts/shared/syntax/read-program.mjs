// Parsed program facts are shared by checks that must not depend on source formatting.
import { parse } from "acorn";

const CONSTANT_NAME = /^[A-Z][A-Z0-9_]*$/;

/**
 * @param {string} source
 * @param {string} path
 * @param {import("acorn").Options["onComment"]} [onComment]
 */
export const parseScript = (source, path, onComment) => {
	try {
		return parse(source, {
			ecmaVersion: "latest",
			sourceType: path.endsWith(".mjs") ? "module" : "script",
			allowReturnOutsideFunction: true,
			locations: true,
			onComment,
		});
	} catch (error) {
		throw new Error(`cannot parse ${path}: ${error.message}`, { cause: error });
	}
};

export function* readScriptNodes(node, parent, path = "") {
	yield { node, parent, path };
	for (const [field, member] of Object.entries(node)) {
		if (Array.isArray(member)) {
			for (const [index, child] of member.entries()) {
				if (child?.type)
					yield* readScriptNodes(child, node, `${path}.${field}[${index}]`);
			}
		} else if (member?.type)
			yield* readScriptNodes(member, node, `${path}.${field}`);
	}
}

export const readString = (node) => {
	if (node?.type === "Literal" && typeof node.value === "string")
		return node.value;
	if (node?.type === "TemplateLiteral" && !node.expressions.length)
		return node.quasis[0].value.cooked;
};

export const isNamedConstant = (node) => {
	if (!node) return false;
	if (node.type === "Identifier") return CONSTANT_NAME.test(node.name);

	return node.type === "ArrayPattern" && node.elements.every(isNamedConstant);
};

export const isNamedLiteralTable = (node, parent) =>
	node?.type === "VariableDeclarator" &&
	parent?.kind === "const" &&
	node.id.type === "Identifier" &&
	["ArrayExpression", "ObjectExpression"].includes(node.init?.type);

export const readMemberName = (node) => {
	if (node?.type !== "MemberExpression") return;

	return node.computed ? readString(node.property) : node.property.name;
};
