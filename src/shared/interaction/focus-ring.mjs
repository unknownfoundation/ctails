// ---------- the family's focus ring: a ring is the keyboard's alone. The last thing used is remembered (a key, or a
// pointer); focus a script hands back (a layer closed, a dialog shut) after a pointer is marked data-quiet-focus until
// it is left, and the stylesheet draws no ring on it. A part of a site's script (its build.json), before the parts
// that hand focus back ----------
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
