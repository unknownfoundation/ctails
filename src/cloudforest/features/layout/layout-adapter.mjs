import {
	bindViewportResize,
	readScreenCondition,
	readViewportWidth,
} from "../../../shared/adapters/screen.mjs";
import { findPhoneDialogClass, findScreenClass } from "./screen-class.mjs";

// Keep the initial write before styles, so a saved table starts in its actual layout.
const bindScreenClass = ({
	classes,
	conditions,
	classOf,
	dialogOf,
	readWidth,
	readCondition,
	observeResize,
}) => {
	const root = document.documentElement;
	const { dialogs } = classes.phone;
	const paintScreenClass = () => {
		const width = readWidth(globalThis);
		root.dataset.screenClass = classOf(width, classes, (screen) =>
			Object.hasOwn(conditions, screen.name)
				? !readCondition(
						conditions[screen.name].name,
						globalThis,
						Object.values(conditions),
					).matches
				: width < screen.below,
		);
		const dialog = dialogOf(width, dialogs);
		if (dialog) root.dataset.phoneDialog = dialog;
		else delete root.dataset.phoneDialog;
	};
	paintScreenClass();
	observeResize(paintScreenClass, globalThis);
};

export const readViewportClass = (root) => root.dataset.screenClass;

export const renderScreenClassScript = (classes, conditions) =>
	`(${bindScreenClass})({classes:${JSON.stringify(classes)},conditions:${JSON.stringify(conditions)},classOf:${findScreenClass},dialogOf:${findPhoneDialogClass},readWidth:${readViewportWidth},readCondition:${readScreenCondition},observeResize:${bindViewportResize}})`;
