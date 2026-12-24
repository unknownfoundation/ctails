import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";
import { runRobots } from "../../../../check/robots.mjs";
import { renderPageWithRobotsMetadata } from "../../../../../src/shared/build/robots.mjs";

const OUTSIDE_THE_FAMILY_TEMPLATE_PATTERN = /outside the family template/;

const MISSING_SAMPLE_BOT_META_PATTERN = /missing SampleBot meta/;

const MISSING_ROBOTS_META_PATTERN = /missing robots meta/;

const CLEAN_ROBOTS_SUMMARY_PATTERN =
	/3 built pages read, 6 robots metadata entries read, 0 findings$/;

const inspectRobots = (
	files,
	loadAgents = () => files[CONFIG]?.allowed ?? [],
	site,
) => {
	const report = runRobots(buildCheckValues(files, site), loadAgents);
	return { ...report, last: report.lines.at(-1) };
};

const CONFIG = "src/shared/config/robots-agents.mjs";

const GENERAL =
	'<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">';

const NAMED = '<meta name="SampleBot" content="index, follow">';

const buildPageMarkup = (head, body = "") =>
	'<!doctype html>\n<html><head>\n<meta charset="utf-8">\n' +
	head +
	"\n</head><body>" +
	body +
	"</body></html>";

const SOUP = "dist/cloudsoup/index.html";

const SUNSET = "dist/cloudsunset/index.html";

const ASSEMBLED = "dist/index.html";

const checkPage = (path, html) => {
	return inspectRobots({
		[CONFIG]: { allowed: ["SampleBot"] },
		[path]: html,
	});
};

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("crawler metadata in built pages", () => {
	for (const [title, path, html, expected] of [
		[
			"requires the general policy in a product",
			SOUP,
			buildPageMarkup(NAMED),
			new RegExp(MISSING_ROBOTS_META_PATTERN),
		],
		[
			"requires the named policy in a Sunset page",
			SUNSET,
			buildPageMarkup(GENERAL),
			new RegExp(MISSING_SAMPLE_BOT_META_PATTERN),
		],
		[
			"requires the general policy at the assembled root",
			ASSEMBLED,
			buildPageMarkup(NAMED),
			new RegExp(MISSING_ROBOTS_META_PATTERN),
		],
		[
			"refuses an extra policy written elsewhere on the page",
			SOUP,
			buildPageMarkup(
				`${GENERAL}\n${NAMED}`,
				'<META CONTENT="noindex" NAME="OtherBot">',
			),
			new RegExp(OUTSIDE_THE_FAMILY_TEMPLATE_PATTERN),
		],
		[
			"refuses a differently authored policy in the head",
			SOUP,
			buildPageMarkup(
				`${GENERAL}\n${NAMED.replace('"index, follow"', '"follow, index"')}`,
			),
			new RegExp(OUTSIDE_THE_FAMILY_TEMPLATE_PATTERN),
		],
		[
			"refuses a complete copy placed elsewhere in the head",
			SOUP,
			buildPageMarkup(`<title>Card</title>\n${GENERAL}\n${NAMED}`),
			new RegExp(OUTSIDE_THE_FAMILY_TEMPLATE_PATTERN),
		],
		[
			"refuses a duplicate of a template tag",
			SOUP,
			buildPageMarkup(`${GENERAL}\n${NAMED}\n${GENERAL}`),
			new RegExp(OUTSIDE_THE_FAMILY_TEMPLATE_PATTERN),
		],
		[
			"refuses a template block inside a comment",
			SOUP,
			buildPageMarkup(`<!--\n${GENERAL}\n${NAMED}\n-->`),
			new RegExp(MISSING_ROBOTS_META_PATTERN),
		],
	]) {
		it(title, () => {
			const result = checkPage(path, html);

			assert.equal(result.code, 1);
			assert.match(result.lines.join("\n"), expected);
		});
	}
	it("accepts the shared block in product, Sunset and assembled pages alongside other metadata", () => {
		const page = buildPageMarkup(
			GENERAL +
				"\n" +
				NAMED +
				'\n<meta name="description" content="Follow the examples">',
		);
		const result = inspectRobots({
			[CONFIG]: { allowed: ["SampleBot"] },
			[SOUP]: page,
			[SUNSET]: page,
			[ASSEMBLED]: page,
		});

		assert.equal(result.code, 0);
		assert.match(result.last, CLEAN_ROBOTS_SUMMARY_PATTERN);
	});

	it("counts only the live crawler block when a second copy is in a comment", () => {
		const block = `${GENERAL}\n${NAMED}`;
		const comment = `<!--\n${block}\n-->`;
		const lawful = checkPage(SOUP, buildPageMarkup(`${block}\n${comment}`));

		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		assert.equal(
			lawful.last,
			"robots: 1 built pages read, 2 robots metadata entries read, 0 findings",
		);

		const planted = checkPage(SOUP, buildPageMarkup(comment));

		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			`robots: ${SOUP}: missing SampleBot meta in the head`,
			`robots: ${SOUP}: missing robots meta in the head`,
			"robots: 1 built pages read, 0 robots metadata entries read, 2 findings",
		]);
	});

	it("requires the named crawler tag to be in the head even when the total tag count is right", () => {
		const result = checkPage(SOUP, buildPageMarkup(GENERAL, NAMED));

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			`robots: ${SOUP}: crawler metadata outside the family template`,
			`robots: ${SOUP}: missing SampleBot meta in the head`,
			"robots: 1 built pages read, 2 robots metadata entries read, 2 findings",
		]);
	});

	it("refuses extra live tags when a commented template also appears in the head", () => {
		const live = `${GENERAL}\n${NAMED}`;
		// Putting duplicate tags on one line lets a comment imitate the template at the read boundary.
		const duplicates = GENERAL.repeat(6);
		const comment = `<!--\n<head>\n<meta charset="utf-8">\n${live}\n-->`;
		const result = checkPage(
			SOUP,
			buildPageMarkup([live, duplicates, comment].join("\n")),
		);

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			`robots: ${SOUP}: crawler metadata outside the family template`,
			"robots: 1 built pages read, 8 robots metadata entries read, 1 finding",
		]);
	});

	it("uses only the general directive with an empty list of permitted crawlers", () => {
		assert.equal(
			renderPageWithRobotsMetadata(buildPageMarkup(""), []),
			buildPageMarkup(`${GENERAL}\n`),
		);

		const page = buildPageMarkup(GENERAL);
		const result = inspectRobots({ [CONFIG]: { allowed: [] }, [SOUP]: page });

		assert.equal(result.code, 0, result.stderr);
	});

	it("names the invalid crawler configuration before claiming to have read its metadata", () => {
		const page = buildPageMarkup(`${GENERAL}\n${NAMED}`);
		const check = (allowed) =>
			inspectRobots({ [SOUP]: page }, () => {
				if (allowed[0] === "not a name")
					throw new Error(`${CONFIG} needs a list of crawler names`);
				return allowed;
			});
		const result = check(["not a name"]);

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			`robots: ${CONFIG} needs a list of crawler names`,
			"robots: 1 built pages read, 0 robots metadata entries read, 1 finding",
		]);

		const lawful = check(["SampleBot"]);

		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"robots: 1 built pages read, 2 robots metadata entries read, 0 findings",
		);
	});
});

it("robots reads built pages from the selected root even when Git ignores the distribution", () => {
	const page = "<html><head></head><body></body></html>";
	const built = inspectRobots({
		".gitignore": "dist/\n",
		[SOUP]: page,
		[ASSEMBLED]: page,
	});

	assert.equal(built.code, 1, built.lines.join("\n"));
	assert.deepEqual(built.lines, [
		"robots: dist/cloudsoup/index.html: missing robots meta in the head",
		"robots: dist/index.html: missing robots meta in the head",
		"robots: 2 built pages read, 0 robots metadata entries read, 2 findings",
	]);
});

for (const [head, metadataEntries, expected] of [
	[`${GENERAL}\n${NAMED}`, 2, []],
	[
		GENERAL,
		1,
		[
			`robots: ${SUNSET}: crawler metadata outside the family template`,
			`robots: ${SUNSET}: missing SampleBot meta in the head`,
		],
	],
]) {
	it(
		"the crawler check scopes " +
			(expected.length ? "a missing tag" : "a complete template") +
			" to Sunset",
		() => {
			const result = inspectRobots(
				{
					"src/shared/config/robots-agents.mjs": { allowed: ["SampleBot"] },
					[SUNSET]: buildPageMarkup(head),
					[SOUP]: buildPageMarkup(""),
					[ASSEMBLED]: buildPageMarkup(""),
				},
				undefined,
				"cloudsunset",
			);

			assert.equal(result.code, Number(expected.length > 0), result.stderr);
			assert.deepEqual(result.lines, [
				...expected,
				`robots: 1 built pages read, ${metadataEntries} robots metadata entries read, ${expected.length} findings in cloudsunset`,
			]);
		},
	);
}
