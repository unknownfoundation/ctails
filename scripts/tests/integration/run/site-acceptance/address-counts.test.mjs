// Acceptance counts each product's planned, checked and measured views and refuses any discrepancy.
import assert from "node:assert/strict";
import { after, it } from "node:test";
import { stopFixtureTrees } from "../../../../shared/testing/fixtures/check-tree.mjs";
import { addressSummary } from "./fixtures/address-receipt-fixture.mjs";

import {
	PRODUCT,
	SUNSET,
	BALLOON,
	PRODUCTS,
	BALLOON_CASE_COUNT,
	SOUP_CASE_COUNT,
	SOUP_CASE_SUMMARY,
	addressFixture,
	runAcceptance as runAcceptanceCommand,
	addressChild,
} from "./fixtures/accept-fixture.mjs";

const CLOUDBALLOON_REFUSED_ADDRESSES_PATTERN =
	/cloudballoon: .*REFUSED \(addresses\)/;
const TRAILING_CLOUDBALLOON_ACCEPTED_LINES_PATTERN =
	/cloudballoon: .*ACCEPTED$/m;
const EXACT_CLOUDSUNSET_ACCEPTED_LINES_PATTERN = /^cloudsunset: .*: ACCEPTED$/m;
const EXACT_CLOUDSUNSET_REFUSED_ADDRESSES_LINES_PATTERN =
	/^cloudsunset: .*REFUSED \(addresses\)$/m;

after(stopFixtureTrees);

// A test lies beside the tool it references, so the runner it runs is named here.
const ACCEPTANCE_RUNNER = "scripts/run/site-acceptance/site-acceptance.mjs";

const runAcceptance = (root, product, options) =>
	runAcceptanceCommand(root, product, {
		...options,
		runner: ACCEPTANCE_RUNNER,
	});

const balloonPage = `${BALLOON}/index.html`;

const balloonPages = { [balloonPage]: {} };

const balloonStates = [
	"",
	"?state=right",
	"?state=wrong",
	"?state=longest-pair",
	"?state=longest-pair&area=storage",
].map((state) => ({ page: balloonPage, state }));

const completeBalloon = {
	selected: 5,
	checked: 14,
	balloon: BALLOON_CASE_COUNT,
};

const balloonSummary = addressSummary(completeBalloon);

const runBalloon = (...lines) => {
	const root = addressFixture(addressChild(...lines), [BALLOON], {
		extraFiles: {
			[`src/${BALLOON}/page-registry.json`]: {
				pages: balloonPages,
				states: balloonStates,
			},
		},
	});
	return runAcceptance(root, BALLOON);
};

for (const [name, lines, discrepancy] of [
	[
		"partial measurement",
		[addressSummary({ ...completeBalloon, measured: 13 })],
		/14 views planned, 14 checked, 13 measured/,
	],
	[
		"only the regular views",
		[addressSummary({ ...completeBalloon, checked: 10 })],
		/14 views planned, 10 checked, 10 measured/,
	],
	[
		"malformed fields",
		[balloonSummary.replace(`${BALLOON_CASE_COUNT} Balloon`, "many Balloon")],
		/malformed terminal address summary/,
	],
	[
		"duplicate terminal lines",
		[balloonSummary, balloonSummary],
		/duplicate terminal address summaries/,
	],
	[
		"wrong product action counts",
		[addressSummary({ ...completeBalloon, forest: 76, balloon: 0 })],
		new RegExp(
			`Forest cases planned 0, checked 76.*Balloon cases planned ${BALLOON_CASE_COUNT}, checked 0`,
		),
	],
	[
		"partial action counts",
		[addressSummary({ ...completeBalloon, balloon: BALLOON_CASE_COUNT - 1 })],
		new RegExp(
			`Balloon cases planned ${BALLOON_CASE_COUNT}, checked ${BALLOON_CASE_COUNT - 1}`,
		),
	],
	[
		"unexpected skip",
		[addressSummary({ ...completeBalloon, skipped: 1 })],
		/0 skips planned, 1 reported/,
	],
	["unmeasured output", [], /missing summary line/],
]) {
	it(`refuses ${name} in a Balloon child that exits zero`, () => {
		const result = runBalloon(...lines);

		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(
			result.stdout,
			new RegExp(`cloudballoon addresses: .*${discrepancy.source}`),
		);
		assert.match(result.stdout, CLOUDBALLOON_REFUSED_ADDRESSES_PATTERN);
	});
}

it("accepts all fourteen Balloon views including four narrow visits and all planned actions", () => {
	const result = runBalloon(balloonSummary);
	assert.equal(result.status, 0, result.stdout + result.stderr);
	assert.ok(
		result.stdout.includes(`cloudballoon addresses: ${balloonSummary}`),
	);
	assert.match(result.stdout, TRAILING_CLOUDBALLOON_ACCEPTED_LINES_PATTERN);
});

it("requires one complete Cloud Soup action count", () => {
	const summary = addressSummary({ selected: 2, checked: 4 });
	const complete = SOUP_CASE_SUMMARY;
	for (const [lines, checked] of [
		[[], "missing unique count"],
		[[complete, complete], "missing unique count"],
		[
			[`built-addresses: ${SOUP_CASE_COUNT - 1} Cloud Soup cases checked`],
			String(SOUP_CASE_COUNT - 1),
		],
	]) {
		const result = runAcceptance(
			addressFixture(addressChild(...lines, summary), [PRODUCT]),
			PRODUCT,
		);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.ok(
			result.stdout.includes(
				`Soup cases planned ${SOUP_CASE_COUNT}, checked ${checked}`,
			),
		);
	}
	const lawful = runAcceptance(
		addressFixture(addressChild(complete, summary), [PRODUCT]),
		PRODUCT,
	);
	assert.equal(lawful.status, 0, lawful.stdout + lawful.stderr);
});

for (const laneFlags of [[], ["--lanes=2"]]) {
	for (const plant of [
		"complete",
		"totals only",
		"wrong scope",
		"fabricated action",
		"missing action",
	]) {
		it(`${laneFlags.length ? "two lanes" : "serial"} judges a Sunset child with ${plant}`, () => {
			const scope = plant === "wrong scope" ? BALLOON : SUNSET;
			const home = "cloudsunset/index.html";
			const records = [
				[360, 740],
				[1440, 900],
			].flatMap(([width, height]) =>
				[
					"registered view",
					"Sunset address check",
					"scripts off",
					"interface words",
				].flatMap((action) => {
					if (
						action === "scripts off" &&
						width === 360 &&
						plant === "missing action"
					)
						return [];
					const name =
						action === "scripts off" &&
						width === 360 &&
						plant === "fabricated action"
							? "invented check"
							: action;
					return ["planned", "measured"].map((status) => {
						const resolveAddressKind = () => {
							if (action === "registered view") {
								return "view";
							}
							if (action === "interface words") {
								return "interface words";
							}
							return "case";
						};
						return (
							"address observation: " +
							JSON.stringify({
								product: SUNSET,
								address: home,
								width,
								height,
								action: name,
								kind: resolveAddressKind(),
								status,
							})
						);
					});
				}),
			);
			const root = addressFixture(
				`
          if (process.argv[2] === 'cloudsunset') {
            ${addressChild(
							...(plant === "totals only" ? [] : records),
							`built-addresses scope: ${scope}`,
							addressSummary({ selected: 1, checked: 2 }),
						)}
          }
        `,
				PRODUCTS,
				{ withEvidence: false },
			);
			const result = runAcceptance(root, "all", { flags: laneFlags });
			assert.equal(result.status, 1, result.stderr + result.stdout);
			if (plant === "complete")
				assert.match(result.stdout, EXACT_CLOUDSUNSET_ACCEPTED_LINES_PATTERN);
			else
				assert.match(
					result.stdout,
					EXACT_CLOUDSUNSET_REFUSED_ADDRESSES_LINES_PATTERN,
				);
		});
	}
}

for (const [product, counts] of [
	[PRODUCT, { selected: 2, checked: 4 }],
	[SUNSET, { selected: 1, checked: 2 }],
]) {
	it(`refuses and forwards an explicit finding with exit zero on the ${product} lane`, () => {
		const finding = `FOUND ${product} ${product}/index.html 360x740 G8 #named-control`;
		const root = addressFixture(
			`
        if (process.argv[2] === ${JSON.stringify(product)}) {
          console.error(${JSON.stringify(finding)});
          ${product === PRODUCT ? `console.log(${JSON.stringify(SOUP_CASE_SUMMARY)});` : ""}
          console.log(${JSON.stringify(addressSummary(counts))});
        }
      `,
			PRODUCTS,
		);
		const result = runAcceptance(root, "all", { flags: ["--lanes=2"] });
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.ok(
			result.stdout.split("\n").includes(`${product} addresses: ${finding}`),
		);
		assert.ok(result.stdout.includes(`${product} addresses: exit 0`));
		assert.match(
			result.stdout,
			new RegExp(`^${product}: .*REFUSED \\(addresses\\)$`, "m"),
		);
	});
}
