import { FAMILY_GLOBAL_NAME } from "../../shared/consts/family-global.mjs";
import { pageDocument, root } from "./board-page.mjs";
import { ForestPartError } from "./parts.mjs";

let boardViewsLoad;

export const writeBoardViews = (createViews, view = window) => {
	view[FAMILY_GLOBAL_NAME].forestBoards = createViews();
};

export const readBoardViews = (view = window) =>
	view[FAMILY_GLOBAL_NAME].forestBoards;

export const loadBoardViews = (
	page = pageDocument,
	address = root.dataset.boardViews,
) => {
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
				reject(new ForestPartError(`${address} did not load`));
			};
			page.head.append(script);
		}).catch((error) => {
			boardViewsLoad = null;
			throw error;
		});
	}
	return boardViewsLoad;
};
