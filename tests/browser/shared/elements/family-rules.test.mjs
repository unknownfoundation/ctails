// Measure window, reference and keyboard rules on the built public sites.
import {
	registerFamilyWindowCases,
	TOLERANCE,
} from "../support/family-window-observations.mjs";
import { openFamilyRulePreview } from "../support/look/family-rule-preview.mjs";
import { VIEWS } from "../support/look/built-pages.mjs";
import { registerRemainingFamilyObservations } from "../support/remaining-family-observations.mjs";
import assert from "node:assert/strict";
import { test } from "../support/register-case.mjs";
import { iconAppearance } from "../support/look/read-icon-appearance.mjs";

const registerSoupUsesWhiteInkedSearchCases = ({ view, current, open }) => {
	if (!process.env.CTALES_PLAYWRIGHT)
		registerFamilyWindowCases(view, current, open);

	test(`Soup uses white inked Search the web buttons at ${view.width}`, async () => {
		const { tab } = current();
		await open("cloudsoup", "databases/amazon-aurora/index.html", view);
		const look = await tab.js(`(() => {
        return { marks: document.querySelectorAll('.soup-service .section-source').length, webSearch: [...document.querySelectorAll('[data-web-search]')].map(link => {
          const { color, backgroundColor } = getComputedStyle(link);
          return [color, backgroundColor];
        }) };
      })()`);
		assert.ok(look.webSearch.length);
		assert.ok(
			look.webSearch.every(
				([ink, face]) =>
					ink === "rgb(16, 19, 28)" && face === "rgb(255, 255, 255)",
			),
			JSON.stringify(look.webSearch),
		);
		assert.equal(look.marks, 0);
	});

	test(`source links keep focus and selection room at ${view.width}`, async () => {
		const { tab } = current();
		for (const [site, address, selector] of [
			["cloudsoup", "databases/amazon-aurora/index.html", ".source-list-link"],
			["cloudsunset", "index.html?dialog=about", "#about .source-link"],
		]) {
			await open(site, address, view);
			const look = await tab.js(`(() => {
          const link = document.querySelector(${JSON.stringify(selector)});
          const text = link.querySelector('.source-address, :scope > span') ?? link;
          link.focus({ focusVisible: true });
          getSelection().selectAllChildren(text);
          const style = getComputedStyle(text);
          return { ratio: parseFloat(style.lineHeight) / parseFloat(style.fontSize), selected: String(getSelection()),
            outline: Math.max(parseFloat(style.outlineWidth), parseFloat(getComputedStyle(link).outlineWidth)),
            decoration: style.boxDecorationBreak };
        })()`);
			assert.ok(
				Math.abs(look.ratio - LINK_LEADING) < LEADING_TOLERANCE,
				`${site} ${JSON.stringify(look)}`,
			);
			assert.ok(
				look.selected.length && look.outline > 0,
				`${site} ${JSON.stringify(look)}`,
			);
			assert.equal(look.decoration, "clone", site);
		}
	});

	test(`the card says Facts at ${view.width}`, async () => {
		const { tab } = current();
		await open(
			"cloudsoup",
			"analytics/amazon-kinesis-data-streams/index.html",
			view,
		);
		assert.equal(
			await tab.js('document.querySelector(".facts h3").textContent.trim()'),
			"Facts",
		);
	});

	test(`Soup retains its four mark colours at ${view.width}`, async () => {
		const { tab } = current();
		await open("cloudsoup", "compute/amazon-ec2-auto-scaling/index.html", view);
		const colors =
			await tab.js(`Array.from(document.querySelectorAll('.side-area:not(.is-current)[data-cycle]')).map(row => row.dataset.cycle).filter((cycle, index, all) => all.indexOf(cycle) === index).sort().map(cycle => getComputedStyle(document.querySelector(
        '.side-area:not(.is-current)[data-cycle="' + cycle + '"] .cycle-mark')).backgroundColor)`);
		assert.deepEqual(colors, [
			"rgb(255, 212, 0)",
			"rgb(42, 110, 0)",
			"rgb(31, 109, 194)",
			"rgb(196, 55, 26)",
		]);
	});
};

const registerButtonWordsAreCentredWithinCases = ({ view, current, open }) => {
	test(`button words are centred within 1 px at ${view.width}`, async () => {
		const { tab } = current();
		const examples = [
			[
				"cloudsoup",
				"databases/amazon-aurora/index.html",
				"[data-web-search]",
				":scope > span",
			],
			["cloudballoon", "index.html?screen=question", ".choice", ".choice-text"],
			[
				"cloudballoon",
				"index.html?screen=setup",
				"#dialog-set .action-button",
				":scope > span",
			],
			[
				"cloudforest",
				"index.html?screen=end&game=last-card",
				"#end .action-button",
				":scope > span",
			],
			[
				"cloudsunset",
				"index.html?dialog=about",
				"#about .dialog-sheet-actions .action-button",
				":scope > span",
			],
		];
		for (const [site, address, control, label] of examples) {
			await open(site, address, view);
			const measured = await tab.js(
				`(${labelOffsets})(${JSON.stringify(control)},${JSON.stringify(label)})`,
			);
			assert.ok(measured.length, `${site} ${control}`);
			const offsets = measured.filter((line) => line.offset > TOLERANCE);
			assert.deepEqual(offsets, [], `${site} ${control}`);
		}
	});

	test(`registered service icons keep their frames and artwork at ${view.width}`, async () => {
		const { tab } = current();
		for (const [site, address, selector] of [
			[
				"cloudsoup",
				"databases/amazon-aurora/index.html",
				".service-head .well img",
			],
			[
				"cloudballoon",
				"index.html?screen=home",
				".quiz-icons .service-icon img",
			],
			[
				"cloudforest",
				"index.html?screen=table&game=collect&state=" +
					(view.width === VIEWS[0].width ? "your-turn" : "question"),
				'.icon-backing img[src*="/aws/"]',
			],
			["cloudsunset", "index.html", '.row img[src*="/aws/"]'],
		]) {
			await open(site, address, view);
			const icons = await tab.js(
				`(${iconAppearance})(${JSON.stringify(selector)})`,
			);
			assert.ok(icons.length, site);
			assert.deepEqual(
				icons.filter(
					(icon) =>
						!icon.hasPixels ||
						icon.effect !== "none" ||
						icon.frameEffect !== "none" ||
						icon.opacity !== "1" ||
						icon.clip !== "none" ||
						!icon.contained ||
						icon.radius <= 0,
				),
				[],
				site,
			);
		}
	});
};

const registerBalloonForestKeepAnsweredOutcomeCases = ({
	view,
	current,
	open,
}) => {
	test(`Balloon and Forest keep the answered outcome at full contrast at ${view.width}`, async () => {
		const { tab } = current();
		for (const [site, address, selector] of [
			[
				"cloudballoon",
				"index.html?screen=question&state=wrong",
				".has-verdict .verdict-say",
			],
			[
				"cloudforest",
				"index.html?screen=table&game=last-card&state=wrong",
				"#question-window .verdict",
			],
		]) {
			await open(site, address, view);
			await tab.settle();
			const opacity =
				await tab.js(`[...document.querySelectorAll(${JSON.stringify(selector)})]
          .filter(node => node.checkVisibility()).map(node => {
            let opacity = 1;
            for (let parent = node; parent; parent = parent.parentElement) opacity *= Number(getComputedStyle(parent).opacity);
            return opacity;
          })`);
			assert.ok(opacity.length, `${site} has a visible outcome`);
			assert.ok(
				opacity.every((value) => value === 1),
				`${site} outcome keeps its full palette contrast`,
			);
		}
	});

	test(`Forest keeps the turn cue and game pieces inside the board stacking context at ${view.width}`, async () => {
		const { tab } = current();
		await open(
			"cloudforest",
			"index.html?screen=table&game=last-card&state=question",
			view,
		);
		const paint = await tab.js(`(() => {
        const board = document.querySelector('.table');
        const pieces = [...document.querySelectorAll('.seat .hand, .pile')];
        const cue = board.querySelector('.seat.is-turn .plate');
        return { isolated: getComputedStyle(board).isolation, inside: pieces.length > 1 && pieces.every(piece => board.contains(piece)),
          cue: cue?.checkVisibility(), opacity: cue && Number(getComputedStyle(cue).opacity) };
      })()`);
		assert.deepEqual(paint, {
			isolated: "isolate",
			inside: true,
			cue: true,
			opacity: 1,
		});
	});

	test(`Soup keeps its footer order and opens About at ${view.width}`, async () => {
		const { tab } = current();
		await open("cloudsoup", "storage/index.html", view);
		const actions =
			await tab.js(`[...document.querySelectorAll('.foot :is(a[href],button)')]
        .map(action=>[...action.querySelectorAll(':scope > span:not(.visually-hidden)')].map(word=>word.textContent.trim()).join(''))`);
		assert.deepEqual(actions, [
			"Made by the Unknown Foundation",
			"About this page",
		]);
		await tab.js("document.querySelector('.foot .foot-maker').focus()");
		await tab.key("Tab");
		assert.ok(await tab.js("document.activeElement.matches('.foot button')"));
		assert.ok(await tab.press("document.querySelector('.foot button')"));
		assert.ok(
			await tab.js(
				"Boolean(document.querySelector('#about[open] .about-sheet-body'))",
			),
		);
	});

	test(`the four Sunset schedules centre their words and outward marks at ${view.width}`, async () => {
		const { tab } = current();
		await open("cloudsunset", "index.html", view);
		const schedules =
			await tab.js(`[...document.querySelectorAll('.section-lists a.source-link')].map(link=>{
        const words=document.createRange();
        words.selectNodeContents(link.querySelector(':scope > span'));
        const label=words.getBoundingClientRect();
        const mark=link.querySelector('svg')?.getBoundingClientRect();
        const box=link.getBoundingClientRect();
        return {name:link.textContent.trim(),href:link.href,target:link.target,
          offset:mark ? Math.abs((Math.min(label.left,mark.left)+Math.max(label.right,mark.right)-box.left-box.right)/2) : null};
      })`);
		assert.equal(schedules.length, SCHEDULE_COUNT);
		for (const { name, href, target, offset } of schedules) {
			assert.match(href, HTTPS_PATTERN, name);
			assert.equal(target, "_blank", name);
			assert.ok(
				offset !== null && offset <= TOLERANCE,
				`${name} offset ${offset}`,
			);
		}
	});
};

const registerSpaceTypesFieldAdvancesBalloonCases = ({
	view,
	current,
	open,
}) => {
	test(`Space types in a field and advances Balloon's answered question outside it at ${view.width}`, async () => {
		const { tab } = current();
		await open("cloudballoon", "index.html?screen=question&state=wrong", view);
		assert.equal(
			await tab.js('document.querySelector(".world").dataset.state'),
			"wrong",
		);
		const before = await tab.js(`(() => {
        const card = document.querySelector('.question.is-current');
        return { id: card.dataset.question, number: Number(card.querySelector('.counter').textContent.match(/Question ([0-9]+)/)[1]) };
      })()`);
		assert.ok(before.id && Number.isInteger(before.number));
		await tab.js(`(() => {
        const field = document.createElement('input');
        field.id = 'space-test';
        document.body.append(field);
        field.focus();
      })()`);
		await tab.key(" ");
		assert.equal(
			await tab.js('document.getElementById("space-test").value'),
			" ",
		);
		assert.equal(
			await tab.js('document.querySelector(".world").dataset.state'),
			"wrong",
		);
		await tab.js('document.getElementById("space-test").remove()');
		await tab.key(" ");
		assert.equal(
			await tab.js('document.querySelector(".world").dataset.state'),
			"question",
		);
		const after = await tab.js(`(() => {
        const card = document.querySelector('.question.is-current');
        return { id: card.dataset.question, counter: card.querySelector('.counter').textContent };
      })()`);
		assert.ok(after.id && after.id !== before.id);
		assert.match(
			after.counter,
			new RegExp(`Question ${before.number + 1} of `),
		);
	});
};

const HTTPS_PATTERN = /^https:/;

const SCHEDULE_COUNT = 4;

const LINK_LEADING = 1.9;

const LEADING_TOLERANCE = 0.01;

const labelOffsets = (selector, labelSelector) => {
	const controls = [...document.querySelectorAll(selector)].filter((control) =>
		control.checkVisibility({
			visibilityProperty: true,
			opacityProperty: true,
		}),
	);
	return controls.flatMap((control) => {
		const target = control.querySelector(labelSelector) ?? control;
		const range = document.createRange();
		const box = control.getBoundingClientRect();
		const axis = (box.left + box.right) / 2;
		const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
		const lines = new Map();
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			if (
				!node.textContent.trim() ||
				node.parentElement.matches(
					"svg *, .visually-hidden, [aria-hidden=true]",
				)
			)
				continue;
			range.selectNodeContents(node);
			for (const part of range.getClientRects()) {
				if (!(part.width && part.height)) continue;
				const previous = lines.get(part.top) ?? part;
				lines.set(part.top, {
					left: Math.min(part.left, previous.left),
					right: Math.max(part.right, previous.right),
				});
			}
		}
		// The words and outward mark are centred as one group.
		if (control.matches(".source-link, .web-search-mark")) {
			const mark = control.querySelector("svg").getBoundingClientRect();
			const bounds = [...lines.values(), mark];
			const left = Math.min(...bounds.map((line) => line.left));
			const right = Math.max(...bounds.map((line) => line.right));
			return [
				{
					label: target.textContent.trim(),
					offset: Math.abs((left + right) / 2 - axis),
				},
			];
		}
		return [...lines.values()].map(({ left, right }) => ({
			label: target.textContent.trim(),
			offset: Math.abs((left + right) / 2 - axis),
		}));
	});
};

test.describe("Family rules on built pages", () => {
	const { current, open } = openFamilyRulePreview();
	for (const view of VIEWS) {
		registerSoupUsesWhiteInkedSearchCases({ view, current, open });

		registerButtonWordsAreCentredWithinCases({ view, current, open });

		registerBalloonForestKeepAnsweredOutcomeCases({ view, current, open });

		registerSpaceTypesFieldAdvancesBalloonCases({ view, current, open });
	}
});

registerRemainingFamilyObservations();
