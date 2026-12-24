// Protect the reference menu and card structure the reader uses to navigate source material.
import { isAwsHost } from "../../../src/shared/sources/source-addresses.mjs";
import {
	readAncestors,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { hasClass } from "../../shared/delivery/markup-evidence.mjs";

const readChildren = (node) =>
	node.children.filter((child) => child.type === "element");

const isServiceRow = (row) => {
	const [link, ...rest] = readChildren(row);

	return (
		row.name === "li" &&
		link?.name === "a" &&
		hasClass(link, "go") &&
		rest.length === 0 &&
		readChildren(link).length === 2 &&
		readChildren(link).some((child) => hasClass(child, "well")) &&
		readChildren(link).some((child) =>
			Object.hasOwn(child.attributes, "data-field"),
		)
	);
};

const isAreaRow = (row) => {
	const [link, services, ...rest] = readChildren(row);

	return (
		row.name === "li" &&
		link?.name === "a" &&
		hasClass(link, "go-side-area") &&
		rest.length === 0 &&
		(!services ||
			(services.name === "ul" &&
				hasClass(services, "side-rows") &&
				readChildren(services).length > 0 &&
				readChildren(services).every(isServiceRow)))
	);
};

const isCardSource = (anchor) => {
	const ancestors = [...readAncestors(anchor.parent)];

	if (!ancestors.some((node) => hasClass(node, "soup-service"))) return false;

	const { href } = anchor.attributes;

	return URL.canParse(href) && isAwsHost(new URL(href).hostname);
};

export const checkSoupReference = ({ path, tree }, findings, products) => {
	const nodes = [...listMarkupNodes(tree)];

	if (
		!nodes.some(
			(node) =>
				node.name === "html" &&
				products.includes(node.attributes["data-product"]),
		)
	)
		return;
	for (const node of nodes) {
		if (node.type !== "element") continue;
		const writeCheckReport = (message) =>
			findings.push(`${path}:${node.line}: ${message}`);
		if (
			node.name === "ul" &&
			hasClass(node, "areas") &&
			[...readAncestors(node)].some(
				(parent) => parent.attributes?.id === "side",
			) &&
			!(readChildren(node).length && readChildren(node).every(isAreaRow))
		)
			writeCheckReport("the area menu must contain direct service rows");
		if (
			node.name === "a" &&
			isCardSource(node) &&
			!hasClass(node, "source-list-link")
		) {
			writeCheckReport(
				"a card source must be a row in its source list; no heading carries a source mark",
			);
		}
		if (node.name === "table" && !hasClass(node, "comparison"))
			writeCheckReport("use the comparison table component");
		if (
			node.name === "th" &&
			node.attributes.scope === "row" &&
			readChildren(node).some(
				(child) =>
					child.name === "a" ||
					(hasClass(child, "type-name") &&
						[...listMarkupNodes(child)].some((part) => part.name === "a")),
			)
		) {
			writeCheckReport("a comparison row heading must be text");
		}
	}
};
