// Keep one presentation and one queue for this page.
import { bindNotices } from "./bind-notices.mjs";

let pageNotices;

export const readPageNotices = () => pageNotices;

export const bindPageNotices = () => {
	pageNotices = bindNotices(document);
};
