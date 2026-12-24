// One source mark identifies the configured game rules.
import { GAME } from "../consts/game-vocabulary.mjs";

const CONFIG_FIELDS = "cloudforest/config#";

export const buildRuleSource = (path) => ({ setting: CONFIG_FIELDS + path });

export const buildGameRuleSource = (game, path) =>
	buildRuleSource(`games.${game}.${path}`);

export const renderFlashWorthAttributes = (band) => {
	const { setting } = buildGameRuleSource(
		GAME.flash,
		`pointsByPrintedBand.${band}`,
	);
	return ` data-label="deck.worth" data-label-fill='${JSON.stringify({ n: { setting } })}'`;
};
