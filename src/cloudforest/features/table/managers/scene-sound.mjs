// The scene supplies cue names; the browser's motion tokens decide their delays.
import {
	EVENT_ANSWER_SHOWN,
	EVENT_COVERED,
	EVENT_LATE,
	EVENT_PICKS_CHANGED,
	EVENT_QUESTION_OPENED,
	EVENT_RESUME_REQUIRED,
	EVENT_RESUMED,
	EVENT_SIGNAL,
	EVENT_SUIT_NAMED,
	EVENT_TICK,
	EVENT_TURN_OPENED,
	EVENT_VERDICT,
	SOUND_CHOOSE,
	SOUND_COUNT,
	SOUND_FLIP,
	VERDICT_LATE,
	VERDICT_RIGHT,
	VERDICT_WRONG,
} from "../../../consts/game-vocabulary.mjs";
import { writeSoundCue } from "../../../adapters/sound-cues.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { CARD_TURN_CUE_NOTE_COUNT } from "../../../config/table-motion.mjs";
import {
	CUE_AFTER_CARD_TURN,
	CUE_AFTER_VERDICT,
} from "../consts/table-vocabulary.mjs";

const NOTE_DURATION_TOKEN = "--sound-note";

const buildCue = (name, after) => ({ name, after });

const buildAnswerShownCues = (tablePosition, isLate) => {
	return isLate
		? []
		: [
				buildCue(tablePosition.flash ? SOUND_FLIP : "confirm"),
				...(tablePosition.lastCard
					? [buildCue("turn", CUE_AFTER_CARD_TURN)]
					: []),
			];
};

const buildVerdictCues = (tablePosition, event, previous) => {
	return event.seatOutcomes
		.filter((row) => row.outcome !== VERDICT_LATE)
		.map((row) => {
			const resolveVerdictCue = () => {
				if (row.outcome === VERDICT_RIGHT) {
					if (tablePosition.ladder) {
						return "climb";
					}
					return VERDICT_RIGHT;
				}
				return VERDICT_WRONG;
			};
			return buildCue(
				resolveVerdictCue(),
				tablePosition.lastCard && !previous?.question?.revealed
					? CUE_AFTER_VERDICT
					: undefined,
			);
		});
};

export const applySceneSoundCues = (cues) => {
	for (const cue of cues) {
		let delay;
		if (cue.after === CUE_AFTER_CARD_TURN) {
			delay = readMilliseconds(NOTE_DURATION_TOKEN) * CARD_TURN_CUE_NOTE_COUNT;
		} else {
			if (cue.after === CUE_AFTER_VERDICT) {
				delay = readMilliseconds("--dur-turn");
			} else {
				delay = 0;
			}
		}
		writeSoundCue(cue.name, delay);
	}
};

export const buildSceneCues = (tablePosition, events, previous) => {
	const isLate =
		tablePosition.question?.judged &&
		tablePosition.results.at(-1)?.outcome === VERDICT_LATE;
	return events.flatMap((event) => {
		switch (event.type) {
			case EVENT_SIGNAL:
				return buildCue(`sig${event.seconds}`);
			case EVENT_PICKS_CHANGED:
				return buildCue(
					previous?.question?.picks.length ? "change" : SOUND_CHOOSE,
				);
			case EVENT_ANSWER_SHOWN:
				return buildAnswerShownCues(tablePosition, isLate);
			case EVENT_VERDICT:
				return buildVerdictCues(tablePosition, event, previous);
			case EVENT_TURN_OPENED:
				return previous && tablePosition.rules.game.handSize
					? [buildCue("pass")]
					: [];
			default: {
				const name = {
					[EVENT_LATE]: "late",
					[EVENT_TICK]: SOUND_COUNT,
					[EVENT_RESUMED]: "resume",
					[EVENT_RESUME_REQUIRED]: "pause",
					[EVENT_COVERED]: "pause",
					[EVENT_QUESTION_OPENED]: "turn",
					[EVENT_SUIT_NAMED]: "suit",
				}[event.type];
				return name ? [buildCue(name)] : [];
			}
		}
	});
};
