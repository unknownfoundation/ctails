// Bind the period tile buttons.
import { readRegisterBrowser } from "./register-page.mjs";

export const readPeriodJumps = () =>
	readRegisterBrowser().document.querySelectorAll(".cell-press");

export const bindPeriodJump = (button, move) =>
	button.addEventListener("click", () => move(button.dataset.to));
