// Identify static local query reads and writes in browser and build source.
import { listConstantStrings } from "../../shared/browser-bundles/read-module-bindings.mjs";
import {
	readMemberName,
	readScriptNodes,
	readString,
} from "../../shared/syntax/read-program.mjs";

const QUERY_RECEIVERS = new Set([
	"params",
	"address",
	"p",
	"query",
	"parameters",
	"reviewParameters",
	"openingParameters",
	"reviewQuery",
	"soundQuery",
]);

const QUERY_METHODS = new Set([
	"get",
	"getAll",
	"has",
	"set",
	"append",
	"delete",
]);

const QUERY_NAME = /^[a-zA-Z][\w-]*$/;

const WEB_URL = /^https?:\/\//;

const ADDRESS_NAMES = /[?&]([a-zA-Z][\w-]*)(?:=|(?=[&#]|$))/g;

const INLINE_QUERY_CALL =
	/\b(?:query|params|parameters|address|reviewQuery)\s*\.\s*(?:get|getAll|has|set|append|delete)\(\s*['"]([\w-]+)['"]/g;

const isQueryConstructor = (node) =>
	node?.type === "NewExpression" && node.callee.name === "URLSearchParams";

const readQueryConstructorNames = (node, bindings, modules) => {
	const argument = node.arguments[0];
	if (argument?.type === "ObjectExpression")
		return argument.properties.flatMap((property) =>
			property.type === "Property" && !property.computed
				? [property.key.name ?? readString(property.key)]
				: [],
		);
	if (argument?.type === "ArrayExpression")
		return argument.elements.flatMap((entry) =>
			entry?.type === "ArrayExpression"
				? listConstantStrings(entry.elements[0], bindings, modules)
				: [],
		);
	return listConstantStrings(argument, bindings, modules).flatMap((text) => [
		...new URLSearchParams(text).keys(),
	]);
};

const readQueryAccess = (node, bindings, modules) => {
	if (
		node.type !== "CallExpression" ||
		!QUERY_METHODS.has(readMemberName(node.callee))
	)
		return [];
	const receiver = node.callee.object;
	const isQuery =
		QUERY_RECEIVERS.has(receiver.name) ||
		readMemberName(receiver) === "searchParams" ||
		isQueryConstructor(receiver) ||
		isQueryConstructor(bindings.constants.readLocalConstant(receiver));
	if (!isQuery) return [];
	const argument = node.arguments[0];
	return [
		...new Set(
			[
				readString(argument),
				...listConstantStrings(argument, bindings, modules),
			].filter(Boolean),
		),
	];
};

const readAddressNames = (node) => {
	const text =
		readString(node) ??
		(node.type === "TemplateElement" ? node.value.cooked : undefined);
	if (!text || WEB_URL.test(text)) return [];
	return [
		...text.matchAll(ADDRESS_NAMES),
		...text.matchAll(INLINE_QUERY_CALL),
	].map((match) => match[1]);
};

export const readParameterUses = (bindings, modules) => {
	const program = bindings.module;
	const uses = [];
	for (const { node } of readScriptNodes(program)) {
		const names = isQueryConstructor(node)
			? readQueryConstructorNames(node, bindings, modules)
			: [
					...readQueryAccess(node, bindings, modules),
					...readAddressNames(node),
				];
		for (const name of names)
			if (QUERY_NAME.test(name)) uses.push({ name, line: node.loc.start.line });
	}
	return uses;
};
