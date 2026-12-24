// The plate keeps the player’s list beside the rest of their standing.
import { SEAT_PORTRAIT_SIZE_PX } from "../../../config/seat-portraits.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderMarkedPlace } from "./score.mjs";

const FOUR = "four";
const FIRST = 1;

const renderPortrait = (animal, portraits) =>
	`<span class="portrait"><img src="${portraits}${animal}.svg" alt="" width="${SEAT_PORTRAIT_SIZE_PX}" height="${SEAT_PORTRAIT_SIZE_PX}"></span>`;

function renderSeatPlate(
	seat,
	seatNumber,
	{
		renderWord,
		renderFigureMark,
		use,
		portraits,
		findPlayer,
		resolvePlayerWordKey,
	},
) {
	const player = findPlayer(seat.player);
	const place = seat.place[FOUR],
		first = place === FIRST ? " first" : "";

	const animalKey = `review.animals.${player?.animal}`;
	const name = `<b id="name-${seatNumber}" data-label="${resolvePlayerWordKey(player)}">${renderWord(resolvePlayerWordKey(player))}</b>`;
	const animal = `<span class="visually-hidden" data-label="seat.portrait" data-label-fill='{"animal":{"label":"${animalKey}"}}'>${renderWord("seat.portrait", { animal: renderWord(animalKey) })}</span>`;
	return `    <div class="plate">
      <span class="portraits">${renderPortrait(player?.animal, portraits)}<span class="place-mark${first}" hidden aria-hidden="true" data-sample ${renderFigureMark(place)}>${place}</span></span>
      <div class="who" data-sample>${renderWord("seat.withPortrait", { name, portrait: animal })}</div>
      <div class="stand" data-sample><p class="points"><span class="place${first}" data-places="${formatHtmlText(JSON.stringify(seat.place))}">${renderMarkedPlace(place, renderWord)}</span><span class="score" id="rung-${seatNumber}"></span><span class="answer-counts"></span><span class="hand-count" id="hand-count-${seatNumber}"></span></p></div>
      <ul class="collect-aim plate-bar" aria-label="${renderWord("collect.aim")}" hidden></ul>
      <span class="rung-bar plate-bar" hidden><progress aria-labelledby="name-${seatNumber} rung-${seatNumber}"></progress></span>
      <button class="hand-toggle" type="button" aria-labelledby="name-${seatNumber}" aria-describedby="hand-count-${seatNumber}" aria-controls="hand-${seatNumber}" aria-expanded="false">${use("icon-next")}</button>
    </div>`;
}

function renderHandItem(
	handCard,
	turn,
	{ renderWord, findTableCard, buildHandFace, buildAssembledCard, card },
) {
	const written = findTableCard(handCard.card) ?? {},
		handFace = buildHandFace(handCard, written) ?? buildAssembledCard(written);
	const attributes =
		(handCard.state ? ` class="${handCard.state}"` : "") +
		(handCard.play ? ` data-card="${handCard.play}"` : "");
	const face = card(handFace, { playable: turn && handCard.playable });
	const inner = turn
		? `<button class="pick" type="button">${face}${handCard.playable ? `<span class="visually-hidden" data-label="card.playable">${renderWord("card.playable")}</span>` : ""}</button>`
		: face;
	return `      <li${attributes}>${inner}</li>`;
}

function renderSeat(seat, i, markup) {
	const { renderWord, findPlayer, resolvePlayerWordKey } = markup;
	const seatNumber = i + 1,
		turn = i === 0,
		player = findPlayer(seat.player);
	return `  <section class="seat${turn ? " is-turn" : ""}" data-at="${seat.at}" data-seat="${seatNumber}" aria-labelledby="name-${seatNumber}">
${renderSeatPlate(seat, seatNumber, markup)}
    <ul class="hand" id="hand-${seatNumber}" tabindex="0" aria-label="${renderWord("seat.hand", { name: renderWord(resolvePlayerWordKey(player)) })}">
${seat.hand.map((handCard) => renderHandItem(handCard, turn, markup)).join("\n")}
    </ul>
  </section>

`;
}

export const renderSeats = (markup) =>
	markup.seats.map((row, index) => renderSeat(row, index, markup)).join("");
