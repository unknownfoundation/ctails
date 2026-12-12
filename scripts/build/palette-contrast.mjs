// The reference and its generator measure the same palette pairs.
const HEX_SHORT = 3;
const CHANNELS = [0, 2, 4]; // where each channel starts in six hex digits
const HEX_BASE = 16;
const CHANNEL_MAX = 255;
// WCAG 2.2's relative luminance and contrast ratio
const LINEAR_KNEE = 0.04045;
const LINEAR_SLOPE = 12.92;
const GAMMA_OFFSET = 0.055;
const GAMMA_SCALE = 1.055;
const GAMMA = 2.4;
const WEIGHTS = [0.2126, 0.7152, 0.0722];
const FLARE = 0.05;

const hex = (h) => {
	h = h.replace("#", "");
	if (h.length === HEX_SHORT) h = [...h].map((c) => c + c).join("");
	return CHANNELS.map((i) => parseInt(h.slice(i, i + 2), HEX_BASE));
};
const lum = (h) => {
	const c = hex(h).map((v) => {
		v /= CHANNEL_MAX;
		return v <= LINEAR_KNEE
			? v / LINEAR_SLOPE
			: ((v + GAMMA_OFFSET) / GAMMA_SCALE) ** GAMMA;
	});
	return WEIGHTS.reduce((s, w, i) => s + w * c[i], 0);
};
const calculateContrastRatio = (a, b) => {
	const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
	return (x + FLARE) / (y + FLARE);
};
export { calculateContrastRatio };
