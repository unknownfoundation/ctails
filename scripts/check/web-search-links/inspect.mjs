// Read search destinations and their permitted places without opening a browser.
import { WEB_SEARCH_MAX_LENGTH } from "../../../src/shared/views/sources/web-search-config.mjs";
import { crossProductWord } from "../../build/words.mjs";
import { textOf, walk } from "../html.mjs";

export const WEB_SEARCH_CONFIG_PATH =
	"src/shared/views/sources/web-search-config.mjs";
const INTERACTIVE = new Set(["cloudballoon", "cloudforest"]);
const MARK = "data-web-search";
const LABEL = crossProductWord("search.webSearch.label");
const NEW_TAB = crossProductWord("common.newTab");

const hasClass = (node, name) =>
	node?.attributes?.class?.split(/\s+/).includes(name);
const elements = (node) =>
	node.children?.filter((child) => child.type === "element") ?? [];
const ancestor = (node, test) => {
	for (let parent = node.parent; parent; parent = parent.parent)
		if (test(parent)) return parent;
	return null;
};

export function findWebSearchHostFaults(files, host) {
	return files.flatMap(({ path, text }) =>
		path === WEB_SEARCH_CONFIG_PATH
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
}

function isCandidate(node, origin) {
	const attrs = node.attributes;
	if (!attrs) return false;
	if (Object.hasOwn(attrs, MARK)) return true;
	if (node.name !== "a") return false;
	const address =
		URL.canParse(attrs.href, "https://family.invalid") &&
		new URL(attrs.href, "https://family.invalid");
	return address?.hostname === origin.hostname || textOf(node).trim() === LABEL;
}

function linkFault(link, place, search) {
	const attrs = link.attributes;
	if (
		link.name !== "a" ||
		attrs[MARK] !== place ||
		!attrs.href?.startsWith(search) ||
		textOf(link).trim() !== LABEL
	) {
		return "Search the web must be a marked family search link for this place";
	}
	if (
		attrs.target !== "_blank" ||
		!["noopener", "noreferrer"].every((word) =>
			attrs.rel?.split(/\s+/).includes(word),
		) ||
		!attrs["aria-label"]?.endsWith(" " + NEW_TAB) ||
		Object.hasOwn(attrs, "title")
	) {
		return "Search the web needs a named, safe new tab and no tooltip";
	}
	if (attrs.href.length > WEB_SEARCH_MAX_LENGTH)
		return "Search the web exceeds the address length cap";
	const encoded = attrs.href.slice(search.length);
	if (
		!encoded ||
		/[^a-z\d_.~%-]|%(?![0-9A-F]{2})/i.test(encoded) ||
		new URL(attrs.href).searchParams.size !== new URL(search).searchParams.size
	) {
		return "Search the web needs one encoded question";
	}
	return null;
}

function expectedRows(site, nodes) {
	if (site === "cloudsoup") {
		return nodes.flatMap((node) => {
			if (!hasClass(node, "sec-head") || !hasClass(node.parent, "sec"))
				return [];
			if (!ancestor(node, (parent) => hasClass(parent, "soup-svc"))) return [];
			const panel = ancestor(node, (parent) => hasClass(parent, "panel"));
			return panel ? [{ row: node.parent, place: "section" }] : [];
		});
	}
	if (site === "cloudsunset") {
		return nodes
			.filter((node) => hasClass(node, "card") && hasClass(node.parent, "row"))
			.map((card) => ({
				row:
					elements(card).find((node) => hasClass(node, "source-links")) ?? card,
				place: "entry",
			}));
	}
	return [];
}

function isVerdictLink(site, link) {
	if (ancestor(link, (node) => node.name === "template")) return false;
	if (site === "cloudballoon") {
		const sources = ancestor(link, (node) => hasClass(node, "choice-sources"));
		const question =
			sources && ancestor(sources, (node) => hasClass(node, "question"));
		return Boolean(hasClass(question, "has-verdict"));
	}
	const question = ancestor(link, (node) => hasClass(node, "question-content"));
	return Boolean(
		question &&
			elements(question).some(
				(node) =>
					node.name !== "template" && hasClass(node, "question-verdict"),
			),
	);
}

export function findWebSearchPlacementFaults({ site, tree, enabled, search }) {
	const nodes = [...walk(tree)];
	const origin = new URL(search);
	const candidates = new Set(nodes.filter((node) => isCandidate(node, origin)));
	const rows = expectedRows(site, nodes);
	const at = (node, message) => node.line + ": " + message;
	if (!enabled)
		return [...candidates].map((node) =>
			at(node, "Search the web is switched off"),
		);
	if (INTERACTIVE.has(site)) {
		return [...candidates].flatMap((link) => {
			if (!isVerdictLink(site, link))
				return [at(link, "Search the web appears before an answer")];
			const place = link.attributes[MARK];
			const fault =
				place === "answer"
					? linkFault(link, place, search)
					: "Search the web must mark an answer link";
			return fault ? [at(link, fault)] : [];
		});
	}
	const placed = new Set();
	const findings = [];
	for (const { row, place } of rows) {
		const children = elements(row);
		const links = (
			site === "cloudsunset"
				? children.filter((child) => child.name === "li").flatMap(elements)
				: children
		).filter((node) => candidates.has(node));
		links.forEach((link) => {
			placed.add(link);
		});
		if (links.length !== 1) {
			findings.push(
				at(row, "each " + place + " row needs one Search the web link"),
			);
			continue;
		}
		const [link] = links;
		if (site === "cloudsoup" && !hasClass(link, "web-search-mark")) {
			findings.push(
				at(link, "Search the web must use the section Mark button"),
			);
		} else if (
			(site === "cloudsunset" ? link.parent : link) !== children.at(-1)
		) {
			findings.push(
				at(
					link,
					site === "cloudsoup"
						? "Search the web must be last in its section"
						: "Search the web must be last in its row",
				),
			);
		}
		const fault = linkFault(link, place, search);
		if (fault) findings.push(at(link, fault));
	}
	for (const node of candidates)
		if (!placed.has(node))
			findings.push(at(node, "Search the web has no listed place here"));
	return findings;
}
