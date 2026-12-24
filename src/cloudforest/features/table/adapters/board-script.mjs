import { pageDocument, root } from "../../../board-page.mjs";
import { DEFERRED_BOARD_FILE } from "../../../consts/resource-addresses.mjs";
import { ForestPartError } from "../../../adapters/parts.mjs";

let boardViewsLoad;

export function publishBoardViews(createViews, view = window) {
	view.CTales ??= {};
	view.CTales.forestBoards ??= createViews();
}

export const readBoardViews = (view = window) => view.CTales.forestBoards;

export function loadBoardViews(
	page = pageDocument,
	address = root.dataset?.boardViews || DEFERRED_BOARD_FILE,
) {
	if (!boardViewsLoad) {
		boardViewsLoad = new Promise((resolve, reject) => {
			const script = page.createElement("script");
			script.src = address;
			script.onload = () => {
				script.remove();
				resolve();
			};
			script.onerror = () => {
				script.remove();
				reject(new ForestPartError(address + " did not load"));
			};
			page.head.append(script);
		}).catch((error) => {
			boardViewsLoad = null;
			throw error;
		});
	}
	return boardViewsLoad;
}
