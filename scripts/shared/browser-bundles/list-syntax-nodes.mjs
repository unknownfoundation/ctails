// Iterate parsed syntax nodes, not textual lookalikes.
export function* listSyntaxNodes(node, descend = () => true) {
	if (!node || typeof node.type !== "string") return;
	yield node;
	if (!descend(node)) return;
	for (const value of Object.values(node)) {
		for (const child of Array.isArray(value) ? value : [value])
			yield* listSyntaxNodes(child, descend);
	}
}
