import { findElement } from "../../adapters/core.mjs";

export const isDesktopEntranceVisible = () =>
	getComputedStyle(findElement(".parting-desktop")).display !== "none";
export const readPhoneEntranceCloud = () => findElement(".parting-cloud-right");
export const readDesktopEntranceCloud = () =>
	findElement(".desktop-parting-cloud-tall");
