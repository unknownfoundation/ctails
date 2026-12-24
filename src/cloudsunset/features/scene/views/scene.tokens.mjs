export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment:
						"the horizon's own geometry, on a phone first (the wider widths' at the file's end)",
				},
				{
					name: "--stage-height",
					$value: "7rem",
				},
				{
					name: "--band-height",
					$value: "2.25rem",
					$description: "each of the three bands above the horizon",
				},
				{
					name: "--sun-diameter",
					$value: "9rem",
				},
				{
					name: "--sun-rise",
					$value: "6.5rem",
					$description:
						"with every end still ahead the sun stands nearly at the top of its stage (6.5 of 7 rem, 9 of 12, 16 of 17), so its sinking has the whole sky to travel.",
				},
				{
					name: "--rest-up",
					$value:
						"calc(var(--rise-fraction) * min(var(--sun-rise), var(--sun-diameter)))",
				},
				{
					$comment:
						"the entrance: the sun starts high, near the top of the sky, and sinks to its place behind the cloud",
				},
				{
					name: "--enter-drop",
					$value: "calc(var(--stage-height) - var(--space-2) - var(--rest-up))",
				},
				{
					name: "--axis-left",
					$value: "1.5rem",
				},
				{
					name: "--axis-right",
					$value: "4.75rem",
				},
				{
					name: "--heron-width",
					$value: "3.25rem",
					$description: "the figure's box",
				},
				{
					name: "--heron-right",
					$value: "var(--gutter)",
				},
				{
					name: "--heron-in",
					$value: "var(--space-4)",
					$description:
						"the scene's heron stands a little in from the line's end, so the late sun passes behind it",
				},
				{
					$comment: "the heron's tilt and reach during a peck",
				},
				{
					name: "--peck-tilt",
					$value: "-35deg",
					$description:
						"the body tips 35° and the neck reaches 110° so the peck reaches the ground.",
				},
				{
					name: "--peck-reach",
					$value: "-110deg",
				},
				{
					name: "--peck-hip",
					$value: "36px 62px",
				},
				{
					name: "--peck-base",
					$value: "27px 50px",
				},
				{
					$comment:
						"the heron in flight, in the drawing's own units (60 x 100): the bird's centre, how far below the standing bird it flies, its wing's root; and how far it flies, out of the window to the left",
				},
				{
					name: "--fly-origin",
					$value: "30px 50px",
				},
				{
					name: "--fly-drop",
					$value: "15px",
					$description:
						"the heron flies 15 of its 100 units lower than it stood, so take-off reads as a launch off the line.",
				},
				{
					name: "--wing-root",
					$value: "28px 48px",
				},
				{
					name: "--fly-away",
					$value: "calc(-100vw - 100%)",
				},
				{
					name: "--masthead-sun-rise",
					$value: "-10px",
					$description:
						"the masthead sun starts 10 of the logo's 64 units up so its sinking is seen.",
				},
				{
					$comment: "the groups' drawings at play, in the drawing's own units",
				},
				{
					name: "--play-rise",
					$value: "-30px",
					$description:
						"as a group's drawing comes into view it plays one short move inside its own drawing: it sinks from 30 units up, slides in from 48 left, rises from 30 below or drops from 26 up.",
				},
				{
					name: "--play-slide",
					$value: "-48px",
				},
				{
					name: "--play-under",
					$value: "30px",
				},
				{
					name: "--play-drop",
					$value: "-26px",
				},
				{
					name: "--turn-origin",
					$value: "80px 70px",
				},
				{
					name: "--cloud-width",
					$value: "4.75rem",
				},
				{
					name: "--cloud-displacement-x",
					$value: "-1.75rem",
					$description:
						"the cloud overhangs the sun's left edge by about two fifths of its own width (1.75 of 4.75 rem, 2.5 of 6.5, 4.5 of 10), so it reads as in front of the sun.",
				},
				{
					name: "--cloud-y",
					$value: "calc(var(--stop-2) - var(--cloud-width) * 3 / 50)",
					$description:
						"Aligns the cloud's flat edge, 3 drawing units above its box bottom, with the stripe",
				},
				{
					name: "--cloud-max",
					$value: "0.8",
					$description:
						"the cloud follows the sun for 80% of the line and then stops.",
				},
				{
					$comment:
						"the stripes that cut the sun near the line, measured up from it: gap, disc, gap, disc ...",
				},
				{
					name: "--stop-1",
					$value: "0.4rem",
				},
				{
					name: "--stop-2",
					$value: "0.85rem",
				},
				{
					name: "--stop-3",
					$value: "1.2rem",
				},
				{
					name: "--stop-4",
					$value: "1.95rem",
				},
				{
					name: "--stop-5",
					$value: "2.2rem",
				},
				{
					name: "--stop-6",
					$value: "3.2rem",
				},
				{
					name: "--stop-7",
					$value: "3.35rem",
				},
				{
					name: "--drawing-width",
					$value: "6rem",
				},
				{
					$comment:
						"the foot's sky in two bands up to its top; the half sun, at its highest, clear inside it",
				},
				{
					name: "--close-sky",
					$value: "calc(var(--band-height) + var(--space-5))",
				},
				{
					name: "--close-height",
					$value: "calc(var(--space-6) + var(--close-sky))",
				},
				{
					name: "--close-sun",
					$value: "8rem",
				},
			],
		},
		{
			$comment: "from a tablet's width on: the scene and the sun larger",
		},
		{
			selector: ":root",
			media: "(--condition-small-screen)",
			tokens: [
				{ name: "--stage-height", $value: "12rem" },
				{ name: "--band-height", $value: "3rem" },
				{ name: "--sun-diameter", $value: "13rem" },
				{ name: "--sun-rise", $value: "9rem" },
				{ name: "--cloud-width", $value: "6.5rem" },
				{ name: "--cloud-displacement-x", $value: "-2.5rem" },
				{ name: "--axis-left", $value: "var(--space-7)" },
				{ name: "--axis-right", $value: "7rem" },
				{ name: "--heron-width", $value: "var(--space-8)" },
			],
		},
		{
			$comment:
				"from a desktop's width on: the words and the scene at their largest",
		},
		{
			selector: ":root",
			media: "(--condition-desktop)",
			tokens: [
				{ name: "--stage-height", $value: "17rem" },
				{ name: "--band-height", $value: "3.75rem" },
				{ name: "--sun-diameter", $value: "22rem" },
				{ name: "--sun-rise", $value: "16rem" },
				{ name: "--axis-left", $value: "8rem" },
				{ name: "--axis-right", $value: "10rem" },
				{ name: "--heron-width", $value: "5.5rem" },
				{ name: "--heron-right", $value: "3.5rem" },
				{ name: "--heron-in", $value: "var(--space-6)" },
				{ name: "--cloud-width", $value: "10rem" },
				{ name: "--cloud-displacement-x", $value: "-4.5rem" },
				{ name: "--stop-1", $value: "0.6rem" },
				{ name: "--stop-2", $value: "1.2rem" },
				{ name: "--stop-3", $value: "1.75rem" },
				{ name: "--stop-4", $value: "2.75rem" },
				{ name: "--stop-5", $value: "3.15rem" },
				{ name: "--stop-6", $value: "4.6rem" },
				{ name: "--stop-7", $value: "4.85rem" },
				{ name: "--drawing-width", $value: "10rem" },
				{ name: "--close-sun", $value: "12rem" },
			],
		},
	],
};
