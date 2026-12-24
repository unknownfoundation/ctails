// An unavailable sound script leaves the visual quiz usable.
import { FAMILY_GLOBAL_NAME } from "../../shared/consts/family-global.mjs";
import { SOUND_API } from "../consts/quiz-vocabulary.mjs";

export let sound;

export const bindSoundCues = () => {
	sound = window[FAMILY_GLOBAL_NAME]?.[SOUND_API] || {
		play: () => undefined,
		applySoundPreference: () => undefined,
		isOn: () => false,
	};
};
