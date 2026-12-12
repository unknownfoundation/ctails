// Unit tests of the notices check (scripts/check/notices.mjs and notices/judge.mjs). Claims, from the data contract's
// "What Every Page Shows" and "Icons": every page shows four notices (the site is unofficial; AWS's names and marks, with a
// link to `site.aws.trademark_guidelines`; the text's licence, with a link to `site.aws.documentation_licence`; the code's
// licence), and a page that shows an AWS icon credits AWS's Architecture Icons and links `site.aws.architecture_icons`:
//   1. A page with the four notices, their links as the index gives them, and no icon, is no finding.
//   2. Each notice missing, a notice with no text and a notice whose link is absent or only a copy off by a letter are findings.
//   3. A notice in a template, the head or a hidden subtree is no notice.
//   4. An icon (`data-aws-icon`, or an image whose path holds `icons/aws/`) without the credit, or with a credit with no link, is a
//      finding; an image of another path is no icon; a credit on a page with no icon is no finding.
//   5. A notice the contract does not know, and an address the index does not hold, are findings.
//   6. With the list of held sites empty the check is green and says it held no site; run on a site by `--dry` against a made
//      export whose index holds no such address, it is red.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { parse } from "../../../scripts/check/html.mjs";
import { judge } from "../../../scripts/check/notices/judge.mjs";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const AWS = {
	trademark_guidelines: "https://aws.test/marks",
	documentation_licence: "https://licence.test/by-sa",
	architecture_icons: "https://aws.test/icons",
};
const ABOUT = { parts: { unofficial: { text: "Unofficial." } } };
const CREDITS = {
	awsMarks: "AWS’s marks:",
	trademarkGuidelines: "Marks",
	textLicence: "Text is under",
	ownLicence: "CC BY-SA 4.0",
	licence: "CC BY-SA 4.0 (opens a new tab)",
	codeLicence: "MIT",
	iconsUse: "Icon",
};
const ATTRIBUTION = { documentationLicence: "Text is under" };
const COMMON = { newTab: "(opens a new tab)" };
const WORDS = {
	about: ABOUT,
	credits: CREDITS,
	attribution: ATTRIBUTION,
	common: COMMON,
};
const word = (key) =>
	key.split(".").reduce((value, part) => value?.[part], WORDS);
const LOCALES = Object.fromEntries(
	Object.entries(WORDS).map(([name, value]) => [
		"src/shared/locales/" + name + ".json",
		value,
	]),
);
const NOTICES = {
	unofficial: '<p data-notice="unofficial">Unofficial.</p>',
	marks: `<p data-notice="marks">AWS’s marks: <a href="${AWS.trademark_guidelines}">Marks</a></p>`,
	text: `<p data-notice="text-licence">Text is under <a href="${AWS.documentation_licence}">CC BY-SA 4.0 (opens a new tab)</a></p>`,
	code: '<p data-notice="code-licence">MIT</p>',
	icons: `<p data-notice="icons"><a href="${AWS.architecture_icons}">Icons</a></p>`,
};
const FOUR = [
	NOTICES.unofficial,
	NOTICES.marks,
	NOTICES.text,
	NOTICES.code,
].join("");

function run(body, aws = AWS, iconCredit) {
	let result;
	assert.doesNotThrow(() => {
		result = judge({
			site: "soup",
			pages: [{ path: "p.html", tree: parse(`<body>${body}</body>`) }],
			context: { aws: () => aws, word },
			iconCredit,
		});
	});
	assert.ok(result, "the judge returned findings and counts");
	return result;
}
const findingsOf = (body, aws) => run(body, aws).findings;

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
			const findings = findingsOf(FOUR.replace(NOTICES[name], ""));
			assert.equal(findings.length, 1, kind);
			assert.match(
				findings[0],
				new RegExp(`holds no element marked data-notice="${kind}"`),
			);
		}
	});

	it("finds a notice that shows no text", () => {
		assert.match(
			findingsOf(FOUR.replace("MIT", " "))[0],
			/the notice code-licence shows no text/,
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
				checkCredit,
			).findings;
		assert.deepEqual(check(`<span hidden>${credit}</span>`), [
			'p.html:1: the notice icons shows no credit line "Icons by AWS"',
		]);
		assert.deepEqual(check(`<span>${credit}</span>`), []);
	});

	it("finds a notice with no link, and a link that is a copy of the address off by a letter", () => {
		assert.match(
			findingsOf(
				FOUR.replace(
					NOTICES.marks,
					'<p data-notice="marks">AWS’s marks: Marks</p>',
				),
			)[0],
			/holds no link to https:\/\/aws\.test\/marks \(site\.aws\.trademark_guidelines\)/,
		);
		assert.match(
			findingsOf(
				FOUR.replace(AWS.documentation_licence, "https://licence.test/by-sa/"),
			)[0],
			/holds no link to https:\/\/licence\.test\/by-sa /,
		);
	});

	it("takes for a link only an anchor with an href, and not another element that holds the address", () => {
		const noAnchor = FOUR.replace(
			NOTICES.marks,
			`<p data-notice="marks">AWS’s marks: <span href="${AWS.trademark_guidelines}">Marks</span></p>`,
		);
		assert.match(
			findingsOf(noAnchor)[0],
			/holds no link to https:\/\/aws\.test\/marks/,
		);
		const noHref = FOUR.replace(
			NOTICES.marks,
			'<p data-notice="marks">AWS’s marks: <a name="x">Marks</a></p>',
		);
		assert.match(
			findingsOf(noHref)[0],
			/holds no link to https:\/\/aws\.test\/marks/,
		);
	});

	it("does not count a notice in a template, the head or a hidden subtree", () => {
		const hidden = `<template>${NOTICES.code}</template>`;
		assert.match(
			findingsOf(FOUR.replace(NOTICES.code, hidden))[0],
			/holds no element marked data-notice="code-licence"/,
		);
		assert.match(
			findingsOf(
				FOUR.replace(NOTICES.code, `<div hidden>${NOTICES.code}</div>`),
			)[0],
			/holds no element marked data-notice="code-licence"/,
		);
	});

	it("finds an icon without its credit, naming the line, and passes it with the credit and its link", () => {
		const image =
			'<img src="../shared/icons/aws/Arch_Amazon-S3_64.svg" alt="">';
		assert.match(
			findingsOf(`${FOUR}${image}`)[0],
			/shows an AWS icon \(line 1\) and holds no element marked data-notice="icons"/,
		);
		assert.deepEqual(findingsOf(`${FOUR}${NOTICES.icons}${image}`), []);
		assert.deepEqual(
			findingsOf(`${FOUR}${NOTICES.icons}<svg data-aws-icon="a.svg"></svg>`),
			[],
		);
	});

	it("finds a credit with no link to the icons’ page", () => {
		const findings = findingsOf(
			`${FOUR}<p data-notice="icons">Icons</p><svg data-aws-icon="a.svg"></svg>`,
		);
		assert.match(
			findings[0],
			/holds no link to https:\/\/aws\.test\/icons \(site\.aws\.architecture_icons\)/,
		);
	});

	it("does not take an image of another path for an AWS icon, and asks no credit of a page with no icon", () => {
		assert.deepEqual(
			findingsOf(`${FOUR}<img src="../shared/icons/own/cloud.svg" alt="">`),
			[],
		);
		assert.deepEqual(findingsOf(`${FOUR}${NOTICES.icons}`), []);
	});

	it("finds a notice the contract does not know, and an address the index does not hold", () => {
		assert.match(
			findingsOf(`${FOUR}<p data-notice="trust-us">x</p>`)[0],
			/data-notice="trust-us" names no notice of the contract/,
		);
		const { trademark_guidelines: omitted, ...rest } = AWS;
		assert.match(
			findingsOf(FOUR, rest)[0],
			/needs site\.aws\.trademark_guidelines, which the index of soup does not hold/,
		);
	});
});

function heldNoticeCheck(credit) {
	return runCheck(
		"notices",
		makeTree({
			...LOCALES,
			"scripts/check/notices/sites.json": ["cloudsoup"],
			"data/cloudsoup/schemas/index.schema.json": {
				type: "object",
				required: ["aws"],
			},
			"data/cloudsoup/index.json": { aws: AWS },
			"dist/cloudsoup/index.html": `<body>${FOUR}\n<img src="../shared/icons/aws/Arch_Amazon-S3_64.svg">${credit}</body>`,
		}),
	);
}

describe("notices check", () => {
	after(removeTrees);

	it("N156 requires a live icon credit on a held page", () => {
		const inert = heldNoticeCheck(`<template>${NOTICES.icons}</template>`);
		assert.equal(inert.code, 1, inert.stderr);
		assert.match(
			inert.lines[0],
			/cloudsoup\/index\.html: shows an AWS icon \(line 2\) and holds no element marked data-notice="icons"/,
		);
		assert.match(
			inert.last,
			/1 sites held, 1 pages read, 4 notices read, 1 finding$/,
		);

		const lawful = heldNoticeCheck(NOTICES.icons);
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.match(
			lawful.last,
			/1 sites held, 1 pages read, 5 notices read, 0 findings$/,
		);
	});

	const destination = `<a href="${AWS.architecture_icons}">Credit</a>`;
	for (const [name, link] of [
		["a template", `<template>${destination}</template>`],
		["a hidden element", `<span hidden>${destination}</span>`],
	]) {
		it(`N156 requires a live destination even when ${name} holds the link`, () => {
			const credit = (markup) => `<p data-notice="icons">Icons ${markup}</p>`;
			const planted = heldNoticeCheck(credit(link));
			assert.equal(planted.code, 1, planted.stderr);
			assert.match(
				planted.lines[0],
				/the notice icons holds no link to https:\/\/aws\.test\/icons/,
			);
			assert.match(
				planted.last,
				/1 sites held, 1 pages read, 5 notices read, 1 finding$/,
			);
			const lawful = heldNoticeCheck(credit(destination));
			assert.equal(lawful.code, 0, lawful.stderr);
			assert.match(
				lawful.last,
				/1 sites held, 1 pages read, 5 notices read, 0 findings$/,
			);
		});
	}

	it("is green with the list of held sites empty, says it held no site and has read its planted pages", () => {
		const result = runCheck("notices", makeTree());
		assert.equal(result.code, 0);
		assert.match(
			result.last,
			/^notices: \d+ planted pages read, 0 sites held, 0 pages read, 0 notices read, 0 findings$/,
		);
	});

	it("reads the index of a made site data by --dry and finds the address it does not hold", () => {
		const files = {
			...LOCALES,
			"data/cloudsoup/schemas/index.schema.json": {
				type: "object",
				required: ["aws"],
			},
			"data/cloudsoup/index.json": { aws: {} },
			"dist/cloudsoup/index.html": `<body>${FOUR}</body>`,
		};
		const result = runCheck("notices", makeTree(files), ["cloudsoup", "--dry"]);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.some((line) =>
				line.includes(
					"needs site.aws.trademark_guidelines, which the index of cloudsoup does not hold",
				),
			),
		);
	});

	for (const [name, words] of [
		["a template", "<template>Icon credit</template>"],
		["a hidden span", "<span hidden>Icon credit</span>"],
		["noscript", "<noscript>Icon credit</noscript>"],
	]) {
		it(`N156 requires visible credit text even when ${name} supplies the words`, () => {
			const credit = (text) =>
				`<p data-notice="icons"><a href="${AWS.architecture_icons}"></a>${text}</p>`;
			const planted = heldNoticeCheck(credit(words));
			assert.equal(planted.code, 1, planted.stderr || planted.lines.join("\n"));
			assert.match(
				planted.lines[0],
				/cloudsoup\/index\.html:2: the notice icons shows no text/,
			);
			assert.match(
				planted.last,
				/1 sites held, 1 pages read, 5 notices read, 1 finding$/,
			);
			const lawful = heldNoticeCheck(credit("Icon credit"));
			assert.equal(lawful.code, 0, lawful.stderr);
			assert.match(
				lawful.last,
				/1 sites held, 1 pages read, 5 notices read, 0 findings$/,
			);
		});
	}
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
			findingsOf(FOUR.replace(original, replacement)).join("\n"),
			new RegExp("the notice " + kind + ".*must state"),
		);
	}
});

it("accepts a licence statement that names the licence through its required link", () => {
	const linked = `<p data-notice="text-licence">AWS publishes its documentation under the <a href="${AWS.documentation_licence}">Licence</a></p>`;
	const result = judge({
		site: "cloudsoup",
		context: {
			aws: () => AWS,
			word: (key) =>
				({
					"attribution.documentationLicence":
						"AWS publishes its documentation under the",
					"credits.licence": "Licence",
				})[key] ?? word(key),
		},
		pages: [
			{ path: "p.html", tree: parse(FOUR.replace(NOTICES.text, linked)) },
		],
	});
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
		judge({
			site: "cloudforest",
			context: { aws: () => AWS, word: (key) => words[key] },
			pages: [
				{
					path: "p.html",
					tree: parse(
						"<img data-aws-icon>" +
							Object.entries(notices)
								.map(([name, html]) => (kind === name ? replacement : html))
								.join(""),
					),
				},
			],
		}).findings;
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
			new RegExp("notice " + kind + ".*must state"),
		);
	}
});
