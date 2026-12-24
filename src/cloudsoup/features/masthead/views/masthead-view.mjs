// Move the existing masthead between its phone and desktop places.

export const buildMastheadPlacement = ({
	mastheadElement,
	phoneMastheadSlot,
	sideMastheadSlot,
}) => {
	return {
		writePhoneMasthead() {
			if (mastheadElement.parentNode !== phoneMastheadSlot)
				phoneMastheadSlot.appendChild(mastheadElement);
		},
		writeDesktopMasthead() {
			if (mastheadElement.parentNode !== sideMastheadSlot)
				sideMastheadSlot.insertBefore(
					mastheadElement,
					sideMastheadSlot.firstChild,
				);
		},
	};
};
