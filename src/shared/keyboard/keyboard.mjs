// Native controls keep their own keys. A page can supply the current layer or action as its state changes.
const keyActions = new Map();
const keyObservers = [];
const keyFocusObservers = [];
let closePageLayer, findPageMainAction;
export const bindKeyAction = (action, runAction) => {
	keyActions.set(action, runAction);
};
export const bindKeyboardInput = (observe) => {
	keyObservers.push(observe);
};
export const bindKeyboardFocus = (observe) => {
	keyFocusObservers.push(observe);
};
export const bindPageLayerCloser = (close) => {
	closePageLayer = close;
};
export const bindPageMainAction = (findAction) => {
	findPageMainAction = findAction;
};

const findTopKeyWindow = () => {
	return (
		document.activeElement?.closest("dialog:modal") ??
		[...document.querySelectorAll("dialog:modal")].at(-1)
	);
};

export const findVisibleMainAction = (scope) => {
	return [...scope.querySelectorAll("[data-page-main]")].find((control) =>
		control.checkVisibility({ visibilityProperty: true }),
	);
};

const pageKeyActions = {
	closeTopLayer: (event) => {
		const dialog = findTopKeyWindow();

		if (dialog?.requestClose && dialog.contains(document.activeElement)) {
			event.preventDefault();
			dialog.requestClose();
		} else if (!dialog && closePageLayer?.()) {
			event.preventDefault();
		}
	},
	pressMainAction: (event) => {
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
		const action = dialog
			? findVisibleMainAction(dialog)
			: findPageMainAction?.();

		if (typeof action === "function") {
			event.preventDefault();
			action();

			return;
		}
		if (
			!action ||
			// biome-ignore lint/security/noSecrets: These public selectors identify a disabled control.
			action.matches(':disabled, [aria-disabled="true"]') ||
			!action.checkVisibility({ visibilityProperty: true })
		)
			return;
		event.preventDefault();
		action.click();
	},
};

export const hasKeyModifier = (event) =>
	Boolean(event.isComposing || event.altKey || event.ctrlKey || event.metaKey);

export const bindKeyboard = (
	familyKeyboard,
	productKeyboard,
	registerProductActions = () => undefined,
) => {
	for (const { action } of familyKeyboard) {
		if (!Object.hasOwn(pageKeyActions, action))
			throw new Error(`Unknown family keyboard action "${action}"`);
	}
	registerProductActions();
	for (const { action } of productKeyboard) {
		if (!keyActions.has(action))
			throw new Error(`Unregistered product keyboard action "${action}"`);
	}

	document.addEventListener("keydown", (event) => {
		for (const observe of keyObservers) observe(event);
		if (event.defaultPrevented || hasKeyModifier(event)) return;
		if (event.key === "Tab")
			for (const moveFocus of keyFocusObservers) moveFocus(event);
		if (event.defaultPrevented) return;

		const family = familyKeyboard.find((binding) =>
			binding.keys.includes(event.key),
		);

		if (family) {
			pageKeyActions[family.action](event);

			return;
		}
		for (const binding of productKeyboard) {
			if (binding.keys.includes(event.key))
				keyActions.get(binding.action)(event);
		}
	});
};
