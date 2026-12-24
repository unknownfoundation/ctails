// Keyboard focus keeps its ring. Pointer focus places only the caret.
import { isKeyboardInput } from "../../../../shared/keyboard/focus-ring.mjs";
import {
	onSearchFocus,
	readSearchControl,
	scrollToSearchField,
} from "../adapters/search-field.mjs";
import {
	paintQuietFocusEnd,
	paintQuietFocus,
} from "../views/search-results.mjs";

export function bindRegisterFocus(isKeyboard = isKeyboardInput) {
	const searchField = readSearchControl();
	onSearchFocus(
		() => {
			paintQuietFocus(searchField, !isKeyboard());
			scrollToSearchField();
		},
		() => paintQuietFocusEnd(searchField),
	);
}
