export default {
	productId: "cloudsunset",
	// The date dial begins this many calendar months before the register's check day.
	windowMonths: 24,
	// The nearest urgency step includes ends up to this many days away.
	nearDays: 60,
	// The middle urgency step extends to this day count, with later ends marked far.
	midDays: 180,
	// The soonest upcoming ends fill at most this many Next to go cards.
	nextToGoCount: 3,
	// The sky begins darkening when this share of dated entries still lies ahead.
	nightShare: 0.3,
	// These names retain their published digits during locale validation.
	namesWithFigures: [
		"Amazon Linux 2",
		"Source Serif 4",
		"SIL Open Font License 1.1",
		"CC BY-SA 4.0",
	],
};
