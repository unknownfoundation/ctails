// Portraits share one file address across Forest.
import { PORTRAIT_FOLDER } from "../consts/resource-addresses.mjs";

export const formatPortraitAddress = (animal) =>
	`${PORTRAIT_FOLDER}${animal}.svg`;
