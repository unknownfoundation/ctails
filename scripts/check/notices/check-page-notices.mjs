// Judge credits and notices against the owning product’s wording and record addresses.
import {
	listMarkupNodes,
	readAncestors,
	formatCollapsedText,
} from "../../../src/shared/build/html.mjs";
import { isCode } from "../../shared/delivery/markup-evidence.mjs";
import { AWS_ICON_DIRECTORY } from "../../../src/shared/consts/icon-paths.mjs";

const NOTICE = "data-notice";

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

const ICON_CREDIT = {
	kind: "icons",
	says: "the icons are AWS's Architecture Icons",
	link: "architecture_icons",
};

const HIDDEN_ELEMENTS = new Set(["head", "template", "noscript"]);

const ICON_MARK = "data-aws-icon";

const ICON_PATH = new RegExp(`(?:^|/)${AWS_ICON_DIRECTORY}/`);

const isShown = (node) =>
	[...readAncestors(node)].every(
		(ancestor) =>
			!(HIDDEN_ELEMENTS.has(ancestor.name) || "hidden" in ancestor.attributes),
	);

const isIcon = (node) =>
	node.type === "element" &&
	(ICON_MARK in node.attributes ||
		(node.name === "img" && ICON_PATH.test(node.attributes.src ?? "")));

const readVisibleLinks = (node) =>
	[...listMarkupNodes(node)]
		.filter(
			(member) =>
				member.name === "a" && "href" in member.attributes && isShown(member),
		)
		.map((member) => member.attributes.href);

const readVisibleText = (node) =>
	formatCollapsedText(
		[...listMarkupNodes(node)]
			.filter(
				(member) =>
					member.type === "text" && !isCode(member) && isShown(member.parent),
			)
			.map((member) => member.text)
			.join(""),
	);

const readLicenceWords = (policy, word) => {
	const { credit, licence, linked, withLink } = policy;
	const wording = word(licence) + (linked ? ` ${word("common.newTab")}` : "");

	return withLink
		? word(withLink)
				.replace("{credit}", word(credit))
				.replace("{link}", wording)
		: `${word(credit)} ${wording}`;
};

const readNoticeWords = (policy, context, kind) => {
	const readWord = (key) => {
		const value = context.readWord?.(key);

		if (typeof value !== "string" || !value.trim())
			throw new Error(`missing notice word ${key}`);

		return value;
	};

	switch (kind) {
		case "unofficial":
			return readWord("about.parts.unofficial.text");
		case "marks":
			return (
				readWord("credits.awsMarks") +
				policy.markGap +
				readWord("credits.trademarkGuidelines")
			);
		case "code-licence":
			return readWord("credits.codeLicence");
		case "icons":
			return readWord("credits.iconsUse");
		case "text-licence":
			return readLicenceWords(policy, readWord);
		default:
			throw new Error(`unknown notice kind ${kind}`);
	}
};

const checkNoticeDestination = ({
	element,
	where,
	link,
	aws,
	site: product,
	findings,
}) => {
	const address = aws?.[link];

	if (typeof address !== "string" || address === "")
		findings.push(
			`${where} needs site.aws.${link}, which the index of ${product} does not hold`,
		);
	else if (!readVisibleLinks(element).includes(address))
		findings.push(`${where} holds no link to ${address} (site.aws.${link})`);
};

const readVisibleNotices = (page, findings) => {
	let noticesRead = 0;
	const foundNotices = new Map();
	let icon = null;

	for (const node of listMarkupNodes(page.tree)) {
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
		foundNotices.set(kind, [...(foundNotices.get(kind) ?? []), node]);
	}

	return { foundNotices, icon, noticesRead };
};

const checkVisibleNotice = (
	element,
	notice,
	{
		page,
		noticeContext: { policy, context, iconCredit, aws, product, findings },
	},
) => {
	const where = `${page.path}:${element.line}: the notice ${notice.kind}`;
	const text = readVisibleText(element);

	if (text === "") findings.push(`${where} shows no text`);
	else {
		const expected = formatCollapsedText(
			readNoticeWords(policy, context, notice.kind),
		);
		if (
			notice === ICON_CREDIT ? !text.startsWith(expected) : text !== expected
		) {
			findings.push(`${where} must state ${notice.says}: "${expected}"`);
		}
	}
	if (notice === ICON_CREDIT && iconCredit) {
		const finding = iconCredit(where, text);
		if (finding) findings.push(finding);
	}
	if (!notice.link) return;
	checkNoticeDestination({
		element,
		where,
		link: notice.link,
		aws,
		site: product,
		findings,
	});
};

const checkPageNoticeKinds = (page, { foundNotices, icon }, evidence) => {
	const { findings } = evidence;

	for (const notice of icon || foundNotices.has(ICON_CREDIT.kind)
		? [...NOTICES, ICON_CREDIT]
		: NOTICES) {
		const elements = foundNotices.get(notice.kind) ?? [];
		if (elements.length === 0) {
			findings.push(
				`${page.path}: ${icon && notice === ICON_CREDIT ? `shows an AWS icon (line ${icon.line}) and ` : ""}holds no element marked ${NOTICE}="${notice.kind}": ${notice.says}`,
			);
			continue;
		}
		for (const element of elements)
			checkVisibleNotice(element, notice, { page, noticeContext: evidence });
	}
};

export const checkPageNotices = (
	{ site: product, pages, context, iconCredit },
	settings,
) => {
	const policy = settings.products[product] ?? settings.default;
	const findings = [];
	let noticesRead = 0;
	const aws = context.readAwsCredits(product);
	const evidence = { policy, context, iconCredit, aws, product, findings };

	for (const page of pages) {
		const visible = readVisibleNotices(page, findings);

		noticesRead += visible.noticesRead;
		checkPageNoticeKinds(page, visible, evidence);
	}

	return { findings, counts: { notices: noticesRead } };
};
