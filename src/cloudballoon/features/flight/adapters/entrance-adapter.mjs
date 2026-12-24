import { readQuizElement } from "../../../adapters/page-elements.mjs";

export const isDesktopEntranceVisible = () =>
	getComputedStyle(readQuizElement(".parting-desktop")).display !== "none";

export const readPhoneEntranceCloud = () =>
	readQuizElement(".parting-cloud-right");

export const readDesktopEntranceCloud = () =>
	readQuizElement(".desktop-parting-cloud-tall");
