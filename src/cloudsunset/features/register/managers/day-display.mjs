// A day shown, at once while it is held: the sky (the sun's place, how much of the dated list is still ahead, the
// night), the date, the tiles and the quarters' plates, Next to go, and the days left and the word of every row's
// date, each with the step of how soon it is on that day. showRegisterDay() shows a day and settles the list on it.
import { SHARE_DIGITS } from "../../../consts/scene-precision.mjs";
import { calculateClampedLinePosition } from "../../../engine/calendar.mjs";
import { readDayLabel, readRegisterCounts } from "../adapters/count-index.mjs";
import {
	readDialDay,
	readRegister,
	writeDialDay,
} from "../adapters/register-page.mjs";
import { formatWordSlots } from "../engine/register-days.mjs";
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
import { paintCountValue } from "./counts.mjs";
import { buildDayProjection } from "./day-projection.mjs";
import { showRegisterGroups } from "./settle-register.mjs";
import { applyRetirementQuestions } from "./web-search.mjs";

let showScene = () => {};

export function bindDayScene(drawScene) {
	showScene = drawScene;
}

export function show(index) {
	const {
		backButton,
		checkedIndex,
		buildFirstPeriodLabel,
		format,
		input,
		formatDayIndexIso,
		root,
		span,
		words,
	} = readRegister();
	const { countSet, nextNone, nowTexts } = readRegisterCounts();
	const model = buildDayProjection(index);
	paintDateAnnotations(model.annotations);
	applyRetirementQuestions(index);
	paintNextEmpty(nextNone, model.nextCount === 0);

	for (const { binding, passed, count, urgency } of model.tiles) {
		paintPeriodTile(binding, {
			passed,
			urgency,
			label: passed ? words.periodEnded : words.periodEnds,
			labelKey: passed ? words.keys.periodEnded : words.keys.periodEnds,
		});
		paintCountValue(binding.n, count);
		if (binding.group.i === 0)
			paintPeriodLabel(
				binding.when,
				buildFirstPeriodLabel(
					Math.min(index, checkedIndex),
					binding.group.last,
					binding.ownWhen,
				),
			);
	}
	for (const count of countSet) paintCountValue(count, model.gone);
	for (const { binding: plate, urgency } of model.plateUrgencies)
		paintPlateUrgency(plate, urgency);

	paintLinePosition(
		root,
		calculateClampedLinePosition(index, span).toFixed(SHARE_DIGITS),
	);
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
			day: formatDayIndexIso(index),
			moved: index !== checkedIndex,
		},
	);
}

export function paintCurrentDayAnnouncement(index) {
	const { format, said, words } = readRegister();
	paintDayAnnouncement(
		said,
		formatWordSlots(words.asOf, { date: format(index) }),
	);
}

export function showRegisterDay(index) {
	writeDialDay(index);
	show(index);
	showRegisterGroups(index);
}

export function showOpeningDay() {
	show(readDialDay());
	showRegisterGroups(readDialDay());
}
