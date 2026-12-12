// The planted pages of the notices check: each is a made page of a made site with the made addresses its index holds,
// and the findings the check must give it; a page that must be green expects none.

const AWS = {
	trademark_guidelines: "https://aws.example/trademark",
	documentation_licence: "https://licence.example/by-sa",
	architecture_icons: "https://aws.example/icons",
};
const CREDIT = "Icons by AWS, under its terms";
const WORDS = {
	"about.parts.unofficial.text": "An unofficial site, not affiliated with AWS.",
	"credits.awsMarks": "AWS's names and marks are AWS's:",
	"credits.trademarkGuidelines": "guidelines",
	"credits.textLicence": "Our text and AWS's quotes are under",
	"credits.ownLicence": "CC BY-SA 4.0",
	"common.newTab": "(opens a new tab)",
	"credits.codeLicence": "The code is under MIT.",
	"credits.iconsUse": "Icons: AWS Architecture Icons,",
};
const context = { aws: () => AWS, word: (key) => WORDS[key] };

const NOTICES = {
	unofficial:
		'<p data-notice="unofficial">An unofficial site, not affiliated with AWS.</p>',
	marks: `<p data-notice="marks">AWS's names and marks are AWS's: <a href="${AWS.trademark_guidelines}">guidelines</a></p>`,
	textLicence: `<p data-notice="text-licence">Our text and AWS's quotes are under <a href="${AWS.documentation_licence}">CC BY-SA 4.0 (opens a new tab)</a></p>`,
	codeLicence: '<p data-notice="code-licence">The code is under MIT.</p>',
	icons: `<p data-notice="icons">Icons: AWS Architecture Icons, <a href="${AWS.architecture_icons}">source</a>. ${CREDIT}.</p>`,
};
const EVERY = [
	NOTICES.unofficial,
	NOTICES.marks,
	NOTICES.textLicence,
	NOTICES.codeLicence,
];
const without = (kind) => EVERY.filter((notice) => notice !== NOTICES[kind]);

const page = (body) =>
	`<!doctype html>\n<html lang="en">\n<head>\n<title>A title</title>\n</head>\n<body>\n<main>Some content</main>\n<footer>\n${body.join("\n")}\n</footer>\n</body>\n</html>`;
const plant = (name, body, expect = []) => ({
	name,
	pages: { "index.html": page(body) },
	context,
	expect,
});

export const PLANTS = [
	plant("every notice, no icon", EVERY),
	plant("every notice, an icon and its credit", [
		...EVERY,
		NOTICES.icons,
		'<img src="../shared/icons/aws/Arch_Amazon-S3_64.svg" alt="">',
	]),
	plant("every notice, an icon set by its mark and its credit", [
		...EVERY,
		NOTICES.icons,
		'<svg data-aws-icon="Arch_Amazon-S3_64.svg"></svg>',
	]),
	plant("an icon of the site’s own is no AWS icon", [
		...EVERY,
		'<img src="../shared/icons/own/cloud.svg" alt="">',
	]),
	plant(
		"a notice set aside in a template is no notice",
		[
			...EVERY,
			'<template><p data-notice="icons">Icons</p></template>',
			'<img src="x/icons/aws/a.svg" alt="">',
		],
		['holds no element marked data-notice="icons"'],
	),
	plant("no notice that the site is unofficial", without("unofficial"), [
		'holds no element marked data-notice="unofficial"',
	]),
	plant("no notice of AWS’s marks", without("marks"), [
		'holds no element marked data-notice="marks"',
	]),
	plant("no notice of the text’s licence", without("textLicence"), [
		'holds no element marked data-notice="text-licence"',
	]),
	plant("no notice of the code’s licence", without("codeLicence"), [
		'holds no element marked data-notice="code-licence"',
	]),
	plant(
		"a notice with no text",
		[...without("codeLicence"), '<p data-notice="code-licence"> </p>'],
		["the notice code-licence shows no text"],
	),
	plant(
		"a notice of the marks without its link",
		[...without("marks"), NOTICES.marks.replace(/<a[^>]+>|<\/a>/g, "")],
		[`holds no link to ${AWS.trademark_guidelines}`],
	),
	plant(
		"a notice of the marks with a copy of the address, off by a letter",
		[
			...without("marks"),
			NOTICES.marks.replace(
				AWS.trademark_guidelines,
				AWS.trademark_guidelines + "s",
			),
		],
		[`holds no link to ${AWS.trademark_guidelines}`],
	),
	plant(
		"a notice of the licence without its link",
		[
			...without("textLicence"),
			NOTICES.textLicence.replace(/<a[^>]+>|<\/a>/g, ""),
		],
		[`holds no link to ${AWS.documentation_licence}`],
	),
	plant(
		"an icon and no credit",
		[...EVERY, '<img src="../shared/icons/aws/Arch_Amazon-S3_64.svg" alt="">'],
		[
			'shows an AWS icon (line 13) and holds no element marked data-notice="icons"',
		],
	),
	plant(
		"an icon marked and no credit",
		[...EVERY, '<svg data-aws-icon="a.svg"></svg>'],
		['holds no element marked data-notice="icons"'],
	),
	plant(
		"an icon and a credit without its link",
		[
			...EVERY,
			NOTICES.icons.replace(/<a[^>]+>|<\/a>/g, ""),
			'<img src="a/icons/aws/x.svg" alt="">',
		],
		[`holds no link to ${AWS.architecture_icons}`],
	),
	plant(
		"a notice the contract does not know",
		[...EVERY, '<p data-notice="trust-us">Trust us</p>'],
		["names no notice of the contract"],
	),
];
