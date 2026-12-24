import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseHtml } from "../../../../../src/shared/build/html.mjs";
import { NOTICE_WORDS } from "../../../../check/notices/notice-words.mjs";
import { checkPageNotices } from "../../../../check/notices/check-page-notices.mjs";
import {
	AWS,
	FOUR,
	NOTICES,
	buildWord,
} from "../../../../shared/testing/fixtures/notice-values.mjs";

const THE_NOTICE_CODE_LICENCE_SHOWS_NO_TEXT_PATTERN =
	/the notice code-licence shows no text/;

const MISSING_ICON_NOTICE_PATTERN =
	/shows an AWS icon \(line 1\) and holds no element marked data-notice="icons"/;

const MISSING_ICON_NOTICE_LINK_PATTERN =
	/holds no link to https:\/\/aws\.test\/icons \(site\.aws\.architecture_icons\)/;

const DATA_NOTICE_TRUST_US_NAMES_NO_OF_THE_CONTRACT_PATTERN =
	/data-notice="trust-us" names no notice of the contract/;

const MISSING_TRADEMARK_FIELD_PATTERN =
	/needs site\.aws\.trademark_guidelines, which the index of soup does not hold/;

const MISSING_TRADEMARK_NOTICE_LINK_PATTERN =
	/holds no link to https:\/\/aws\.test\/marks \(site\.aws\.trademark_guidelines\)/;

const HOLDS_NO_LINK_TO_HTTPS_LICENCE_TEST_BY_SA_PATTERN =
	/holds no link to https:\/\/licence\.test\/by-sa /;

const HOLDS_NO_LINK_TO_HTTPS_AWS_TEST_MARKS_PATTERN =
	/holds no link to https:\/\/aws\.test\/marks/;

const HOLDS_NO_ELEMENT_MARKED_DATA_NOTICE_CODE_LICENCE_PATTERN =
	/holds no element marked data-notice="code-licence"/;

const run = (
	body,
	aws = AWS,
	{ iconCredit, readWord = buildWord, site = "soup" } = {},
) =>
	checkPageNotices(
		{
			site,
			pages: [{ path: "p.html", tree: parseHtml(`<body>${body}</body>`) }],
			context: { readAwsCredits: () => aws, readWord },
			iconCredit,
		},
		NOTICE_WORDS,
	);

const readFindings = (body, aws) => run(body, aws).findings;

it("uses Sunset's linked phrase and names a missing word needed to render it", () => {
	const readWord = (key) =>
		({
			"credits.documentationLicence": "Documentation",
			"credits.withLink": "{credit} uses {link}.",
		})[key] ?? buildWord(key);
	const expected = "Documentation uses CC BY-SA 4.0 (opens a new tab).";
	const sunset = FOUR.replace("AWS’s marks: <a", "AWS’s marks:<a").replace(
		NOTICES.text,
		`<p data-notice="text-licence">${expected.replace("CC BY-SA 4.0 (opens a new tab)", `<a href="${AWS.documentation_licence}">CC BY-SA 4.0 (opens a new tab)</a>`)}</p>`,
	);
	assert.deepEqual(
		run(sunset, AWS, { site: "cloudsunset", readWord }).findings,
		[],
	);
	assert.deepEqual(
		run(sunset.replace("</a>.</p>", "</a> and more.</p>"), AWS, {
			site: "cloudsunset",
			readWord,
		}).findings,
		[
			`p.html:1: the notice text-licence must state the text is under CC BY-SA 4.0, as are AWS’s quotes: "${expected}"`,
		],
	);
	assert.throws(
		() =>
			run(sunset, AWS, {
				site: "cloudsunset",
				readWord: (key) =>
					key === "credits.withLink" ? undefined : readWord(key),
			}),
		{ message: "missing notice word credits.withLink" },
	);
});

it("reports a missing locale word as a failed read", () => {
	assert.throws(
		() =>
			run(FOUR, AWS, {
				readWord: (key) =>
					key === "credits.codeLicence" ? undefined : buildWord(key),
			}),
		{ message: "missing notice word credits.codeLicence" },
	);
});

it("requires the exact licensing words and ignores template and hidden icons", () => {
	const icon = '<img src="icons/aws/example.svg">';
	assert.deepEqual(
		readFindings(
			`${FOUR}<template>${icon}</template><div hidden>${icon}</div>`,
		),
		[],
	);
	assert.deepEqual(readFindings(FOUR.replace(">MIT<", ">MIT plus terms<")), [
		'p.html:1: the notice code-licence must state the code is under MIT: "MIT"',
	]);
});

const bindIconCreditCases = () => {
	it("finds an icon without its credit, naming the line, and passes it with the credit and its link", () => {
		const image =
			'<img src="../shared/icons/aws/Arch_Amazon-S3_64.svg" alt="">';

		assert.match(
			readFindings(`${FOUR}${image}`)[0],
			MISSING_ICON_NOTICE_PATTERN,
		);
		assert.deepEqual(readFindings(`${FOUR}${NOTICES.icons}${image}`), []);
		assert.deepEqual(
			readFindings(`${FOUR}${NOTICES.icons}<svg data-aws-icon="a.svg"></svg>`),
			[],
		);
	});

	it("finds a credit with no link to the icons’ page", () => {
		const findings = readFindings(
			`${FOUR}<p data-notice="icons">Icons</p><svg data-aws-icon="a.svg"></svg>`,
		);

		assert.match(findings[0], MISSING_ICON_NOTICE_LINK_PATTERN);
	});

	it("does not take an image of another path for an AWS icon, and asks no credit of a page with no icon", () => {
		assert.deepEqual(
			readFindings(`${FOUR}<img src="../shared/icons/own/cloud.svg" alt="">`),
			[],
		);
		assert.deepEqual(readFindings(`${FOUR}${NOTICES.icons}`), []);
	});

	it("finds a notice the contract does not know, and an address the index does not hold", () => {
		assert.match(
			readFindings(`${FOUR}<p data-notice="trust-us">x</p>`)[0],
			DATA_NOTICE_TRUST_US_NAMES_NO_OF_THE_CONTRACT_PATTERN,
		);

		const { trademark_guidelines: omitted, ...rest } = AWS;

		assert.match(readFindings(FOUR, rest)[0], MISSING_TRADEMARK_FIELD_PATTERN);
	});
};

describe("notices judge", () => {
	it("passes a page with the four notices and their links, and counts the notices", () => {
		const result = run(FOUR);

		assert.deepEqual(result.findings, []);
		assert.deepEqual(result.counts, { notices: 4 });
	});

	it("finds each notice that is missing", () => {
		for (const [name, kind] of [
			["unofficial", "unofficial"],
			["marks", "marks"],
			["text", "text-licence"],
			["code", "code-licence"],
		]) {
			const findings = readFindings(FOUR.replace(NOTICES[name], ""));
			assert.equal(findings.length, 1, kind);
			assert.match(
				findings[0],
				new RegExp(`holds no element marked data-notice="${kind}"`),
			);
		}
	});

	it("finds a notice that shows no text", () => {
		assert.match(
			readFindings(FOUR.replace("MIT", " "))[0],
			THE_NOTICE_CODE_LICENCE_SHOWS_NO_TEXT_PATTERN,
		);
	});

	it("checks the supplied icon credit against the visible words", () => {
		const credit = "Icons by AWS";
		const checkCredit = (where, text) =>
			text.includes(credit)
				? undefined
				: `${where} shows no credit line "${credit}"`;
		const check = (words) =>
			run(
				`${FOUR}<img src="icons/aws/one.svg"><p data-notice="icons">` +
					`Icon <a href="${AWS.architecture_icons}">Artwork</a> ${words}</p>`,
				AWS,
				{ iconCredit: checkCredit },
			).findings;

		assert.deepEqual(check(`<span hidden>${credit}</span>`), [
			'p.html:1: the notice icons shows no credit line "Icons by AWS"',
		]);
		assert.deepEqual(check(`<span>${credit}</span>`), []);
	});

	it("finds a notice with no link, and a link that is a copy of the address off by a letter", () => {
		assert.match(
			readFindings(
				FOUR.replace(
					NOTICES.marks,
					'<p data-notice="marks">AWS’s marks: Marks</p>',
				),
			)[0],
			MISSING_TRADEMARK_NOTICE_LINK_PATTERN,
		);
		assert.match(
			readFindings(
				FOUR.replace(AWS.documentation_licence, "https://licence.test/by-sa/"),
			)[0],
			HOLDS_NO_LINK_TO_HTTPS_LICENCE_TEST_BY_SA_PATTERN,
		);
	});

	it("takes for a link only an anchor with an href, and not another element that holds the address", () => {
		const noAnchor = FOUR.replace(
			NOTICES.marks,
			`<p data-notice="marks">AWS’s marks: <span href="${AWS.trademark_guidelines}">Marks</span></p>`,
		);

		assert.match(
			readFindings(noAnchor)[0],
			HOLDS_NO_LINK_TO_HTTPS_AWS_TEST_MARKS_PATTERN,
		);

		const noHref = FOUR.replace(
			NOTICES.marks,
			'<p data-notice="marks">AWS’s marks: <a name="x">Marks</a></p>',
		);

		assert.match(
			readFindings(noHref)[0],
			HOLDS_NO_LINK_TO_HTTPS_AWS_TEST_MARKS_PATTERN,
		);
	});

	it("does not count a notice in a template, the head or a hidden subtree", () => {
		const hidden = `<template>${NOTICES.code}</template>`;

		assert.match(
			readFindings(FOUR.replace(NOTICES.code, hidden))[0],
			HOLDS_NO_ELEMENT_MARKED_DATA_NOTICE_CODE_LICENCE_PATTERN,
		);
		assert.match(
			readFindings(
				FOUR.replace(NOTICES.code, `<div hidden>${NOTICES.code}</div>`),
			)[0],
			HOLDS_NO_ELEMENT_MARKED_DATA_NOTICE_CODE_LICENCE_PATTERN,
		);
	});

	bindIconCreditCases();
});

it("refuses nonempty notice text that omits the proposition despite its correct mark and link", () => {
	for (const [kind, original, replacement] of [
		[
			"unofficial",
			NOTICES.unofficial,
			'<p data-notice="unofficial">Welcome.</p>',
		],
		[
			"text-licence",
			NOTICES.text,
			`<p data-notice="text-licence"><a href="${AWS.documentation_licence}">Read more</a></p>`,
		],
		[
			"code-licence",
			NOTICES.code,
			'<p data-notice="code-licence">All rights reserved.</p>',
		],
	]) {
		assert.match(
			readFindings(FOUR.replace(original, replacement)).join("\n"),
			new RegExp(`the notice ${kind}.*must state`),
		);
	}
});

it("accepts a licence statement that names the licence through its required link", () => {
	const linked = `<p data-notice="text-licence">AWS publishes its documentation under the <a href="${AWS.documentation_licence}">Licence</a></p>`;
	const result = checkPageNotices(
		{
			site: "cloudsoup",
			context: {
				readAwsCredits: () => AWS,
				readWord: (key) =>
					({
						"attribution.documentationLicence":
							"AWS publishes its documentation under the",
						"credits.licence": "Licence",
					})[key] ?? buildWord(key),
			},
			pages: [
				{ path: "p.html", tree: parseHtml(FOUR.replace(NOTICES.text, linked)) },
			],
		},
		NOTICE_WORDS,
	);

	assert.deepEqual(result.findings, []);
});

it("refuses negated or unrelated notices even when their marks and links are correct", () => {
	const words = {
		"about.parts.unofficial.text":
			"This is an unofficial site, not affiliated with AWS.",
		"credits.awsMarks": "AWS’s names and marks belong to AWS:",
		"credits.trademarkGuidelines": "Trademark guidelines",
		"credits.textLicence": "Our text is under",
		"credits.ownLicence": "CC BY-SA 4.0",
		"credits.codeLicence": "Our code is under MIT.",
		"credits.iconsUse": "AWS’s icons, unaltered:",
		"common.newTab": "(opens a new tab)",
	};
	const notices = {
		unofficial:
			'<p data-notice="unofficial">This is an unofficial site, not affiliated with AWS.</p>',
		marks: `<p data-notice="marks">AWS’s names and marks belong to AWS: <a href="${AWS.trademark_guidelines}">Trademark guidelines</a></p>`,
		"text-licence": `<p data-notice="text-licence">Our text is under <a href="${AWS.documentation_licence}">CC BY-SA 4.0 (opens a new tab)</a></p>`,
		"code-licence": '<p data-notice="code-licence">Our code is under MIT.</p>',
		icons: `<p data-notice="icons">AWS’s icons, unaltered: <a href="${AWS.architecture_icons}">Artwork</a></p>`,
	};
	const check = (kind, replacement) =>
		checkPageNotices(
			{
				site: "cloudforest",
				context: { readAwsCredits: () => AWS, readWord: (key) => words[key] },
				pages: [
					{
						path: "p.html",
						tree: parseHtml(
							"<img data-aws-icon>" +
								Object.entries(notices)
									.map(([name, html]) => (kind === name ? replacement : html))
									.join(""),
						),
					},
				],
			},
			NOTICE_WORDS,
		).findings;

	assert.deepEqual(check(), []);
	for (const [kind, replacement] of [
		[
			"unofficial",
			'<p data-notice="unofficial">Not affiliated with Microsoft.</p>',
		],
		[
			"unofficial",
			'<p data-notice="unofficial">This is not an unofficial site.</p>',
		],
		[
			"text-licence",
			notices["text-licence"].replace(
				"Our text is under",
				"Our text is not under",
			),
		],
		[
			"code-licence",
			notices["code-licence"].replace("is under", "is not under"),
		],
		["marks", notices.marks.replace("belong to", "do not belong to")],
		[
			"icons",
			notices.icons.replace("AWS’s icons, unaltered:", "Not AWS’s icons:"),
		],
	]) {
		assert.equal(check(kind, replacement).length, 1, kind);
		assert.match(
			check(kind, replacement)[0],
			new RegExp(`notice ${kind}.*must state`),
		);
	}
});
