<!-- Written by scripts/generate/docs.mjs from pages.json, tests/presses/cloudforest.json, tests/motion/cloudforest.json; not edited by hand. -->

# Cases

Use this guide to find the pages included in the frame comparison and the controls or scenes exercised against a reference. [Testing](../repository/testing.md#browser-and-file-runners)

## Frames

The frame comparison opens all 151 [registered states](states.md) at its default widths and captures the first viewports.

## Presses

The sweep opens each selected page at its plain address. It presses each control on a fresh load and records the destinations of leaving links. The sound option also compares the Web Audio calls for each press.

- `cloudforest/index.html`
- `cloudforest/rules-last-card.html`
- `cloudforest/rules-ladder.html`
- `cloudforest/rules-collect.html`
- `cloudforest/rules-flash.html`

Named scenes exercise chains of actions in the registered order.

| Scene | Opens At | Steps |
|---|---|---|
| confirm a choice and leave the answer window | `cloudforest/index.html?state=picked` | Confirm the selected choice. Continue to the next turn. |
| every sound by its name | `cloudforest/index.html?state=choose` | Play the knock cue. Play the turn cue. Play the right answer cue. Play the wrong answer cue. Play the one-minute warning cue. Play the thirty-second warning cue. Play the ten-second warning cue. Play the deal cue. Play the pick cue. Play the choose cue. Play the change cue. Play the confirm cue. Play the pass cue. Play the pause cue. Play the resume cue. Play the sheet cue. Play the suit cue. Play the deal won cue. Play the climb cue. Play the flip cue. Play the reveal cue. Play the count cue. Play the late cue. Play the critter cue. Play the win cue. Play the lantern cue. |
| a deal of four cards, each quieter and lower | `cloudforest/index.html?state=choose` | Play the deal cue four times at spaced intervals. |
| start Last card | `cloudforest/index.html?step=3&game=last-card&seats=2` | Press Start. |
| open and close Last card’s rules | `cloudforest/index.html` | Open Last card’s rules. Close the rules. |
| ask with a card from the next hand | `cloudforest/index.html?game=collect&state=ready` | Choose a lit card in the next seat’s hand. |
| choose and answer a Ladder hand card | `cloudforest/index.html?game=ladder&state=choose` | Open a card from the acting hand. Pick an answer. Confirm the answer. |
| mark a Flash answer and return to the board | `cloudforest/index.html?game=flash&state=shown` | Mark the answer Missed. Return to the board. |

## Motion

The motion comparison captures the 3 [registered states](states.md) that animate on arrival.

These scenes start motion through an action and capture the indicated moments.

| Scene | Opens At | Steps | Held At (ms) |
|---|---|---|---|
| Last card deals one card per seat in order | `cloudforest/index.html?step=3&game=last-card` | Start the game. | 0, 200, 600, 1000, 1500, 2100, 2400 |
| Collect deals one card per seat in order | `cloudforest/index.html?step=3&game=collect` | Start the game. | 0, 200, 600, 1000, 1500, 2100, 2400 |
| the Flash question reveals its answer and judging in the question window | `cloudforest/index.html?game=flash&state=question` | Reveal the answer and judging controls. | 0, 100, 320, 640 |
| Ladder deals cards clockwise from the deck | `cloudforest/index.html?step=3&game=ladder&seats=4` | Deal the opening hands. | 0, 100, 320, 640, 960, 1500, 2100, 2400 |
| Flash lays out the complete board | `cloudforest/index.html?step=3&game=flash&seats=4` | Open the first board. | 0, 100, 320, 640, 960 |
