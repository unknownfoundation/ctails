import {
	bindViewportResize,
	readViewportWidth,
} from "../../../shared/adapters/screen.mjs";
import { findPhoneDialogClass, findScreenClass } from "./screen-class.mjs";

export const readViewportClass = (root) => root.dataset.screenClass;

// Keep the initial write before styles, so a saved table starts in its actual layout.
function bindScreenClass({
	classes,
	classOf,
	dialogOf,
	readWidth,
	observeResize,
}) {
	const root = document.documentElement;
	const { dialogs } = classes.phone;
	const paintScreenClass = () => {
		const width = readWidth(globalThis);
		root.dataset.screenClass = classOf(width, classes);
		const dialog = dialogOf(width, dialogs);
		if (dialog) root.dataset.phoneDialog = dialog;
		else delete root.dataset.phoneDialog;
	};
	paintScreenClass();
	observeResize(paintScreenClass, globalThis);
}

export const renderScreenClassScript = (classes) =>
	`(${bindScreenClass})({classes:${JSON.stringify(classes)},classOf:${findScreenClass},dialogOf:${findPhoneDialogClass},readWidth:${readViewportWidth},observeResize:${bindViewportResize}})`;
