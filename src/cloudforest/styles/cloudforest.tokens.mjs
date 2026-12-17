export default {
	$description:
		"Cloud Forest: the board, the setup, the end and the sheet of the deck. A stump at night, flat, in the family's manner.\n   The family's scale comes first in the bundle: every size, space, radius and duration below is named from its steps and adds none.\n   The first block is the one home of colour and of the board's own sizes; the rules below use only it and the scale.\n   One theme: the forest at night. Every shadow is a flat shape set off down and to the right; nothing glows.",
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment: "night and its forest (the manner's Forest palette)",
				},
				{
					name: "--night",
					$value: "#0c1611",
					$type: "color",
				},
				{
					name: "--night-deep",
					$value: "#081009",
					$type: "color",
				},
				{
					name: "--cloud",
					$value: "#1d3b2b",
					$type: "color",
				},
				{
					name: "--green",
					$value: "#3d9b69",
					$type: "color",
				},
				{
					name: "--green-d",
					$value: "#2a6e4a",
					$type: "color",
				},
				{
					$comment:
						"the gold's block (a button's shadow) is parted from its face (the family's rule: \"a lifted face stands at least 2:1\n     off its block\"): the gold on it 2.70:1; the block on the night 3.98:1, on the paper 4.29:1",
				},
				{
					name: "--gold",
					$value: "#efbf55",
					$type: "color",
				},
				{
					name: "--gold-d",
					$value: "#9a6c1a",
					$type: "color",
				},
				{
					name: "--gold-ink",
					$value: "#1b1408",
					$type: "color",
				},
				{
					name: "--ink",
					$value: "#f3ead2",
					$type: "color",
				},
				{
					name: "--ink-muted",
					$value: "#c9bfa4",
					$type: "color",
				},
				{
					$comment:
						"the stump: bark, two ring tones, roots, the flat shadow of a thing lying on wood",
				},
				{
					name: "--wood",
					$value: "#8a5a33",
					$type: "color",
				},
				{
					name: "--wood-d",
					$value: "#7a4a2a",
					$type: "color",
				},
				{
					name: "--bark",
					$value: "#4e2e1a",
					$type: "color",
				},
				{
					name: "--root",
					$value: "#3a2214",
					$type: "color",
				},
				{
					name: "--wood-shadow",
					$value: "#3f2312",
					$type: "color",
				},
				{
					name: "--wood-window-shadow",
					$value: "#8b5639",
					$type: "color",
					$description: "Solid edge on the veiled table and the game chooser.",
				},
				{
					name: "--window-shadow-on-wood",
					$value: "var(--sheet-shadow-offset) var(--wood-shadow)",
				},
				{
					name: "--window-shadow-on-veil",
					$value: "var(--sheet-shadow-offset) var(--wood-window-shadow)",
				},
				{
					name: "--last-card-light-share",
					$value: 0.599,
					$description:
						"Height as a share of the Last card spotlight’s width, read by seats.mjs at every viewport.",
				},
				{
					name: "--lantern-pool-width",
					$value: "190px",
					$description:
						"Width of the lantern's pool of light; its height follows the table's one pool shape.",
				},
				{
					name: "--turn-light-color",
					$value: "color-mix(in srgb, var(--ray) 22%, transparent)",
					$description:
						"The table's one colour of light: the lantern's pool, the seat in turn and every place a press is wanted.",
					$type: "color",
				},
				{
					name: "--table-shade",
					$value: "color-mix(in srgb, var(--night-deep) 26%, transparent)",
					$description: "Fill of the table shade outside the two lights.",
					$type: "color",
				},
				{
					name: "--suit-window-width",
					$value: "324px",
					$description:
						"Width of the family sheet that asks for the next suit.",
				},
				{
					name: "--suit-key-size",
					$value: "64px",
					$description: "Side length of each suit key in the picker.",
				},
				{
					name: "--suit-key-gap",
					$value: "12px",
					$description: "Gap between adjacent keys in the suit picker.",
				},
				{
					name: "--hog-cloud-width",
					$value: "128px",
					$description: "Width of the low cloud around the hedgehog.",
				},
				{
					name: "--hog-cloud-height",
					$value: "91px",
					$description: "Height of the low cloud around the hedgehog.",
				},
				{
					name: "--pause-ground",
					$value: "color-mix(in srgb, var(--night-deep) 90%, transparent)",
					$description: "Ground of the full table pause cover.",
					$type: "color",
				},
				{
					name: "--pause-title-size",
					$value: "64px",
					$description: "Heading on the desktop pause cover.",
				},
				{
					name: "--pause-title-phone",
					$value: "48px",
					$description: "Heading on the phone pause cover.",
				},
				{
					name: "--pause-owl-size",
					$value: "112px",
					$description: "Desktop owl target on the pause cover.",
				},
				{
					name: "--pause-owl-phone",
					$value: "88px",
					$description: "Phone owl target on the pause cover.",
				},
				{
					name: "--pause-owl-clear",
					$value: "32px",
					$description: "Inactive margin around the owl target.",
				},
				{
					name: "--pause-bubble-width",
					$value: "12rem",
					$description: "Maximum width of the owl’s pause speech bubble.",
				},
				{
					name: "--pause-bubble-type",
					$value: "18px",
					$description: "Text size for the owl’s pause speech.",
				},
				{
					name: "--owl-bubble-edge",
					$value: "var(--gold)",
					$description:
						"The edge round every bubble of the owl, at the table and on the pause, the gold of the turn.",
				},
				{
					name: "--pause-peek-first",
					$value: "20s",
					$description: "Lower bound of the seeded wait before the owl peeks.",
				},
				{
					name: "--pause-peek-last",
					$value: "40s",
					$description: "Upper bound of the seeded wait before the owl peeks.",
				},
				{
					name: "--pause-peek-hold",
					$value: "1.6s",
					$description: "Time the sleepy owl holds an eye open.",
				},
				{
					name: "--pause-eye-transition",
					$value: "var(--pause-lid-close)",
					$description: "Default transition of the pause eyelid as it closes.",
				},
				{
					name: "--pause-lid-open",
					$value: "var(--d-1)",
					$description: "Time for the owl to open an eye.",
				},
				{
					name: "--pause-lid-close",
					$value: "var(--d-2)",
					$description: "Time for the owl to close its eye.",
				},
				{
					name: "--game-clock-size",
					$value: "1.25em",
					$description:
						"The elapsed clock under the game’s name, one step above its companion figure.",
				},
				{
					name: "--table-speech-time",
					$value: "8s",
					$description:
						"How long the table owl’s speech stays visible, including its fade.",
				},
				{
					name: "--owl-line-width",
					$value: "var(--owl-speech-width)",
					$description:
						"Available paper width of the table owl’s speech at phone size.",
				},
				{
					name: "--rules-card-phone",
					$value: "2.25rem",
					$description: "Rule card width on a phone.",
				},
				{
					name: "--winner-slot-width",
					$value: "153.6px",
					$description: "Desktop width of a place on the result stage.",
				},
				{
					name: "--winner-stage-width",
					$value: "704px",
					$description: "Width reserved for the podium stage at desktop size.",
				},
				{
					name: "--winner-phone-figure",
					$value: "var(--s-8)",
					$description:
						"Width of the winner’s stump drawing above the phone standings.",
				},
				{
					name: "--winner-head-radius",
					$value: "30px",
					$description:
						"Portrait radius in podium drawing units, read by the ring in game-end.css.",
				},
				{
					name: "--winner-phone-scale",
					$value: "calc(tan(atan2(var(--winner-phone-figure), 140px)))",
					$description:
						"The ratio of the drawn winner to the 140-unit podium SVG, so the ring’s gap reads in page pixels.",
				},
				{
					name: "--award-unit",
					$value: "calc(var(--d-5) / 9)",
					$description:
						"A tenth of a second for each beat of the desktop awards.",
				},
				{
					name: "--winner-moment",
					$value: "var(--d-5)",
					$description: "One hop and ring drawing in the phone results.",
				},
				{
					name: "--winner-rise",
					$value: "10px",
					$description:
						"Height of the first portrait hop on the phone results.",
				},
				{
					name: "--winner-grow",
					$value: "1.08",
					$description: "Scale of the winner’s portrait at the first hop.",
				},
				{
					name: "--winner-curve",
					$value: "var(--e-celebrate)",
					$description: "Easing of the winner’s hop and ring on a phone.",
				},
				{
					name: "--winner-ring-gap",
					$value: "6px",
					$description: "Distance of the winner’s gold ring from the portrait.",
				},
				{
					name: "--winner-ring-width",
					$value: "3px",
					$description: "Stroke of the winner’s ring on phone results.",
				},
				{
					name: "--rules-desktop-type",
					$value: "1.125rem",
					$description: "Body type in the desktop rules sheet.",
				},
				{
					name: "--last-card-flight-time",
					$value: "var(--d-3)",
					$description: "Last card’s flight from the raised card to the pile.",
				},
				{
					name: "--last-card-question-time",
					$value: "520ms",
					$description: "Time from the card landing to the question at rest.",
				},
				{
					name: "--last-card-verdict-time",
					$value: "320ms",
					$description: "Length of the Last card verdict swap.",
				},
				{
					name: "--last-card-effect-time",
					$value: "800ms",
					$description:
						"Length of the Last card question close and penalty transfer.",
				},
				{
					name: "--last-card-fold-time",
					$value: "var(--d-2)",
					$description: "The closing part of the Last card effect.",
				},
				{
					name: "--hedgehog-shadow",
					$value: "4px 4px 0 rgb(0 0 0 / 0.32)",
					$description: "The hedgehog’s shadow on its cloud.",
				},
				{
					name: "--panel-shadow",
					$value: "var(--sheet-shadow-offset) var(--ink)",
				},
				{
					$comment:
						"paper: the service caption, the open question, the sheets; a control on paper stands on its edge block",
				},
				{
					name: "--paper",
					$value: "#fbf6ea",
					$type: "color",
				},
				{
					name: "--paper-d",
					$value: "#e9dcbc",
					$type: "color",
				},
				{
					name: "--paper-edge",
					$value: "#8a7a55",
					$type: "color",
				},
				{
					name: "--paper-ink",
					$value: "#18203a",
					$type: "color",
				},
				{
					name: "--paper-muted",
					$value: "#5a5446",
					$type: "color",
				},
				{
					name: "--chosen",
					$value: "var(--paper-ink)",
					$type: "color",
					$description:
						"the ground of every option the setup has chosen, an area and a setting alike, on both steps; it is never the ground of the main action, which alone wears the accent",
				},
				{
					name: "--chosen-ink",
					$value: "var(--paper)",
					$type: "color",
					$description:
						"the ink on a chosen option's ground (--chosen): 14.9:1",
				},
				{
					name: "--last-card-sign-size",
					$value: "1em",
					$description:
						"Set A arrow width relative to the rank at the card corner.",
				},
				{
					name: "--last-card-joker-sign-size",
					$value: "1.3em",
					$description:
						"The four suit signs on a Joker corner share this width.",
				},
				{
					name: "--collect-icon-radius",
					$value: "0.375rem",
					$type: "dimension",
					$description: "Family service icon frame radius on Collect faces.",
				},
				{
					name: "--icon-back",
					$value: "#ffffff",
					$type: "color",
				},
				{
					$comment: "the four suits: a frame and a darker field",
				},
				{
					name: "--what",
					$value: "#2f7d95",
					$type: "color",
				},
				{
					name: "--what-f",
					$value: "#22627a",
					$type: "color",
				},
				{
					name: "--when",
					$value: "#c07a22",
					$type: "color",
				},
				{
					name: "--when-f",
					$value: "#9a5c14",
					$type: "color",
				},
				{
					name: "--which",
					$value: "#b8492f",
					$type: "color",
				},
				{
					name: "--which-f",
					$value: "#8e3420",
					$type: "color",
				},
				{
					name: "--how",
					$value: "#2f8a5a",
					$type: "color",
				},
				{
					name: "--how-f",
					$value: "#216a43",
					$type: "color",
				},
				{
					name: "--suit-ink",
					$value: "#fbf6ea",
					$type: "color",
				},
				{
					$comment:
						"Correct and incorrect answers use the shared verdict colours. An unanswered card has its own state.",
				},
				{
					name: "--ok",
					$value: "var(--verdict-right)",
				},
				{
					name: "--no",
					$value: "var(--verdict-wrong)",
				},
				{
					name: "--late",
					$value: "var(--bark)",
				},
				{
					$comment: "fireflies and the lantern",
				},
				{
					name: "--ff-on",
					$value: "#e6f08a",
					$type: "color",
				},
				{
					name: "--ff-off",
					$value: "#2c4636",
					$type: "color",
				},
				{
					name: "--glass",
					$value: "#1d3b2b",
					$type: "color",
				},
				{
					name: "--lamp",
					$value: "#241a10",
					$type: "color",
				},
				{
					$comment:
						"the lantern's light, flat, of the fireflies' own cream: one ellipse on the stump, the lantern's glow and the pool under the hand in turn alike, at one share of the cream",
				},
				{
					name: "--ray",
					$value: "var(--ff-on)",
				},
				{
					name: "--pool-a2",
					$value: ".36",
					$type: "number",
					$description:
						"the share of the fireflies' cream that every light on the bark takes: the lantern's glow and the pool under the open hand",
				},
				{
					name: "--breathe-grow",
					$value: "1.06",
					$type: "number",
					$description:
						"How much larger the lantern's glow grows as it breathes.",
				},
				{
					name: "--glass-out",
					$value: "#13261c",
					$type: "color",
					$description: "the glass of a lantern put out",
				},
				{
					$comment:
						"flat shadows of the scene's things: on the stump's wood, and on the night",
				},
				{
					name: "--shade-wood",
					$value: "var(--wood-shadow)",
				},
				{
					name: "--shade-night",
					$value: "var(--night-deep)",
				},
				{
					name: "--crit-sh",
					$value: "var(--shade-wood)",
				},
				{
					$comment: "the creatures of the corners",
				},
				{
					name: "--owl",
					$value: "#c99a35",
					$type: "color",
				},
				{
					name: "--owl-belly",
					$value: "#efbf55",
					$type: "color",
				},
				{
					name: "--eye",
					$value: "#f3ead2",
					$type: "color",
				},
				{
					name: "--pupil",
					$value: "#18203a",
					$type: "color",
				},
				{
					name: "--hog",
					$value: "#8a5a33",
					$type: "color",
				},
				{
					name: "--hog-face",
					$value: "#e3c79a",
					$type: "color",
				},
				{
					name: "--cap",
					$value: "#b8492f",
					$type: "color",
				},
				{
					name: "--cap-2",
					$value: "#efbf55",
					$type: "color",
				},
				{
					name: "--stem",
					$value: "#f3ead2",
					$type: "color",
				},
				{
					$comment:
						"a control on the night (the quiet button there, the foot's too): a green face on a darker green block; lifted, a\n     lighter green (2.17:1 off its block, 3.27:1 off the night; the words on it 4.71:1)",
				},
				{
					name: "--tool",
					$value: "var(--green-d)",
				},
				{
					name: "--tool-edge",
					$value: "var(--cloud)",
				},
				{
					name: "--waiting-brightness",
					$value: "0.8",
					$type: "number",
					$description:
						"the light a waiting seat's hand and earned cards keep: muted by darkening a little, so the stump's art never shows through a card and the cards' colours stay legible",
				},
				{
					name: "--waiting-portrait-opacity",
					$value: "0.7",
					$type: "number",
					$description:
						"the share of its colour a waiting seat's portrait keeps: muted, never so far that the seat reads as disabled",
				},
				{
					$comment:
						"the family's bar dresses itself from data-product (the shared bar.css)",
				},
				{
					$comment:
						"type: Fraunces for the forest's signs, ranks, names and questions; Atkinson Hyperlegible for reading at arm's length",
				},
				{
					name: "--display",
					$value: '"Fraunces", Georgia, "Times New Roman", serif',
					$type: "fontFamily",
				},
				{
					name: "--text",
					$value: '"Atkinson Hyperlegible", system-ui, sans-serif',
					$type: "fontFamily",
				},
				{
					name: "--name-w",
					$value: "13ch",
					$type: "dimension",
					$description: "a player's name: two lines of at most 13 characters",
				},
				{
					$comment:
						"lines: a hairline exists only to hide text for readers' tools; focus is a ring of one space step",
				},
				{
					name: "--focus-w",
					$value: "var(--s-1)",
				},
				{
					name: "--focus-off",
					$value: "var(--s-1)",
				},
				{
					name: "--seal",
					$value: "var(--s-6)",
					$description:
						"the seal of a card with an effect, one size on every card",
				},
				{
					name: "--pl-d",
					$value: "var(--s-5)",
					$description: "the place's medal on a portrait",
				},
				{
					$comment:
						"flat shadows and the press: a block set off down and right by one step",
				},
				{
					name: "--sh",
					$value: "var(--s-2)",
				},
				{
					name: "--sh-big",
					$value: "var(--s-3)",
				},
				{
					name: "--sheet-corner",
					$value: "var(--r-3) var(--r-3) 0 var(--r-3)",
					$description:
						"a window and a game's card are cut from paper: one corner left square",
				},
				{
					name: "--chip-radius",
					$value: "var(--r-2)",
					$description:
						"a pressed chip takes the button's corner, never a pill",
				},
				{
					name: "--edge-play",
					$value: "var(--s-1)",
				},
				{
					name: "--r-mark",
					$value: "calc(var(--r-1) / 2)",
				},
				{
					$comment: "small marks",
				},
				{
					name: "--game-icon",
					$value: "calc(var(--s-4) + var(--s-1))",
				},
				{
					name: "--icon-lg",
					$value: "var(--s-5)",
				},
				{
					name: "--icon-xl",
					$value: "var(--s-6)",
				},
				{
					name: "--chip-h",
					$value: "var(--s-6)",
				},
				{
					name: "--mini-w",
					$value: "var(--s-3)",
				},
				{
					name: "--mini-h",
					$value: "var(--s-4)",
				},
				{
					$comment: "the board's things, phone first",
				},
				{
					name: "--fam-h",
					$value: "calc(var(--s-8) + var(--surface-hair))",
				},
				{
					name: "--gutter",
					$value: "var(--s-4)",
				},
				{
					name: "--head-h",
					$value: "calc(var(--s-7) + var(--s-2))",
				},
				{
					name: "--default-card-width",
					$value: "calc(var(--s-8) * 2)",
				},
				{
					name: "--table-hand-width",
					$value: "calc(var(--s-8) + var(--s-6) + var(--s-2))",
					$description:
						"The table model sets the full phone card width. On wide tables the layout model sets the card width, including Flash's board.",
				},
				{
					name: "--phone-hand-step",
					$value: "2.5rem",
					$description:
						"The 40 px strip of each overlapping card that stays visible in a phone hand.",
				},
				{
					name: "--hand-gap",
					$value: "calc(var(--s-2) + var(--s-1) / 2)",
					$description:
						"The space between separate cards and below a rail, allowing room for their shadows.",
				},
				{
					name: "--table-card-name-size",
					$value: "var(--game-label-min)",
					$description:
						"the least size of the words on a card of the table: they grow with the card from --card-label-share and never fall under this",
				},
				{
					name: "--card-label-share",
					$value: ".11",
					$type: "number",
					$description:
						"the size of the words on a table card (the kind's label and the caption) as a share of the card's width, never under --table-card-name-size: 15 on the card of 136, 12 from the card of 109 down",
				},
				{
					name: "--card-corner-scale",
					$value: "1.2",
					$type: "number",
					$description:
						"the corner's rank and sign are this many times the size of the words on the card, so they read at arm's length at every step",
				},
				{
					name: "--game-label-min",
					$value: "0.75rem",
				},
				{
					name: "--cw-deck",
					$value: "var(--s-8)",
				},
				{
					name: "--cw-pile",
					$value: "calc(var(--s-8) + var(--s-4))",
				},
				{
					name: "--game-portrait",
					$value: "calc(var(--s-6) + var(--s-2))",
				},

				{
					name: "--lamp-w",
					$value: "var(--s-7)",
				},
				{
					name: "--critter-w",
					$value: "var(--target)",
				},
				{
					name: "--open-w",
					$value: "calc(var(--s-8) * 11)",
				},
				{
					name: "--rules-w",
					$value: "45rem",
				},
				{
					name: "--question-w",
					$value: "var(--open-w)",
					$description: "the shared question window at its widest",
				},
				{
					name: "--sheet-max",
					$value: "calc(var(--s-8) * 17)",
				},
				{
					name: "--lead-max",
					$value: "calc(var(--s-8) * 10)",
				},
				{
					name: "--dialog-room",
					$value: "calc(100svh - 2 * (var(--fam-h) + var(--s-4)))",
					$description:
						"a dialog's greatest height: clear of the bar above and below",
				},
				{
					$comment:
						"\"Set the table\", one width for both pages; a game's mark on its card and in the dialog's head",
				},
				{
					$comment: "the dialog's maximum height keeps room around the setup",
				},
				{
					name: "--set-w",
					$value: "calc(var(--s-8) * 12)",
				},
				{
					name: "--set-h",
					$value: "calc(var(--s-8) * 11)",
				},
				{
					name: "--catalogue-game-mark",
					$value: "var(--s-8)",
				},
				{
					name: "--setup-portrait-size",
					$value: "calc(var(--s-7) + var(--s-2))",
					$description: "Width and height of a portrait choice in setup.",
				},
				{
					name: "--setup-game-mark",
					$value: "var(--s-7)",
				},
				{
					name: "--card-max",
					$value: "calc(var(--s-8) * 3 + var(--s-7))",
					$description:
						"a game's card, at most (240): four to a row, the rows centred",
				},
				{
					name: "--band-h",
					$value: "calc(var(--s-8) * 2 + var(--s-3))",
					$description:
						"a phone's band of the forest (140, as Cloud Balloon's sky)",
				},
				{
					name: "--frow-h",
					$value: "calc(var(--s-8) + var(--s-7))",
					$description: "the row of dim firs below the catalogue cards",
				},
				{
					name: "--stump-top",
					$value: "var(--head-h)",
					$description:
						"where the stump begins: under the head, so the head's controls stand on the night with their edge; a desktop sets it to the table's top",
				},
				{
					name: "--stump-w",
					$value: "250%",
					$type: "dimension",
				},
				{
					name: "--stump-x",
					$value: "-75%",
					$type: "dimension",
				},
				{
					name: "--ring-flatten",
					$value: ".675",
					$type: "number",
					$description:
						"how flat the stump's rings are in its drawing (a ring 352 high by 522 wide): The other games' spotlight follows this ratio after features/table/managers/seats.mjs accounts for the drawn stump's stretch",
				},
				{
					name: "--r-ellipse",
					$value: "50%",
					$type: "dimension",
					$description:
						"a pool of light is an ellipse: its corners are half its sides, so it stays an ellipse whatever its height to width",
				},
				{
					name: "--raise",
					$value: "var(--s-3)",
					$description:
						"how far the card of the open hand under the pointer or with the focus lifts above its row, and the room a row keeps above its cards for it",
				},
				{
					name: "--ring-w",
					$value: "calc(var(--s-8) * 4)",
					$description: "the setup's stump, seen from above",
				},
				{
					name: "--crit-room",
					$value: "calc(var(--critter-w) + var(--s-2))",
					$description:
						"a phone keeps a column beside the deck and the lantern for each creature",
				},
				{
					name: "--grove-shift",
					$value: "0px",
					$type: "dimension",
					$description:
						"the left grove stepped aside where the own plate stands",
				},
				{
					name: "--face-w",
					$value: "calc(var(--s-8) + var(--s-5))",
					$description: "a face on the deck's sheet, at least",
				},
				{
					$comment:
						"small moves: a nudge of refusal, a drift of a firefly, a hop, a rise, the tilt of things",
				},
				{
					name: "--drift",
					$value: "calc(var(--s-1) / 2)",
				},
				{
					name: "--hop",
					$value: "var(--s-1)",
				},
				{
					name: "--rise",
					$value: "var(--s-2)",
				},
				{
					name: "--lay-rise",
					$value: "calc(var(--s-2) * -1)",
				},
				{
					name: "--stamp-tilt",
					$value: "-6deg",
					$type: "dimension",
				},
				{
					name: "--deal-tilt",
					$value: "-18deg",
					$type: "dimension",
				},
				{
					name: "--lay-tilt",
					$value: "-10deg",
					$type: "dimension",
				},
				{
					name: "--open-tilt",
					$value: "-6deg",
					$type: "dimension",
				},
				{
					name: "--settle-tilt",
					$value: "5deg",
					$type: "dimension",
				},
				{
					name: "--tilt-under",
					$value: "-6deg",
					$type: "dimension",
				},
				{
					name: "--tilt-top",
					$value: "-2deg",
					$type: "dimension",
				},
				{
					name: "--tilt-on",
					$value: "4deg",
					$type: "dimension",
					$description: "the pile: cards lie as they fell",
				},
				{
					name: "--ul-off",
					$value: ".2em",
					$type: "dimension",
				},
				{
					name: "--track",
					$value: ".04em",
					$type: "dimension",
					$description: "an underline's gap; the stamp's letter spacing",
				},
				{
					$comment:
						"motion: the closed list, each bound to a move of the game or a thing of the board.\n     Two tempos: the interface answers fast (d-1 to d-3); the world moves slowly enough to be watched (d-4 to d-7).",
				},
				{
					name: "--h-lying",
					$value: "0",
					$description: "height of a lying card above the table",
				},
				{
					name: "--shadow-lying",
					$value:
						"calc((4 + .3 * var(--h-lying)) * 1px) calc((4 + .3 * var(--h-lying)) * 1px) 0 rgb(0 0 0 / calc(.32 - .003 * var(--h-lying)))",
					$description: "the single cast of a lying card on the table",
				},
				{
					name: "--h-risen",
					$value: "10",
					$description: "height of a risen card above the table",
				},
				{
					name: "--shadow-risen",
					$value:
						"calc((4 + .3 * var(--h-risen)) * 1px) calc((4 + .3 * var(--h-risen)) * 1px) 0 rgb(0 0 0 / calc(.32 - .003 * var(--h-risen)))",
					$description: "the single cast of a risen card on the table",
				},
				{
					name: "--h-flight",
					$value: "40",
					$description: "height of a flight card above the table",
				},
				{
					name: "--shadow-flight",
					$value:
						"calc((4 + .3 * var(--h-flight)) * 1px) calc((4 + .3 * var(--h-flight)) * 1px) 0 rgb(0 0 0 / calc(.32 - .003 * var(--h-flight)))",
					$description: "the single cast of a flight card on the table",
				},
				{
					name: "--card-rim",
					$value: "5cqw",
					$description: "width of the band around the card field",
				},
				{
					name: "--card-field-radius",
					$value: "6cqw",
					$description: "corner radius inside the face and back",
				},
				{
					name: "--card-index-gap",
					$value: "3px",
					$description:
						"space from the inside of the rim to the rank, suit and Collect icon",
				},
				{
					name: "--card-index-inset",
					$value: "calc(var(--card-rim) + var(--card-index-gap))",
					$description:
						"inset of a corner mark or Collect icon from the card edge",
				},
				{
					name: "--card-rank-measure",
					$value: "1.65em",
					$description:
						"Width reserved for a two-character rank when fitting its corner to an overlapped hand.",
				},
				{
					name: "--card-caption-gap",
					$value: "3cqw",
					$description: "space between the card field and caption",
				},
				{
					name: "--card-caption-clearance",
					$value: "8px",
					$description:
						"clear space from a caption to the next card in an overlapping hand",
				},
				{
					name: "--card-pattern-angle",
					$value: "135deg",
					$description: "angle of bands on the special card rim",
				},
				{
					name: "--card-collect-icon",
					$value: "25cqw",
					$description:
						"size of a framed service icon on a Collect card; it stays inside the corner step a hand leaves open",
				},
				{
					name: "--seat-service-icon",
					$value: "var(--bar-icon)",
					$description:
						"size of the original service artwork in a seat’s earned list",
				},
				{
					name: "--seat-service-bar",
					$value: "var(--bar-mark)",
					$description: "height of the bar under a collected service icon",
				},
				{
					name: "--seat-service-bar-inset",
					$value: "2px",
					$description: "equal inset on each side of a collected service bar",
				},
				{
					name: "--seat-service-bar-gap",
					$value: "var(--bar-mark-gap)",
					$description: "gap between a collected service icon and its bar",
				},
				{
					name: "--dur-press",
					$value: "var(--d-1)",
				},
				{
					name: "--dur-lift",
					$value: "var(--d-2)",
				},
				{
					name: "--dur-arrive",
					$value: "var(--d-3)",
				},
				{
					name: "--dur-fan",
					$value: "var(--d-4)",
				},
				{
					name: "--dur-open",
					$value: "var(--d-4)",
				},
				{
					name: "--dur-verdict",
					$value: "var(--d-4)",
				},
				{
					name: "--dur-critter",
					$value: "var(--d-4)",
				},
				{
					name: "--dur-curl",
					$value: "var(--d-7)",
				},
				{
					name: "--dur-lay",
					$value: "var(--d-5)",
				},
				{
					name: "--dur-turn",
					$value: "var(--d-5)",
				},
				{
					name: "--dur-pulse",
					$value: "var(--d-5)",
				},
				{
					name: "--dur-light",
					$value: "var(--d-6)",
				},
				{
					name: "--dur-breathe",
					$value: "calc(var(--d-7) * 2)",
					$description:
						"a slow breath of the lantern's light: the one way back and the other each take this long",
				},
				{
					name: "--dur-card-move",
					$value: "var(--d-5)",
				},
				{
					name: "--dur-board-card",
					$value: "var(--d-4)",
				},
				{
					name: "--dur-deal",
					$value: "var(--d-7)",
					$description: "one card from the deck; the whole deal, card by card",
				},
				{
					name: "--dur-deal-step",
					$value: "var(--d-2)",
					$description:
						"the longest wait between two cards leaving the deck, so a draw of two keeps the deal's rhythm instead of stretching over the whole deal",
				},
				{
					name: "--dur-fly-a",
					$value: "var(--d-6)",
				},
				{
					name: "--dur-fly-b",
					$value: "var(--d-7)",
					$description:
						"the slower drift of the fireflies while the lantern is lit",
				},
				{
					name: "--hold-short",
					$value: "var(--d-4)",
				},
				{
					name: "--hold-long",
					$value: "var(--d-6)",
					$description: 'waits between the steps of the played move; "Back"',
				},
				{
					$comment:
						"the game's entrance in two beats: the firs part (d-7); at the start the dark holds, the lantern lights,\n     its light widens over the stump while the dark lifts (d-6), the creatures' eyes open (d-4), then the deal",
				},
				{
					name: "--grow-one",
					$value: "var(--d-6)",
				},
				{
					name: "--grow-step",
					$value: "0.08s",
					$description:
						"Delay per group of trees in the Choose a game entrance.",
				},
				{
					name: "--dur-grow",
					$value: "calc(var(--grow-one) + var(--grow-step) * 5)",
					$description: "the firs' growth: 1.8 s, the world's entrance",
				},
				{
					name: "--lit-at",
					$value: "var(--d-2)",
				},
				{
					name: "--dur-lit",
					$value: "var(--d-6)",
				},
				{
					name: "--arc-lift",
					$value: "calc(var(--s-8) * -2)",
					$description: "the height of a played card's arc",
				},
				{
					$comment:
						"a round begins: its number arrives (d-4), holds about a second, and travels to the round's line (d-5)",
				},
				{
					name: "--dur-round-in",
					$value: "var(--d-4)",
				},
				{
					name: "--round-hold",
					$value: "var(--d-5)",
				},
				{
					name: "--dur-round-go",
					$value: "var(--d-5)",
				},
				{
					name: "--second",
					$value: "1s",
					$type: "duration",
					$description:
						"the answer's clock counts in seconds (a reading, not a motion)",
				},
				{
					$comment:
						"joy and shame: a beat after the stamp lands (the stamp's d-4, then d-2), the question card's portrait hops\n     (d-4) with three fireflies flying off it (d-5), or sinks behind its line (d-5) and stays sunk while the verdict\n     stands",
				},

				{
					$comment:
						"sound: the envelopes of the page's tones (not motion; read by board.js)",
				},
				{
					name: "--snd-strike",
					$value: "3ms",
					$type: "duration",
				},
				{
					name: "--snd-click",
					$value: "12ms",
					$type: "duration",
				},
				{
					name: "--snd-tick",
					$value: "60ms",
					$type: "duration",
				},
				{
					name: "--snd-note",
					$value: "140ms",
					$type: "duration",
				},
				{
					name: "--snd-lim-attack",
					$value: "3ms",
					$type: "duration",
				},
				{
					name: "--snd-lim-release",
					$value: "120ms",
					$type: "duration",
				},
				{
					name: "--snd-horn",
					$value: "420ms",
					$type: "duration",
					$description: "the horn when an answer's time is up",
				},
				{
					name: "--snd-attack",
					$value: "6ms",
					$type: "duration",
				},
				{
					name: "--snd-soft",
					$value: "10ms",
					$type: "duration",
				},
				{
					name: "--snd-knock",
					$value: "160ms",
					$type: "duration",
				},
				{
					name: "--snd-tap",
					$value: "30ms",
					$type: "duration",
				},
				{
					name: "--snd-gap",
					$value: "170ms",
					$type: "duration",
				},
				{
					name: "--snd-bar",
					$value: "420ms",
					$type: "duration",
				},
				{
					name: "--snd-ping",
					$value: "90ms",
					$type: "duration",
				},
				{
					name: "--snd-swish",
					$value: "200ms",
					$type: "duration",
				},
			],
		},
		{
			$comment:
				"The motions' geometry: the turns, tilts and travels the keyframes move by, in the drawings' own units where a drawing moves",
		},
		{
			selector: ":root",
			tokens: [
				{
					name: "--turn-half",
					$value: "180deg",
					$type: "dimension",
					$description:
						"a half turn: a card's turn to its back, the star's twinkle",
				},
				{ name: "--turn-whole", $value: "360deg", $type: "dimension" },
				{
					name: "--owl-tilt-back",
					$value: "-9deg",
					$type: "dimension",
					$description: "the owl's head turning back, then forward",
				},
				{ name: "--owl-tilt-fore", $value: "7deg", $type: "dimension" },
				{
					name: "--curl-head-x",
					$value: "-16px",
					$type: "dimension",
					$description: "the hedgehog's head tucking back",
				},
				{ name: "--curl-head-y", $value: "4px", $type: "dimension" },
				{
					name: "--curl-roll-x",
					$value: "-3px",
					$type: "dimension",
					$description: "the ball's one rock, and back past rest",
				},
				{ name: "--curl-roll", $value: "-6deg", $type: "dimension" },
				{ name: "--curl-back-x", $value: "2px", $type: "dimension" },
				{ name: "--curl-back", $value: "4deg", $type: "dimension" },
				{
					name: "--curl-ground-x",
					$value: "-10px",
					$type: "dimension",
					$description: "the ground's shade under the ball",
				},
				{
					name: "--curl-origin",
					$value: "46px 53px",
					$type: "dimension",
					$description: "the ball's middle in the hedgehog's drawing",
				},
				{
					name: "--fan-tilt-left",
					$value: "-6deg",
					$type: "dimension",
					$description: "a set's three cards fanned",
				},
				{ name: "--fan-tilt-right", $value: "6deg", $type: "dimension" },
			],
		},
		{ $comment: "Sizes the board's own parts take" },
		{
			selector: ":root",
			tokens: [
				{
					name: "--mh-basis",
					$value: "22rem",
					$type: "dimension",
					$description: "the large masthead's share of the way in's head",
				},
				{
					name: "--mh-star",
					$value: ".32em",
					$type: "dimension",
					$description: "the masthead's small star, and its gap",
				},
				{ name: "--mh-star-gap", $value: ".06em", $type: "dimension" },
				{
					name: "--gm-letter",
					$value: "9px",
					$type: "dimension",
					$description: "a game mark's letters, in the mark's own units",
				},
				{
					name: "--pic-w-wide",
					$value: "6rem",
					$type: "dimension",
					$description:
						"a way of answering's picture, from 40rem and on a phone",
				},
				{ name: "--pic-w-phone", $value: "4rem", $type: "dimension" },
				{
					name: "--sign-em",
					$value: "1em",
					$type: "dimension",
					$description: "a sign as tall as its words",
				},
				{
					name: "--collect-fan-share",
					$value: "25vw",
					$type: "dimension",
					$description: "the share of the window Collect' own fan takes",
				},
			],
		},
		{
			selector:
				":root:is([data-screen-class=small-desktop],[data-screen-class=desktop]) :is(.question-window,.name-suit)",
			tokens: [
				{
					name: "--wood-shadow",
					$value: "#0d0704",
					$type: "color",
					$description:
						"A window crossing the desktop stump needs a dark cast against the bark and the shaded hands.",
				},
				{
					name: "--window-shadow-on-wood",
					$value: "var(--sheet-shadow-offset) var(--wood-shadow)",
				},
			],
		},
		{
			$comment:
				"Each animal's three colours, on its whole figure (.w-<animal>), as the shared sheet of the animals sets them",
		},
		{
			selector: ".w-raccoon",
			tokens: [
				{ name: "--fur", $value: "#7b808c", $type: "color" },
				{ name: "--belly", $value: "#fbf6ea", $type: "color" },
				{ name: "--paw", $value: "#18203a", $type: "color" },
			],
		},
		{
			selector: ".w-badger",
			tokens: [
				{ name: "--fur", $value: "#5b6273", $type: "color" },
				{ name: "--belly", $value: "#454c5e", $type: "color" },
				{ name: "--paw", $value: "#18203a", $type: "color" },
			],
		},
		{
			selector: ".w-bear",
			tokens: [
				{ name: "--fur", $value: "#6b4429", $type: "color" },
				{ name: "--belly", $value: "#d9a46a", $type: "color" },
				{ name: "--paw", $value: "#4f321e", $type: "color" },
			],
		},
		{
			selector: ".w-fox",
			tokens: [
				{ name: "--fur", $value: "#e8692f", $type: "color" },
				{ name: "--belly", $value: "#fbf6ea", $type: "color" },
				{ name: "--paw", $value: "#18203a", $type: "color" },
			],
		},
		{
			selector: ".w-frog",
			tokens: [
				{ name: "--fur", $value: "#5cb96b", $type: "color" },
				{ name: "--belly", $value: "#fbf6ea", $type: "color" },
				{ name: "--paw", $value: "#3f9a52", $type: "color" },
			],
		},
		{
			selector: ".w-hare",
			tokens: [
				{ name: "--fur", $value: "#c98f58", $type: "color" },
				{ name: "--belly", $value: "#fbf6ea", $type: "color" },
				{ name: "--paw", $value: "#a87545", $type: "color" },
			],
		},
		{
			selector: ".w-owl",
			tokens: [
				{ name: "--fur", $value: "#efbf55", $type: "color" },
				{ name: "--belly", $value: "#fbf6ea", $type: "color" },
				{ name: "--paw", $value: "#c4502c", $type: "color" },
			],
		},
	],
};
