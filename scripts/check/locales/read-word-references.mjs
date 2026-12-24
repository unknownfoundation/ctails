import {
	parseScript,
	readScriptNodes,
	readString,
} from "../../shared/syntax/read-program.mjs";

const KEY = /\b[a-z][\w]*(?:\.[\w]+)+\b/g;

const PREFIX = /\b([a-z][\w]*(?:\.[\w]+)*\.)$/;

const SEGMENT = /^[A-Za-z][\w]*$/;

const MODULE = /\.m?js$/;

const COMMENT = /<!--[\s\S]*?-->/g;

const MEMBER = /^[\w.]+$/;

const ABOUT = /^(?:ABOUT|aboutWords)\./;

const addLiteral = (references, text) => {
	for (const key of text.match(KEY) ?? []) references.keys.add(key);
	if (SEGMENT.test(text)) references.segments.add(text);
};

const addTypedReferences = (references, node, source) => {
	if (node.type === "MemberExpression" && !node.computed) {
		references.segments.add(node.property.name);
		const path = source.slice(node.start, node.end);
		if (MEMBER.test(path))
			addLiteral(references, path.replace(ABOUT, "about."));
	}
	if (node.type === "TemplateLiteral") {
		for (const quasi of node.quasis)
			addLiteral(references, quasi.value.cooked ?? "");
		if (node.expressions.length) return node.quasis[0].value.cooked;
	}
	if (node.type === "BinaryExpression" && node.operator === "+")
		return readString(node.left);
};

const readSourceReferences = (file, source, references) => {
	if (!MODULE.test(file))
		return addLiteral(references, source.replace(COMMENT, ""));
	for (const { node } of readScriptNodes(parseScript(source, file))) {
		const literal = readString(node);
		if (literal !== undefined) addLiteral(references, literal);
		const [, prefix] =
			PREFIX.exec(addTypedReferences(references, node, source) ?? "") ?? [];
		if (prefix) references.prefixes.add(prefix);
	}
};

const readRouteNames = (record, inRoute = false) => {
	if (typeof record === "string") return inRoute ? [record] : [];
	if (!record || typeof record !== "object") return [];
	return Object.entries(record).flatMap(([name, value]) =>
		readRouteNames(value, inRoute || name === "_rules" || name === "order"),
	);
};

export const readWordReferences = (sources, catalogues) => {
	const references = {
		keys: new Set(),
		segments: new Set(),
		prefixes: new Set(),
	};
	for (const [file, contents] of sources)
		readSourceReferences(file, contents, references);
	const routesByNamespace = new Map(
		catalogues.map(({ namespace, record }) => [
			namespace,
			new Set(readRouteNames(record)),
		]),
	);

	return (key) => {
		if (references.keys.has(key)) return true;
		const [namespace] = key.split(".");
		const routes = routesByNamespace.get(namespace);
		return [...references.prefixes].some(
			(prefix) =>
				key.startsWith(prefix) &&
				key
					.slice(prefix.length)
					.split(".")
					.every(
						(segment) =>
							references.segments.has(segment) || routes?.has(segment),
					),
		);
	};
};
