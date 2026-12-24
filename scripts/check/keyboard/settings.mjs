// Some authored listeners bridge the shared registry and the product's keyboard rules.
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { COMMAND_PATHS } from "../check-policies/settings.mjs";

export const MANAGER = "src/shared/keyboard/keyboard.mjs";

const CORE = {
	cloudballoon: "adapters/page-elements.mjs",
	cloudforest: "adapters/board-page.mjs",
	cloudsoup: "adapters/reference-page.mjs",
	cloudsunset: "features/register/register.mjs",
};

export const LISTENER_FILES = ["src/shared/keyboard/focus-ring.mjs"];

export const KEYBOARD_EXECUTION_MS = 1000;

export const readKeyboardCorePath = (product) => {
	return `${REPOSITORY_LAYOUT.sourceFolder}/${product}/${CORE[product] ?? COMMAND_PATHS.featuresCoreModule}`;
};
