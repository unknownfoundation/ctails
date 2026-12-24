// The per-game fields are shared by defaults, the setup draft and saved settings.
import { GAME } from "../consts/game-vocabulary.mjs";

const isCaptionChoice = (value) => typeof value === "boolean";

const fieldChecks = Object.freeze({
	[GAME.lastCard]: { captionShown: isCaptionChoice },
	[GAME.ladder]: {
		height: Number.isSafeInteger,
		captionShown: isCaptionChoice,
	},
	[GAME.collect]: {
		services: (value) => value === undefined || Number.isSafeInteger(value),
	},
	[GAME.flash]: { captionShown: isCaptionChoice },
});

export const selectGameSettingsFields = (game, values) => {
	const checks = Object.hasOwn(fieldChecks, game) && fieldChecks[game];
	return Object.fromEntries(
		Object.entries(values).filter(
			([field]) => checks && Object.hasOwn(checks, field),
		),
	);
};

export const hasValidGameSettingsFields = (tableSettings) => {
	const checks =
		Object.hasOwn(fieldChecks, tableSettings.game) &&
		fieldChecks[tableSettings.game];
	if (
		!(
			checks &&
			Object.entries(checks).every(([field, isValid]) =>
				isValid(tableSettings[field]),
			)
		)
	)
		return false;
	// Collect's retired length and caption fields are still refused on restore.
	return (
		tableSettings.game !== GAME.collect ||
		!(
			Object.hasOwn(tableSettings, "length") ||
			Object.hasOwn(tableSettings, "captionShown")
		)
	);
};
