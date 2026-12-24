// The immutable input layers are shared by every layout call for a game and screen class.
/** @typedef {Record<string, unknown>} SettingsLayer */
/** @typedef {SettingsLayer & {screenClasses?: Record<string, SettingsLayer>}} GameLayer */
/** @typedef {SettingsLayer & {games?: Record<string, GameLayer>, screenClasses?: Record<string, SettingsLayer>}} LayoutLayers */
/** @type {WeakMap<LayoutLayers, Map<string|undefined, Map<string|undefined, SettingsLayer>>>} */
const resolvedLayouts = new WeakMap();

/** @param {unknown} value @returns {value is SettingsLayer} */
const isLayoutRecord = (value) =>
	value !== null && typeof value === "object" && !Array.isArray(value);

/** @param {SettingsLayer} base @param {SettingsLayer} layer @returns {SettingsLayer} */
function buildMergedLayoutLayers(base, layer) {
	const entries = Object.entries(layer).map(([key, value]) => {
		const before = base[key];
		return [
			key,
			isLayoutRecord(before) && isLayoutRecord(value)
				? buildMergedLayoutLayers(before, value)
				: value,
		];
	});
	return { ...base, ...Object.fromEntries(entries) };
}

/** @param {LayoutLayers} settings @param {string} [screenClass] @param {string} [game] */
export function resolveLayoutSettings(settings, screenClass, game) {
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
		...table
	} = settings;
	const { screenClasses: gameClasses, ...gameLayer } =
		(game && games?.[game]) || {};
	const classTable = buildMergedLayoutLayers(
		table,
		(screenClass && screenClasses?.[screenClass]) || {},
	);
	const gameTable = buildMergedLayoutLayers(classTable, gameLayer);
	const resolved = buildMergedLayoutLayers(
		gameTable,
		(screenClass && gameClasses?.[screenClass]) || {},
	);
	byGame.set(game, resolved);
	return resolved;
}
