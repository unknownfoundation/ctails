// The palette check accepts hexadecimal colours with or without the prefix.
import { getContrast } from "color2k";

export const calculateContrastRatio = (firstColour, secondColour) => {
	const [firstHex, secondHex] = [firstColour, secondColour].map(
		(colour) => "#" + colour.replace("#", ""),
	);

	return getContrast(firstHex, secondHex);
};
