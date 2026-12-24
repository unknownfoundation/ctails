import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	readRequestedChecks,
	runCheckLeaf,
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

const inspectAll = ({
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
	const status = runCheckSelection(selected, {
		writeLine,
		isPublic: (_, product) => publicProducts.includes(product),
		readScope: (_, check) => held[check],
		runLeaf: (leaf, args) =>
			runCheckLeaf(leaf, args, {
				startLeaf: (_address, childArgs) => {
					const prepared = replies[leaf.name.slice(0, -".mjs".length)];
					return typeof prepared === "function"
						? prepared(childArgs)
						: prepared;
				},
				writeLine,
				writeOutput: (output) => {
					stdout += output;
				},
				writeError: (output) => {
					stderr += output;
				},
				writeProblem: (line) => {
					stderr += `${line}\n`;
				},
			}),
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

it("reports an empty selection when a site is absent from an explicit list", () => {
	const result = inspectAll({
		checks: [buildCheck("sample", { products: "forest, sunset" })],
		replies: { sample: () => notStarted("sample") },
	});
	assert.equal(result.status, 1);
	assert.match(result.stdout, OUT_OF_SCOPE_CHECK_PATTERN);
	assert.match(result.stdout, NO_CHECKS_SELECTED_SUMMARY_PATTERN);
});

it("keeps a comma-listed site and leaves invalid held scopes to their own checks", () => {
	const result = inspectAll({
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

it("runs a feature check in dry mode even on a site without its feature", () => {
	const result = inspectAll({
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
	it(`reports a missing child count beside ${exit}`, () => {
		const inspection = inspectAll({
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
	it("preserves a failing exit and still runs the next check with the site and root", () => {
		const result = inspectAll({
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

	it("refuses a nonzero child exit despite a clean count without a site selector", () => {
		const result = inspectAll({
			checks: ["x", "y"].map((name) => buildCheck(name)),
			replies: { x: reply("x", "1 page read, 0 findings", 3), y: reply("y") },
			site: null,
		});
		assert.equal(result.status, 1, result.stderr);
		assert.match(result.stdout, CHECK_EXIT_WITH_CLEAN_COUNT_PATTERN);
		assert.match(result.stdout, SECOND_CHECK_RECEIPT_PATTERN);
		assert.match(result.stdout, EXACT_ALL_2_CHECKS_RUN_1_FAILED_LINES_PATTERN);
	});

	it("reports nonapplicable checks without running them on a product with generated data", () => {
		const result = inspectAll({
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

	it("runs publication checks on the published build only", () => {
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
		const review = inspectAll({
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

		const publication = inspectAll(input);
		assert.equal(
			publication.status,
			1,
			publication.stdout + publication.stderr,
		);
		assert.match(publication.stdout, PUBLICATION_CHECK_FAILURE_PATTERN);
	});

	it("skips the shared area check for Sunset, which has no area catalogue", () => {
		const areaSites = readAreaPolicy(AREA_ROLES).default;
		const result = inspectAll({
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

	it("routes a public check to a new registered product and skips an unregistered copy", () => {
		const input = {
			checks: [
				buildCheck("common", { products: "all-public" }),
				buildCheck("ordinary"),
			],
			replies: { common: reply("common"), ordinary: reply("ordinary") },
			products: ["soup", "new-site", "local-site"],
			publicProducts: ["new-site"],
		};
		const publicRun = inspectAll({ ...input, site: "new-site" });
		assert.equal(publicRun.status, 0, publicRun.stderr);
		assert.match(publicRun.stdout, COMMON_CHECK_RECEIPT_PATTERN);
		const localRun = inspectAll({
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

	it("the held declaration routes both the normal site and an audit of an unheld site", () => {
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
		const held = inspectAll(input);
		assert.equal(held.status, 0, held.stderr);
		assert.match(held.stdout, SOUP_AUDIT_RECEIPT_PATTERN);

		const skipped = inspectAll({
			...input,
			site: "local-site",
			replies: { ...input.replies, audit: () => notStarted("audit") },
		});
		assert.equal(skipped.status, 0, skipped.stderr);
		assert.match(
			skipped.stdout,
			EXACT_AUDIT_MJS_TAB_OUT_OF_SCOPE_LINES_PATTERN,
		);

		const dry = inspectAll({ ...input, site: "local-site", flags: ["--dry"] });
		assert.equal(dry.status, 0, dry.stderr);
		assert.match(dry.stdout, DRY_AUDIT_RECEIPT_PATTERN);
	});

	it("still runs applicable checks when their required input is absent", () => {
		const result = inspectAll({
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

	it("rejects an unknown product before running checks", () => {
		const result = inspectAll({
			checks: [buildCheck("a")],
			replies: { a: () => notStarted("a") },
			site: "cloudsop",
		});
		assert.equal(result.status, 2);
		assert.match(result.stderr, UNKNOWN_PRODUCT_PATTERN);
		assert.equal(result.stdout, "");
	});

	it("accepts a clean count and rejects a silent check", () => {
		const checks = [buildCheck("a")];
		assert.equal(inspectAll({ checks, replies: { a: reply("a") } }).status, 0);
		assert.equal(
			inspectAll({ checks, replies: { a: { status: 0, stdout: "" } } }).status,
			1,
		);
	});

	it("refuses a misspelled global option before starting the named check", () => {
		const result = inspectAll({
			checks: [buildCheck("names")],
			replies: { names: () => notStarted("names") },
			flags: ["--check=names", "--rooot=nowhere"],
		});
		assert.equal(result.status, 2, result.stdout);
		assert.match(result.stderr, UNKNOWN_ROOT_OPTION_PATTERN);
		assert.equal(result.stdout, "");
	});

	it("passes each scoped option to its check", () => {
		for (const [name, flag] of [
			["laws", "--dry"],
			["links", "--assembled=dist"],
		]) {
			const result = inspectAll({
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

	it("partitions grouped options among their owning checks", () => {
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
		const result = inspectAll({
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

it("a fifth public product gets shared checks and record validation when it supplies records", () => {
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
	const search = inspectAll({
		...input,
		replies: { "public-check": reply("public-check") },
		flags: ["--check=public-check"],
	});
	assert.equal(search.status, 0, search.stderr);
	assert.match(search.stdout, PUBLIC_CHECK_RECEIPT_PATTERN);

	const records = inspectAll({
		...input,
		replies: { "product-records": () => notStarted("product-records") },
		flags: ["--check=product-records"],
	});
	assert.match(
		records.stdout,
		EXACT_PRODUCT_RECORDS_MJS_TAB_OUT_OF_SCOPE_LINES_PATTERN,
	);

	const planted = inspectAll({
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

it("keeps a clean summary with a nonempty read beside an empty read", () => {
	const result = inspectAll({
		checks: [buildCheck("c")],
		replies: { c: reply("c", "2 pages read, 0 links read, 0 findings") },
	});
	assert.equal(result.status, 0, result.stdout + result.stderr);
	assert.match(result.stdout, ONE_CHECK_PASSED_PATTERN);
});

it("rejects an early zero-findings count followed by a finding", () => {
	const result = inspectAll({
		checks: [buildCheck("a")],
		replies: {
			a: reply("a", "1 page read, 0 findings\na: 1 page read, 1 finding"),
		},
	});
	assert.equal(result.status, 1, result.stdout + result.stderr);
	assert.match(result.stdout, FIRST_CHECK_FINDING_RECEIPT_PATTERN);
	assert.match(result.stdout, EXACT_ALL_1_CHECKS_RUN_FAILED_LINES_PATTERN);
});

const inspectScopedLinks = (files) => {
	const result = inspectAll({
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
		() => {
			const result = inspectScopedLinks(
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
