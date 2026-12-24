// Remember the last input so focus returned after a pointer press can omit the keyboard ring.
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
export const applyFocusReturn = (control) => {
	if (
		!control ||
		control === document.body ||
		!control.isConnected ||
		!control.focus
	)
		return;
	control.toggleAttribute("data-quiet-focus", !isKeyboardInput());
	control.addEventListener(
		"blur",
		() => control.removeAttribute("data-quiet-focus"),
		{
			once: true,
		},
	);
	control.focus({ preventScroll: true });
};
