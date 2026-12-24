// The register's live head and open entries are measured at the layout boundaries.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { browser } from "../../shared/support/browser-session.mjs";
import {
	builtAddress,
	PORT,
	VIEWS,
} from "../../shared/support/look/catalogue-page.mjs";
import { openPreviewSession } from "../../shared/support/preview-fixture.mjs";
import { test } from "../../shared/support/register-case.mjs";

const registerStickySectionsAndLogoCases = ({
	registerLayoutCase,
	stepState,
}) => {
	registerLayoutCase({
		id: "sticky-section-rails",
		title:
			"the section heads stick and every section, versions included, starts its list on one rail",
		state: "",
		selector: ".section-versions",
		views: [VIEWS[1]],
		check: async () => {
			const groups =
				await stepState.tab.js(`[...document.querySelectorAll('#register .section')].map(section => {
        const head = section.querySelector('.section-head');
        const list = section.querySelector('.section-body');
        return {position:getComputedStyle(head).position, listLeft:list.getBoundingClientRect().left};
      })`);
			assert.ok(groups.length > 0);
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
		},
	});

	registerLayoutCase({
		id: "logo-no-restart",
		title:
			"a press on the logo while its sun still sinks starts nothing, as on the other sites",
		state: "",
		selector: ".masthead-large .masthead-logo",
		views: VIEWS,
		check: async () => {
			const logo = 'document.querySelector(".masthead-large .masthead-logo")';
			await stepState.tab.js(
				`document.documentElement.classList.add('is-entered')`,
			);
			assert.ok(await stepState.tab.press(logo));
			const playing = await stepState.tab.js(`(() => {
      const sun=${logo}.querySelector('.masthead-sun');
      window.firstSinking=sun.getAnimations()[0];
      return {again:${logo}.classList.contains('is-again'),playing:Boolean(window.firstSinking)};
    })()`);
			assert.deepEqual(playing, { again: true, playing: true });
			assert.ok(await stepState.tab.press(logo));
			// a restart would take the class off and put it back, and the sun would carry a new animation
			assert.equal(
				await stepState.tab.js(
					`${logo}.querySelector('.masthead-sun').getAnimations()[0]===window.firstSinking`,
				),
				true,
			);
		},
	});
};

const registerEndedYearsAndScheduleCases = ({
	registerLayoutCase,
	stepState,
}) => {
	registerLayoutCase({
		id: "ended-year-rows",
		title: "ended version years open like Ended and make their rows reachable",
		state: "",
		selector: "#versions-gone-2026",
		views: VIEWS,
		check: async () => {
			const year = 'document.querySelector("#versions-gone-2026 details")';
			const summary = `${year}.querySelector("summary")`;
			const read = () =>
				stepState.tab.js(`(() => {
      const year=${year};
      const control=year.querySelector('summary');
      const rows=[...year.querySelectorAll('.rows .row')];
      return {open:year.open,count:Number(control.querySelector('.group-count').textContent),
        rows:rows.length,shown:rows[0].checkVisibility({contentVisibilityAuto:true})};
    })()`);
			await stepState.tab.js(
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
			assert.ok(await stepState.tab.press(summary));
			assert.deepEqual(await read(), { ...closed, open: true, shown: true });
			await stepState.tab.js(`${summary}.focus()`);
			await stepState.tab.key("Enter");
			assert.deepEqual(await read(), closed);
			const search = await stepState.tab.js(
				`${year}.querySelector('.row').dataset.name`,
			);
			await stepState.tab.js(`(() => {
      const input=document.querySelector('#find-input');
      input.value=${JSON.stringify(search)};
      input.dispatchEvent(new Event('input'));
    })()`);
			assert.equal((await read()).open, true);
			await stepState.tab.js(`(() => {
      const input=document.querySelector('#find-input');
      input.value='';
      input.dispatchEvent(new Event('input'));
    })()`);
			assert.deepEqual(await read(), closed);
		},
	});

	registerLayoutCase({
		id: "schedule-tile-width",
		title: "schedule links have equal tile widths and keep a label on one line",
		state: "#lambda-nodejs22-x",
		selector: ".section-lists",
		views: [...VIEWS, INTERMEDIATE],
		check: async (view) => {
			const tiles = await stepState.tab.js(`(${readSchedules})()`);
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
	});
};

const TOLERANCE = 1;

const SERVICE_SLOTS = 3;

const COMPACT_DESKTOP = { width: 1024, height: 900, wait: VIEWS[0].wait };

const INTERMEDIATE = { width: 768, height: 900, wait: VIEWS[0].wait };

const frames = process.env.SUNSET_LAYOUT_FRAMES;

const readStops = async () => {
	const dial = document.querySelector("#when");
	const initial = dial.value;
	const next = document.querySelector(".next");
	const following = [...next.parentElement.children].filter(
		(element) =>
			(Math.floor(
				element.compareDocumentPosition(next) /
					Node.DOCUMENT_POSITION_PRECEDING,
			) %
				2) *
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
	return {
		changes,
		counts: [...counts].sort((first, second) => {
			const firstText = String(first);
			const secondText = String(second);
			return Number(firstText > secondText) - Number(firstText < secondText);
		}),
		overflow: [...overflow],
	};
};

const readEntry = () => {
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
};

const readSchedules = () => {
	return [...document.querySelectorAll(".section-lists a")].map((link) => {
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
};

test.describe("Cloud Sunset register layout", () => {
	const browserSession = openPreviewSession(() =>
		browser(PORT, { settled: true, steady: true }),
	);

	test("a disclosure displaces every visible following row on a tall display", async () => {
		const { tab } = browserSession;
		await tab.load(builtAddress("cloudsunset", ""), {
			...VIEWS[1],
			height: 2400,
		});
		const before = await tab.js(`(() => {
			const row = document.querySelector('#cognito-sync');
			row.scrollIntoView({block:'start',behavior:'instant'});
			scrollBy(0,-150);
			const following = [...row.parentElement.parentElement.children].slice(1);
			const visible = following.filter(element => element.getBoundingClientRect().top < innerHeight);
			const knob = row.querySelector('.row-knob');
			const bounds = knob.getBoundingClientRect();
			const centre = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
			window.addEventListener('click', () => {
				window.disclosedRows = {
					opened: row.querySelector('.row-knob').getAttribute('aria-expanded'),
					motion: visible.map(element => ({
						animated: element.classList.contains('is-flip'),
						offset: parseFloat(element.style.getPropertyValue('--flip'))
					}))
				};
			}, {once:true});
			return { count:visible.length, reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
				centre, hit:knob.contains(document.elementFromPoint(centre.x, centre.y)) };
		})()`);
		assert.ok(before.count >= 17, JSON.stringify(before));
		assert.equal(before.reduced, false);
		assert.ok(before.hit);
		// The rows were measured in this viewport; centring the knob would change which rows are visible.
		await tab.page.mouse.click(before.centre.x, before.centre.y);
		const result = await tab.js("window.disclosedRows");
		assert.equal(result.opened, "true");
		assert.equal(result.motion.length, before.count);
		assert.ok(
			result.motion.every(({ animated, offset }) => animated && offset < 0),
			JSON.stringify(result),
		);
	});

	const registerLayoutCase = ({ id, title, state, selector, views, check }) => {
		const createRegisterLayoutViewCase =
			({ view }) =>
			async () => {
				await browserSession.tab.load(builtAddress("cloudsunset", state), view);
				try {
					await check(view);
				} finally {
					if (frames) {
						await browserSession.tab.js(
							`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'})`,
						);
						await browserSession.tab.settle({ holdLoops: true });
						mkdirSync(frames, { recursive: true });
						writeFileSync(
							join(frames, `${id}-${view.width}.png`),
							await browserSession.tab.captureFrame(),
						);
					}
				}
			};
		for (const view of views) {
			test(`${title} at ${view.width}`, createRegisterLayoutViewCase({ view }));
		}
	};

	registerLayoutCase({
		id: "next-to-go-fixed-size",
		title: "Next to go and the boxes below it keep their size at every stop",
		state: "",
		selector: ".next",
		views: VIEWS,
		check: async () => {
			const { changes, counts, overflow } = await browserSession.tab.js(
				`(${readStops})()`,
			);
			assert.deepEqual(changes, []);
			assert.equal(counts.at(-1), SERVICE_SLOTS);
			assert.ok(counts.includes(0));
			assert.deepEqual(overflow, []);
		},
	});

	registerLayoutCase({
		id: "entry-source-column",
		title: "entry source links fit in the right column at wide widths",
		state: "#snowball-edge",
		selector: "#snowball-edge .card",
		views: [...VIEWS, COMPACT_DESKTOP],
		check: async (view) => {
			const { inRightColumn, chips, left, right } = await browserSession.tab.js(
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
	});

	registerStickySectionsAndLogoCases({
		registerLayoutCase,
		stepState: browserSession,
	});

	registerEndedYearsAndScheduleCases({
		registerLayoutCase,
		stepState: browserSession,
	});
});
