// the results: under the field in the phone's search view; in the main column, in the cards' place, on a desktop
import {
	narrow,
	drop,
	search,
	main,
	mastheadElement,
	phoneMastheadSlot,
	app,
	sideMastheadSlot,
	slot,
} from "../../../adapters/reference-page.mjs";

export function placeSearchResults() {
	if (narrow.matches) {
		if (drop.parentNode !== search) search.appendChild(drop);
	} else if (drop.parentNode !== main) main.insertBefore(drop, main.firstChild);
}

// the masthead and the field: at the head of the side column on a desktop, the field under the masthead; on a phone
// the masthead heads the page, the menu's and the search's buttons at its right, and the field is the search view's
export function placeMasthead(drawer) {
	if (narrow.matches) {
		if (mastheadElement.parentNode !== phoneMastheadSlot)
			phoneMastheadSlot.appendChild(mastheadElement);
		if (search.parentNode !== app) app.insertBefore(search, drawer);
	} else {
		if (mastheadElement.parentNode !== sideMastheadSlot)
			sideMastheadSlot.insertBefore(
				mastheadElement,
				sideMastheadSlot.firstChild,
			);
		if (search.parentNode !== slot) slot.appendChild(search);
	}
}
