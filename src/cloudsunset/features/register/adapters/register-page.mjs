// Read the register's payload and elements and connect its browser controls.
import { ROW, ROW_NAME } from "../consts/register-selectors.mjs";

let register;
let registerBrowser;

export const readRegister = () => register;
export const readRegisterBrowser = () => registerBrowser ?? globalThis;

export const readRegisterSelection = () =>
	readRegisterBrowser().document.querySelector(".sec-lists");

export const readDialDay = () => Number(register.input.value);
export const setDialDay = (day) => {
	register.input.value = String(day);
};
export const focusDial = () => register.input.focus();
export const onDial = (event, listen) =>
	register.input.addEventListener(event, listen);
export const onBack = (listen) =>
	register.backButton.addEventListener("click", listen);
export const readWideRegister = () =>
	registerBrowser.matchMedia(
		registerBrowser
			.getComputedStyle(register.root)
			.getPropertyValue("--q-register-wide")
			.trim(),
	);
export const listenToWideRegister = (wide, order) =>
	wide.addEventListener("change", order);

export const readRegisterPayload = (document) =>
	JSON.parse(document.getElementById("sunset-words").textContent);

export function readRegisterElements(document) {
	const root = document.documentElement;
	const input = document.getElementById("when");
	const backButton = document.getElementById("back");
	const dial = input.closest(".dial");
	const rows = [...document.querySelectorAll(`main ${ROW}`)];
	return { root, input, backButton, dial, rows };
}

// A renamed row already carries both of its names for search.
export function readUnindexedRowNames(rows) {
	return rows
		.filter((row) => row.dataset.name == null)
		.map((row) => ({ row, name: row.querySelector(ROW_NAME).textContent }));
}

export function connectRegisterPage(page, browser) {
	registerBrowser = browser;
	register = Object.freeze(page);
}
