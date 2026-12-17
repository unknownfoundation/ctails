import { isCodeElement } from "../../../src/shared/build/html.mjs";

const CLASS_SEPARATOR = /\s+/;

const JAVASCRIPT_TYPES = new Set([
	"",
	"module",
	"text/javascript",
	"application/javascript",
	"text/ecmascript",
	"application/ecmascript",
]);

export const isCode = (textNode) => isCodeElement(textNode.parent?.name);

export const isExecutableScriptType = (type) =>
	JAVASCRIPT_TYPES.has(type.toLowerCase());

export const readInlineScriptBody = (node) => {
	if (node.type !== "text" || node.parent?.name !== "script") return;

	return {
		type: node.parent.attributes.type ?? "",
		text: node.text,
		line: node.line,
	};
};

export const readNonJsonInlineScriptBody = (node) => {
	const body = readInlineScriptBody(node);

	if (body && !body.type.includes("json")) return body;
};

export const hasClass = (node, name) =>
	node?.attributes?.class?.split(CLASS_SEPARATOR).includes(name) ?? false;
