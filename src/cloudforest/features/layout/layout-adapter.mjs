import {
	observeViewportResize,
	prefersReducedMotion,
	readViewportWidth,
} from "../../../shared/adapters/screen.mjs";
import {
	findPhoneDialogClass,
	findScreenClass,
} from "../../shared/screen-class.mjs";
import { readToken } from "../../adapters/token-reads.mjs";

export const readViewportClass = (root) => root.dataset.screenClass;

export const readReducedMotion = () =>
	prefersReducedMotion(readToken("--q-reduced-motion"));

// Keep the initial write before styles, so a saved table starts in its actual layout.
function installScreenClass(
	classes,
	classOf,
	dialogOf,
	readWidth,
	observeResize,
) {
	const root = document.documentElement;
	const { dialogs } = classes.phone;
	const update = () => {
		const width = readWidth(globalThis);
		root.dataset.screenClass = classOf(width, classes);
		const dialog = dialogOf(width, dialogs);
		if (dialog) root.dataset.phoneDialog = dialog;
		else delete root.dataset.phoneDialog;
	};
	update();
	observeResize(update, globalThis);
}

export const renderScreenClassScript = (classes) =>
	`(${installScreenClass})(${JSON.stringify(classes)},${findScreenClass},${findPhoneDialogClass},${readViewportWidth},${observeViewportResize})`;
