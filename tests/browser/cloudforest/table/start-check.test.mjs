// The setup says beside Start why a setup cannot start, all list sizes stay selectable, and only the started draft opens.
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { openTablePreview } from "./table-preview.mjs";
import { sleep } from "../../shared/browser-session.mjs";
import { openTable } from "./table-page.mjs";
import { waitForReadyTable } from "./live-table.mjs";

const WIDTHS = [360, 1440];
const PICK_AREA = "Pick at least one area.";
const ADD_AREA = "Too few services to deal a list. Add an area.";
// the owl's ready lines stay while Start waits: the reason stands beside Start, the owl still invites to start
const READY_LINES = readSourceRecord(
	readFileSync(resolveSourceUrl("src/cloudforest/locales/owl.mjs"), "utf8"),
).setup.ready;
const SHORTER_LIST = "Add an area or choose fewer services.";
const setup = (game, areas, services = "") =>
	"?step=3&game=" + game + "&areas=" + areas + services;
const chip = (id) => '.area-chips [data-area="' + id + '"]';
const length = (count) => 'input[name="length"][value="' + count + '"]';
const read = (page, selector, expression) =>
	page.js(
		`((element)=>${expression})(document.querySelector(${JSON.stringify(selector)}))`,
	);
const click = (page, selector) => read(page, selector, "element.click()");
const lengthReasonExists = (page) =>
	page.js('Boolean(document.querySelector(".length-reason"))');
const owl = (page) => read(page, ".setup-owl", "element.textContent.trim()");
// why Start is unavailable, beside Start
const startReason = (page) =>
	read(
		page,
		".start-reason",
		'element.checkVisibility() ? element.textContent.trim() : ""',
	);
const disabled = (page) => read(page, "#start", "element.disabled");
const selected = (page) =>
	page.js(
		`[...document.querySelectorAll('.area-chips [aria-pressed="true"]')].map(e=>e.dataset.area)`,
	);
const listSizes = (page) =>
	page.js(
		`[...document.querySelectorAll('input[name="length"]:enabled')].map(e=>Number(e.value))`,
	);
const choice = (page) =>
	page.js(
		`Number(document.querySelector('input[name="length"]:checked')?.value) || null`,
	);
const start = (page) => click(page, "#start");

const waitFor = async (page, expression) => {
	for (let attempt = 0; attempt < 100; attempt++) {
		if (await page.js(expression)) return;
		await sleep(30);
	}
	assert.fail(expression);
};

const holdPart = (file) => {
	const head = document.head;
	const append = head.appendChild;
	const held = [];
	head.appendChild = {
		appendChild(node) {
			if (
				node instanceof HTMLScriptElement &&
				new URL(node.src).pathname.endsWith("/parts/" + file)
			) {
				held.push(node);
				return node;
			}
			return append.call(this, node);
		},
	}.appendChild;
	window.startCheckHeldParts = held;
	window.releaseStartCheckPart = () => {
		head.appendChild = append;
		return Promise.all(
			held.map(
				(script) =>
					new Promise((resolve, reject) => {
						script.addEventListener("load", resolve, { once: true });
						script.addEventListener("error", reject, { once: true });
						append.call(head, script);
					}),
			),
		);
	};
};

const hold = async (page, file) => {
	await page.js(`(${holdPart})(${JSON.stringify(file)})`);
};
const release = (page) => page.js("window.releaseStartCheckPart()");

let page;
test.describe("Start check", () => {
	openTablePreview((preview) => {
		page = preview;
	});

	for (const width of WIDTHS) {
		for (const [game, area] of [
			["last-card", "cost"],
			["ladder", "cost"],
			["flash", "cost"],
			["collect", "containers"],
		]) {
			test(`${game}'s owl asks for an area while none is chosen, and never locks an area, at ${width}px`, async () => {
				await openTable(page, setup(game, area), width);
				assert.equal(
					await read(page, chip(area), 'element.getAttribute("aria-disabled")'),
					null,
				);
				await click(page, chip(area));
				assert.deepEqual(await selected(page), []);
				assert.equal(await startReason(page), PICK_AREA);
				assert.ok(
					READY_LINES.includes(await owl(page)),
					"the owl keeps its ready line beside the reason",
				);
				assert.equal(await disabled(page), true);

				await openTable(page, setup(game, ""), width);
				assert.deepEqual(await selected(page), []);
				assert.equal(await startReason(page), PICK_AREA);
				assert.ok(
					READY_LINES.includes(await owl(page)),
					"the owl keeps its ready line beside the reason",
				);
				assert.equal(await disabled(page), true);
				await start(page);
				assert.equal(await read(page, "#set", "element.open"), true);
				assert.equal(
					await read(page, "#table", "element.dataset.engine"),
					undefined,
				);
				await click(page, chip(area));
				await waitFor(page, '!document.querySelector("#start").disabled');
				assert.equal(await lengthReasonExists(page), false);
				assert.equal(await startReason(page), "");
				assert.deepEqual(await selected(page), [area]);
				assert.deepEqual(page.errors(), []);
			});
		}

		test(`keeps all list sizes selectable when Collect cannot deal any list at ${width}px`, async () => {
			await openTable(page, setup("collect", "cost"), width);
			assert.equal(await startReason(page), ADD_AREA);
			// the reason Start waits stands out in the game's own red for what went wrong, in bold
			assert.deepEqual(
				await read(
					page,
					".start-reason",
					`(() => {
        const probe = document.createElement('span');
        probe.style.color = 'var(--verdict-wrong)';
        element.append(probe);
        const red = getComputedStyle(probe).color;
        probe.remove();
        const style = getComputedStyle(element);
        return [style.color === red, Number(style.fontWeight) >= 700];
      })()`,
				),
				[true, true],
			);
			assert.equal(await lengthReasonExists(page), false);
			assert.deepEqual(await listSizes(page), [3, 4, 5]);
			for (const count of [3, 4, 5]) {
				await click(page, length(count));
				assert.equal(await choice(page), count);
				assert.equal(await startReason(page), ADD_AREA);
				assert.equal(await disabled(page), true);
				assert.ok(
					READY_LINES.includes(await owl(page)),
					"the owl keeps its ready line beside the reason",
				);
			}
			assert.equal(await disabled(page), true);
			await start(page);
			assert.equal(
				await read(page, "#table", "element.dataset.engine"),
				undefined,
			);
			await click(page, chip("generative-ai"));
			await waitFor(
				page,
				`document.querySelector('.start-reason').textContent === ${JSON.stringify(SHORTER_LIST)}`,
			);
			assert.deepEqual(await listSizes(page), [3, 4, 5]);
			assert.equal(await choice(page), 5);
			assert.equal(await disabled(page), true);
			await click(page, length(3));
			assert.equal(await choice(page), 3);
			assert.equal(await disabled(page), false);
			assert.equal(await startReason(page), "");
			assert.deepEqual(
				new Set(await selected(page)),
				new Set(["cost", "generative-ai"]),
			);
			await start(page);
			await waitFor(
				page,
				`document.querySelector('#table[data-engine="collect"][data-opening-deal]') !== null`,
			);
			await waitForReadyTable(page);
			assert.deepEqual(
				await page.js(
					`[...document.querySelectorAll('.seat:not([hidden]) .collect-aim')].map(e=>e.children.length)`,
				),
				[3, 3],
			);
			assert.deepEqual(
				await page.js(
					`[...document.querySelectorAll('.seat:not([hidden]) .hand')].map(e=>e.children.length)`,
				),
				[6, 6],
			);
			assert.equal(
				await read(page, ".heap .deck-left", "Number(element.textContent)"),
				14,
			);
			assert.ok(
				await page.js(
					`document.querySelector('.seat.is-turn .hand .pick:enabled') !== null`,
				),
			);
			assert.deepEqual(page.errors(), []);
		});

		test(`holds Start while decks load and opens only the current draft at ${width}px`, async () => {
			await openTable(page, setup("collect", "containers"), width);
			await hold(page, "deck-generative-ai.js");
			await click(page, chip("generative-ai"));
			await waitFor(page, "window.startCheckHeldParts.length === 1");
			assert.equal(await disabled(page), true);
			assert.equal(
				await read(page, "#set .length", "element.checkVisibility()"),
				false,
			);
			await start(page);
			assert.equal(
				await read(page, "#table", "element.dataset.engine"),
				undefined,
			);
			await click(page, chip("generative-ai"));
			assert.equal(await disabled(page), false);
			await release(page);

			await hold(page, "table.js");
			await start(page);
			await start(page);
			await waitFor(page, "window.startCheckHeldParts.length === 1");
			await click(page, length(3));
			await release(page);
			await waitFor(page, 'document.querySelector("#set").open');
			assert.equal(
				await read(page, "#table", "element.dataset.engine"),
				undefined,
			);

			await start(page);
			await start(page);
			await waitForReadyTable(page);
			assert.deepEqual(
				await page.js(
					`[...document.querySelectorAll('.seat:not([hidden]) .collect-aim')].map(e=>e.children.length)`,
				),
				[3, 3],
			);
			assert.deepEqual(page.errors(), []);
		});

		test(`keeps the chosen list size and explains both ways to enable Start at ${width}px`, async () => {
			await openTable(
				page,
				setup("collect", "containers", "&services=5"),
				width,
			);
			assert.deepEqual(await listSizes(page), [3, 4, 5]);
			assert.equal(await choice(page), 5);
			assert.equal(await disabled(page), true);
			assert.equal(await startReason(page), SHORTER_LIST);
			assert.ok(
				READY_LINES.includes(await owl(page)),
				"the owl keeps its ready line beside the reason",
			);
			assert.equal(await lengthReasonExists(page), false);
			for (const count of [3, 4, 5]) {
				assert.equal(
					await read(
						page,
						length(count),
						"getComputedStyle(element.nextElementSibling).textDecorationLine",
					),
					"none",
				);
				await click(page, length(count));
				assert.equal(await choice(page), count);
				assert.equal(await disabled(page), count === 5);
				assert.equal(await startReason(page), count === 5 ? SHORTER_LIST : "");
			}
			await start(page);
			assert.equal(
				await read(page, "#table", "element.dataset.engine"),
				undefined,
			);
			await click(page, chip("all"));
			await waitFor(page, '!document.querySelector("#start").disabled');
			assert.equal(await choice(page), 5);
			assert.equal(await startReason(page), "");
			assert.notEqual(await owl(page), "");
			await click(page, chip("containers"));
			await waitFor(
				page,
				`document.querySelector('.start-reason').textContent === ${JSON.stringify(SHORTER_LIST)}`,
			);
			assert.equal(await choice(page), 5);
			assert.equal(await disabled(page), true);
			assert.deepEqual(page.errors(), []);
		});
	}
});
