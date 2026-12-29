import { readFileSync } from "node:fs";
import { WEB_SEARCH_CONFIG_PATH } from "../../../../check/web-search-links/settings.mjs";
import { ROOT } from "../../../../../src/shared/build/source-files.mjs";
import { WEIGHT_BUDGETS_FILE } from "../../../../shared/config/repository-layout.mjs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readCheckCount } from "../../../../shared/repository/command-metadata.mjs";
import { buildScratchRoot } from "../../../../shared/testing/test-scratch.mjs";
import { listProductsInBarOrder } from "../../../../../src/shared/build/places.mjs";
import { describe, it } from "node:test";
import {
	readRequestedChecks,
	runCheckSelection,
} from "../../../../check/all.mjs";
import { runLinkFragments } from "../../../../check/link-fragments.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";
import { AREA_ROLES } from "../../../../check/areas/settings.mjs";
import { readAreaPolicy } from "../../../../check/check-policies/read-check-policy.mjs";
import { CHECK_CATALOGUE } from "../../../../shared/config/check-catalogue.mjs";
import { collectCheckEntries } from "../../../../shared/repository/list-check-entries.mjs";

const EXACT_ALL_2_CHECKS_RUN_1_FAILED_LINES_PATTERN =
	/^all: 2 checks run, 1 failed$/m;

const OUT_OF_SCOPE_CHECK_PATTERN = /^sample\.mjs\tout of scope$/m;

const NO_CHECKS_SELECTED_SUMMARY_PATTERN = /all: 0 checks run, 0 failed\n$/;

const FOUR_CHECKS_PASSED_PATTERN = /all: 4 checks run, 0 failed\n$/;

const ONE_CHECK_PASSED_PATTERN = /all: 1 checks run, 0 failed\n$/;

const MJS_TAB_7_1_PAGE_READ_FINDING_PATTERN =
	/a\.mjs\t7\ta: 1 page read, 1 finding/;

const ROOT_SCOPED_CHECK_RECEIPT_PATTERN =
	/b\.mjs\t0\tb: 2 pages read, 0 findings in soup --root=/;

const ONE_OF_TWO_CHECKS_FAILED_PATTERN = /all: 2 checks run, 1 failed\n$/;

const CHECK_EXIT_WITH_CLEAN_COUNT_PATTERN =
	/^x\.mjs\t3\tx: 1 page read, 0 findings$/m;

const SECOND_CHECK_RECEIPT_PATTERN = /^y\.mjs\t0\ty: 1 page read, 0 findings$/m;

const ALL_1_CHECKS_RUN_0_FAILED_PATTERN = /all: 1 checks run, 0 failed/;

const PUBLICATION_MJS_TAB_OUT_OF_SCOPE_PATTERN =
	/publication\.mjs\tout of scope/;

const PUBLICATION_CHECK_FAILURE_PATTERN =
	/publication\.mjs\t1\tpublication: 1 page read, 1 finding/;

const AREAS_MJS_TAB_OUT_OF_SCOPE_PATTERN = /areas[.]mjs\tout of scope/;

const EXACT_ALL_1_CHECKS_RUN_FAILED_LINES_PATTERN =
	/^all: 1 checks run, 1 failed$/m;

const EXACT_COMMON_MJS_TAB_OUT_OF_SCOPE_LINES_PATTERN =
	/^common[.]mjs\tout of scope$/m;

const SOUP_AUDIT_RECEIPT_PATTERN =
	/^audit[.]mjs\t0\taudit: 1 page read, 0 findings soup /m;

const EXACT_AUDIT_MJS_TAB_OUT_OF_SCOPE_LINES_PATTERN =
	/^audit[.]mjs\tout of scope$/m;

const DRY_AUDIT_RECEIPT_PATTERN =
	/^audit[.]mjs\t0\taudit: 1 page read, 0 findings .* --dry$/m;

const ALL_2_CHECKS_RUN_FAILED_PATTERN = /all: 2 checks run, 2 failed/;

const UNKNOWN_PRODUCT_PATTERN = /cloudsop/;

const UNKNOWN_ROOT_OPTION_PATTERN = /unknown option --rooot/;

const SCOPED_OPTION_VALUE_PATTERN = /[=].+/;

const PUBLIC_CHECK_RECEIPT_PATTERN =
	/^public-check[.]mjs\t0\t.*\b0 findings\b/m;

const EXACT_PRODUCT_RECORDS_MJS_TAB_OUT_OF_SCOPE_LINES_PATTERN =
	/^product-records\.mjs\tout of scope$/m;

const RECORD_CHECK_FAILURE_PATTERN = /^product-records\.mjs\t1\t.*finding/m;

const FIRST_CHECK_FINDING_RECEIPT_PATTERN =
	/^a\.mjs\t0\ta: 1 page read, 1 finding$/m;

const COMMON_CHECK_RECEIPT_PATTERN =
	/^common[.]mjs\t0\tcommon: 1 page read, 0 findings$/m;

const root = "/check-values";

const buildCheck = (
	name,
	{ products, usage = "[<site>]", published } = {},
) => ({
	name: `${name}.mjs`,
	group: name,
	regular: true,
	file: `${name}/${name}.mjs`,
	address: `${root}/${name}.mjs`,
	source: [
		`// Usage: ${usage}`,
		...(products ? [`// Products: ${products}`] : []),
		...(published ? ["// Build: published"] : []),
	].join("\n"),
});

const reply = (name, count = "1 page read, 0 findings", status = 0) => ({
	status,
	stdout: `${name}: ${count}\n`,
});

const notStarted = (name) => assert.fail(`${name} ran out of scope`);

it("starts each check after the one before has ended, runs the rest after a failure, and prints each finding with its own count in order", async () => {
	const selected = readRequestedChecks([], {
		readChecks: () =>
			collectCheckEntries(
				["a", "b", "c", "d"].map((name) => buildCheck(name)),
				CHECK_CATALOGUE,
			),
		readContext: () => ({ discoveredProducts: ["soup"] }),
		readFeatures: () => ({ hasFeature: assert.fail }),
	});
	const events = [];
	const lines = [];
	const status = await runCheckSelection(selected, {
		// The offered number is ignored: no second way to overlap checks exists.
		concurrency: 4,
		async startLeaf(address) {
			const name = address.slice(root.length + 1);

			events.push(`${name} started`);
			await new Promise((resolve) => setImmediate(resolve));
			events.push(`${name} ended`);

			return name === "b.mjs"
				? reply("b", "1 page read, 1 finding", 1)
				: reply(name.slice(0, 1));
		},
		writeLine: (line) => lines.push(line),
		writeOutput: (output) => lines.push(output.trimEnd()),
	});

	assert.deepEqual(events, [
		"a.mjs started",
		"a.mjs ended",
		"b.mjs started",
		"b.mjs ended",
		"c.mjs started",
		"c.mjs ended",
		"d.mjs started",
		"d.mjs ended",
	]);
	assert.equal(status, 1);
	assert.deepEqual(lines, [
		"check\texit\tcount",
		"a: 1 page read, 0 findings",
		"a.mjs\t0\ta: 1 page read, 0 findings",
		"b: 1 page read, 1 finding",
		"b.mjs\t1\tb: 1 page read, 1 finding",
		"c: 1 page read, 0 findings",
		"c.mjs\t0\tc: 1 page read, 0 findings",
		"d: 1 page read, 0 findings",
		"d.mjs\t0\td: 1 page read, 0 findings",
		"failed checks: b.mjs",
		"all: 4 checks run, 1 failed",
	]);
});

const inspectAll = async ({
	checks,
	replies,
	site = "soup",
	products = ["soup"],
	flags = [],
	publicProducts = [],
	features = {},
	held = {},
}) => {
	let stdout = "";
	let stderr = "";
	const readChecks = () => collectCheckEntries(checks, CHECK_CATALOGUE);
	let selected;
	try {
		selected = readRequestedChecks(
			[...(site ? [site] : []), "--root", root, ...flags],
			{
				readChecks,
				readContext: () => ({ discoveredProducts: products }),
				readFeatures: () => ({
					hasFeature: (product, feature) =>
						features[product]?.includes(feature) ?? false,
				}),
			},
		);
	} catch (error) {
		return { status: 2, stdout, stderr: `all: ${error.message}` };
	}

	const writeLine = (line) => {
		stdout += `${line}\n`;
	};
	const status = await runCheckSelection(selected, {
		writeLine,
		isPublic: (_, product) => publicProducts.includes(product),
		readScope: (_, check) => held[check],
		startLeaf: (address, childArgs) => {
			const prepared = replies[address.slice(root.length + 1, -".mjs".length)];
			return typeof prepared === "function" ? prepared(childArgs) : prepared;
		},
		writeOutput: (output) => {
			stdout += output;
		},
		writeError: (output) => {
			stderr += output;
		},
		writeProblem: (line) => {
			stderr += `${line}\n`;
		},
	});
	return { status, stdout, stderr };
};

for (const [args, message] of [
	[["--check="], "unknown check (empty). Choose from sample"],
	[["--check=other"], "unknown check other. Choose from sample"],
	[["--root"], "--root needs a folder"],
	[["--root", "--dry"], "--root needs a folder"],
	[["--root="], "--root needs a folder"],
	[
		["soup", "sunset"],
		"choose one site from soup, sunset (received soup, sunset)",
	],
]) {
	it(`refuses ${args.join(" ")}`, () => {
		assert.throws(
			() =>
				readRequestedChecks(args, {
					readChecks: () =>
						collectCheckEntries([buildCheck("sample")], CHECK_CATALOGUE),
					readContext: () => ({ discoveredProducts: ["soup", "sunset"] }),
					readFeatures: () => ({ hasFeature: assert.fail }),
				}),
			{ message },
		);
	});
}

it("reports an empty selection when a site is absent from an explicit list", async () => {
	const result = await inspectAll({
		checks: [buildCheck("sample", { products: "forest, sunset" })],
		replies: { sample: () => notStarted("sample") },
	});
	assert.equal(result.status, 1);
	assert.match(result.stdout, OUT_OF_SCOPE_CHECK_PATTERN);
	assert.match(result.stdout, NO_CHECKS_SELECTED_SUMMARY_PATTERN);
});

it("keeps a comma-listed site and leaves invalid held scopes to their own checks", async () => {
	const result = await inspectAll({
		checks: [
			buildCheck("listed", { products: "sunset, soup" }),
			buildCheck("duplicate", { products: "held" }),
			buildCheck("unknown", { products: "held" }),
			buildCheck("invalid", { products: "held" }),
		],
		held: {
			duplicate: ["sunset", "sunset"],
			unknown: ["unregistered"],
			invalid: "soup",
		},
		replies: Object.fromEntries(
			["listed", "duplicate", "unknown", "invalid"].map((name) => [
				name,
				reply(name),
			]),
		),
	});
	assert.equal(result.status, 0);
	assert.match(result.stdout, FOUR_CHECKS_PASSED_PATTERN);
});

it("runs a feature check in dry mode even on a site without its feature", async () => {
	const result = await inspectAll({
		checks: [
			buildCheck("feature", { products: "feature sample", usage: "[--dry]" }),
		],
		flags: ["--dry"],
		replies: {
			feature: (args) => {
				assert.deepEqual(args, ["soup", `--root=${root}`, "--dry"]);
				return reply("feature");
			},
		},
	});
	assert.equal(result.status, 0);
	assert.match(result.stdout, ONE_CHECK_PASSED_PATTERN);
});

for (const [result, exit, problem] of [
	[{ error: new Error("could not start") }, "error", "could not start\n"],
	[{ signal: "SIGTERM", stderr: "interrupted\n" }, "SIGTERM", "interrupted\n"],
	[{ status: 0, stdout: "" }, "0", ""],
]) {
	it(`reports a missing child count beside ${exit}`, async () => {
		const inspection = await inspectAll({
			checks: [buildCheck("sample")],
			replies: { sample: result },
		});
		assert.equal(inspection.status, 1);
		assert.equal(inspection.stderr, problem);
		assert.ok(
			inspection.stdout.includes(`sample.mjs\t${exit}\t(missing count line)\n`),
		);
	});
}

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("all checks", () => {
	it("preserves a failing exit and still runs the next check with the site and root", async () => {
		const result = await inspectAll({
			checks: ["a", "b"].map((name) => buildCheck(name)),
			replies: {
				a: reply("a", "1 page read, 1 finding", 7),
				b: (args) =>
					reply("b", `2 pages read, 0 findings in ${args.join(" ")}`),
			},
		});
		assert.equal(result.status, 1);
		assert.match(result.stdout, MJS_TAB_7_1_PAGE_READ_FINDING_PATTERN);
		assert.match(result.stdout, ROOT_SCOPED_CHECK_RECEIPT_PATTERN);
		assert.match(result.stdout, ONE_OF_TWO_CHECKS_FAILED_PATTERN);
	});

	it("refuses a nonzero child exit despite a clean count without a site selector", async () => {
		const result = await inspectAll({
			checks: ["x", "y"].map((name) => buildCheck(name)),
			replies: { x: reply("x", "1 page read, 0 findings", 3), y: reply("y") },
			site: null,
		});
		assert.equal(result.status, 1, result.stderr);
		assert.match(result.stdout, CHECK_EXIT_WITH_CLEAN_COUNT_PATTERN);
		assert.match(result.stdout, SECOND_CHECK_RECEIPT_PATTERN);
		assert.match(result.stdout, EXACT_ALL_2_CHECKS_RUN_1_FAILED_LINES_PATTERN);
	});

	it("reports nonapplicable checks without running them on a product with generated data", async () => {
		const result = await inspectAll({
			checks: [
				buildCheck("rules", { products: "feature rules" }),
				buildCheck("schemas", { products: "feature schemas" }),
				buildCheck("a"),
			],
			replies: {
				rules: () => notStarted("rules"),
				schemas: () => notStarted("schemas"),
				a: reply("a"),
			},
			site: "cloudsoup",
			products: ["soup", "cloudsoup", "cloudsunset"],
		});
		assert.equal(result.status, 0, result.stderr);
		for (const name of ["rules", "schemas"])
			assert.match(result.stdout, new RegExp(`${name}[.]mjs\\tout of scope`));
		assert.match(result.stdout, ALL_1_CHECKS_RUN_0_FAILED_PATTERN);
	});

	it("runs publication checks on the published build only", async () => {
		const input = {
			checks: [
				buildCheck("ordinary"),
				buildCheck("publication", { published: true }),
			],
			replies: {
				ordinary: reply("ordinary"),
				publication: reply("publication", "1 page read, 1 finding", 1),
			},
		};
		const review = await inspectAll({
			...input,
			replies: {
				...input.replies,
				publication: () => notStarted("publication"),
			},
			flags: ["--review-build"],
		});
		assert.equal(review.status, 0, review.stdout + review.stderr);
		assert.match(review.stdout, PUBLICATION_MJS_TAB_OUT_OF_SCOPE_PATTERN);
		assert.match(review.stdout, ALL_1_CHECKS_RUN_0_FAILED_PATTERN);

		const publication = await inspectAll(input);
		assert.equal(
			publication.status,
			1,
			publication.stdout + publication.stderr,
		);
		assert.match(publication.stdout, PUBLICATION_CHECK_FAILURE_PATTERN);
	});

	it("skips the shared area check for Sunset, which has no area catalogue", async () => {
		const areaSites = readAreaPolicy(AREA_ROLES).default;
		const result = await inspectAll({
			checks: [buildCheck("areas", { products: "held" }), buildCheck("a")],
			replies: { areas: () => notStarted("areas"), a: reply("a") },
			site: "cloudsunset",
			products: ["cloudsunset", ...areaSites],
			held: { areas: areaSites },
		});
		assert.equal(result.status, 0, result.stderr);
		assert.match(result.stdout, AREAS_MJS_TAB_OUT_OF_SCOPE_PATTERN);
		assert.match(result.stdout, ALL_1_CHECKS_RUN_0_FAILED_PATTERN);
	});

	it("routes a public check to a new registered product and skips an unregistered copy", async () => {
		const input = {
			checks: [
				buildCheck("common", { products: "all-public" }),
				buildCheck("ordinary"),
			],
			replies: { common: reply("common"), ordinary: reply("ordinary") },
			products: ["soup", "new-site", "local-site"],
			publicProducts: ["new-site"],
		};
		const publicRun = await inspectAll({ ...input, site: "new-site" });
		assert.equal(publicRun.status, 0, publicRun.stderr);
		assert.match(publicRun.stdout, COMMON_CHECK_RECEIPT_PATTERN);
		const localRun = await inspectAll({
			...input,
			site: "local-site",
			replies: { ...input.replies, common: () => notStarted("common") },
		});
		assert.equal(localRun.status, 0, localRun.stderr);
		assert.match(
			localRun.stdout,
			EXACT_COMMON_MJS_TAB_OUT_OF_SCOPE_LINES_PATTERN,
		);
	});

	it("the held declaration routes both the normal site and an audit of an unheld site", async () => {
		const input = {
			checks: [
				buildCheck("audit", { products: "held", usage: "[<site>] [--dry]" }),
				buildCheck("ordinary"),
			],
			replies: {
				audit: (args) =>
					reply("audit", `1 page read, 0 findings ${args.join(" ")}`),
				ordinary: reply("ordinary"),
			},
			products: ["soup", "local-site"],
			held: { audit: ["soup"] },
		};
		const held = await inspectAll(input);
		assert.equal(held.status, 0, held.stderr);
		assert.match(held.stdout, SOUP_AUDIT_RECEIPT_PATTERN);

		const skipped = await inspectAll({
			...input,
			site: "local-site",
			replies: { ...input.replies, audit: () => notStarted("audit") },
		});
		assert.equal(skipped.status, 0, skipped.stderr);
		assert.match(
			skipped.stdout,
			EXACT_AUDIT_MJS_TAB_OUT_OF_SCOPE_LINES_PATTERN,
		);

		const dry = await inspectAll({
			...input,
			site: "local-site",
			flags: ["--dry"],
		});
		assert.equal(dry.status, 0, dry.stderr);
		assert.match(dry.stdout, DRY_AUDIT_RECEIPT_PATTERN);
	});

	it("still runs applicable checks when their required input is absent", async () => {
		const result = await inspectAll({
			checks: ["rules", "schemas"].map((name) => buildCheck(name)),
			replies: {
				rules: reply("rules", "0 files read, 1 finding", 1),
				schemas: reply("schemas", "0 files read, 1 finding", 1),
			},
			site: "cloudforest",
			products: ["cloudforest"],
		});
		assert.equal(result.status, 1);
		assert.match(result.stdout, ALL_2_CHECKS_RUN_FAILED_PATTERN);
	});

	it("rejects an unknown product before running checks", async () => {
		const result = await inspectAll({
			checks: [buildCheck("a")],
			replies: { a: () => notStarted("a") },
			site: "cloudsop",
		});
		assert.equal(result.status, 2);
		assert.match(result.stderr, UNKNOWN_PRODUCT_PATTERN);
		assert.equal(result.stdout, "");
	});

	it("accepts a clean count and rejects a silent check", async () => {
		const checks = [buildCheck("a")];
		assert.equal(
			(await inspectAll({ checks, replies: { a: reply("a") } })).status,
			0,
		);
		assert.equal(
			(await inspectAll({ checks, replies: { a: { status: 0, stdout: "" } } }))
				.status,
			1,
		);
	});

	it("refuses a misspelled global option before starting the named check", async () => {
		const result = await inspectAll({
			checks: [buildCheck("names")],
			replies: { names: () => notStarted("names") },
			flags: ["--check=names", "--rooot=nowhere"],
		});
		assert.equal(result.status, 2, result.stdout);
		assert.match(result.stderr, UNKNOWN_ROOT_OPTION_PATTERN);
		assert.equal(result.stdout, "");
	});

	it("passes each scoped option to its check", async () => {
		for (const [name, flag] of [
			["laws", "--dry"],
			["links", "--assembled=dist"],
		]) {
			const result = await inspectAll({
				checks: [
					buildCheck(name, {
						usage: `[${flag.replace(SCOPED_OPTION_VALUE_PATTERN, "=<value>")}]`,
					}),
				],
				replies: {
					[name]: (args) => {
						assert.ok(args.includes(flag), `missing scoped option ${flag}`);
						return reply(name);
					},
				},
				flags: [`--check=${name}`, flag],
			});
			assert.equal(result.status, 0, result.stderr + result.stdout);
			assert.match(result.stdout, ONE_CHECK_PASSED_PATTERN);
		}
	});

	it("partitions grouped options among their owning checks", async () => {
		const options = {
			links: ["--assembled=dist"],
			diagnostic: ["--dry"],
			revision: ["--from=HEAD", "--to=HEAD"],
			ordinary: [],
		};
		const replies = Object.fromEntries(
			Object.entries(options).map(([name, flags]) => [
				name,
				(args) => {
					assert.deepEqual(args, ["soup", `--root=${root}`, ...flags]);
					return reply(name);
				},
			]),
		);
		const result = await inspectAll({
			checks: Object.entries(options).map(([name, flags]) =>
				buildCheck(name, {
					usage: flags
						.map(
							(flag) =>
								`[${flag.replace(SCOPED_OPTION_VALUE_PATTERN, "=<value>")}]`,
						)
						.join(" "),
				}),
			),
			replies,
			flags: Object.values(options).flat(),
		});
		assert.equal(result.status, 0, result.stdout + result.stderr);
		for (const name of Object.keys(options))
			assert.match(
				result.stdout,
				new RegExp(`${name}[.]mjs\\t0\\t${name}: 1 page read, 0 findings`),
			);
		assert.match(result.stdout, FOUR_CHECKS_PASSED_PATTERN);
	});
});

it("a fifth public product gets shared checks and record validation when it supplies records", async () => {
	const site = "new-site";
	const input = {
		checks: [
			buildCheck("public-check", { products: "all-public" }),
			buildCheck("product-records", { products: "feature convertedRecords" }),
		],
		site,
		products: ["cloudsoup", "cloudforest", "cloudballoon", "cloudsunset", site],
		publicProducts: [site],
	};
	const search = await inspectAll({
		...input,
		replies: { "public-check": reply("public-check") },
		flags: ["--check=public-check"],
	});
	assert.equal(search.status, 0, search.stderr);
	assert.match(search.stdout, PUBLIC_CHECK_RECEIPT_PATTERN);

	const records = await inspectAll({
		...input,
		replies: { "product-records": () => notStarted("product-records") },
		flags: ["--check=product-records"],
	});
	assert.match(
		records.stdout,
		EXACT_PRODUCT_RECORDS_MJS_TAB_OUT_OF_SCOPE_LINES_PATTERN,
	);

	const planted = await inspectAll({
		...input,
		replies: {
			"product-records": reply(
				"product-records",
				"1 record read, 1 finding",
				1,
			),
		},
		flags: ["--check=product-records"],
		features: { [site]: ["convertedRecords"] },
	});
	assert.equal(planted.status, 1, planted.stderr);
	assert.match(planted.stdout, RECORD_CHECK_FAILURE_PATTERN);
});

it("keeps a clean summary with a nonempty read beside an empty read", async () => {
	const result = await inspectAll({
		checks: [buildCheck("c")],
		replies: { c: reply("c", "2 pages read, 0 links read, 0 findings") },
	});
	assert.equal(result.status, 0, result.stdout + result.stderr);
	assert.match(result.stdout, ONE_CHECK_PASSED_PATTERN);
});

it("rejects an early zero-findings count followed by a finding", async () => {
	const result = await inspectAll({
		checks: [buildCheck("a")],
		replies: {
			a: reply("a", "1 page read, 0 findings\na: 1 page read, 1 finding"),
		},
	});
	assert.equal(result.status, 1, result.stdout + result.stderr);
	assert.match(result.stdout, FIRST_CHECK_FINDING_RECEIPT_PATTERN);
	assert.match(result.stdout, EXACT_ALL_1_CHECKS_RUN_FAILED_LINES_PATTERN);
});

const inspectScopedLinks = async (files) => {
	const result = await inspectAll({
		checks: [buildCheck("link-fragments")],
		replies: {
			"link-fragments": ([site]) => {
				const report = runLinkFragments(buildCheckValues(files, site));
				return { status: report.code, stdout: `${report.lines.join("\n")}\n` };
			},
		},
		site: "cloudsoup",
		products: ["cloudsoup", "cloudsunset"],
		flags: ["--check=link-fragments"],
	});
	const lines = result.stdout.trimEnd().split("\n");
	return {
		code: result.status,
		lines,
		last: lines.at(-1),
		stderr: result.stderr,
	};
};

const soup = "dist/cloudsoup/index.html";

const sunset = "dist/cloudsunset/index.html";

const family = "dist/index.html";

const aws = "https://docs.aws.amazon.com/example.html?x=%23";

const guide = `<a href="${aws}">Guide</a>`;

const section = `<a href="${aws}#section">Section</a>`;

for (const [markup, finding] of [
	[guide, false],
	[section, true],
]) {
	it(
		"the aggregate keeps the site scope " +
			(finding ? "with a finding" : "with clean links"),
		async () => {
			const result = await inspectScopedLinks(
				{
					[soup]: `${guide}\n${markup}`,
					[sunset]: section,
					[family]: section,
				},
				{ args: ["--check=link-fragments", "cloudsoup"] },
			);

			assert.equal(result.code, Number(finding), result.stderr);
			assert.deepEqual(
				result.lines.filter((line) => line.includes("AWS link has a fragment")),
				finding
					? [
							`link-fragments: ${soup}:2: AWS link has a fragment: ${aws}#section`,
						]
					: [],
			);
			assert.ok(
				result.lines.includes(
					`link-fragments: 1 built pages read, 2 links read, ${
						finding ? "1 finding" : "0 findings"
					} in cloudsoup`,
				),
			);
			assert.equal(result.last, `all: 1 checks run, ${Number(finding)} failed`);
		},
	);
}

it("every catalogue command accepts the site that acceptance passes to it", async (context) => {
	const { root: folder, write } = buildScratchRoot("check-site-", context);
	write("scripts/sample.mjs", "");
	for (const file of [
		WEB_SEARCH_CONFIG_PATH,
		"src/shared/consts/web-search-routes.mjs",
		WEIGHT_BUDGETS_FILE,
	])
		write(file, readFileSync(join(ROOT, file)));

	for (const site of listProductsInBarOrder()) {
		write(`src/${site}/sample.mjs`, "");
		const selected = readRequestedChecks([site, "--root", folder], {
			readContext: () => ({ discoveredProducts: [site] }),
			readFeatures: () => ({ hasFeature: () => true }),
		});
		const expected = new Set(selected.leaves.map(({ address }) => address));
		await runCheckSelection(selected, {
			isPublic: () => true,
			readScope: () => [site],
			writeLine: () => undefined,
			writeOutput: () => undefined,
			writeProblem: assert.fail,
			startLeaf(address, args) {
				const { name } = selected.leaves.find(
					(leaf) => leaf.address === address,
				);
				const check = name.slice(0, -CHECK_CATALOGUE.extension.length);
				const run = spawnSync(process.execPath, [address, ...args], {
					encoding: "utf8",
				});
				if (run.error) throw run.error;
				assert.ok(expected.delete(address), address);
				// The type checker accepts the root and records its missing compiler configuration in its own report.
				if (check === "types") {
					const path = run.stdout.trim().slice("types details: ".length);
					assert.equal(run.status, 2);
					assert.ok(
						readFileSync(path, "utf8").includes(
							"Cannot read compiler configuration",
						),
						path,
					);
				} else {
					const explanation = `${address} for ${site}: ${run.stderr || run.stdout}`;
					assert.ok([0, 1].includes(run.status), explanation);
					assert.equal(run.stderr, "", explanation);
					assert.ok(readCheckCount(check, run.stdout).count, explanation);
				}
				return reply(check);
			},
		});
		assert.deepEqual([...expected], []);
	}
});
