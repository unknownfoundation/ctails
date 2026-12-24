export default {
	// A two-year look back beside the ends still to come.
	windowMonths: 24,
	// Ends within two months are near, within six months middle, later far, so the urgency marks split the coming half-year.
	nearDays: 60,
	// The middle urgency step extends to this day count, with later ends marked far.
	middleDays: 180,
	// The three soonest ends keep Next to go a short glance list.
	nextToGoCount: 3,
	// Four upcoming period tiles leave space beside the gone tile.
	periodTileCount: 4,
	// The sky starts to darken once 30% of dated ends are still ahead, so the sunset deepens over the register's last stretch.
	nightShare: 0.3,
	// These names retain their published digits during locale validation.
	namesWithFigures: [
		"Amazon Linux 2",
		"Source Serif 4",
		"SIL Open Font License 1.1",
		"CC BY-SA 4.0",
	],
};
