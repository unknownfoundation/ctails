// Native controls keep their own keys. A page can supply the current layer or action as its state changes.
const keyActions = new Map();
const keyObservers = [];
const keyFocusObservers = [];
let closePageLayer, pageMainAction;
export function onKey(action, run) {
	keyActions.set(action, run);
}
export function observeKeyboardInput(run) {
	keyObservers.push(run);
}
export function onKeyboardFocus(run) {
	keyFocusObservers.push(run);
}
export function onPageLayer(close) {
	closePageLayer = close;
}
export function onPageMainAction(find) {
	pageMainAction = find;
}

function findTopKeyWindow() {
	return (
		document.activeElement?.closest("dialog:modal") ??
		[...document.querySelectorAll("dialog:modal")].at(-1)
	);
}

export function findMainAction(scope) {
	return [...scope.querySelectorAll("[data-page-main]")].find((control) =>
		control.checkVisibility({ visibilityProperty: true }),
	);
}

const pageKeyActions = {
	closeTopLayer(event) {
		const dialog = findTopKeyWindow();
		if (dialog?.requestClose && dialog.contains(document.activeElement)) {
			event.preventDefault();
			dialog.requestClose();
		} else if (!dialog && closePageLayer?.()) {
			event.preventDefault();
		}
	},
	pressMainAction(event) {
		if (
			event.repeat ||
			event.shiftKey ||
			event.target.closest?.(
				"input,textarea,select,[contenteditable],a[href],button,summary",
			)
		)
			return;
		const dialog = findTopKeyWindow();
		// A modal owns Space even when its main action is temporarily unavailable.
		const action = dialog ? findMainAction(dialog) : pageMainAction?.();
		if (typeof action === "function") {
			event.preventDefault();
			action();
			return;
		}
		if (
			!action ||
			action.matches(':disabled, [aria-disabled="true"]') ||
			!action.checkVisibility({ visibilityProperty: true })
		)
			return;
		event.preventDefault();
		action.click();
	},
};

export function bindKeyboard(PAGE_KEYBOARD, KEYBOARD) {
	document.addEventListener("keydown", (event) => {
		for (const observe of keyObservers) observe(event);
		if (
			event.defaultPrevented ||
			event.isComposing ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey
		)
			return;
		if (event.key === "Tab")
			for (const moveFocus of keyFocusObservers) moveFocus(event);
		if (event.defaultPrevented) return;
		const family = PAGE_KEYBOARD.find((binding) =>
			binding.keys.includes(event.key),
		);
		if (family) {
			pageKeyActions[family.action](event);
			return;
		}
		for (const binding of KEYBOARD) {
			if (binding.keys.includes(event.key))
				keyActions.get(binding.action)?.(event);
		}
	});
}
