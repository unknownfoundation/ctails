// Parse direct query readers without relying on a bundle's renamed bindings.
// The public date allows the literal key or a member of the projected parameter map.
// Indirect aliases and computed value flows are outside the direct-read check.
import {
	parseScript,
	readMemberName,
	readString,
	scriptNodes,
} from "../script/program.mjs";

export function hasReviewQueryReader(source, { publicDate }) {
	const ast = parseScript(source, "publication.mjs");
	const nodes = [...scriptNodes(ast)].map(({ node }) => node);
	const allowed = new Set();
	if (publicDate) {
		const projected = projectedParameters(nodes);
		for (const node of nodes) {
			if (node.type !== "CallExpression") continue;
			allowDateRead(node, projected, allowed);
			allowPreservedAddress(node, allowed);
		}
	}
	return nodes.some(
		(node) => !allowed.has(node) && (locationSearch(node) || queryMethod(node)),
	);
}

function memberOf(node, object, property) {
	return readMemberName(node) === property && node.object?.name === object;
}

function locationSearch(node) {
	return (
		readMemberName(node) === "search" &&
		(node.object?.name === "location" ||
			readMemberName(node.object) === "location")
	);
}

function queryMethod(node) {
	return (
		["get", "has", "getAll"].includes(readMemberName(node)) &&
		readMemberName(node.object) === "searchParams"
	);
}

function projectedParameters(nodes) {
	const projected = new Set();
	for (const node of nodes) {
		const binding =
			node.type === "VariableDeclarator"
				? node.id
				: node.type === "AssignmentExpression" && node.operator === "="
					? node.left
					: undefined;
		const value = node.type === "VariableDeclarator" ? node.init : node.right;
		if (binding?.type === "Identifier" && readMemberName(value) === "params")
			projected.add(binding.name);
	}
	return projected;
}

function isPublicDay(node, projected) {
	return (
		readString(node) === "at" ||
		(readMemberName(node) === "at" && projected.has(node.object?.name))
	);
}

function allowDateRead(node, projected, allowed) {
	if (
		readMemberName(node.callee) !== "get" ||
		node.arguments.length !== 1 ||
		!isPublicDay(node.arguments[0], projected)
	)
		return;
	const receiver = node.callee.object;
	if (
		receiver.type === "NewExpression" &&
		receiver.callee.name === "URLSearchParams" &&
		receiver.arguments.length === 1 &&
		locationSearch(receiver.arguments[0])
	) {
		allowed.add(receiver.arguments[0]);
	} else if (
		readMemberName(receiver) === "searchParams" &&
		receiver.object.type === "NewExpression" &&
		receiver.object.callee.name === "URL" &&
		receiver.object.arguments.length === 1 &&
		memberOf(receiver.object.arguments[0], "location", "href")
	) {
		allowed.add(node.callee);
	}
}

function allowPreservedAddress(node, allowed) {
	const [state, title, address, ...extra] = node.arguments;
	if (
		memberOf(node.callee, "history", "replaceState") &&
		extra.length === 0 &&
		state?.type === "Literal" &&
		state.value === null &&
		readString(title) === "" &&
		address?.type === "BinaryExpression" &&
		address.operator === "+" &&
		memberOf(address.left, "location", "pathname") &&
		locationSearch(address.right)
	)
		allowed.add(address.right);
}
