// Read search destinations and their permitted places without opening a browser.
import {
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { hasClass } from "../../shared/delivery/markup-evidence.mjs";

const WHITESPACE_SEPARATOR = /\s+/;
const INVALID_QUERY_ENCODING = /[^a-z\d_.~%-]|%(?![0-9A-F]{2})/i;

const MARK = "data-web-search";

const readElements = (node) =>
	node.children?.filter((child) => child.type === "element") ?? [];
const findAncestor = (node, test) => {
	for (let parent = node.parent; parent; parent = parent.parent)
		if (test(parent)) return parent;

	return null;
};

export const checkWebSearchHost = (files, host, configFile) => {
	return files.flatMap(({ path, text }) =>
		path === configFile
			? []
			: text
					.split("\n")
					.flatMap((line, index) =>
						line.toLowerCase().includes(host)
							? [
									path +
										":" +
										(index + 1) +
										": search host belongs in the shared config",
								]
							: [],
					),
	);
};

const isCandidate = (node, origin, label) => {
	const attributes = node.attributes;

	if (!attributes) return false;
	if (Object.hasOwn(attributes, MARK)) return true;
	if (node.name !== "a") return false;

	const address =
		URL.canParse(attributes.href, "https://family.invalid") &&
		new URL(attributes.href, "https://family.invalid");

	return (
		address?.hostname === origin.hostname ||
		readTextContent(node).trim() === label
	);
};

const checkLink = (link, place, { search, label, newTab, maximumLength }) => {
	const attributes = link.attributes;

	if (
		link.name !== "a" ||
		attributes[MARK] !== place ||
		!attributes.href?.startsWith(search) ||
		readTextContent(link).trim() !== label
	) {
		return "Search the web must be a marked family search link for this place";
	}
	if (
		attributes.target !== "_blank" ||
		!["noopener", "noreferrer"].every((word) =>
			attributes.rel?.split(WHITESPACE_SEPARATOR).includes(word),
		) ||
		!attributes["aria-label"]?.endsWith(" " + newTab) ||
		Object.hasOwn(attributes, "title")
	) {
		return "Search the web needs a named, safe new tab and no tooltip";
	}
	if (attributes.href.length > maximumLength)
		return "Search the web exceeds the address length cap";

	const encoded = attributes.href.slice(search.length);

	if (
		!encoded ||
		INVALID_QUERY_ENCODING.test(encoded) ||
		new URL(attributes.href).searchParams.size !==
			new URL(search).searchParams.size
	) {
		return "Search the web needs one encoded question";
	}

	return null;
};

const readExpectedRows = (policy, nodes) => {
	if (policy.section) {
		return nodes.flatMap((node) => {
			if (!(hasClass(node, "section-head") && hasClass(node.parent, "section")))
				return [];
			if (!findAncestor(node, (parent) => hasClass(parent, "soup-service")))
				return [];

			const panel = findAncestor(node, (parent) => hasClass(parent, "panel"));

			return panel ? [{ row: node.parent, place: "section" }] : [];
		});
	}
	if (policy.register) {
		return nodes
			.filter((node) => hasClass(node, "card") && hasClass(node.parent, "row"))
			.map((card) => ({
				row:
					readElements(card).find((node) => hasClass(node, "source-links")) ??
					card,
				place: "entry",
			}));
	}

	return [];
};

const isVerdictLink = (policy, link) => {
	if (findAncestor(link, (node) => node.name === "template")) return false;
	if (policy.verdictClass) {
		const sources = findAncestor(link, (node) =>
			hasClass(node, "choice-sources"),
		);
		const question =
			sources && findAncestor(sources, (node) => hasClass(node, "question"));

		return Boolean(hasClass(question, policy.verdictClass));
	}

	const question = findAncestor(link, (node) =>
		hasClass(node, "question-content"),
	);

	return Boolean(
		question &&
			readElements(question).some(
				(node) =>
					node.name !== "template" && hasClass(node, "question-verdict"),
			),
	);
};

const formatFinding = (node, message) => node.line + ": " + message;

const checkAnswerLinks = (policy, candidates, settings) => {
	return [...candidates].flatMap((link) => {
		if (!isVerdictLink(policy, link))
			return [formatFinding(link, "Search the web appears before an answer")];

		const place = link.attributes[MARK];
		const fault =
			place === "answer"
				? checkLink(link, place, settings)
				: "Search the web must mark an answer link";

		return fault ? [formatFinding(link, fault)] : [];
	});
};

const checkPlacedLink = (
	link,
	place,
	{ policy, children, findings, settings },
) => {
	if (policy.section && !hasClass(link, "web-search-mark")) {
		findings.push(
			formatFinding(link, "Search the web must use the section Mark button"),
		);
	} else if ((policy.register ? link.parent : link) !== children.at(-1)) {
		findings.push(
			formatFinding(
				link,
				policy.section
					? "Search the web must be last in its section"
					: "Search the web must be last in its row",
			),
		);
	}

	const fault = checkLink(link, place, settings);

	if (fault) findings.push(formatFinding(link, fault));
};

const checkRowLinks = (policy, nodes, { candidates, settings }) => {
	const placedLinks = new Set();
	const findings = [];

	for (const { row, place } of readExpectedRows(policy, nodes)) {
		const children = readElements(row);
		const links = (
			policy.register
				? children.filter((child) => child.name === "li").flatMap(readElements)
				: children
		).filter((node) => candidates.has(node));
		for (const searchLink of links) placedLinks.add(searchLink);
		if (links.length !== 1) {
			findings.push(
				formatFinding(
					row,
					"each " + place + " row needs one Search the web link",
				),
			);
			continue;
		}
		checkPlacedLink(links[0], place, { policy, children, findings, settings });
	}
	for (const node of candidates)
		if (!placedLinks.has(node))
			findings.push(
				formatFinding(node, "Search the web has no listed place here"),
			);

	return findings;
};

export const checkWebSearchPlacement = (
	{ site: product, tree, enabled, search, maximumLength, label, newTab },
	products,
) => {
	const policy = products[product] ?? {};
	const nodes = [...listMarkupNodes(tree)];
	const origin = new URL(search);
	const candidates = new Set(
		nodes.filter((node) => isCandidate(node, origin, label)),
	);

	if (!enabled)
		return [...candidates].map((node) =>
			formatFinding(node, "Search the web is switched off"),
		);

	const settings = { search, label, newTab, maximumLength };

	return policy.answer
		? checkAnswerLinks(policy, candidates, settings)
		: checkRowLinks(policy, nodes, { candidates, settings });
};
