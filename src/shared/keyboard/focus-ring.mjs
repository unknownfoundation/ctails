// Remember the last input so focus returned after a pointer press can omit the keyboard ring.
import { QUIET_FOCUS_ATTRIBUTE } from "../consts/focus.mjs";

let wasKeyboardInput = false;

export const isKeyboardInput = () => wasKeyboardInput;

export const bindFocusRing = () => {
	document.addEventListener(
		"keydown",
		() => {
			wasKeyboardInput = true;
		},
		true,
	);
	document.addEventListener(
		"pointerdown",
		() => {
			wasKeyboardInput = false;
		},
		true,
	);
};

export const applyFocusReturn = (
	control,
	{ quiet = !isKeyboardInput() } = {},
) => {
	if (
		!control ||
		control === control.ownerDocument.body ||
		control.isConnected === false
	)
		return;
	control.toggleAttribute(QUIET_FOCUS_ATTRIBUTE, quiet);
	control.addEventListener(
		"blur",
		() => control.removeAttribute(QUIET_FOCUS_ATTRIBUTE),
		{
			once: true,
		},
	);
	control.focus({ preventScroll: true });
};
