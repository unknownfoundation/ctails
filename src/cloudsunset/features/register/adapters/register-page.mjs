// Read the register's payload and elements and connect its browser controls.
import {
	DAY_ANNOUNCEMENT_ID,
	DIAL_BACK_ID,
	DIAL_INPUT_ID,
	REGISTER_WORDS_ID,
	ROW,
	ROW_NAME,
} from "../consts/register-selectors.mjs";

let register;

let registerBrowser;

export const readRegister = () => register;

export const readRegisterBrowser = () => registerBrowser;

export const readRegisterSelection = () =>
	readRegisterBrowser().document.querySelector(".section-lists");

export const readGroupDrawings = (browser = globalThis) => [
	...browser.document.querySelectorAll(".section-drawing"),
];

export const readDialDay = () => Number(register.input.value);

export const writeDialDay = (day) => {
	register.input.value = String(day);
};

export const focusDial = () => register.input.focus();

export const bindDialInput = (event, listen) =>
	register.input.addEventListener(event, listen);

export const bindDialBack = (listen) =>
	register.backButton.addEventListener("click", listen);

export const readRegisterPayload = (document) =>
	JSON.parse(document.getElementById(REGISTER_WORDS_ID).textContent);

export const readRegisterElements = (document) => {
	const root = document.documentElement;
	const input = document.getElementById(DIAL_INPUT_ID);
	const backButton = document.getElementById(DIAL_BACK_ID);
	const dial = input.closest(".dial");
	const rows = [...document.querySelectorAll(`main ${ROW}`)];
	return {
		root,
		input,
		backButton,
		dial,
		rows,
		announcementElement: document.getElementById(DAY_ANNOUNCEMENT_ID),
	};
};

// A renamed row already carries both of its names for search.
export const readUnindexedRowNames = (rows) => {
	return rows
		.filter((row) => row.dataset.name === undefined)
		.map((row) => ({ row, name: row.querySelector(ROW_NAME).textContent }));
};

export const bindRegisterPage = (page, browser) => {
	registerBrowser = browser;
	register = Object.freeze(page);
};
