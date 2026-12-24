// Checks artwork and sprite reachability through the same scan used for the assembled site.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import { runServiceIcons } from "../../../../check/service-icons.mjs";
import { buildBuiltCheckValues } from "../../../../shared/testing/fixtures/built-check-values.mjs";

const CLEAN_ICON_SUMMARY_PATTERN =
	/1 source icons read, 1 built icons read, 2 symbols read, 0 findings$/;

const UNUSED_CHATBOT_ICON_PATH_PATTERN =
	/dist\/shared\/icons\/aws\/Arch_AWS-Chatbot_64\.svg: no page uses this icon/;

const ICON_DIGEST_MISMATCH_PATTERN =
	/Arch_Amazon-Quick_64\.svg: differs from the package digest/;

const DIFFERS_FROM_THE_SOURCE_ARTWORK_PATTERN =
	/differs from the source artwork/;

const UNUSED_CHATBOT_ICON_PATTERN =
	/Arch_AWS-Chatbot_64\.svg: no page uses this icon/;

const MISSING_ICON_DIGEST_AUTHORITY_PATTERN =
	/aws-icon-files\.\w+: missing package digest authority/;

const NO_BUILT_PAGE_PATTERN = /no built page/;

const inspectIcons = (files, { args = [], reviewBuild = false } = {}) => {
	const { context, readers } = buildBuiltCheckValues(files, { args });
	const report = runServiceIcons(
		{
			...context,
			readBytes: (path) => Buffer.from(context.readFileText(path)),
		},
		{ ...readers, reviewBuild },
	);
	return { ...report, last: report.lines.at(-1) };
};

const SUNSET_SOURCE_FOLDER = "src/cloudsunset";

const PAGE = "dist/cloudsunset/index.html";

const SPRITE = `${SUNSET_SOURCE_FOLDER}/assets/aws-icons.html`;

const ICONS = "src/shared/assets/icons/";

const OUTPUT = "dist/shared/icons/";

const ACTIVE = "Arch_Amazon-Quick_64.svg";

const UNUSED = "Arch_AWS-Chatbot_64.svg";

const artwork =
	'<svg viewBox="0 0 64 64"><path fill="#abcdef" d="M0 0h64v64z"/></svg>';

const buildManifest = (...icons) => ({
	files: Object.fromEntries(
		icons.map((icon) => [
			icon,
			createHash("sha256").update(artwork).digest("hex"),
		]),
	),
});

const MANIFEST = "src/shared/config/aws-icon-files.json";

const image = `<img src="../shared/icons/aws/${ACTIVE}" alt="">`;

const buildSymbol = (id) =>
	`<symbol id="${id}"><path d="M0 0h24v24z"/></symbol>`;

const runFixtureCase = (id) => `<svg><use href="#${id}"/></svg>`;

const run = (html, files = {}) => {
	return inspectIcons({
		[MANIFEST]: buildManifest(ACTIVE, UNUSED),
		[PAGE]: html,
		[`${ICONS}aws/${ACTIVE}`]: artwork,
		[`${OUTPUT}aws/${ACTIVE}`]: artwork,
		...files,
	});
};

it("checks only artwork referenced by the selected product", () => {
	const result = inspectIcons(
		{
			[PAGE]: image,
			"dist/cloudsoup/index.html": image.replace(ACTIVE, UNUSED),
			[`${ICONS}aws/${ACTIVE}`]: artwork,
			[`${OUTPUT}aws/${ACTIVE}`]: artwork,
			[`${ICONS}aws/${UNUSED}`]: artwork,
			[`${OUTPUT}aws/${UNUSED}`]: "<svg/>",
		},
		{ args: ["cloudsunset"] },
	);
	assert.equal(result.code, 0);
	assert.deepEqual(result.lines, [
		"service-icons: 1 built pages read, 2 source icons read, 1 built icons read, 0 symbols read, 0 findings in cloudsunset",
	]);
});

it("excludes the review cases page only when reading a review build", () => {
	const files = {
		[PAGE]: image,
		"dist/cloudsunset/review-cases.html": '<svg><symbol id="a-case"/></svg>',
		[MANIFEST]: buildManifest(ACTIVE),
		[`${ICONS}aws/${ACTIVE}`]: artwork,
		[`${OUTPUT}aws/${ACTIVE}`]: artwork,
	};
	const published = inspectIcons(files);
	assert.equal(published.code, 1);
	assert.deepEqual(published.lines, [
		"service-icons: dist/cloudsunset/review-cases.html:1: no page uses symbol #a-case",
		"service-icons: 2 built pages read, 1 source icons read, 1 built icons read, 1 symbols read, 1 finding",
	]);
	assert.deepEqual(inspectIcons(files, { reviewBuild: true }).lines, [
		"service-icons: 1 built pages read, 1 source icons read, 1 built icons read, 0 symbols read, 0 findings",
	]);
});

it("names an icon referenced by a built page when the artwork was not delivered", () => {
	const absent = "Arch_Amazon-Absent_64.svg";
	const result = run(image.replace(ACTIVE, absent));

	assert.equal(result.code, 1, result.stderr);
	assert.ok(
		result.lines.includes(
			`service-icons: dist: missing built icon shared/icons/aws/${absent}`,
		),
		result.lines.join("\n"),
	);
});

it("requires a record of package digests when the source holds AWS artwork", () => {
	const result = run(image, { [MANIFEST]: { files: [] } });

	assert.equal(result.code, 1, result.stderr);
	assert.ok(
		result.lines.some((line) =>
			MISSING_ICON_DIGEST_AUTHORITY_PATTERN.test(line),
		),
		result.lines.join("\n"),
	);
});

const buildDeferredIcon = (product, markup, icon) => {
	const productSourceFolder = `src/${product}`;
	const dist = "dist";
	const registration = `window.CTales.parts.register("sample", ${JSON.stringify(markup)});`;

	return {
		[MANIFEST]: buildManifest(icon),
		[`${productSourceFolder}/build/config.mjs`]: {
			parts: {
				out: `${product}/parts`,
				files: [{ name: "sample", source: `${productSourceFolder}/sample.js` }],
			},
		},
		[`${productSourceFolder}/sample.js`]: registration,
		[`${dist}/${product}/index.html`]: "<p>Home</p>",
		[`${dist}/${product}/parts/sample.js`]: registration,
		[`${dist}/shared/icons/aws/${icon}`]: artwork,
		[`${ICONS}aws/${icon}`]: artwork,
		[`dist/shared/icons/aws/${icon}`]: artwork,
	};
};

it("resolves a root-relative artwork address and strips its suffixes from a held part", () => {
	const path = `/shared/icons/aws/${ACTIVE}`;
	const markup = `<img src="${path}?size=64#mark" alt=""><img src="../../shared/icons/aws/escaped.svg" alt="">`;
	const result = inspectIcons(buildDeferredIcon("cloudforest", markup, ACTIVE));
	assert.equal(result.code, 0);
	assert.deepEqual(result.lines, [
		"service-icons: 1 built pages read, 1 source icons read, 1 built icons read, 0 symbols read, 0 findings",
	]);
});

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("service icon use", () => {
	it("compares the single shared built icon with the source for both consumers", () => {
		const second = `${OUTPUT}aws/${ACTIVE}`;
		const checkCopies = (copy) =>
			run(image, {
				"dist/cloudsoup/index.html": image,
				[second]: copy,
			});
		const planted = checkCopies(artwork.replace("#abcdef", "#abcdee"));

		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			`service-icons: ${second}: differs from the source artwork`,
			"service-icons: 2 built pages read, 1 source icons read, 1 built icons read, 0 symbols read, 1 finding",
		]);

		const lawful = checkCopies(artwork);

		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"service-icons: 2 built pages read, 1 source icons read, 1 built icons read, 0 symbols read, 0 findings",
		);
	});

	it("counts embedded source artwork", () => {
		const inline = `data:image/svg+xml;base64,${Buffer.from(artwork).toString("base64")}`;
		const result = inspectIcons({
			[MANIFEST]: buildManifest(ACTIVE),
			[PAGE]: `<img src="${inline}">`,
			[`${ICONS}aws/${ACTIVE}`]: artwork,
		});

		assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
		assert.equal(
			result.last,
			"service-icons: 1 built pages read, 1 source icons read, 0 built icons read, 0 symbols read, 0 findings",
		);
	});

	it("leaves external artwork outside the local scan", () => {
		const result = run(
			`${image}<img src="https://example.test/shared/icons/aws/remote.svg">`,
		);

		assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
		assert.equal(
			result.last,
			"service-icons: 1 built pages read, 1 source icons read, 1 built icons read, 0 symbols read, 0 findings",
		);
	});

	it("counts AWS symbols in a sprite by their names and element kinds", () => {
		const used = buildSymbol("a-used");
		const result = run(
			`${image}<svg>${used}<use xlink:href="#a-used"/></svg>`,
			{
				[SPRITE]:
					"<svg>" +
					used +
					'<symbol id="local-shape"></symbol><g id="a-decoration"></g></svg>',
			},
		);

		assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
		assert.equal(
			result.last,
			"service-icons: 1 built pages read, 1 source icons read, 1 built icons read, 2 symbols read, 0 findings",
		);
	});

	it("carries public deferred artwork into the assembly", () => {
		const result = inspectIcons({
			...buildDeferredIcon(
				"cloudforest",
				`<button data-icon="aws/${ACTIVE.replace(".svg", "")}">Choose</button>`,
				ACTIVE,
			),
			"dist/cloudforest/index.html": "<p>Home</p>",
		});

		assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
		assert.equal(
			result.last,
			"service-icons: 1 built pages read, 1 source icons read, 1 built icons read, 0 symbols read, 0 findings",
		);
	});

	it("counts an original file and a symbol reached by the page", () => {
		const sprite = `<svg>${buildSymbol("a-used")}</svg>`;
		const result = run(image + sprite + runFixtureCase("a-used"), {
			[SPRITE]: sprite,
		});

		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.match(result.last, CLEAN_ICON_SUMMARY_PATTERN);
	});

	it("refuses an unused source icon even when a page mentions its filename", () => {
		const result = run(`${image}<p>${UNUSED}</p>`, {
			[`${ICONS}aws/${UNUSED}`]: artwork,
		});

		assert.equal(result.code, 1);
		assert.match(result.lines.join("\n"), UNUSED_CHATBOT_ICON_PATTERN);
	});

	it("refuses a shared built icon that has no consumer even when another icon is used", () => {
		const result = run(image, {
			"dist/cloudsoup/index.html": "<p>Reference</p>",
			[`${OUTPUT}aws/${UNUSED}`]: artwork,
		});

		assert.equal(result.code, 1);
		assert.match(result.lines.join("\n"), UNUSED_CHATBOT_ICON_PATH_PATTERN);
	});

	it("refuses a dormant source sprite symbol and an unused symbol in the built page", () => {
		const unused = buildSymbol("a-unused");
		const result = run(
			image +
				"<svg>" +
				unused +
				"</svg><!-- " +
				runFixtureCase("a-unused") +
				" -->",
			{ [SPRITE]: unused },
		);

		assert.equal(result.code, 1);
		assert.equal(
			result.lines.filter((line) =>
				line.includes("no page uses symbol #a-unused"),
			).length,
			2,
		);
	});

	it("refuses changed artwork even when the filename is correct", () => {
		const result = run(image, {
			[`${OUTPUT}aws/${ACTIVE}`]: artwork.replace("#abcdef", "#000000"),
		});

		assert.equal(result.code, 1);
		assert.match(
			result.lines.join("\n"),
			DIFFERS_FROM_THE_SOURCE_ARTWORK_PATTERN,
		);
	});

	it("fails when no page was built", () => {
		const result = inspectIcons({
			[MANIFEST]: buildManifest(ACTIVE),
			[`${ICONS}aws/${ACTIVE}`]: artwork,
		});

		assert.equal(result.code, 1);
		assert.match(result.lines.join("\n"), NO_BUILT_PAGE_PATTERN);
	});

	it("names a registered product with no built page", () => {
		const result = run(image, { "src/cloudsoup/build/config.mjs": {} });

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			"service-icons: cloudsoup: no built page",
			"service-icons: 1 built pages read, 1 source icons read, 1 built icons read, 0 symbols read, 1 finding",
		]);
	});
});

it("refuses unused artwork added to the assembled site", () => {
	const result = run(image, {
		"dist/cloudsunset/index.html": image,
		[`dist/shared/icons/aws/${ACTIVE}`]: artwork,
		[`dist/shared/icons/aws/${UNUSED}`]: artwork,
	});

	assert.equal(result.code, 1);
	assert.match(result.lines.join("\n"), UNUSED_CHATBOT_ICON_PATH_PATTERN);
});

it("refuses an edit to a package original even when the build copies the edit", () => {
	const result = run(image, {
		"src/shared/config/aws-icon-files.json": {
			files: {
				[ACTIVE]:
					"2eb32002dc47d2d78d2ca005f933794c996ea9b3eca3a8cc0bda9c74daab229e9",
			},
		},
	});

	assert.equal(result.code, 1);
	assert.match(result.lines.join("\n"), ICON_DIGEST_MISMATCH_PATTERN);
});

it("counts a Forest choice icon the result screen draws after a wrong pick", () => {
	const result = run(image, {
		"dist/cloudforest/index.html":
			'<button data-icon="aws/Arch_Amazon-Quick_64">Choice</button>',
		[`${OUTPUT}aws/${ACTIVE}`]: artwork,
	});

	assert.equal(result.code, 0, result.lines.join("\n"));
});

it("refuses missing package digest authority even when the source and built icon match", () => {
	const root = {
		[PAGE]: image,
		[`${ICONS}aws/${ACTIVE}`]: artwork,
		[`${OUTPUT}aws/${ACTIVE}`]: artwork,
	};
	const result = inspectIcons(root);

	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.ok(
		result.lines.includes(
			"service-icons: src/shared/config/aws-icon-files.mjs: missing package digest authority",
		),
	);
});
