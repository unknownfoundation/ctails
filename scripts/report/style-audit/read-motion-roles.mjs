// A motion role lets the audit compare duration and travel with the scale’s intent.
export const MOTION_ROLES = {
	"var(--dur-press)": ["ui", "--duration-1", "a press"],
	"var(--dur-drawer)": ["ui", "--duration-3", "the drawer opening (phone)"],
	"var(--dur-register)": [
		"world",
		"--duration-7",
		"the entrance: the two plates come into register",
	],
	"var(--dur-name)": [
		"world",
		"--duration-6",
		"the entrance: the name grows out of its initials",
	],
	"var(--delay-name)": [
		"world",
		"--duration-1",
		"the initials stand together first (a delay)",
	],
	"var(--dur-say)": [
		"world",
		"--duration-4",
		"the feedback arriving under the card",
	],
	"var(--dur-drop)": ["world", "--duration-5", "a sack falls overboard"],
	"var(--dur-part)": ["world", "--duration-6", "the clouds part at the summit"],
	"var(--dur-climb)": ["world", "--duration-5", "the aerostat climbs a layer"],
	"var(--dur-fall)": ["world", "--duration-5", "a layer of cloud falls away"],
	"var(--dur-summit)": [
		"world",
		"--duration-6",
		"the summit: the sky opens, the aerostat grows",
	],
	"var(--stagger)": ["world", "none", "a stagger between clouds (a delay)"],
	"var(--dur-lift)": ["ui", "--duration-2", "a playable card lifts"],
	"var(--dur-veil)": [
		"ui",
		"--duration-3",
		"the board dims under the open question",
	],
	"var(--dur-fan)": ["ui", "--duration-3", "the hand fans"],
	"var(--dur-refuse)": [
		"ui",
		"--duration-3",
		"a card that may not be played refuses",
	],
	"var(--dur-deal)": [
		"world",
		"--duration-6",
		"the entrance of the board: the hand dealt card by card",
	],
	"var(--dur-lay)": ["world", "--duration-4", "a card lands on the pile"],
	"var(--dur-throw)": [
		"world",
		"--duration-5",
		"a card thrown from the hand to the pile",
	],
	"var(--dur-open)": ["ui", "--duration-3", "the question or an entry opens"],
	"var(--dur-turn)": ["world", "--duration-4", "a card turns"],
	"var(--dur-verdict)": ["world", "--duration-4", "the verdict and its stamp"],
	"var(--dur-pass)": [
		"world",
		"--duration-5",
		"the turn passes to the next seat",
	],
	"var(--dur-light)": [
		"world",
		"--duration-6",
		"the light moves to the next seat",
	],
	"var(--dur-signal)": ["ui", "--duration-3", "a signal of the timer"],
	"var(--dur-critter)": [
		"world",
		"--duration-4",
		"a creature of the corners acts",
	],
	"var(--dur-sink)": [
		"world",
		"--duration-7",
		"the entrance: the sun sinks to its place",
	],
	"var(--dur-fill)": [
		"world",
		"--duration-6",
		"the counts fill, one after another",
	],
	"var(--dur-follow)": [
		"ui",
		"--duration-1",
		"the sun follows the hand (a drag answers at once)",
	],
	"var(--dur-night)": [
		"world",
		"--duration-6",
		"night falls as the share left falls",
	],
};
