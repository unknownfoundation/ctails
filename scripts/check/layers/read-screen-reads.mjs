import {
	parseScript,
	readMemberName,
	readScriptNodes,
	readString,
} from "../../shared/syntax/read-program.mjs";

const VIEWPORT_VALUES = new Set([
	"devicePixelRatio",
	"innerHeight",
	"innerWidth",
	"matchMedia",
	"onresize",
	"outerHeight",
	"outerWidth",
	"visualViewport",
]);
const WINDOW_GLOBALS = new Set(["globalThis", "self", "window"]);
const SCREEN_VALUES = new Set([
	"availHeight",
	"availWidth",
	"height",
	"orientation",
	"width",
]);
const RESIZE_LISTENERS = new Set(["addEventListener", "removeEventListener"]);

const isWindow = (node) =>
	WINDOW_GLOBALS.has(node?.name) ||
	["defaultView", "window"].includes(readMemberName(node));

const readViewportMember = (node, parent) => {
	if (node.type === "MemberExpression") {
		const name = readMemberName(node);
		if (VIEWPORT_VALUES.has(name)) return name;
		if (name === "screen" && isWindow(node.object)) return name;
		if (node.object.name === "screen" && SCREEN_VALUES.has(name))
			return "screen." + name;
	}
	if (
		node.type === "Identifier" &&
		VIEWPORT_VALUES.has(node.name) &&
		!(parent?.type === "MemberExpression" && parent.property === node) &&
		!(parent?.type === "Property" && parent.key === node) &&
		!(parent?.type === "VariableDeclarator" && parent.id === node)
	)
		return node.name;
};

const readResizeListener = (node) => {
	if (
		node.type === "CallExpression" &&
		readString(node.arguments[0]) === "resize" &&
		(RESIZE_LISTENERS.has(node.callee.name) ||
			(RESIZE_LISTENERS.has(readMemberName(node.callee)) &&
				isWindow(node.callee.object)))
	)
		return "resize";
};

function* readDestructuredScreen(node, parent) {
	if (node.type !== "ObjectPattern") return;
	const receiver = parent?.init ?? parent?.right;
	for (const { key } of node.properties) {
		const name = key?.name ?? readString(key);
		if (VIEWPORT_VALUES.has(name) || (name === "screen" && isWindow(receiver)))
			yield name;
	}
}

// Literal members and the bare browser names are visible here. Computed names assembled at runtime require review.
export function* readScreenReads(source, file) {
	for (const { node, parent } of readScriptNodes(parseScript(source, file))) {
		const name = readViewportMember(node, parent) ?? readResizeListener(node);
		if (name)
			yield `${file}:${node.loc.start.line}: read ${name} through the family screen adapter`;
		for (const binding of readDestructuredScreen(node, parent))
			yield `${file}:${node.loc.start.line}: read ${binding} through the family screen adapter`;
	}
}
