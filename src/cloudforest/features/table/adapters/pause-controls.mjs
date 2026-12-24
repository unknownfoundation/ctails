import { END_GAME, PAUSE_ART, PLAY_COVER } from "../consts/table-markup.mjs";

const PAUSE_OWL = ".pause-owl";

export const readPausePointer = (event) =>
	event.target.closest?.("#pause,#lamp,#" + END_GAME);

export const readEndControl = (page) => page.getElementById(END_GAME);

export const readPauseHeading = (page) => page.getElementById("cover-h");

export const readPauseOwl = (cover, findElement) =>
	findElement(PAUSE_OWL, cover);

export const readInteractiveTarget = (event) =>
	event.target.closest?.(
		"a[href],button,input,textarea,select,summary,[contenteditable]",
	);

export const isLeaveShowing = (leave) => leave.open;

export const readPauseArt = (cover, findElement) =>
	findElement(PAUSE_ART, cover);

export function readPauseCoverControls({ page, table, findElement }) {
	return {
		cover: findElement(PLAY_COVER, table),
		leave: page.getElementById("leave"),
	};
}

export function writePauseCoverListeners(cover, leave, { resume, wake }) {
	leave.addEventListener("cancel", (event) => {
		event.preventDefault();
		resume();
	});
	cover.addEventListener("click", (event) => {
		if (event.target.closest(PAUSE_OWL)) wake();
		else if (!event.target.closest(PAUSE_ART + ", .pause-actions")) resume();
	});
}

export const readLeaveOwl = (page) => page.getElementById("leave-owl");
export const readLeaveAction = (leave) => leave.querySelector("[autofocus]");
