// Resolve one anchor from its owning document and report each breach of the family source-link contract.
import { crossProductWord } from "../../build/words.mjs";
import { PUBLIC_PRODUCTS } from "../../build/places.mjs";
import { isAwsHost } from "../../../src/shared/lib/source-addresses.mjs";
import { SOURCE_MARK } from "../../../src/shared/views/sources/source-links.mjs";
import {
	ADDRESS_PATH_MARK,
	findAddressPathProblem,
} from "../texts/address-path.mjs";
import { parse, textOf, walk } from "../html.mjs";

const WEB_ORIGIN = "https://family.invalid";
const PAGE_SCHEME = /^(?:https?:|file:)/i;
const SCHEME = /^[a-z][a-z\d+.-]*:/i;
const RAW_ADDRESS =
	/(?:\b[a-z][a-z\d+.-]*:\/\/|(?:^|[\s(])\/\/|\bwww\.)[^\s<>]+/i;
const EXPRESSION = /⟦[^⟧]+⟧/;
const SAFE_REL = /(?:^|\s)noopener(?:\s|$)/i;
const NEW_TAB = crossProductWord("common.newTab");
const MIN_NAME = 2;
const GLYPH = [...walk(parse(SOURCE_MARK))].find((node) => node.name === "svg");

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

const normalized = (value) => (value ?? "").replace(/\s+/g, " ").trim();

function sameGlyph(node, model) {
	const attributes = Object.entries(model.attributes);
	return (
		node?.name === model.name &&
		Object.keys(node.attributes).length === attributes.length &&
		attributes.every(([key, value]) => node.attributes[key] === value) &&
		node.children.length === model.children.length &&
		model.children.every((child, index) =>
			sameGlyph(node.children[index], child),
		)
	);
}

function hasCrossProductSource({ anchor, text, target, safe, listLink }) {
	const label = normalized(anchor.attributes["aria-label"]);
	if (target !== "_blank" || !safe || !label.endsWith(" " + NEW_TAB))
		return false;
	const name = normalized(label.slice(0, -NEW_TAB.length));
	const words = anchor.children?.find((node) =>
		node.attributes?.["data-label"]?.startsWith("source."),
	);
	const visible = words && normalized(textOf(words));
	return (
		name.length >= MIN_NAME &&
		!EXPRESSION.test(name) &&
		(listLink || !RAW_ADDRESS.test(name)) &&
		(!text || name === text || name.startsWith(text + " — ")) &&
		(!visible ||
			![
				"source.cloudSoup",
				"source.awsPage",
				"source.awsAnnouncement",
				"source.migrationGuide",
				"source.lifecycleList",
			].includes(words.attributes["data-label"]) ||
			name.startsWith(visible + " — ")) &&
		anchor.children?.some((node) => sameGlyph(node, GLYPH))
	);
}

export function findLinkFaults({ site, page, path, file, kind, anchor }) {
	const { href, target, rel, class: classes = "" } = anchor.attributes;
	if (typeof href !== "string" || !href.trim()) return [];
	const address = href.trim();
	const dynamic = EXPRESSION.test(address);
	const url = dynamic ? null : new URL(address, new URL(page, WEB_ORIGIN));
	const [, product, productPage, extra] = url?.pathname.split("/") ?? [];
	const pageLink = !SCHEME.test(address) || PAGE_SCHEME.test(address);
	const outside =
		url && pageLink && (url.origin !== WEB_ORIGIN || product !== site);
	const nav = anchor.parent?.parent?.parent;
	const siblingNavigation =
		kind === "page" &&
		outside &&
		url.origin === WEB_ORIGIN &&
		PUBLIC_PRODUCTS.includes(product) &&
		productPage === "index.html" &&
		extra === undefined &&
		classes.split(/\s+/).includes("fam-item") &&
		anchor.parent?.name === "li" &&
		anchor.parent.parent?.name === "ul" &&
		nav?.name === "nav" &&
		nav.attributes.class?.split(/\s+/).includes("fam");
	const isAws = url && isAwsHost(url.hostname);
	const sourceClass =
		!Object.hasOwn(anchor.attributes, "data-web-search") &&
		classes
			.split(/\s+/)
			.some((name) => name === "source-link" || name === "section-source");
	const text = normalized(textOf(anchor));
	const safe = SAFE_REL.test(rel ?? "");
	const opensTab = target?.toLowerCase() === "_blank";
	const rawHost =
		url?.hostname &&
		url.origin !== WEB_ORIGIN &&
		(text.toLowerCase() === url.host ||
			text.toLowerCase().includes(url.host + "/"));
	const sameRelativeAddress =
		text === address && /[/#]|\.html(?:$|\?)/i.test(address);
	const raw =
		RAW_ADDRESS.test(text) ||
		sameRelativeAddress ||
		rawHost ||
		(dynamic && text.includes(address));
	const list = anchor.parent?.parent?.parent;
	const listLink =
		site === "cloudsoup" &&
		kind === "page" &&
		classes.split(/\s+/).includes("source-list-link") &&
		anchor.parent?.name === "li" &&
		anchor.parent.parent?.name === "ol" &&
		list?.name === "section" &&
		list.attributes.class?.split(/\s+/).includes("source-list") &&
		Object.hasOwn(anchor.attributes, ADDRESS_PATH_MARK) &&
		!findAddressPathProblem(anchor, text);
	const crossProductSource =
		(sourceClass || listLink) &&
		(kind !== "producer" || anchor.madeByGroup) &&
		hasCrossProductSource({ anchor, text, target, safe, listLink });
	const rules = [
		siblingNavigation &&
			target &&
			target.toLowerCase() !== "_self" &&
			"site-navigation",
		!siblingNavigation && (outside || dynamic) && !opensTab && "new-tab",
		outside && opensTab && !safe && !sourceClass && "unsafe-relation",
		outside &&
			opensTab &&
			!normalized(anchor.attributes["aria-label"] ?? text) &&
			!sourceClass &&
			"destination-name",
		raw && !listLink && "raw-address",
		isAws && !crossProductSource && "aws-component",
		sourceClass && !isAws && !crossProductSource && "source-chip",
		dynamic && "unresolved-destination",
	].filter(Boolean);
	return rules.map((rule) => ({
		site,
		rule,
		kind,
		address,
		path,
		file,
		line: anchor.line,
		message: messages[rule],
	}));
}

export function anchorsIn(tree) {
	return [...walk(tree)].filter(
		(node) => node.name === "a" && Object.hasOwn(node.attributes, "href"),
	);
}
