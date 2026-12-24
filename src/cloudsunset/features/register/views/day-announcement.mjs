// The spoken line stays first so its hidden box cannot affect the register's height.
import { DAY_ANNOUNCEMENT_ID } from "../consts/register-selectors.mjs";

export const renderDayAnnouncement = () =>
	`<p id="${DAY_ANNOUNCEMENT_ID}" class="visually-hidden" aria-live="polite"></p>`;

export const paintDayAnnouncement = (line, text) => {
	line.textContent = text;
};
