import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SITES } from "../../../../../src/sites.mjs";
import { runNotices } from "../../../../check/notices/notices.mjs";
import noticeScope from "../../../../check/notices/page-notice-scope.mjs";
import { buildBuiltCheckValues } from "../../../../shared/testing/fixtures/built-check-values.mjs";
import {
	AWS,
	FOUR,
	NOTICES,
	LOCALES,
} from "../../../../shared/testing/fixtures/notice-values.mjs";

const inspectNotices = (files, { args = [] } = {}) => {
	const policy = "scripts/check/notices/page-notice-scope.mjs";
	const { context, readers } = buildBuiltCheckValues(
		{ [policy]: [], ...files },
		{ args },
	);
	const result = runNotices(context, readers);
	return { ...result, last: result.lines.at(-1), stderr: "" };
};

const checkHeldNotices = (credit) => {
	return inspectNotices({
		...LOCALES,
		"scripts/check/notices/page-notice-scope.mjs": ["cloudsoup"],
		"data/cloudsoup/schemas/index.schema.json": {
			type: "object",
			required: ["aws"],
		},
		"data/cloudsoup/index.json": { aws: AWS },
		"dist/cloudsoup/index.html": `<body>${FOUR}\n<img src="../shared/icons/aws/Arch_Amazon-S3_64.svg">${credit}</body>`,
	});
};

it("ignores an uncredited icon in the other held product when selecting one product", () => {
	const root = {
		...LOCALES,
		"scripts/check/notices/page-notice-scope.mjs": ["cloudsoup", "cloudsunset"],
		"src/cloudsoup/build/config.mjs": {},
		"src/cloudsunset/build/config.mjs": {},
		"src/cloudsunset/locales/credits.mjs": {
			withLink: "{credit} {link}",
			documentationLicence: "Text is under",
		},
		"data/cloudsoup/schemas/index.schema.json": { type: "object" },
		"data/cloudsoup/index.json": { aws: AWS },
		"data/cloudsunset/schemas/site.schema.json": { type: "object" },
		"data/cloudsunset/about/site.json": { aws: AWS },
		"dist/cloudsoup/index.html": `<body>${FOUR}</body>`,
		"dist/cloudsunset/index.html": `<body>${FOUR}<img src="../shared/icons/aws/Arch_Amazon-S3_64.svg"></body>`,
	};
	const scoped = inspectNotices(root, { args: ["cloudsoup"] });
	assert.equal(scoped.code, 0, scoped.lines.join("\n"));
	assert.match(
		scoped.last,
		/1 sites held, 1 pages read, 4 notices read, 0 findings/,
	);
	const all = inspectNotices(root);
	assert.equal(all.code, 1, all.stderr);
	assert.match(
		all.lines.join("\n"),
		/cloudsunset\/index\.html: shows an AWS icon/,
	);
});

it("checks notices outside the held list in a dry review check", () => {
	const root = {
		...LOCALES,
		"src/cloudsoup/build/config.mjs": {},
		"data/cloudsoup/schemas/index.schema.json": { type: "object" },
		"data/cloudsoup/index.json": { aws: AWS },
		"dist/cloudsoup/index.html": `<body>${FOUR}</body>`,
		"dist/cloudsoup/review-cases.html": "<p>Review cases</p>",
	};

	const notices = "1 sites held, 1 pages read, 4 notices read, 0 findings";
	const reviewFlags = ["--dry", "--review-build"];
	const readNotices = (args) => {
		const result = inspectNotices(root, { args });

		assert.equal(result.code, 0, result.lines.join("\n"));

		return result.last;
	};
	const siteLast = readNotices([...reviewFlags, "cloudsoup"]);
	const siteFirst = readNotices(["cloudsoup", ...reviewFlags]);

	assert.equal(siteFirst, siteLast);
	assert.ok(siteLast.endsWith(notices + " in cloudsoup"), siteLast);
	assert.ok(readNotices(reviewFlags).endsWith(notices));

	const published = inspectNotices(root, { args: ["cloudsoup"] });
	assert.equal(published.code, 0, published.lines.join("\n"));
	assert.match(published.last, /0 sites held, 0 pages read/);
});

describe("notices check", () => {
	it("requires a live icon credit on a held page", () => {
		const inert = checkHeldNotices(`<template>${NOTICES.icons}</template>`);

		assert.equal(inert.code, 1, inert.stderr);
		assert.match(
			inert.lines[0],
			/cloudsoup\/index\.html: shows an AWS icon \(line 2\) and holds no element marked data-notice="icons"/,
		);
		assert.match(
			inert.last,
			/1 sites held, 1 pages read, 4 notices read, 1 finding$/,
		);

		const lawful = checkHeldNotices(NOTICES.icons);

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
		it(`requires a live destination even when ${name} holds the link`, () => {
			const buildIconCredit = (markup) =>
				`<p data-notice="icons">Icons ${markup}</p>`;
			const planted = checkHeldNotices(buildIconCredit(link));

			assert.equal(planted.code, 1, planted.stderr);
			assert.match(
				planted.lines[0],
				/the notice icons holds no link to https:\/\/aws\.test\/icons/,
			);
			assert.match(
				planted.last,
				/1 sites held, 1 pages read, 5 notices read, 1 finding$/,
			);

			const lawful = checkHeldNotices(buildIconCredit(destination));

			assert.equal(lawful.code, 0, lawful.stderr);
			assert.match(
				lawful.last,
				/1 sites held, 1 pages read, 5 notices read, 0 findings$/,
			);
		});
	}

	it("is green with the list of held sites empty, says it held no site and has read its planted pages", () => {
		const result = inspectNotices({});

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
		const result = inspectNotices(files, {
			args: ["cloudsoup", "--dry"],
		});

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
		it(`requires visible credit text even when ${name} supplies the words`, () => {
			const buildIconCredit = (text) =>
				`<p data-notice="icons"><a href="${AWS.architecture_icons}"></a>${text}</p>`;
			const planted = checkHeldNotices(buildIconCredit(words));

			assert.equal(planted.code, 1, planted.lines.join("\n"));
			assert.match(
				planted.lines[0],
				/cloudsoup\/index\.html:2: the notice icons shows no text/,
			);
			assert.match(
				planted.last,
				/1 sites held, 1 pages read, 5 notices read, 1 finding$/,
			);

			const lawful = checkHeldNotices(buildIconCredit("Icon credit"));

			assert.equal(lawful.code, 0, lawful.stderr);
			assert.match(
				lawful.last,
				/1 sites held, 1 pages read, 5 notices read, 0 findings$/,
			);
		});
	}
});

it("holds every site the repository builds to the notice law, Forest rules pages included", () => {
	assert.deepEqual(new Set(noticeScope), new Set(Object.keys(SITES)));
});
