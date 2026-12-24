// Versioned browser storage keys preserve the scope of each product's state.
export const FOREST_GAME_KEY =
	/^cloudforest\.(?:current-table-key|game\.current|(?:game|table-checkpoint)\.v[1-9]\d*\.(?:<game>|last-card|ladder|collect|flash))$/;
export const FOREST_SETTINGS_KEY = /^cloudforest\.settings\.v[1-9]\d*$/;
export const STORED_KEY =
	/['"]((?:cloudforest\.(?:game|table-checkpoint|current-table-key|settings|answered)|cloudballoon\.answered)(?:[.a-z0-9-]*)|sound)['"]/g;
