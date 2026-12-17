// The pile is the point of origin for the throw and its suit choice.
import { focusPlay } from "./focus.mjs";
import { $, table } from "../../../board-page.mjs";
import {
	SUITS_BUTTON,
	SUIT_WINDOW,
	TOP_CARD,
	QUESTION_BODY,
} from "../../../consts/table-markup.mjs";
import { gameData } from "../../../game-tables.mjs";
import { delta } from "./flight-geometry.mjs";
import { animate } from "./motion-lifecycle.mjs";
import { readPixels, readToken } from "./token-reads.mjs";
import { questionWindow } from "./question-window.mjs";

export function openSuitChoice() {
	focusPlay($(SUITS_BUTTON, table));
	fromPile($(SUIT_WINDOW, table));
}
export function openLastCardQuestion(landed) {
	return fromPile(questionWindow, landed, "--last-card-question-time");
}

export function swapLastCardVerdict() {
	return animate(
		$(QUESTION_BODY, questionWindow),
		[{ opacity: 0 }, { opacity: 1 }],
		"--last-card-verdict-time",
		"--e-out",
	);
}

export function foldLastCardQuestion() {
	return animate(
		questionWindow,
		[
			{ transform: "none", opacity: 1 },
			{ transform: "scale(.9)", opacity: 0 },
		],
		"--last-card-fold-time",
		"--e-out",
	);
}

// The suit choice unfolds from the centre card.
function fromPile(el, from, duration = "--dur-open") {
	const pile = $(TOP_CARD, table),
		to = el.getBoundingClientRect();
	from ??= pile?.getClientRects().length ? pile.getBoundingClientRect() : null;
	if (!from?.width) {
		const tb = table.getBoundingClientRect(),
			w = readPixels("--cw-pile");
		from = {
			left: tb.left + tb.width / 2 - w / 2,
			top:
				Math.max(tb.top, 0) +
				Math.min(tb.height, window.innerHeight) / 2 -
				(w * gameData.layout.cardHeightShare) / 2,
			width: w,
			height: w * gameData.layout.cardHeightShare,
		};
	}
	const { x, y, s } = delta(from, to);
	return animate(
		el,
		[
			{
				transform:
					"translate(" +
					x +
					"px," +
					y +
					"px) scale(" +
					s +
					") rotate(" +
					readToken("--open-tilt") +
					")",
				opacity: 0,
			},
			{ transform: "none", opacity: 1 },
		],
		duration,
		"--e-out",
	);
}
