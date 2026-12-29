import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { buildLadderReviewPosition as ladderReview } from "../../../../src/cloudforest/build/review-states/ladder-review.mjs";
import { buildFlashReviewPosition as flashReview } from "../../../../src/cloudforest/build/review-states/flash-review.mjs";

const prepareActingSeats = ({ liveBindings }) => {
	const actingSeats = {
		// The seat whose question is open keeps the active plate until the answer window closes.
		"last-card": {
			"your-turn": "turn",
			"ace-answered": "turn",
			question: "turn",
			picked: "turn",
			"answer-shown": "turn",
			right: "turn",
			wrong: "turn",
			"time-up": "turn",
			"question&pause=pressed": null,
		},
		ladder: {
			"your-turn": true,
			question: true,
			"answer-shown": true,
			"rung-up": true,
			"rung-down&seats=3": true,
			"rung-same": true,
			"time-up": true,
		},
		collect: {
			"your-turn": "turn",
			question: "turn",
			"answer-shown": "turn",
			right: "turn",
			"must-draw": "turn",
			wrong: "turn",
			"time-up": "turn",
		},
		flash: {
			"your-turn": true,
			question: true,
			"answer-shown": true,
			"right&seats=1": true,
			"time-up": true,
			"question&pause=pressed": null,
		},
	};

	const assertActingSeat = async (expected, query) => {
		const rendered = await liveBindings.page.js(`(() => {
      const table=document.querySelector('#table');
      const swatch=document.createElement('i');
      swatch.style.color='var(--gold)';
      table.append(swatch);
      const gold=getComputedStyle(swatch).color;
      swatch.remove();
      const seats=[...table.querySelectorAll('.seat')].flatMap(row=>{
        const portraits=[...row.querySelectorAll('.portrait')].filter(portrait=>portrait.checkVisibility({visibilityProperty:true}));
        if (!portraits.length) return [];
        const plate=getComputedStyle(row.querySelector('.plate'));
        return [{id:row.dataset.seat,current:row.hasAttribute('aria-current'),
          outlined:plate.outlineStyle==='solid' && plate.outlineColor===gold && parseFloat(plate.outlineWidth)>0,
          opacity:Number(getComputedStyle(row.querySelector('.portraits')).opacity),
          portraits:portraits.map(portrait=>getComputedStyle(portrait).outlineStyle)}];
      });
      return {seats,flags:table.querySelectorAll('.flag.turn,.flag.ask').length};
    })()`);
		assert.ok(rendered.seats.length, `${query} shows seats`);
		assert.deepEqual(
			rendered.seats.filter((row) => row.current).map((row) => row.id),
			expected ? [expected] : [],
			query,
		);
		assert.deepEqual(
			rendered.seats.filter((row) => row.outlined).map((row) => row.id),
			expected ? [expected] : [],
			query,
		);
		for (const row of rendered.seats) {
			assert.equal(row.opacity, 1, `${query} seat ${row.id}`);
			assert.ok(
				row.portraits.every((outline) => outline === "none"),
				`${query} portrait ${row.id}`,
			);
		}
		assert.equal(rendered.flags, 0, query);
	};
	return { actingSeats, assertActingSeat };
};

const registerLightsActingPlateKeepsPortraitsCases = ({
	open,
	liveBindings,
	assertActingSeat,
	actingSeats,
	enter,
}) => {
	const createLightsActingPlateKeepsPortraitsAlikeCase =
		({ phases, game }) =>
		async () => {
			for (const [phase, seat] of Object.entries(phases)) {
				const query =
					`?screen=table&game=${game}&state=${phase}` +
					(phase === "answer-shown" && game !== "flash"
						? "&answers=aloud"
						: "");
				await open({ query, width: 1280, height: 720 });
				const project = { ladder: ladderReview, flash: flashReview }[game];
				let expected = seat;
				if (seat === true) {
					expected = project(new URLSearchParams(query)).turnSeat;
				} else if (["turn", "neighbour"].includes(seat)) {
					expected = await liveBindings.page.js(`(() => {
          const table=document.querySelector('#table');
          const seats=[...table.querySelectorAll('.seat')].filter(row=>row.checkVisibility()).map(row=>row.dataset.seat);
          const slot=seats.indexOf(table.querySelector('.seat.is-turn').dataset.seat);
          return seats[(slot+${Number(seat === "neighbour")})%seats.length];
        })()`);
				}
				await assertActingSeat(expected, query);
			}
		};
	for (const [game, phases] of Object.entries(actingSeats))
		test(
			game +
				" lights the acting plate and keeps portraits alike in every reviewed phase",
			createLightsActingPlateKeepsPortraitsAlikeCase({ phases, game }),
		);

	test("keeps the Last card plate lit until the answer window closes and announces who goes next", async () => {
		await open({
			query: "?screen=table&game=last-card&state=question",
			width: 1440,
		});
		// the seat that answers (the seat clockwise from the one that threw) is in turn while its question is open, and throws next
		const { playingSeat, answerer } = await liveBindings.page.js(`(() => {
      const seats=[...document.querySelectorAll('#table .seat')].filter(row=>row.checkVisibility()).map(row=>row.dataset.seat);
      const answerer=document.querySelector('#table .seat.is-turn').dataset.seat;
      return {answerer,playingSeat:seats[(seats.indexOf(answerer)+seats.length-1)%seats.length]};
    })()`);
		assert.notEqual(playingSeat, answerer);
		await assertActingSeat(answerer, "answering");
		await enter(
			"#question-window .choice-item button",
			0,
			"document.querySelector('#question-window .confirm:not(:disabled)')",
		);
		await enter(
			"#question-window .confirm",
			0,
			"document.querySelector('#question-window [data-game-go=next]')",
		);
		await assertActingSeat(answerer, "judged");
		const nextSeat = await liveBindings.page.js(
			"JSON.parse(document.querySelector('#question-window [data-game-go=next]').dataset.move).seat",
		);
		assert.equal(nextSeat, answerer);
		assert.ok(
			await liveBindings.page.js(
				`document.querySelector('.question-turn').textContent.includes(document.querySelector('.seat[data-seat="${answerer}"] .who b').textContent)`,
			),
		);
		await enter(
			"#question-window [data-game-go=next]",
			0,
			"document.querySelector('#question-window').hidden",
		);
		await assertActingSeat("3", "next turn");
	});

	test("keeps words whole within each four-seat result row at 360", async () => {
		await open({ query: "?screen=end&game=last-card", width: 360 });
		const names =
			await liveBindings.page.js(`[...document.querySelectorAll('#end .end-seat-name')].map(name=>{
      const cell=name.closest('.end-seat').getBoundingClientRect();
      const text=name.firstChild;
      return {name:name.textContent,whole:[...text.textContent.matchAll(/[^\\s-]+/g)].every(match=>{
        const range=document.createRange();
        range.setStart(text,match.index);range.setEnd(text,match.index+match[0].length);
        const boxes=[...range.getClientRects()];
        return boxes.length===1 && boxes[0].left>=cell.left-1 && boxes[0].right<=cell.right+1;
      })};
    })`);
		assert.equal(names.length, 4);
		assert.ok(
			names.every((row) => row.whole),
			JSON.stringify(names),
		);
		assert.ok(
			await liveBindings.page.js(
				"document.documentElement.scrollWidth<=innerWidth",
			),
		);
	});
};

export const registerActingSeatAndResultJourneys = ({
	open,
	enter,
	opensNewTabPattern: caseOpensNewTabPattern,
	liveBindings,
}) => {
	const { actingSeats, assertActingSeat } = prepareActingSeats({
		liveBindings,
	});

	registerLightsActingPlateKeepsPortraitsCases({
		open,
		liveBindings,
		assertActingSeat,
		actingSeats,
		enter,
	});

	test("renders missed-card links as named family chips", async () => {
		await open({ query: "?screen=end&game=last-card&seats=3", width: 1440 });
		const links =
			await liveBindings.page.js(`[...document.querySelectorAll('.end-miss .source-link')].filter(a=>a.checkVisibility() && a.getBoundingClientRect().width>0).map(a=>({
      label:a.getAttribute('aria-label'),safe:a.target==='_blank' && a.relList.contains('noopener')
    }))`);
		assert.ok(links.length > 1);
		assert.ok(
			links.every((a) => a.safe && caseOpensNewTabPattern.test(a.label)),
		);
	});
};
