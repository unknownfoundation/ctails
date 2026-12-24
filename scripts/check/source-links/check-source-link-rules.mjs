// The owning document establishes which card or evidence page a source link may reach.
import { listProductsInBarOrder } from "../../../src/shared/build/places.mjs";
import { isAwsHost } from "../../../src/shared/sources/source-addresses.mjs";
import { SOURCE_MARK } from "../../../src/shared/sources/source-links.mjs";
import {
	ADDRESS_PATH_MARK,
	findAddressPathProblem,
} from "../texts/resolve-address-path.mjs";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";

const WHITESPACE_SEPARATOR = /\s+/;
const ADDRESS_LIKE_TEXT = /[/#]|\.html(?:$|\?)/i;

const WEB_ORIGIN = "https://family.invalid";
const PAGE_SCHEME = /^(?:https?:|file:)/i;
const SCHEME = /^[a-z][a-z\d+.-]*:/i;
const RAW_ADDRESS =
	/(?:\b[a-z][a-z\d+.-]*:\/\/|(?:^|[\s(])\/\/|\bwww\.)[^\s<>]+/i;
const EXPRESSION = /⟦[^⟧]+⟧/;
const SAFE_REL = /(?:^|\s)noopener(?:\s|$)/i;
const GLYPH = [...listMarkupNodes(parseHtml(SOURCE_MARK))].find(
	(node) => node.name === "svg",
);

const messages = Object.freeze({
	"new-tab": "leaves its product without a new tab",
	"site-navigation": "family bar product link must stay in the same tab",
	"raw-address": "shows a raw address",
	"source-chip":
		"source chip needs the family source component with a destination name and safe new-tab link",
	"aws-component":
		"AWS link must use the family source component with a destination name and safe new-tab link",
	"destination-name": "outside link needs a destination name",
	"unsafe-relation": "outside link needs a safe new-tab relation",
	"unresolved-destination":
		"script link has an unresolved destination; check emitted links at the producer",
});

const resolveNormalizedText = (value) =>
	(value ?? "").replace(/\s+/g, " ").trim();

const hasSameGlyph = (node, model) => {
	const attributes = Object.entries(model.attributes);

	return (
		node?.name === model.name &&
		Object.keys(node.attributes).length === attributes.length &&
		attributes.every(([key, value]) => node.attributes[key] === value) &&
		node.children.length === model.children.length &&
		model.children.every((child, index) =>
			hasSameGlyph(node.children[index], child),
		)
	);
};

const hasCrossProductSource = ({
	anchor,
	text,
	target,
	safe,
	listLink,
	minimumNameLength,
	newTab,
}) => {
	const label = resolveNormalizedText(anchor.attributes["aria-label"]);

	if (target !== "_blank" || !safe || !label.endsWith(" " + newTab))
		return false;

	const name = resolveNormalizedText(label.slice(0, -newTab.length));
	const words = anchor.children?.find((node) =>
		node.attributes?.["data-label"]?.startsWith("source."),
	);
	const visible = words && resolveNormalizedText(readTextContent(words));

	return (
		name.length >= minimumNameLength &&
		!EXPRESSION.test(name) &&
		(listLink || !RAW_ADDRESS.test(name)) &&
		(!text || name === text || name.startsWith(text + " — ")) &&
		(!(
			visible &&
			[
				"source.cloudSoup",
				"source.awsPage",
				"source.awsAnnouncement",
				"source.migrationGuide",
				"source.lifecycleList",
			].includes(words.attributes["data-label"])
		) ||
			name.startsWith(visible + " — ")) &&
		anchor.children?.some((node) => hasSameGlyph(node, GLYPH))
	);
};

const resolveDestination = (address, page, sourceProduct) => {
	const isDynamic = EXPRESSION.test(address);
	const url = isDynamic ? null : new URL(address, new URL(page, WEB_ORIGIN));
	const [, product, productPage, extra] = url?.pathname.split("/") ?? [];
	const pageLink = !SCHEME.test(address) || PAGE_SCHEME.test(address);
	const outside =
		url && pageLink && (url.origin !== WEB_ORIGIN || product !== sourceProduct);

	return { url, dynamic: isDynamic, outside, product, productPage, extra };
};

const isFamilyNavigation = (
	anchor,
	classes,
	{
		kind,
		destination: {
			target: { outside, url, product, productPage, extra },
			landingPage,
		},
	},
) => {
	const nav = anchor.parent?.parent?.parent;

	return (
		kind === "page" &&
		Boolean(outside) &&
		url?.origin === WEB_ORIGIN &&
		listProductsInBarOrder().includes(product) &&
		productPage === landingPage &&
		extra === undefined &&
		classes.split(WHITESPACE_SEPARATOR).includes("fam-item") &&
		anchor.parent?.name === "li" &&
		anchor.parent.parent?.name === "ul" &&
		nav?.name === "nav" &&
		Boolean(nav.attributes.class?.split(WHITESPACE_SEPARATOR).includes("fam"))
	);
};

const isReferenceSourceLink = ({
	anchor,
	classes,
	kind,
	text,
	recordsUseLists,
}) => {
	const list = anchor.parent?.parent?.parent;

	return (
		recordsUseLists &&
		kind === "page" &&
		classes.split(WHITESPACE_SEPARATOR).includes("source-list-link") &&
		anchor.parent?.name === "li" &&
		anchor.parent.parent?.name === "ol" &&
		list?.name === "section" &&
		list.attributes.class
			?.split(WHITESPACE_SEPARATOR)
			.includes("source-list") &&
		Object.hasOwn(anchor.attributes, ADDRESS_PATH_MARK) &&
		!findAddressPathProblem(anchor, text)
	);
};

const isRawAddressText = (text, address, { url, dynamic }) => {
	const rawHost =
		url?.hostname &&
		url.origin !== WEB_ORIGIN &&
		(text.toLowerCase() === url.host ||
			text.toLowerCase().includes(url.host + "/"));
	const sameRelativeAddress =
		text === address && ADDRESS_LIKE_TEXT.test(address);

	return (
		RAW_ADDRESS.test(text) ||
		sameRelativeAddress ||
		rawHost ||
		(dynamic && text.includes(address))
	);
};

export const findLinkFaults = (
	{ site: product, page, path, file, kind, anchor },
	settings,
) => {
	const { href, target, rel, class: classes = "" } = anchor.attributes;

	if (typeof href !== "string" || !href.trim()) return [];

	const address = href.trim();
	const destination = resolveDestination(address, page, product);
	const { url, dynamic, outside } = destination;
	const siblingNavigation = isFamilyNavigation(anchor, classes, {
		kind,
		destination: {
			target: destination,
			landingPage: settings.landingPage,
		},
	});
	const isAws = url && isAwsHost(url.hostname);
	const sourceClass =
		!Object.hasOwn(anchor.attributes, "data-web-search") &&
		classes
			.split(WHITESPACE_SEPARATOR)
			.some((name) => name === "source-link" || name === "section-source");
	const text = resolveNormalizedText(readTextContent(anchor));
	const hasSafeRel = SAFE_REL.test(rel ?? "");
	const hasNewTabTarget = target?.toLowerCase() === "_blank";
	const raw = isRawAddressText(text, address, destination);
	const listLink = isReferenceSourceLink({
		anchor,
		classes,
		kind,
		recordsUseLists: settings.products[product]?.recordsUseLists,
		text,
	});
	const crossProductSource =
		(sourceClass || listLink) &&
		(kind !== "producer" || anchor.madeByGroup) &&
		hasCrossProductSource({
			anchor,
			text,
			target,
			safe: hasSafeRel,
			listLink,
			minimumNameLength: settings.minimumNameLength,
			newTab: settings.newTab,
		});
	const rules = [
		siblingNavigation &&
			target &&
			target.toLowerCase() !== "_self" &&
			"site-navigation",
		!siblingNavigation && (outside || dynamic) && !hasNewTabTarget && "new-tab",
		outside &&
			hasNewTabTarget &&
			!hasSafeRel &&
			!sourceClass &&
			"unsafe-relation",
		outside &&
			hasNewTabTarget &&
			!resolveNormalizedText(anchor.attributes["aria-label"] ?? text) &&
			!sourceClass &&
			"destination-name",
		raw && !listLink && "raw-address",
		isAws && !crossProductSource && "aws-component",
		sourceClass && !isAws && !crossProductSource && "source-chip",
		dynamic && "unresolved-destination",
	].filter(Boolean);

	return rules.map((rule) => ({
		site: product,
		rule,
		kind,
		address,
		path,
		file,
		line: anchor.line,
		message: messages[rule],
	}));
};

export const readAnchors = (tree) => {
	return [...listMarkupNodes(tree)].filter(
		(node) => node.name === "a" && Object.hasOwn(node.attributes, "href"),
	);
};
