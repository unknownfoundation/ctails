import {
	COVER_HEADING_ID,
	END_GAME,
	LAMP_CONTROL,
	LEAVE_DIALOG_ID,
	LEAVE_OWL_ID,
	PAUSE_ART,
	PAUSE_CONTROL,
	PAUSE_OWL_CLASS,
	PLAY_COVER,
} from "../consts/table-markup.mjs";

const PAUSE_OWL = `.${PAUSE_OWL_CLASS}`;

export const readPausePointer = (event) =>
	event.target.closest?.(`${PAUSE_CONTROL},${LAMP_CONTROL},#${END_GAME}`);

export const readEndControl = (page) => page.getElementById(END_GAME);

export const readPauseHeading = (page) => page.getElementById(COVER_HEADING_ID);

export const readPauseOwl = (cover, findElement) =>
	findElement(PAUSE_OWL, cover);

export const readInteractiveTarget = (event) =>
	event.target.closest?.(
		"a[href],button,input,textarea,select,summary,[contenteditable]",
	);

export const isLeaveShowing = (leave) => leave.open;

export const readPauseArt = (cover, findElement) =>
	findElement(PAUSE_ART, cover);

export const readPauseCoverControls = ({ page, table, findElement }) => {
	return {
		cover: findElement(PLAY_COVER, table),
		leave: page.getElementById(LEAVE_DIALOG_ID),
	};
};

export const bindPauseCoverListeners = (cover, leave, { resume, wake }) => {
	leave.addEventListener("cancel", (event) => {
		event.preventDefault();
		resume();
	});
	cover.addEventListener("click", (event) => {
		if (event.target.closest(PAUSE_OWL)) wake();
		else if (!event.target.closest(`${PAUSE_ART}, .pause-actions`)) resume();
	});
};

export const readLeaveOwl = (page) => page.getElementById(LEAVE_OWL_ID);

export const readLeaveAction = (leave) => leave.querySelector("[autofocus]");
