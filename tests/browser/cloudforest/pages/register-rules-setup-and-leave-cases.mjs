import assert from "node:assert/strict";
import {
	assertPauseActions,
	readPauseActions,
} from "../support/pause-actions.mjs";
import { examplePositions } from "../support/read-example-positions.mjs";

const registerLeavesDeckOutRulesPageCases = ({
	testAtWidths,
	caseRulesPages,
	openRules,
	liveBindings,
	read,
	near,
	open,
	rows,
}) => {
	testAtWidths(
		"leaves The deck out of every rules page: no deck link and no deck button",
		async (width) => {
			for (const game of caseRulesPages) {
				await openRules(game, width);
				const found =
					await liveBindings.page.js(`({links:document.querySelectorAll('a[href^="deck"]').length,button:document.querySelectorAll('.r-deck').length,
        rules:document.querySelectorAll('.rules-page').length})`);
				assert.deepEqual(found, { links: 0, button: 0, rules: 1 }, game);
			}
		},
	);

	testAtWidths("places examples at the approved rule inset", async (width) => {
		await openRules("last-card", width);
		const examples = await read(examplePositions);
		assert.ok(
			examples.length > 3 &&
				examples.every(
					(row) => row.imageStarts && row.left === examples[0].left,
				),
			JSON.stringify(examples),
		);
	});

	testAtWidths(
		"gives Collect opening and end semantic bullets",
		async (width) => {
			for (const [count, fragment] of [
				[4, ""],
				[4, "#services-9"],
				[3, "#services-3"],
				[5, "#services-5"],
			]) {
				await openRules("collect", width, fragment);
				const lists =
					await liveBindings.page.js(`[...document.querySelectorAll('.rules-page .rules-sections section')].filter(section=>
        section.checkVisibility() && /heading\\.(game|end)$/.test(section.querySelector('h3').dataset.label)).map(section=>
        [...section.querySelectorAll(':scope > ul > li')].map(li=>({words:li.textContent.trim(),box:li.getBoundingClientRect().toJSON()})))`);
				assert.ok(
					lists.length === 2 && lists.every((list) => list.length >= 2),
					JSON.stringify(lists),
				);
				assert.ok(
					lists.every(
						(list) =>
							list.every((item) => item.words && item.box.height > 0) &&
							list
								.slice(1)
								.every((item, i) => near(item.box.top - list[i].box.bottom, 8)),
					),
				);
				assert.match(
					await liveBindings.page.js(
						"document.querySelector('.rules-body:not([hidden]) .rules-lead') && [...document.querySelectorAll('.rules-lead')].find(lead=>lead.checkVisibility()).textContent",
					),
					new RegExp(`Fill the ${count} places`),
				);
			}
		},
	);

	testAtWidths(
		"holds the normal and compact setup foot heights",
		async (width) => {
			for (const query of [
				"?screen=setup&step=players&game=last-card",
				"?screen=setup&step=game&game=last-card",
				"?screen=setup&step=game&game=ladder",
				"?screen=setup&step=game&game=collect",
				"?screen=setup&step=game&game=flash",
			]) {
				await open(query, width);
				const { height } = (await read(rows, ".set-foot"))[0];
				const setupParams = new URLSearchParams(query);
				const compact =
					width === 360 &&
					setupParams.get("step") === "game" &&
					setupParams.get("game") !== "flash";
				assert.ok(near(height, compact ? 71 : 75), `${query} ${height}`);
				const setup = await liveBindings.page.js(`(() => {
        const body=document.querySelector('.set-pages'),foot=document.querySelector('.set-foot');
        const overflow=body.scrollHeight-body.clientHeight,top=foot.getBoundingClientRect().top;
        const groups=[...body.querySelectorAll('.group')].filter(group=>group.checkVisibility());
        const options=groups.map(group=>{
          const heading=group.querySelector(':scope > :is(legend,h4)');
          const choices=[...group.querySelectorAll(':scope > :is(.set-choices,.area-chips,.len-one,.players)')].find(row=>row.checkVisibility());
          if (!heading || !choices) return null;
          return [choices.getBoundingClientRect().top-heading.getBoundingClientRect().bottom,choices.matches('.area-chips')];
        }).filter(Boolean);
        body.scrollTop=body.scrollHeight;
        return {overflow,move:foot.getBoundingClientRect().top-top,options};
      })()`);
				assert.ok(
					near(setup.move, 0) &&
						(width !== 1440 ||
							query !== "?screen=setup&step=players&game=last-card" ||
							setup.overflow <= 1),
					JSON.stringify(setup),
				);
				assert.ok(
					setup.options.length && setup.options.every(([gap]) => near(gap, 8)),
					`${query} ${JSON.stringify(setup.options)}`,
				);
			}
		},
	);
};

const registerOpensNineLabelledChoicesJustCases = ({
	testAtWidths,
	open,
	liveBindings,
	casePlayerTwo,
	read,
	rows,
	near,
	caseDesktop,
	casePhone,
	caseRing0Px3PxPattern,
}) => {
	testAtWidths(
		"opens nine labelled choices for just player two",
		async (width) => {
			await open("?screen=setup&step=players&game=last-card&seats=4", width);
			await liveBindings.page.js(
				`document.querySelector('${casePlayerTwo}').focus()`,
			);
			await liveBindings.page.key("Enter");
			const options = await read(
				rows,
				".portrait-choices:not([hidden]) button",
			);
			assert.equal(options.length, 9);
			assert.ok(
				options.every(
					(option) => near(option.width, 56) && near(option.height, 56),
				),
			);
			const openedFoot = (await read(rows, ".set-foot"))[0];
			const scroll = await liveBindings.page.js(`(() => {
      const reading=document.querySelector('.set-pages');
      const before=reading.scrollTop;
      reading.scrollTop=reading.scrollHeight;
      return reading.scrollTop-before;
    })()`);
			const scrolledFoot = (await read(rows, ".set-foot"))[0];
			assert.ok(
				(width === caseDesktop || scroll > 0) &&
					near(openedFoot.top, scrolledFoot.top) &&
					near(openedFoot.bottom, scrolledFoot.bottom),
			);
			const rowTops = new Set(options.map((option) => option.top));
			assert.equal(rowTops.size > 1, width === casePhone);
			for (const [index, option] of options.entries()) {
				const previous = options[index - 1];
				if (previous && near(option.top, previous.top))
					assert.ok(near(option.left - previous.right, 8));
				assert.ok(option.left >= 0 && option.right <= width);
			}
			const ring = await liveBindings.page.js(
				"getComputedStyle(document.querySelector('.portrait-choices [aria-pressed=true]')).boxShadow",
			);
			assert.match(ring, caseRing0Px3PxPattern);
			await liveBindings.page.key("Escape");
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('.portrait-choices').hidden",
				),
				true,
			);
			assert.ok(
				await liveBindings.page.press(
					`document.querySelector('${casePlayerTwo}')`,
				),
			);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('.portrait-choices').hidden",
				),
				false,
			);
			const selection = await liveBindings.page.js(`(() => {
      const animals=()=>[...document.querySelectorAll('.draw-animal img')].map(img=>img.dataset.animal);
      const before=animals();
      const choices=document.querySelector('.portrait-choices:not([hidden])');
      const blocked=[...choices.querySelectorAll('button:disabled')].map(button=>button.querySelector('.portrait-owner').textContent);
      const labels=[...choices.querySelectorAll('button')].map(button=>button.getAttribute('aria-label'));
      const current=choices.querySelector('[aria-pressed="true"]');
      const focused=current===document.activeElement;
      choices.querySelector('button:not(:disabled,[aria-pressed="true"])').click();
      return {changed:animals().flatMap((animal,i)=>animal===before[i]?[]:[i]),blocked,
        named:labels.every(Boolean) && new Set(labels).size===labels.length,focused,selected:animals()};
    })()`);
			assert.deepEqual(
				{
					changed: selection.changed,
					blocked: selection.blocked,
					named: selection.named,
					focused: selection.focused,
				},
				{ changed: [1], blocked: ["3", "1", "4"], named: true, focused: true },
			);
			await liveBindings.page.js(
				"document.querySelector('.set-next').click(); document.querySelector('.set-back').click()",
			);
			assert.deepEqual(
				await liveBindings.page.js(
					"[...document.querySelectorAll('.draw-animal img')].map(img=>img.dataset.animal)",
				),
				selection.selected,
			);
			assert.equal(new Set(selection.selected).size, 4);
		},
	);
};

const registerOpensCentredEndGameRulesCases = ({
	testAtWidths,
	table,
	collect,
	open,
	liveBindings,
}) => {
	testAtWidths(
		"opens a centred End game, Rules and Play on row from the table",
		async (width) => {
			for (const query of [
				`${table}&turn=2`,
				"?screen=table&game=last-card&state=question",
				"?screen=table&game=ladder&state=your-turn",
				collect,
				"?screen=table&game=flash&state=your-turn",
			]) {
				await open(query, width);
				assert.ok(
					await liveBindings.page.press("document.querySelector('#pause')"),
					query,
				);
				assertPauseActions(
					await liveBindings.page.js(`(${readPauseActions})()`),
					width,
				);
				assert.ok(
					await liveBindings.page.press(
						"document.querySelector('#cover [data-go=resume]')",
					),
					query,
				);
				assert.equal(
					await liveBindings.page.js(
						"document.querySelector('#cover').checkVisibility()",
					),
					false,
					query,
				);
			}
		},
	);
};

export const registerRulesSetupAndLeaveCases = ({
	testAtWidths,
	rulesPages: caseRulesPages,
	openRules,
	read,
	near,
	open,
	rows,
	playerTwo: casePlayerTwo,
	desktop: caseDesktop,
	phone: casePhone,
	ring0Px3PxPattern: caseRing0Px3PxPattern,
	table,
	collect,
	liveBindings,
}) => {
	registerLeavesDeckOutRulesPageCases({
		testAtWidths,
		caseRulesPages,
		openRules,
		liveBindings,
		read,
		near,
		open,
		rows,
	});

	registerOpensNineLabelledChoicesJustCases({
		testAtWidths,
		open,
		liveBindings,
		casePlayerTwo,
		read,
		rows,
		near,
		caseDesktop,
		casePhone,
		caseRing0Px3PxPattern,
	});

	registerOpensCentredEndGameRulesCases({
		testAtWidths,
		table,
		collect,
		open,
		liveBindings,
	});
};
