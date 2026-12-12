// Check the built reference's menu, card source placement and comparison row headings.
import { isAwsHost } from "../../../src/shared/lib/source-addresses.mjs";
import { lineage, textOf, walk } from "../html.mjs";

const hasClass = (node, name) =>
	node?.attributes?.class?.split(/\s+/).includes(name);
const childrenOf = (node) =>
	node.children.filter((child) => child.type === "element");

function isServiceRow(row) {
	const [link, ...rest] = childrenOf(row);
	return (
		row.name === "li" &&
		link?.name === "a" &&
		hasClass(link, "go") &&
		rest.length === 0 &&
		childrenOf(link).length === 2 &&
		childrenOf(link).some((child) => hasClass(child, "well")) &&
		childrenOf(link).some((child) =>
			Object.hasOwn(child.attributes, "data-field"),
		)
	);
}

function isAreaRow(row) {
	const [link, services, ...rest] = childrenOf(row);
	return (
		row.name === "li" &&
		link?.name === "a" &&
		hasClass(link, "go-aa") &&
		rest.length === 0 &&
		(!services ||
			(services.name === "ul" &&
				hasClass(services, "side-rows") &&
				childrenOf(services).length > 0 &&
				childrenOf(services).every(isServiceRow)))
	);
}

function isCardSource(anchor) {
	const ancestors = [...lineage(anchor.parent)];
	if (!ancestors.some((node) => hasClass(node, "soup-svc"))) return false;
	const { href } = anchor.attributes;
	return URL.canParse(href) && isAwsHost(new URL(href).hostname);
}

function isHeadingMark(anchor) {
	const parent = anchor.parent;
	if (
		hasClass(parent, "title-source") &&
		hasClass(parent.parent, "title-row")
	) {
		return (
			hasClass(anchor, "section-source") &&
			!textOf(anchor).trim() &&
			anchor.attributes["data-label-aria"] === "source.awsPage"
		);
	}
	const row = hasClass(parent, "section-source-links") ? parent.parent : parent;
	return (
		hasClass(anchor, "section-source") &&
		!textOf(anchor).trim() &&
		!Object.hasOwn(anchor.attributes, "data-label-aria") &&
		hasClass(row, "kind-head") &&
		row.parent.attributes?.["data-kind"] === "cost"
	);
}

export function judgeSoupReference({ path, tree }, findings) {
	const nodes = [...walk(tree)];
	if (
		!nodes.some(
			(node) =>
				node.name === "html" && node.attributes["data-product"] === "cloudsoup",
		)
	)
		return;
	for (const node of nodes) {
		if (node.type !== "element") continue;
		const report = (message) =>
			findings.push(`${path}:${node.line}: ${message}`);
		if (
			node.name === "ul" &&
			hasClass(node, "areas") &&
			[...lineage(node)].some((parent) => parent.attributes?.id === "side") &&
			(!childrenOf(node).length || !childrenOf(node).every(isAreaRow))
		)
			report("the area menu must contain direct service rows");
		if (
			node.name === "a" &&
			isCardSource(node) &&
			!hasClass(node, "source-list-link") &&
			!isHeadingMark(node)
		) {
			report(
				"a card source must be the AWS page mark beside its title, the icon-only mark beside Cost, or a row in its source list",
			);
		}
		if (node.name === "table" && !hasClass(node, "cmp"))
			report("use the comparison table component");
		if (
			node.name === "th" &&
			node.attributes.scope === "row" &&
			childrenOf(node).some(
				(child) =>
					child.name === "a" ||
					(hasClass(child, "ty-name") &&
						[...walk(child)].some((part) => part.name === "a")),
			)
		) {
			report("a comparison row heading must be text");
		}
	}
}
