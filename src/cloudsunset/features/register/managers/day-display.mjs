// A day shown, at once while it is held: the sky (the sun's place, how much of the dated list is still ahead, the
// night), the date, the tiles and the quarters' plates, Next to go, and the days left and the word of every row's
// date, each with the step of how soon it is on that day. moveTo() shows a day and settles the list on it.
import { SHARE_DIGITS } from "../../../consts/scene-precision.mjs";
import { clampLinePosition } from "../../../engine/calendar.mjs";
import { readDayLabel, readRegisterCounts } from "../adapters/count-index.mjs";
import {
	readDialDay,
	readRegister,
	setDialDay,
} from "../adapters/register-page.mjs";
import { fillWord } from "../engine/register-days.mjs";
import { paintDayAnnouncement } from "../views/day-announcement.mjs";
import {
	paintDateAnnotations,
	paintLinePosition,
	paintNextEmpty,
	paintPeriodLabel,
	paintPeriodTile,
	paintPlateUrgency,
	paintSelectedDay,
} from "../views/selected-day.mjs";
import { setCount } from "./counts.mjs";
import { projectDay } from "./day-projection.mjs";
import { settleList } from "./settle-register.mjs";
import { updateRetirementQuestions } from "./web-search.mjs";

let showScene = () => {};

export function connectDayScene(drawScene) {
	showScene = drawScene;
}

export function show(index) {
	const {
		backButton,
		checkedIndex,
		firstPeriodLabel,
		format,
		input,
		isoOf,
		root,
		span,
		words,
	} = readRegister();
	const { countSet, nextNone, nowTexts } = readRegisterCounts();
	const model = projectDay(index);
	paintDateAnnotations(model.annotations);
	updateRetirementQuestions(index);
	paintNextEmpty(nextNone, model.nextCount === 0);

	for (const { binding, passed, count, urgency } of model.tiles) {
		paintPeriodTile(binding, {
			passed,
			urgency,
			label: passed ? words.periodEnded : words.periodEnds,
			labelKey: passed ? words.keys.periodEnded : words.keys.periodEnds,
		});
		setCount(binding.n, count);
		if (binding.g.i === 0)
			paintPeriodLabel(
				binding.when,
				firstPeriodLabel(
					Math.min(index, checkedIndex),
					binding.g.last,
					binding.ownWhen,
				),
			);
	}
	for (const c of countSet) setCount(c, model.gone);
	for (const { binding: plate, urgency } of model.plateUrgencies)
		paintPlateUrgency(plate, urgency);

	paintLinePosition(root, clampLinePosition(index, span).toFixed(SHARE_DIGITS));
	showScene(model.ahead, model.total, words.nightShare);
	paintSelectedDay(
		{
			root,
			input,
			backButton,
			times: nowTexts.map((time) => ({
				time,
				fillDay: readDayLabel(time) === "tile.by",
			})),
		},
		{
			text: format(index),
			day: isoOf(index),
			moved: index !== checkedIndex,
		},
	);
}

export function tellDay(index) {
	const { format, said, words } = readRegister();
	paintDayAnnouncement(said, fillWord(words.asOf, { date: format(index) }));
}

export function moveTo(index) {
	setDialDay(index);
	show(index);
	settleList(index);
}

export function showOpeningDay() {
	show(readDialDay());
	settleList(readDialDay());
}
