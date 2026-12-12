// The judgement of the notices check, for one site's built pages: every page carries the notices the data contract asks
// of every page of every product, and a page that shows an AWS icon carries the credit and the link that goes with it.
// A page marks each notice `data-notice="<kind>"`; a notice that carries a link holds an `<a href>` to the address the
// product supplies. Integration can supply an iconCredit callback for the credit in its export.
import { walk, lineage, collapse, isCode } from "../html.mjs";

const NOTICE = "data-notice";
// what every page says: each kind, and the address its link goes to where it has one
const NOTICES = [
	{
		kind: "unofficial",
		says: "the site is unofficial and not affiliated with AWS",
		link: null,
	},
	{
		kind: "marks",
		says: "AWS's names and marks are AWS's",
		link: "trademark_guidelines",
	},
	{
		kind: "text-licence",
		says: "the text is under CC BY-SA 4.0, as are AWS’s quotes",
		link: "documentation_licence",
	},
	{ kind: "code-licence", says: "the code is under MIT", link: null },
];
// what a page that shows an AWS icon adds
const ICON_CREDIT = {
	kind: "icons",
	says: "the icons are AWS's Architecture Icons",
	link: "architecture_icons",
};
const NOT_SHOWN = new Set(["head", "template", "noscript"]);
const ICON_MARK = "data-aws-icon";
const ICON_PATH = /(?:^|\/)icons\/aws\//;

const isShown = (node) =>
	[...lineage(node)].every(
		(ancestor) =>
			!NOT_SHOWN.has(ancestor.name) && !("hidden" in ancestor.attributes),
	);
const isIcon = (node) =>
	node.type === "element" &&
	(ICON_MARK in node.attributes ||
		(node.name === "img" && ICON_PATH.test(node.attributes.src ?? "")));

const visibleLinks = (node) =>
	[...walk(node)]
		.filter(
			(member) =>
				member.name === "a" && "href" in member.attributes && isShown(member),
		)
		.map((member) => member.attributes.href);

const visibleText = (node) =>
	collapse(
		[...walk(node)]
			.filter(
				(member) =>
					member.type === "text" && !isCode(member) && isShown(member.parent),
			)
			.map((member) => member.text)
			.join(""),
	);

function noticeWords(site, context, kind) {
	const word = (key) => {
		const value = context.word?.(key);
		if (typeof value !== "string" || !value.trim())
			throw new Error("missing notice word " + key);
		return value;
	};
	switch (kind) {
		case "unofficial":
			return word("about.parts.unofficial.text");
		case "marks":
			return (
				word("credits.awsMarks") +
				(site === "cloudsunset" ? "" : " ") +
				word("credits.trademarkGuidelines")
			);
		case "code-licence":
			return word("credits.codeLicence");
		case "icons":
			return word("credits.iconsUse");
		case "text-licence": {
			if (site === "cloudsoup")
				return (
					word("attribution.documentationLicence") +
					" " +
					word("credits.licence")
				);
			const link = word("credits.ownLicence") + " " + word("common.newTab");
			if (site === "cloudsunset")
				return word("credits.withLink")
					.replace("{credit}", word("credits.documentationLicence"))
					.replace("{link}", link);
			const credit =
				site === "cloudballoon"
					? "attribution.documentationLicence"
					: "credits.textLicence";
			return word(credit) + " " + link;
		}
	}
}

export function judge({ site, pages, context, iconCredit }) {
	const findings = [];
	let noticesRead = 0;
	const aws = context.aws(site);
	for (const page of pages) {
		const found = new Map();
		let icon = null;
		for (const node of walk(page.tree)) {
			if (node.type !== "element" || !isShown(node)) continue;
			if (icon === null && isIcon(node)) icon = node;
			if (!(NOTICE in node.attributes)) continue;
			noticesRead++;
			const kind = node.attributes[NOTICE];
			if (![...NOTICES, ICON_CREDIT].some((notice) => notice.kind === kind)) {
				findings.push(
					`${page.path}:${node.line}: ${NOTICE}="${kind}" names no notice of the contract`,
				);
				continue;
			}
			found.set(kind, [...(found.get(kind) ?? []), node]);
		}
		for (const notice of icon || found.has(ICON_CREDIT.kind)
			? [...NOTICES, ICON_CREDIT]
			: NOTICES) {
			const elements = found.get(notice.kind) ?? [];
			if (elements.length === 0) {
				findings.push(
					`${page.path}: ${icon && notice === ICON_CREDIT ? `shows an AWS icon (line ${icon.line}) and ` : ""}holds no element marked ${NOTICE}="${notice.kind}": ${notice.says}`,
				);
				continue;
			}
			for (const element of elements) {
				const where = `${page.path}:${element.line}: the notice ${notice.kind}`;
				const text = visibleText(element);
				if (text === "") findings.push(`${where} shows no text`);
				else {
					const expected = collapse(noticeWords(site, context, notice.kind));
					if (
						notice === ICON_CREDIT
							? !text.startsWith(expected)
							: text !== expected
					) {
						findings.push(`${where} must state ${notice.says}: "${expected}"`);
					}
				}
				if (notice === ICON_CREDIT && iconCredit) {
					const finding = iconCredit(where, text);
					if (finding) findings.push(finding);
				}
				if (!notice.link) continue;
				const address = aws?.[notice.link];
				if (typeof address !== "string" || address === "")
					findings.push(
						`${where} needs site.aws.${notice.link}, which the index of ${site} does not hold`,
					);
				else if (!visibleLinks(element).includes(address))
					findings.push(
						`${where} holds no link to ${address} (site.aws.${notice.link})`,
					);
			}
		}
	}
	return { findings, counts: { notices: noticesRead } };
}
