// Keyboard focus keeps its ring. Pointer focus places only the caret.
import { isKeyboardInput } from "../../../../shared/keyboard/focus-ring.mjs";
import {
	bindSearchFocus,
	readSearchControl,
	scrollToSearchField,
} from "../adapters/search-field.mjs";
import {
	paintQuietFocusEnd,
	paintQuietFocus,
} from "../views/search-results.mjs";

export const bindRegisterFocus = (isKeyboard = isKeyboardInput) => {
	const searchField = readSearchControl();
	bindSearchFocus(
		() => {
			paintQuietFocus(searchField, !isKeyboard());
			scrollToSearchField();
		},
		() => paintQuietFocusEnd(searchField),
	);
};
