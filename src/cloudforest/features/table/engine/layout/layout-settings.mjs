// The immutable input layers are shared by every layout call for a game and screen class.
import { isRecord } from "../../../../../shared/is-record.mjs";
import { buildFrozenRecord } from "../../../../engine/frozen-record.mjs";

/** @typedef {Record<string, unknown>} SettingsLayer */
/** @typedef {SettingsLayer & {screenClasses?: Record<string, SettingsLayer>}} GameLayer */
/** @typedef {SettingsLayer & {games?: Record<string, GameLayer>, screenClasses?: Record<string, SettingsLayer>}} LayoutLayers */
/** @type {WeakMap<LayoutLayers, Map<string|undefined, Map<string|undefined, SettingsLayer>>>} */
const resolvedLayouts = new WeakMap();

/** @param {SettingsLayer} base @param {SettingsLayer} layer @returns {SettingsLayer} */
const buildMergedLayoutLayers = (base, layer) => {
	const entries = Object.entries(layer).map(([key, value]) => {
		const before = base[key];
		return [
			key,
			isRecord(before) && isRecord(value)
				? buildMergedLayoutLayers(before, value)
				: value,
		];
	});
	return { ...base, ...Object.fromEntries(entries) };
};

/** @param {LayoutLayers} settings @param {string} [screenClass] @param {string} [game] */
export const resolveLayoutSettings = (settings, screenClass, game) => {
	let byClass = resolvedLayouts.get(settings);
	if (!byClass) {
		byClass = new Map();
		resolvedLayouts.set(settings, byClass);
	}
	let byGame = byClass.get(screenClass);
	if (!byGame) {
		byGame = new Map();
		byClass.set(screenClass, byGame);
	}
	const cached = byGame.get(game);
	if (cached) return cached;
	const {
		games,
		screenClasses,
		screenBounds: _screenBounds,
		...tableSettings
	} = settings;
	const { screenClasses: gameClasses, ...gameLayer } =
		(game && games?.[game]) || {};
	const classTable = buildMergedLayoutLayers(
		tableSettings,
		(screenClass && screenClasses?.[screenClass]) || {},
	);
	const gameTable = buildMergedLayoutLayers(classTable, gameLayer);
	const resolved = buildMergedLayoutLayers(
		gameTable,
		(screenClass && gameClasses?.[screenClass]) || {},
	);
	const frozen = buildFrozenRecord(structuredClone(resolved));
	byGame.set(game, frozen);
	return frozen;
};
