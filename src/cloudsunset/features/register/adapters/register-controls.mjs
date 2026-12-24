// Actions and layout reads from the register's browser controls.
import { readRegisterBrowser } from "./register-page.mjs";

export const readPeriodJumps = () =>
	readRegisterBrowser().document.querySelectorAll(".cell-press");
export const bindPeriodJump = (button, move) =>
	button.addEventListener("click", () => move(button.dataset.to));
export const measureRowLayout = () => {
	const _layoutWidth = readRegisterBrowser().document.body.offsetWidth;
};
