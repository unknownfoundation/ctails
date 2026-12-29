import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { podiumMoves } from "../support/podium-moves.mjs";
import { viewsOf } from "../../shared/support/browser-session.mjs";
import { measureQuestionWindow } from "../support/measure-question-window.mjs";

const checkOpenQueryWidthHeightUndefined = async ({
	open,
	query,
	width,
	liveBindings,
	selector,
	enter,
	stepState,
}) => {
	await open({ query, width, height: undefined, wait: 0 });
	await liveBindings.page.settle();
	const controls = await liveBindings.page.js(
		`[...document.querySelectorAll(${JSON.stringify(selector)})].filter(e=>e.checkVisibility({visibilityProperty:true}) && !e.disabled && e.getAttribute('aria-disabled')!=='true' && !e.closest('[inert]')).map(e=>e.id)`,
	);
	const count = controls.length;
	if (new URLSearchParams(query).get("state") === "must-draw")
		assert.ok(controls.includes("draw-card"), query);
	if (!count) {
		const covering = await liveBindings.page.js(
			"Boolean(document.querySelector('#table').dataset.cover)",
		);
		assert.ok(covering, `${query} has no playable control`);
		if (covering)
			assert.ok(
				await liveBindings.page.js(
					"document.querySelector('#pause').checkVisibility()",
				),
				`${query} has no resume`,
			);
	}
	for (let i = 0; i < count; i++) {
		if (i) {
			await open({ query, width, height: undefined, wait: 0 });
			await liveBindings.page.settle();
		}
		await enter(selector, i);
		if (
			await liveBindings.page.js(
				"document.activeElement.matches('.hand li.picked .pick')",
			)
		)
			await enter(".hand li.picked .pick");
		stepState.presses++;
	}
};

const registerKeepsQuestionWindowActionsWholeCases = ({
	open,
	liveBindings,
	questionAddresses,
	enter,
}) => {
	const createKeepsQuestionWindowActionsWholeCase =
		({ query, width, height, expected }) =>
		async () => {
			await open({ query, width, height });
			const problems = await liveBindings.page.js(
				`(${measureQuestionWindow})(${JSON.stringify(expected)})`,
			);
			assert.deepEqual(problems, []);
		};
	for (const [, width, height] of viewsOf("360,768,1280,1440,1280x720")) {
		for (const [query, expected] of Object.entries(questionAddresses))
			test(
				"keeps the question window and its actions whole at " +
					width +
					"×" +
					height +
					" " +
					query,
				createKeepsQuestionWindowActionsWholeCase({
					query,
					width,
					height,
					expected,
				}),
			);
	}
	const createReturnsNextTurnRightCollectAnswerCase =
		({ width }) =>
		async () => {
			await open({ query: "?screen=table&game=collect&state=right", width });
			await enter("#question-window [data-game-go=next]");
			assert.ok(
				await liveBindings.page.js(
					"document.activeElement.matches('#draw-card:enabled')",
				),
			);
		};
	const createReturnsNextTurnWrongCollectAnswerCase =
		({ width }) =>
		async () => {
			await open({ query: "?screen=table&game=collect&state=wrong", width });
			await enter("#question-window [data-game-go=next]");
			assert.ok(
				await liveBindings.page.js(
					"document.activeElement.matches('.seat[aria-current=true] .hand .pick')",
				),
			);
		};
	const createShowsFocusedLastCardVerdictChooseCase =
		({ width }) =>
		async () => {
			await open({ query: "?screen=table&game=last-card&state=picked", width });
			await enter("#question-window .confirm");
			assert.ok(
				await liveBindings.page.js(
					"document.activeElement.id==='question-heading'",
				),
			);
		};
	return {
		createReturnsNextTurnRightCollectAnswerCase,
		createReturnsNextTurnWrongCollectAnswerCase,
		createShowsFocusedLastCardVerdictChooseCase,
	};
};

const registerReturnsNextTurnRightCollectCases = ({
	states,
	open,
	liveBindings,
	enter,
	createReturnsNextTurnRightCollectAnswerCase,
	createReturnsNextTurnWrongCollectAnswerCase,
	createShowsFocusedLastCardVerdictChooseCase,
}) => {
	const createKeepsVisibleFocusEnabledPlayControlCase =
		({ game, width }) =>
		async () => {
			const selector =
				"#table :is(.game-panel,.name-suit,.hand,.deck .stack) button,#question-window .question-panel button";
			const queries = states
				.map((row) => row.state)
				.filter((query) => {
					const p = new URLSearchParams(query);
					return (
						(p.get("game") ?? "last-card") === game &&
						p.get("screen") === "table" &&
						p.has("state")
					);
				});
			let presses = 0;
			const writePresses = (value) => {
				presses = value;
			};
			const readPresses = () => {
				return presses;
			};
			for (const query of queries) {
				await checkOpenQueryWidthHeightUndefined({
					open,
					query,
					width,
					liveBindings,
					selector,
					enter,
					stepState: Object.defineProperties(
						{},
						{
							presses: {
								get: readPresses,
								set: writePresses,
								enumerable: true,
								configurable: true,
							},
						},
					),
				});
			}
			assert.ok(presses > 0, game);
		};
	for (const width of [360, 1440]) {
		test(
			"returns Next turn after a right Collect answer to the deck its refill owes at " +
				width,
			createReturnsNextTurnRightCollectAnswerCase({ width }),
		);
		test(
			"returns Next turn after a wrong Collect answer to the hand of the next seat at " +
				width,
			createReturnsNextTurnWrongCollectAnswerCase({ width }),
		);
		test(
			`shows the focused Last card verdict after Choose at ${width}`,
			createShowsFocusedLastCardVerdictChooseCase({ width }),
		);
		for (const game of ["last-card", "collect", "ladder", "flash"]) {
			test(
				game +
					" keeps visible focus after every enabled play control at " +
					width,
				createKeepsVisibleFocusEnabledPlayControlCase({ game, width }),
			);
		}
	}
};

const registerPlaysPodiumVisibleFocusPressCases = ({
	startFromSetup,
	interruptPlay,
	open,
	liveBindings,
	enterPodiumMove,
}) => {
	const createPlaysPodiumVisibleFocusPressCase =
		({ game, width, query }) =>
		async () => {
			await startFromSetup(game, width);
			await interruptPlay();
			const sequence = podiumMoves(game, query);
			await open({ query, width });
			for (const action of sequence) {
				const shown = await liveBindings.page.js(`(() => {
        const action=${JSON.stringify(action)};
        const controls=[...document.querySelectorAll('#table button,#question-window button')];
        const control=controls.find(button=>{
          const move=button.dataset.suit ? {type:'nameSuit',suit:button.dataset.suit} : button.id==='draw-card' ? {type:'draw'} :
            JSON.parse(button.dataset.move || button.dataset.intent || '{}');
          return button.checkVisibility({visibilityProperty:true}) && !button.disabled && !button.closest('[inert]') &&
            Object.entries(move).every(([key,value])=>action[key]===value) && move.type===action.type;
        });
        document.querySelector('[data-podium-move]')?.removeAttribute('data-podium-move');
        if (control) control.setAttribute('data-podium-move','');
        return Boolean(control);
      })()`);
				assert.ok(shown, `${game} offers ${JSON.stringify(action)}`);
				await enterPodiumMove("[data-podium-move]");
			}
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('#main').dataset.screen",
				),
				"end",
			);
			assert.equal(
				await liveBindings.page.js("document.activeElement.id"),
				"end-heading",
			);
		};
	for (const [game, query, width] of [
		["last-card", "?screen=table&game=last-card&state=your-turn&seats=2", 360],
		["collect", "?screen=table&game=collect&state=your-turn&seats=2", 1440],
	])
		test(
			`${game} plays to its podium with visible focus after every press`,
			createPlaysPodiumVisibleFocusPressCase({ game, width, query }),
		);

	const createPlaysPodiumVisibleFocusPressCase2 =
		({ game }) =>
		async () => {
			const width = game === "flash" ? 360 : 1440;
			await startFromSetup(game, width, { aloud: game === "ladder" });
			await interruptPlay();
			for (let presses = 0; presses < 1000; presses++) {
				if (
					await liveBindings.page.js(
						"document.querySelector('#main').dataset.screen==='end'",
					)
				) {
					assert.ok(presses > 0);
					assert.ok(
						await liveBindings.page.js(
							"document.activeElement.matches('#end-heading')",
						),
					);
					return;
				}
				const next = await liveBindings.page.js(`(() => {
        const table=document.querySelector('#table');
        const available=[...document.querySelectorAll('#table button,#question-window .question-panel button')].filter(b=>b.checkVisibility({visibilityProperty:true}) &&
          !b.disabled && b.getAttribute('aria-disabled')!=='true' && !b.closest('[inert]'));
        const move=b=>JSON.parse(b.dataset.intent||b.dataset.move||'{}');
        const ordered=['next','confirm','show','ask','choose','pay','remove'];
        let control=ordered.map(type=>available.find(b=>move(b).type===type)).find(Boolean);
        control??=available.find(b=>b.matches('#draw-card,[data-game-go=next],.suits button,.hand .pick:has([data-playable]),[data-verdict-pick=right]'));
        control??=available.find(b=>move(b).type==='pick' && move(b).choice==='answer' && b.getAttribute('aria-checked')!=='true');
        control??=available.find(b=>move(b).type==='pick' && b.getAttribute('aria-checked')!=='true');
        control??=available.find(b=>move(b).type==='mark' && move(b).outcome==='right');
        document.querySelector('[data-test-press]')?.removeAttribute('data-test-press');
        if(control) control.setAttribute('data-test-press','');
        return {found:!!control,state:table.dataset.state,phase:table.dataset.gameState,
          cover:table.dataset.cover,focus:document.activeElement.outerHTML.slice(0,180)};
      })()`);
				assert.ok(
					next?.found,
					`${game} has no next press ${JSON.stringify(next)}`,
				);
				await enterPodiumMove("[data-test-press]");
			}
			assert.fail(`${game} did not reach its podium`);
		};
	for (const game of ["ladder", "flash"])
		test(
			`${game} plays to its podium with visible focus after every press`,
			createPlaysPodiumVisibleFocusPressCase2({ game }),
		);
};

export const registerQuestionAndPodiumJourneys = ({
	open,
	questionAddresses,
	enter,
	states,
	startFromSetup,
	interruptPlay,
	enterPodiumMove,
	liveBindings,
}) => {
	const {
		createReturnsNextTurnRightCollectAnswerCase,
		createReturnsNextTurnWrongCollectAnswerCase,
		createShowsFocusedLastCardVerdictChooseCase,
	} = registerKeepsQuestionWindowActionsWholeCases({
		open,
		liveBindings,
		questionAddresses,
		enter,
	});
	registerReturnsNextTurnRightCollectCases({
		states,
		open,
		liveBindings,
		enter,
		createReturnsNextTurnRightCollectAnswerCase,
		createReturnsNextTurnWrongCollectAnswerCase,
		createShowsFocusedLastCardVerdictChooseCase,
	});
	registerPlaysPodiumVisibleFocusPressCases({
		startFromSetup,
		interruptPlay,
		open,
		liveBindings,
		enterPodiumMove,
	});
};
