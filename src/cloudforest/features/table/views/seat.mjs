// The plate keeps the player’s list beside the rest of their standing.
import { SEAT_PORTRAIT_SIZE } from "../../../config/seat-portraits.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { markedPlace } from "./score.mjs";

const FOUR = "four";
const FIRST = 1;

const portrait = (animal, PORTRAITS) =>
	`<span class="portrait"><img src="${PORTRAITS}${animal}.svg" alt="" width="${SEAT_PORTRAIT_SIZE}" height="${SEAT_PORTRAIT_SIZE}"></span>`;

function plate(
	s,
	p,
	{ T, renderFigureMark, use, PORTRAITS, findPlayer, resolvePlayerWordKey },
) {
	const me = findPlayer(s.player);
	const place = s.place[FOUR],
		first = place === FIRST ? " first" : "";

	const animalKey = "review.animals." + me?.animal;
	const name = `<b id="n${p}" data-label="${resolvePlayerWordKey(me)}">${T(resolvePlayerWordKey(me))}</b>`;
	const animal = `<span class="visually-hidden" data-label="seat.portrait" data-label-fill='{"animal":{"label":"${animalKey}"}}'>${T("seat.portrait", { animal: T(animalKey) })}</span>`;
	return `    <div class="plate">
      <span class="portraits">${portrait(me?.animal, PORTRAITS)}<span class="pl${first}" hidden aria-hidden="true" data-sample ${renderFigureMark(place)}>${place}</span></span>
      <div class="who" data-sample>${T("seat.withPortrait", { name, portrait: animal })}</div>
      <div class="stand" data-sample><p class="pts"><span class="place${first}" data-places="${formatHtmlText(JSON.stringify(s.place))}">${markedPlace(place, T)}</span><span class="score" id="rung-${p}"></span><span class="answer-counts"></span><span class="hand-count" id="hand-count-${p}"></span></p></div>
      <ul class="collect-aim plate-bar" aria-label="${T("collect.aim")}" hidden></ul>
      <span class="rung-bar plate-bar" hidden><progress aria-labelledby="n${p} rung-${p}"></progress></span>
      <button class="hand-toggle" type="button" aria-labelledby="n${p}" aria-describedby="hand-count-${p}" aria-controls="hand-${p}" aria-expanded="false">${use("i-next")}</button>
    </div>`;
}

function handItem(
	h,
	turn,
	{ T, findTableCard, buildHandFace, assembleCard, card },
) {
	const written = findTableCard(h.card) ?? {},
		c = buildHandFace(h, written) ?? assembleCard(written);
	const attrs =
		(h.state ? ` class="${h.state}"` : "") +
		(h.play ? ` data-card="${h.play}"` : "");
	const face = card(c, { playable: turn && h.playable });
	const inner = turn
		? `<button class="pick" type="button">${face}${h.playable ? `<span class="visually-hidden" data-label="card.playable">${T("card.playable")}</span>` : ""}</button>`
		: face;
	return `      <li${attrs}>${inner}</li>`;
}

function seat(s, i, markup) {
	const { T, findPlayer, resolvePlayerWordKey } = markup;
	const p = i + 1,
		turn = i === 0,
		me = findPlayer(s.player);
	return `  <section class="seat${turn ? " is-turn" : ""}" data-at="${s.at}" data-p="${p}" aria-labelledby="n${p}">
${plate(s, p, markup)}
    <ul class="hand" id="hand-${p}" tabindex="0" aria-label="${T("seat.hand", { name: T(resolvePlayerWordKey(me)) })}">
${s.hand.map((h) => handItem(h, turn, markup)).join("\n")}
    </ul>
  </section>

`;
}

export const renderSeats = (markup) =>
	markup.SEATS.map((row, index) => seat(row, index, markup)).join("");
