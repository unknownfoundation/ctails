// Source probes supply browser bindings in a VM; imports are supplied by the existing test doubles.
import { parse } from "acorn";

export function moduleBody(source) {
	const ast = parse(source, { ecmaVersion: "latest", sourceType: "module" });
	return ast.body
		.map((node) => {
			if (node.type === "ImportDeclaration") return "";
			return source.slice(
				node.type === "ExportNamedDeclaration"
					? node.declaration.start
					: node.start,
				node.end,
			);
		})
		.join("\n");
}
