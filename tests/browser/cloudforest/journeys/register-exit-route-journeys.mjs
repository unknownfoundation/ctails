import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { writeFileSync } from "node:fs";
import { forestIndex, forestOrigin } from "../support/table-page.mjs";
import { pressNext } from "../support/live-table.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";

const prepareTableAddress = async ({ liveBindings, width, way }) => {
	const tableAddress = forestIndex.href;
	const previous = new URL("rules-ladder.html", tableAddress).href;
	assert.ok(
		await liveBindings.page.load(previous, {
			width,
			height: width === 360 ? 740 : 900,
			wait: 500,
			origin: forestOrigin,
		}),
	);
	await liveBindings.page.js("localStorage.clear()");
	await liveBindings.page.send("Page.navigate", { url: tableAddress });
	const waitFor = async (expression) => {
		for (
			let i = 0;
			i < 160 &&
			!(await liveBindings.page.js(expression, { navigating: true }));
			i++
		)
			await sleep(50);
		assert.ok(await liveBindings.page.js(expression), expression);
	};
	const press = async (selector) => {
		await waitFor(
			`Boolean(document.querySelector(${JSON.stringify(selector)})?.checkVisibility())`,
		);
		assert.ok(
			await liveBindings.page.press(
				`document.querySelector(${JSON.stringify(selector)})`,
			),
			selector,
		);
	};
	await waitFor(
		`location.href===${JSON.stringify(tableAddress)} && document.readyState==='complete' && !document.documentElement.hasAttribute('data-opening-table')`,
	);
	const setupPress = async (selector, successor) => {
		await liveBindings.page.settle();
		const control = `document.querySelector(${JSON.stringify(selector)})`;
		await waitFor(
			"Boolean(" +
				control +
				"?.checkVisibility() && !" +
				control +
				".disabled)",
		);
		assert.ok(
			await liveBindings.page.js(
				`(() => {const button=${control};button.focus();return document.activeElement===button;})()`,
			),
			selector,
		);
		await liveBindings.page.key("Enter");
		await waitFor(successor);
	};
	await setupPress(
		".game-open[data-game=ladder]",
		"document.querySelector('#set[open]')?.dataset.page==='1'",
	);
	await liveBindings.page.settle();
	await press(
		'#set label:has(input[name=seats][value="' +
			(way === "podium" ? "1" : "2") +
			'"])',
	);
	await setupPress(
		'#set[data-page="1"] .set-next',
		"document.querySelector('#set').dataset.page==='2'",
	);
	if (way === "podium") {
		await press("#set label:has(input[name=answers][value=aloud])");
		await press('#set label:has(input[name=length][value="5"])');
	}
	await liveBindings.page.js(
		"crypto.getRandomValues = values => values.fill(11)",
	);
	await setupPress(
		"#start",
		"document.querySelector('main').dataset.screen==='play'",
	);
	await waitFor(
		"Boolean(document.querySelector('main[data-screen=play] #table:not([data-opening-deal],[data-moving])'))",
	);
	const position = () =>
		liveBindings.page.js(`(() => {
          const saved=JSON.parse(localStorage.getItem(localStorage.getItem('cloudforest.current-table-key')));
          return {id:saved.tableId,zones:saved.zones,turn:saved.turnSeat,completed:saved.completedTurns,phase:saved.phase};
        })()`);
	return { tableAddress, previous, waitFor, press, position };
};

const checkWayBackReloadedLiveBindingsPage = async ({
	way,
	liveBindings,
	waitFor,
	press,
	resumed,
	position,
	first,
	confirm,
	before,
	previous,
	opened,
}) => {
	if (way === "back-reloaded") {
		await liveBindings.page.send("Page.reload");
		await waitFor(
			"document.querySelector('main[data-screen=play] #table')?.dataset.cover==='paused'",
		);
		await press("#cover [data-go=resume]");
		await waitFor(resumed);
		assert.deepEqual(await position(), first);
	}
	const exitWay = way.startsWith("back") ? "back" : way;
	if (way !== "ended") {
		assert.deepEqual(await confirm(exitWay), before);
		await press("#leave [data-go=resume]");
		await waitFor(resumed);
		assert.equal(
			await liveBindings.page.js("document.activeElement.id"),
			"over",
		);
		assert.deepEqual(await position(), first);
		assert.deepEqual(await confirm(exitWay), before);
		await liveBindings.page.key("Escape");
		await waitFor(resumed);
		assert.deepEqual(await position(), first);
		assert.deepEqual(await confirm(exitWay), before);
	} else await confirm("table");
	await press("#leave .leave-button");
	if (exitWay === "back")
		await waitFor(`location.href===${JSON.stringify(previous)}`);
	else {
		await waitFor("document.querySelector('main')?.dataset.screen==='setup'");
		assert.equal(
			await liveBindings.page.js(
				"localStorage.getItem('cloudforest.current-table-key')",
			),
			null,
		);
		if (way === "ended") {
			await liveBindings.page.js("history.back()");
			await waitFor(`location.href===${JSON.stringify(previous)}`);
		}
	}
	assert.equal(await liveBindings.page.js(opened), false);
	assert.deepEqual(liveBindings.page.errors(), []);
};

export const registerExitRouteJourneys = ({ liveBindings }) => {
	const createExitWaysCase =
		({ width, way }) =>
		async () => {
			const { tableAddress, previous, waitFor, press, position } =
				await prepareTableAddress({ liveBindings, width, way });
			if (way === "podium") {
				for (
					let presses = 0;
					presses < 100 &&
					!(await liveBindings.page.js(
						"document.querySelector('main').dataset.screen==='end'",
					));
					presses++
				)
					assert.ok(
						await pressNext(liveBindings.page, { settled: true }),
						"the Ladder offers the next play",
					);
				await waitFor("document.querySelector('main').dataset.screen==='end'");
				await liveBindings.page.js("history.back()");
				await waitFor(`location.href===${JSON.stringify(previous)}`);
				assert.equal(
					await liveBindings.page.js(
						"Boolean(document.querySelector('#leave[open]'))",
					),
					false,
				);
				assert.deepEqual(liveBindings.page.errors(), []);
				return;
			}
			const first = await position();
			const opened = "Boolean(document.querySelector('#leave[open]'))";
			const resumed =
				"document.querySelector('#table')?.dataset.cover==='' && !document.querySelector('#leave').open";
			const confirm = async (origin) => {
				if (origin === "back") await liveBindings.page.js("history.back()");
				else await press(origin === "bar" ? ".fam-forest" : "#over");
				try {
					await waitFor(opened);
				} catch (error) {
					if (process.env.FOREST_CONFIRMATION_FRAMES)
						writeFileSync(
							process.env.FOREST_CONFIRMATION_FRAMES +
								"-" +
								way +
								"-" +
								origin +
								"-missing-" +
								width +
								".png",
							await liveBindings.page.captureFrame(),
						);
					throw error;
				}
				await liveBindings.page.settle();
				assert.equal(await liveBindings.page.js("location.href"), tableAddress);
				assert.equal(
					await liveBindings.page.js(
						'document.activeElement.matches("#leave [data-go=resume]")',
					),
					true,
				);
				assert.deepEqual(await position(), first);
				const window = await liveBindings.page.js(`(() => {
            const dialog=document.querySelector('#leave');
            const controls=[...dialog.querySelectorAll('.dialog-sheet-actions > *')];
            return {heading:dialog.querySelector('#leave-heading').textContent.trim(),owl:dialog.querySelector('#leave-owl').textContent,
              shadow:getComputedStyle(dialog).boxShadow,actions:controls.map(control=>{
                const r=control.getBoundingClientRect();
                return {text:control.textContent.trim(),reachable:r.left>=0 && r.top>=0 && r.right<=innerWidth &&
                  r.bottom<=innerHeight && control.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
              })};
          })()`);
				assert.equal(window.heading, "End the game?");
				assert.deepEqual(
					window.actions,
					["Keep playing", "Restart game", "Leave"].map((text) => ({
						text,
						reachable: true,
					})),
				);
				if (process.env.FOREST_CONFIRMATION_FRAMES)
					writeFileSync(
						process.env.FOREST_CONFIRMATION_FRAMES +
							"-" +
							way +
							"-" +
							origin +
							"-" +
							width +
							".png",
						await liveBindings.page.captureFrame(),
					);
				return window;
			};
			const before = await confirm("table");
			await press("#leave [data-go=resume]");
			await waitFor(resumed);
			assert.equal(
				await liveBindings.page.js("document.activeElement.id"),
				"over",
			);
			await checkWayBackReloadedLiveBindingsPage({
				way,
				liveBindings,
				waitFor,
				press,
				resumed,
				position,
				first,
				confirm,
				before,
				previous,
				opened,
			});
		};
	for (const width of [360, 1440]) {
		for (const way of ["bar", "back", "back-reloaded", "ended", "podium"]) {
			test(`Exit ways: ${way} at ${width}`, createExitWaysCase({ width, way }));
		}
	}
};
