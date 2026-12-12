// The register's live head and open entries are measured at the layout boundaries.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { browser } from "../lib/browser.mjs";
import { PORT, VIEWS, builtAddress } from "./built-address.mjs";

const TOLERANCE = 1;
const SERVICE_SLOTS = 3;
const REGISTER_GROUPS = 5;
const THEMES = ["light", "dark"];
const COMPACT_DESKTOP = { width: 1024, height: 900, wait: VIEWS[0].wait };
const INTERMEDIATE = { width: 768, height: 900, wait: VIEWS[0].wait };
const frames = process.env.SUNSET_LAYOUT_FRAMES;

async function readStops() {
	const dial = document.querySelector("#when");
	const initial = dial.value;
	const next = document.querySelector(".next");
	const following = [...next.parentElement.children].filter(
		(element) =>
			element.compareDocumentPosition(next) &
				Node.DOCUMENT_POSITION_PRECEDING && !element.matches(".sky-background"),
	);
	following.push(document.querySelector("#finder"));
	const box = (element) => {
		const { left, top, width, height } = element.getBoundingClientRect();
		return [left, top + scrollY, width, height];
	};
	const register = document.querySelector("#register");
	const subjects = [next, ...following, register];
	// The result list can gain or lose visible rows as the period labels change. Its start stays put.
	const measure = () =>
		subjects.map((element) =>
			element === register ? box(element).slice(0, -1) : box(element),
		);
	const before = measure();
	const changes = [];
	const counts = new Set();
	const overflow = new Set();
	for (
		let stop = Number(dial.min);
		stop <= Number(dial.max);
		stop += Number(dial.step)
	) {
		dial.value = String(stop);
		dial.dispatchEvent(new Event("input"));
		await new Promise((resolve) => requestAnimationFrame(resolve));
		const measured = measure();
		if (changes.length === 0)
			measured.forEach((value, index) => {
				if (
					value.some(
						(coordinate, edge) =>
							Math.abs(coordinate - before[index][edge]) > 1,
					)
				) {
					const element = subjects[index];
					changes.push({
						stop,
						area: element.id || element.className,
						before: before[index],
						after: value,
					});
				}
			});
		const shown = next.querySelectorAll("li[data-end]:not([hidden])").length;
		counts.add(shown);
		const more = next.querySelector(".next-more");
		if (more && !more.hidden) overflow.add(more.textContent.trim());
	}
	dial.value = initial;
	dial.dispatchEvent(new Event("input"));
	await new Promise((resolve) => requestAnimationFrame(resolve));
	return { changes, counts: [...counts].sort(), overflow: [...overflow] };
}

function readEntry() {
	const links = document.querySelector("#snowball-edge .card .source-links");
	const card = links.closest(".card");
	const box = links.getBoundingClientRect();
	const chips = [...links.querySelectorAll("a")].map((link) => {
		const { left, right, top, width } = link.getBoundingClientRect();
		const style = getComputedStyle(link);
		const leading = getComputedStyle(link, "::before").content;
		const recovery = link.getAttribute("style");
		link.style.inlineSize = "max-content";
		const natural = link.getBoundingClientRect().width;
		if (recovery === null) link.removeAttribute("style");
		else link.setAttribute("style", recovery);
		return {
			top,
			left,
			right,
			width,
			natural,
			leading,
			padding: parseFloat(style.paddingLeft),
		};
	});
	return {
		inRightColumn:
			box.left >= card.getBoundingClientRect().left + card.offsetWidth / 2,
		chips,
		left: box.left,
		right: box.right,
	};
}

function readSchedules() {
	return [...document.querySelectorAll(".sec-lists a")].map((link) => {
		const words = document.createRange();
		words.selectNodeContents(link.querySelector("span"));
		const { left, top, width } = link.getBoundingClientRect();
		const tileWidth = link.parentElement.getBoundingClientRect().width;
		return {
			left,
			top,
			width,
			tileWidth,
			lines: words.getClientRects().length,
		};
	});
}

describe("Cloud Sunset register layout", () => {
	let tab;
	before(async () => {
		tab = await browser(PORT, { settled: true, steady: true });
	});
	after(async () => {
		await tab?.close();
	});

	function lesson(id, title, state, selector, views, check) {
		for (const view of views)
			for (const theme of THEMES) {
				it(`${id} ${title} at ${view.width} in ${theme}`, async () => {
					await tab.send("Emulation.setEmulatedMedia", {
						features: [{ name: "prefers-color-scheme", value: theme }],
					});
					await tab.load(builtAddress("cloudsunset", state), view);
					try {
						await check(view);
					} finally {
						if (frames) {
							await tab.js(
								`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'})`,
							);
							await tab.settle({ holdLoops: true });
							mkdirSync(frames, { recursive: true });
							writeFileSync(
								join(frames, `${id}-${view.width}-${theme}.png`),
								await tab.frame(),
							);
						}
					}
				});
			}
	}

	lesson(
		"FN.08",
		"Next to go and the boxes below it keep their size at every stop",
		"",
		".next",
		VIEWS,
		async () => {
			const { changes, counts, overflow } = await tab.js(`(${readStops})()`);
			assert.deepEqual(changes, []);
			assert.equal(counts.at(-1), SERVICE_SLOTS);
			assert.ok(counts.includes(0));
			assert.deepEqual(overflow, []);
		},
	);

	lesson(
		"FN.09",
		"entry source links fit in the right column at wide widths",
		"#snowball-edge",
		"#snowball-edge .card",
		[...VIEWS, COMPACT_DESKTOP],
		async (view) => {
			const { inRightColumn, chips, left, right } = await tab.js(
				`(${readEntry})()`,
			);
			const wide = view !== VIEWS[0];
			if (wide)
				assert.equal(
					inRightColumn,
					true,
					"the source links are in the right column",
				);
			assert.ok(
				chips.length > 1 &&
					chips.every(
						(chip) =>
							chip.left >= left - TOLERANCE && chip.right <= right + TOLERANCE,
					),
			);
			if (wide) {
				assert.ok(
					chips.every(
						(chip) =>
							chip.leading === "none" &&
							Math.abs(chip.natural - chip.width) <= TOLERANCE,
					),
				);
				assert.ok(
					chips
						.slice(1)
						.some((chip) => Math.abs(chip.top - chips[0].top) <= TOLERANCE),
				);
				if (view === COMPACT_DESKTOP)
					assert.ok(chips.some((chip) => chip.top > chips[0].top + TOLERANCE));
			}
		},
	);

	lesson(
		"E9",
		"the section heads stick and every section, versions included, starts its list on one rail",
		"",
		".sec-versions",
		[VIEWS[1]],
		async () => {
			const groups =
				await tab.js(`[...document.querySelectorAll('#register .sec')].map(section => {
        const head = section.querySelector('.sec-head');
        const list = section.querySelector('.sec-body');
        return {position:getComputedStyle(head).position, listLeft:list.getBoundingClientRect().left};
      })`);
			assert.equal(groups.length, REGISTER_GROUPS);
			assert.ok(
				groups.every((group) => group.position === "sticky"),
				JSON.stringify(groups),
			);
			assert.ok(
				groups.every(
					(group) => Math.abs(group.listLeft - groups[0].listLeft) <= 1,
				),
				JSON.stringify(groups),
			);
			const schedules = await tab.js(
				`[...document.querySelectorAll('.sec-lists a')].map(link => link.textContent.trim())`,
			);
			assert.deepEqual(schedules, [
				"Lambda runtimes",
				"EKS versions",
				"AWS SDKs",
				"Amazon Linux 2",
			]);
		},
	);

	lesson(
		"K6",
		"every group plate with rows counts its shown rows, the quarters ahead too",
		"",
		"#register",
		VIEWS,
		async () => {
			const plates =
				await tab.js(`[...document.querySelectorAll('#register .sub')].filter(sub => sub.checkVisibility())
      .map(sub => ({id:sub.id, count:sub.querySelector('.gplate .sub-n')?.textContent ?? null,
        rows:[...sub.querySelectorAll('.rows > li')].filter(row => row.checkVisibility()).length}))
      .filter(plate => plate.rows > 0)`);
			assert.ok(
				plates.some((plate) => plate.id.startsWith("ends-")),
				JSON.stringify(plates),
			);
			assert.deepEqual(
				plates.filter((plate) => plate.count !== String(plate.rows)),
				[],
			);
		},
	);

	lesson(
		"K5",
		"a press on the logo while its sun still sinks starts nothing, as on the other sites",
		"",
		".mh-large .mh-logo",
		VIEWS,
		async () => {
			const logo = 'document.querySelector(".mh-large .mh-logo")';
			await tab.js(`document.documentElement.classList.add('is-entered')`);
			assert.ok(await tab.press(logo));
			const playing = await tab.js(`(() => {
      const sun=${logo}.querySelector('.mh-sun');
      window.firstSinking=sun.getAnimations()[0];
      return {again:${logo}.classList.contains('is-again'),playing:Boolean(window.firstSinking)};
    })()`);
			assert.deepEqual(playing, { again: true, playing: true });
			assert.ok(await tab.press(logo));
			// a restart would take the class off and put it back, and the sun would carry a new animation
			assert.equal(
				await tab.js(
					`${logo}.querySelector('.mh-sun').getAnimations()[0]===window.firstSinking`,
				),
				true,
			);
		},
	);

	lesson(
		"K4",
		"ended version years open like Ended and make their rows reachable",
		"",
		"#versions-gone-2026",
		VIEWS,
		async () => {
			const year = 'document.querySelector("#versions-gone-2026 details")';
			const summary = year + '.querySelector("summary")';
			const read = () =>
				tab.js(`(() => {
      const year=${year};
      const control=year.querySelector('summary');
      const rows=[...year.querySelectorAll('.rows .row')];
      return {open:year.open,count:Number(control.querySelector('.sub-n').textContent),
        rows:rows.length,shown:rows[0].checkVisibility({contentVisibilityAuto:true})};
    })()`);
			await tab.js(
				`${summary}.scrollIntoView({block:'center',behavior:'instant'})`,
			);
			const closed = await read();
			assert.ok(closed.rows > 0);
			assert.deepEqual(closed, {
				open: false,
				count: closed.rows,
				rows: closed.rows,
				shown: false,
			});
			assert.ok(await tab.press(summary));
			assert.deepEqual(await read(), { ...closed, open: true, shown: true });
			await tab.js(`${summary}.focus()`);
			await tab.key("Enter");
			assert.deepEqual(await read(), closed);
			const search = await tab.js(`${year}.querySelector('.row').dataset.name`);
			await tab.js(`(() => {
      const input=document.querySelector('#q');
      input.value=${JSON.stringify(search)};
      input.dispatchEvent(new Event('input'));
    })()`);
			assert.equal((await read()).open, true);
			await tab.js(`(() => {
      const input=document.querySelector('#q');
      input.value='';
      input.dispatchEvent(new Event('input'));
    })()`);
			assert.deepEqual(await read(), closed);
		},
	);

	lesson(
		"FN.10",
		"schedule links have equal tile widths and keep a label on one line",
		"#lambda-nodejs22-x",
		".sec-lists",
		[...VIEWS, INTERMEDIATE],
		async (view) => {
			const tiles = await tab.js(`(${readSchedules})()`);
			assert.ok(
				tiles.length > 1 &&
					tiles.every(
						(tile) =>
							Math.abs(tile.tileWidth - tiles[0].tileWidth) <= TOLERANCE &&
							tile.width <= tile.tileWidth + TOLERANCE,
					),
				JSON.stringify(tiles),
			);
			assert.ok(
				tiles.every((tile) => tile.lines === 1),
				JSON.stringify(tiles),
			);
			const firstRow = tiles.filter(
				(tile) => Math.abs(tile.top - tiles[0].top) <= TOLERANCE,
			);
			assert.equal(
				firstRow.length > 1,
				view === INTERMEDIATE,
				JSON.stringify(tiles),
			);
		},
	);
});
