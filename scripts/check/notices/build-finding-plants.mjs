// Separate controls for ordinary notices and icon credits prove that credit follows icon use.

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
const context = { readAwsCredits: () => AWS, readWord: (key) => WORDS[key] };

const NOTICES = {
	unofficial:
		'<p data-notice="unofficial">An unofficial site, not affiliated with AWS.</p>',
	marks: `<p data-notice="marks">AWS's names and marks are AWS's: <a href="${AWS.trademark_guidelines}">guidelines</a></p>`,
	textLicence: `<p data-notice="text-licence">Our text and AWS's quotes are under <a href="${AWS.documentation_licence}">CC BY-SA 4.0 (opens a new tab)</a></p>`,
	codeLicence: '<p data-notice="code-licence">The code is under MIT.</p>',
	icons: `<p data-notice="icons">Icons: AWS Architecture Icons, <a href="${AWS.architecture_icons}">source</a>. ${CREDIT}.</p>`,
};
const ALL_NOTICES = [
	NOTICES.unofficial,
	NOTICES.marks,
	NOTICES.textLicence,
	NOTICES.codeLicence,
];
const selectOtherNotices = (kind) =>
	ALL_NOTICES.filter((notice) => notice !== NOTICES[kind]);

const buildPageMarkup = (body) =>
	`<!doctype html>\n<html lang="en">\n<head>\n<title>A title</title>\n</head>\n<body>\n<main>Some content</main>\n<footer>\n${body.join("\n")}\n</footer>\n</body>\n</html>`;
const buildPlant = (name, body, expect = []) => ({
	name,
	pages: { "index.html": buildPageMarkup(body) },
	context,
	expect,
});

export const PLANTS = [
	buildPlant("every notice, no icon", ALL_NOTICES),
	buildPlant("every notice, an icon and its credit", [
		...ALL_NOTICES,
		NOTICES.icons,
		'<img src="../shared/icons/aws/Arch_Amazon-S3_64.svg" alt="">',
	]),
	buildPlant("every notice, an icon set by its mark and its credit", [
		...ALL_NOTICES,
		NOTICES.icons,
		'<svg data-aws-icon="Arch_Amazon-S3_64.svg"></svg>',
	]),
	buildPlant("an icon of the site’s own is no AWS icon", [
		...ALL_NOTICES,
		'<img src="../shared/icons/own/cloud.svg" alt="">',
	]),
	buildPlant(
		"a notice set aside in a template is no notice",
		[
			...ALL_NOTICES,
			'<template><p data-notice="icons">Icons</p></template>',
			'<img src="x/icons/aws/a.svg" alt="">',
		],
		['holds no element marked data-notice="icons"'],
	),
	buildPlant(
		"no notice that the site is unofficial",
		selectOtherNotices("unofficial"),
		['holds no element marked data-notice="unofficial"'],
	),
	buildPlant("no notice of AWS’s marks", selectOtherNotices("marks"), [
		// biome-ignore lint/security/noSecrets: Expected check plant diagnostic for a missing notice.
		'holds no element marked data-notice="marks"',
	]),
	buildPlant(
		"no notice of the text’s licence",
		selectOtherNotices("textLicence"),
		['holds no element marked data-notice="text-licence"'],
	),
	buildPlant(
		"no notice of the code’s licence",
		selectOtherNotices("codeLicence"),
		['holds no element marked data-notice="code-licence"'],
	),
	buildPlant(
		"a notice with no text",
		[
			...selectOtherNotices("codeLicence"),
			'<p data-notice="code-licence"> </p>',
		],
		["the notice code-licence shows no text"],
	),
	buildPlant(
		"a notice of the marks without its link",
		[
			...selectOtherNotices("marks"),
			NOTICES.marks.replace(/<a[^>]+>|<\/a>/g, ""),
		],
		[`holds no link to ${AWS.trademark_guidelines}`],
	),
	buildPlant(
		"a notice of the marks with a copy of the address, off by a letter",
		[
			...selectOtherNotices("marks"),
			NOTICES.marks.replace(
				AWS.trademark_guidelines,
				AWS.trademark_guidelines + "s",
			),
		],
		[`holds no link to ${AWS.trademark_guidelines}`],
	),
	buildPlant(
		"a notice of the licence without its link",
		[
			...selectOtherNotices("textLicence"),
			NOTICES.textLicence.replace(/<a[^>]+>|<\/a>/g, ""),
		],
		[`holds no link to ${AWS.documentation_licence}`],
	),
	buildPlant(
		"an icon and no credit",
		[
			...ALL_NOTICES,
			'<img src="../shared/icons/aws/Arch_Amazon-S3_64.svg" alt="">',
		],
		[
			'shows an AWS icon (line 13) and holds no element marked data-notice="icons"',
		],
	),
	buildPlant(
		"an icon marked and no credit",
		[...ALL_NOTICES, '<svg data-aws-icon="a.svg"></svg>'],
		['holds no element marked data-notice="icons"'],
	),
	buildPlant(
		"an icon and a credit without its link",
		[
			...ALL_NOTICES,
			NOTICES.icons.replace(/<a[^>]+>|<\/a>/g, ""),
			'<img src="a/icons/aws/x.svg" alt="">',
		],
		[`holds no link to ${AWS.architecture_icons}`],
	),
	buildPlant(
		"a notice the contract does not know",
		[...ALL_NOTICES, '<p data-notice="trust-us">Trust us</p>'],
		["names no notice of the contract"],
	),
];
