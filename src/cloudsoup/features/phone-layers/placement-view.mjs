export function connectPlacementView({
	app,
	drop,
	drawer,
	main,
	mastheadElement,
	phoneMastheadSlot,
	search,
	sideMastheadSlot,
	slot,
}) {
	return {
		placeResultsInSearch() {
			if (drop.parentNode !== search) search.appendChild(drop);
		},
		placeResultsInMain() {
			if (drop.parentNode !== main) main.insertBefore(drop, main.firstChild);
		},
		placePhoneMastheadAndSearch() {
			if (mastheadElement.parentNode !== phoneMastheadSlot)
				phoneMastheadSlot.appendChild(mastheadElement);
			if (search.parentNode !== app) app.insertBefore(search, drawer);
		},
		placeDesktopMastheadAndSearch() {
			if (mastheadElement.parentNode !== sideMastheadSlot)
				sideMastheadSlot.insertBefore(
					mastheadElement,
					sideMastheadSlot.firstChild,
				);
			if (search.parentNode !== slot) slot.appendChild(search);
		},
	};
}
