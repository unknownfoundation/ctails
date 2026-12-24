// The share of dated entries still ahead governs the height of the sun and the fall of night.
export function calculateDayScene(aheadCount, totalCount, nightShare) {
	const share = totalCount ? aheadCount / totalCount : 0;
	return {
		share,
		rise: Math.sqrt(share),
		night: Math.min(1, Math.max(0, (nightShare - share) / nightShare)),
	};
}

export const resolveDaySceneFlags = (aheadCount, night, nightMark) => ({
	dark: aheadCount === 0,
	atNight: night >= nightMark,
});
