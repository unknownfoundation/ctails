// Remember the last input so focus returned after a pointer press can omit the keyboard ring.
export let byKey = false;
export function bindFocusRing() {
	document.addEventListener(
		"keydown",
		() => {
			byKey = true;
		},
		true,
	);
	document.addEventListener(
		"pointerdown",
		() => {
			byKey = false;
		},
		true,
	);
}
export function giveBack(el) {
	if (!el || el === document.body || !el.isConnected || !el.focus) return;
	el.toggleAttribute("data-quiet-focus", !byKey);
	el.addEventListener("blur", () => el.removeAttribute("data-quiet-focus"), {
		once: true,
	});
	el.focus({ preventScroll: true });
}
