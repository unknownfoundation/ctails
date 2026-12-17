export default {
	licence: "CC BY-SA 4.0",
	files: {
		"drawings/aerostat.svg": {
			is: "the aerostat with the fox in its basket and its two sacks, the burner's flame hidden until a press lights it",
			usedBy: ["flight/views/sky"],
		},
		"drawings/cloud-mirrored.svg": {
			is: "a family cloud with its flat shadow, mirrored: the entrance's left cloud on a phone; its class is set by the code",
			usedBy: ["flight/views/parting-clouds"],
		},
		"drawings/cloud.svg": {
			is: "a family cloud with its flat shadow: the entrance's clouds and the flag's; its class is set by the code",
			usedBy: ["flight/views/parting-clouds", "flight/views/sky"],
		},
		"drawings/foot-scene.svg": {
			is: "a white cloud of the family rising out of the foot into the sky's lightest band, its flat shadow one tone of the sky darker",
			usedBy: ["foot"],
		},
		"drawings/layer.svg": {
			is: "one layer of clouds across the sky, used from the sprite; its layer is set by the code",
			usedBy: ["flight/views/sky"],
		},
		"drawings/letter-tile.svg": {
			is: "the family's grey tile with an area's first letter, for an area without an AWS icon; its letter is set by the code",
			usedBy: ["quiz/views/home"],
		},
		"drawings/masthead-logo.svg": {
			is: "the large masthead's frame for the family's logo, its aerostat in a group of its own; both are set by the code from the shared file",
			usedBy: ["flight/views/masthead"],
		},
		"drawings/sprite.svg": {
			is: "the drawings defined once and used by reference: the family's cloud, the envelope and its mask, the basket, a sack, the three layers of cloud, and the tick and the cross a choice's mark holds once its verdict is told",
			usedBy: ["page", "quiz/views/question"],
		},
		"drawings/sun.svg": {
			is: "the sun: its disc, the small cloud that crosses it on a miss, and its rays, whose path is set by the code",
			usedBy: ["flight/views/sun"],
		},
	},
};
