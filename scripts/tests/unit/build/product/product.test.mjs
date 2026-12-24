import assert from "node:assert/strict";
import { it } from "node:test";
import { runProductCommand } from "../../../../build/product/product.mjs";
import { runProductBuild } from "../../../../build/product/run-product-build.mjs";
import { BUILD_STAGES } from "../../../../build/site/list-build-stages.mjs";

const CLOUDSOUP_BUILD_STAGE_FAILED_RENDER_PAGES_PATTERN =
	/cloudsoup: build stage failed: .*render-pages/;

it("publishes the known product and refuses invalid requests before publication", () => {
	const calls = [];
	const effects = {
		products: ["example"],
		publish: (product) => calls.push(product),
	};
	for (const args of [[], ["unknown"], ["example", "extra"]]) {
		assert.deepEqual(runProductCommand(args, effects), {
			code: 2,
			problem: "usage: node scripts/build/product/product.mjs <example>",
		});
	}
	assert.deepEqual(calls, []);
	assert.deepEqual(runProductCommand(["example"], effects), { code: 0 });
	assert.deepEqual(calls, ["example"]);
});

it("leaves publication untouched when the product's first build stage fails", () => {
	const root = "/product-build";
	const product = "cloudsoup";
	const renderer = `${root}/${BUILD_STAGES.pages}`;
	const publication = [];
	const actions = [];
	const diagnostic = "render fixture refused";
	const report = runProductCommand([product], {
		products: [product],
		publish: (site) => {
			runProductBuild(root, site, {
				...BUILD_STAGES,
				readBuild: () => ({}),
				runStage: (args) => {
					actions.push(args);
					return { status: 3, error: Error(diagnostic) };
				},
			});
			publication.push(site);
		},
	});

	assert.equal(report.code, 1);
	assert.match(
		report.problem,
		CLOUDSOUP_BUILD_STAGE_FAILED_RENDER_PAGES_PATTERN,
	);
	assert.deepEqual(actions, [[renderer, product]]);
	assert.deepEqual(publication, []);
});
