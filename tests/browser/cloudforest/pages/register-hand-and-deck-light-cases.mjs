import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";
import { openTable, setSeatInTurn } from "../support/table-page.mjs";

const registerHasOnlyHandLanternPoolsCases = ({
	liveBindings,
	measureLights,
	caseNothing,
	poolHeightShare,
	caseFlatnessTolerance,
	caseWindows,
	caseEveryState,
	findSoftLight,
}) => {
	const createHasOnlyHandLanternPoolsSharedCase =
		({ width, height }) =>
		async () => {
			await openTable({
				page: liveBindings.page,
				query: "?screen=table&game=last-card&state=your-turn",
				width,
				height,
			});
			const lights = await liveBindings.page.js(`(${measureLights})()`);
			assert.equal(
				lights.centrePools,
				caseNothing,
				"a pool at the middle of the table",
			);
			assert.ok(
				lights.shapes.some((shape) => shape.shape === ".turn-light"),
				"the pool under the hand",
			);
			assert.ok(
				lights.shapes.some((shape) => shape.shape === ".glow"),
				"the lantern's glow",
			);
			for (const shape of lights.shapes) {
				const ratio = shape.height / shape.width;
				assert.ok(shape.elliptical, shape.shape);
				assert.ok(
					Math.abs(ratio - poolHeightShare) <=
						poolHeightShare * caseFlatnessTolerance,
					shape.shape +
						" is " +
						ratio.toFixed(3) +
						" high to wide, expected " +
						poolHeightShare,
				);
			}
		};
	for (const { width, height } of caseWindows) {
		test(
			"has only the hand and lantern pools at the shared flat ellipse ratio at " +
				width +
				"x" +
				height,
			createHasOnlyHandLanternPoolsSharedCase({ width, height }),
		);
	}
	test("keeps the light, lantern and stump paint crisp in each kind of state", async () => {
		for (const query of caseEveryState) {
			await openTable({ page: liveBindings.page, query, width: 1440 });
			const { count, soft } = await liveBindings.page.js(
				`(${findSoftLight})()`,
			);
			assert.ok(count > 0, `${query}: elements examined`);
			assert.deepEqual(soft, [], query);
		}
	});
	test("has the pool under the hand as one flat step: no inner ring of light on the bark's own rings", async () => {
		await openTable({
			page: liveBindings.page,
			query: "?screen=table&game=last-card&state=your-turn",
			width: 1440,
		});
		const content = await liveBindings.page.js(
			`['::before','::after'].map(pseudo => getComputedStyle(document.querySelector('.turn-light'),pseudo).content)`,
		);
		assert.deepEqual(content, ["none", "none"]);
	});
};

const registerPaintsPoolOneFlatEllipseCases = ({
	liveBindings,
	poolHeightShare,
	caseFlatnessTolerance,
}) => {
	test("paints every pool as one flat ellipse in one colour, the deck's pool wider than the shared shape by deckWidenShare", async () => {
		const look =
			"[...document.querySelectorAll('.turn-light,.action-light,.glow')].filter(pool=>getComputedStyle(pool).backgroundColor!=='rgba(0, 0, 0, 0)').map(pool=>{const box=pool.getBoundingClientRect();return {name:pool.className,colour:getComputedStyle(pool).backgroundColor,radius:getComputedStyle(pool).borderRadius,animation:getComputedStyle(pool).animationName,steps:['::before','::after'].map(pseudo=>getComputedStyle(pool,pseudo).content),ratio:box.height/box.width};})";
		await openTable({
			page: liveBindings.page,
			query: "?screen=table&game=last-card&state=your-turn",
			width: 1440,
		});
		const handPools = await liveBindings.page.js(look);
		await openTable({
			page: liveBindings.page,
			query: "?screen=table&game=last-card&state=must-draw",
			width: 1440,
		});
		const deckPools = await liveBindings.page.js(look);
		const pools = [...handPools, ...deckPools];
		assert.deepEqual(
			pools
				.map((pool) => pool.name)
				.sort((first, second) => {
					const firstText = String(first);
					const secondText = String(second);
					return (
						Number(firstText > secondText) - Number(firstText < secondText)
					);
				}),
			["action-light", "glow", "glow", "turn-light"],
		);
		for (const pool of pools) {
			assert.equal(pool.radius, "50%", `${pool.name} is an ellipse`);
			assert.equal(pool.animation, "none", `${pool.name} does not fade`);
			assert.deepEqual(
				pool.steps,
				["none", "none"],
				`${pool.name} has no second step`,
			);
		}
		assert.equal(
			new Set(pools.map((pool) => pool.colour)).size,
			1,
			"one colour for every pool: " +
				JSON.stringify(pools.map((pool) => pool.colour)),
		);
		for (const pool of pools)
			assert.ok(
				Math.abs(pool.ratio - poolHeightShare) <=
					poolHeightShare * caseFlatnessTolerance,
				`${pool.name} is ${pool.ratio} high to wide`,
			);
	});
	test("keeps the lantern pool and the hand spotlight still in an idle turn", async () => {
		await openTable({
			page: liveBindings.page,
			query: "?screen=table&game=last-card&state=your-turn",
			width: 1440,
		});
		const names = `['.glow','.turn-light'].map(selector => getComputedStyle(document.querySelector(selector)).animationName)`;
		assert.deepEqual(await liveBindings.page.js(names), ["none", "none"]);
	});
};

const registerDoesNotTravelOrFadeCases = ({
	liveBindings,
	readTurn,
	caseWatchThePool,
}) => {
	test("does not travel or fade from seat to seat: the old pool goes out as the new one comes on", async () => {
		await openTable({
			page: liveBindings.page,
			query: "?screen=table&game=last-card&state=your-turn",
			width: 1440,
		});

		const first = await liveBindings.page.js(`(${readTurn})()`);
		const from = await liveBindings.page.js(
			`(() => { const box = document.querySelector('.turn-light').getBoundingClientRect(); return {x:box.left+box.width/2,y:box.top+box.height/2}; })()`,
		);
		const watching = liveBindings.page.js(caseWatchThePool(1500));
		const next = first.find((row) => !row.open);
		assert.ok(next);
		await setSeatInTurn(liveBindings.page, Number(next.seat));
		const frames = await watching;
		const to = await liveBindings.page.js(
			`(() => { const box = document.querySelector('.turn-light').getBoundingClientRect(); return {x:box.left+box.width/2,y:box.top+box.height/2}; })()`,
		);
		assert.ok(
			Math.hypot(to.x - from.x, to.y - from.y) > 50,
			`the pool moved to the next seat: ${first.map((row) => row.seat)}`,
		);
		const near = (frame, place) =>
			Math.hypot(frame.x - place.x, frame.y - place.y) <= 2;
		assert.ok(frames.length > 10, "frames watched");
		for (const frame of frames) {
			assert.equal(
				frame.opacity,
				1,
				`the pool faded: ${JSON.stringify(frame)}`,
			);
			assert.ok(
				near(frame, from) || near(frame, to),
				`the pool travelled: ${JSON.stringify(frame)}`,
			);
		}
		assert.ok(
			frames.some((frame) => near(frame, from)) &&
				frames.some((frame) => near(frame, to)),
			"the light stood at the old seat, then at the next",
		);
		assert.ok(near(frames.at(-1), to), "the light ends at the next seat");
	});
	test("lights only the hand a taken card flies to: the deck's pool is out while the card is in flight", async () => {
		await openTable({
			page: liveBindings.page,
			query: "?screen=table&game=last-card&state=must-draw",
			width: 1440,
		});
		const lit =
			"[...document.querySelectorAll('.turn-light,.action-light')].filter(pool=>getComputedStyle(pool).backgroundColor!=='rgba(0, 0, 0, 0)').map(pool=>pool.className)";
		assert.deepEqual(
			await liveBindings.page.js(lit),
			["action-light"],
			"before the press only the deck is lit",
		);
		await liveBindings.page.js("document.querySelector('#draw-card').focus()");
		await liveBindings.page.key("Enter");
		for (
			let wait = 0;
			wait < 50 &&
			!(await liveBindings.page.js(
				"document.querySelector('.dealing-card')?.getAnimations().length>0",
			));
			wait++
		)
			await sleep(30);
		assert.equal(
			await liveBindings.page.js(
				"document.querySelector('.dealing-card')?.getAnimations().length>0",
			),
			true,
			"the card is in flight",
		);
		assert.deepEqual(
			await liveBindings.page.js(lit),
			["turn-light"],
			"in flight only the receiving hand is lit",
		);
	});
};

export const registerHandAndDeckLightCases = ({
	measureLights,
	nothing: caseNothing,
	poolHeightShare,
	flatnessTolerance: caseFlatnessTolerance,
	windows: caseWindows,
	everyState: caseEveryState,
	findSoftLight,
	readTurn,
	watchThePool: caseWatchThePool,
	liveBindings,
}) => {
	registerHasOnlyHandLanternPoolsCases({
		liveBindings,
		measureLights,
		caseNothing,
		poolHeightShare,
		caseFlatnessTolerance,
		caseWindows,
		caseEveryState,
		findSoftLight,
	});
	registerPaintsPoolOneFlatEllipseCases({
		liveBindings,
		poolHeightShare,
		caseFlatnessTolerance,
	});
	registerDoesNotTravelOrFadeCases({
		liveBindings,
		readTurn,
		caseWatchThePool,
	});
};
