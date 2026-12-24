import assert from "node:assert/strict";
import { it } from "node:test";
import { runProductBuild } from "../../../../build/product/run-product-build.mjs";
import { BUILD_STAGES } from "../../../../build/site/list-build-stages.mjs";

const root = "/product-build";

const product = "cloudsoup";

const stage = (script) => `${root}/${script}`;

it("runs the registered browser entry between stylesheet and delivery stages", () => {
	const commands = [];
	runProductBuild(root, product, {
		...BUILD_STAGES,
		readBuild: () => ({ scripts: { entry: "src/cloudsoup/page.mjs" } }),
		runStage: (args) => {
			commands.push(args);
			return { status: 0 };
		},
	});
	assert.deepEqual(commands, [
		[stage(BUILD_STAGES.pages), product],
		[stage(BUILD_STAGES.styles), product],
		[stage(BUILD_STAGES.browser), product],
		[stage(BUILD_STAGES.delivery), product],
	]);
});

it("the product coordinator exposes the renderer's exit and stops before styles", () => {
	const calls = [];
	const renderer = stage(BUILD_STAGES.pages);

	assert.throws(
		() =>
			runProductBuild(root, product, {
				...BUILD_STAGES,
				readBuild: () => ({}),
				runStage: (args) => {
					calls.push(args);
					return { status: 7, signal: null };
				},
			}),
		{
			message: `${product}: build stage failed: ${renderer}`,
			cause: { status: 7, signal: null },
		},
	);
	assert.deepEqual(calls, [[renderer, product]]);
});

it("a stylesheet failure stops the product build before resource copying", () => {
	const missingStyle = Error("src/shared/missing.css");
	const stylesheet = stage(BUILD_STAGES.styles);
	const renderer = stage(BUILD_STAGES.pages);
	const delivery = stage(BUILD_STAGES.delivery);
	const calls = [];
	let resources = "previous resources";
	const build = (hasStyles) =>
		runProductBuild(root, product, {
			...BUILD_STAGES,
			readBuild: () => ({}),
			runStage: ([command]) => {
				calls.push(command);
				if (command === stylesheet && !hasStyles)
					return { status: 1, error: missingStyle };
				if (command === delivery) resources = "resources ran";
				return { status: 0 };
			},
		});

	assert.throws(() => build(false), {
		message: `${product}: build stage failed: ${stylesheet}`,
		cause: missingStyle,
	});
	assert.deepEqual(calls, [renderer, stylesheet]);
	assert.equal(resources, "previous resources");

	calls.length = 0;
	assert.doesNotThrow(() => build(true));
	assert.deepEqual(calls, [renderer, stylesheet, delivery]);
	assert.equal(resources, "resources ran");
});
