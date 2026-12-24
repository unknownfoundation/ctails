<!-- Written by scripts/generate/docs.mjs from page-registry.mjs, tests/e2e/presses/cloudballoon.json, tests/e2e/motion/cloudballoon.json; not edited by hand. -->

# Cases

Use this guide to find the pages included in the frame comparison and the controls or scenes exercised against a reference. [Testing](../development/tests.md#browser-and-file-runners)

## Frames

The frame comparison opens all 54 [registered states](states.md) at its default widths and captures the first viewports.

## Presses

The sweep opens each selected page at its plain address. It presses each control on a fresh load and records the destinations of leaving links. The sound option also compares the Web Audio calls for each press.

- `cloudballoon/index.html`

Named scenes exercise chains of actions in the registered order.

| Scene | Opens At | Steps |
|---|---|---|
| a quiz chosen and started | `cloudballoon/index.html?state=home` | Open Compute. Press Start. |
| two questions answered | `cloudballoon/index.html?state=question` | Pick the bucket event destination answer. Press Next question. Pick the bucket policy answer. Press Next question. |
| a pick-two question confirmed | `cloudballoon/index.html?state=picktwo&picked=1` | Pick a second answer. Confirm both answers. Press Next question. |
| the last question, the end, a retry | `cloudballoon/index.html?state=question&q=8` | Pick the lifecycle actions answer. Press See where you are. Press Retry missed. Pick the first answer. Advance from the verdict. |
| time up, then the next question | `cloudballoon/index.html?state=late` | Press Next question after the timer expires. |
| set a minute per question and start | `cloudballoon/index.html?state=setup` | Choose one minute per question. Press Start. |
| resume a paused question | `cloudballoon/index.html?state=question&dialog=away` | Press Resume quiz. |
| the timer's last seconds run out | `cloudballoon/index.html?state=question&signal=10` | Wait for the next few timer ticks. Wait for time to run out. |
| every sound by its name | `cloudballoon/index.html?state=question` | Play the choose cue. Play the soft cue. Play the right answer cue. Play the wrong answer cue. Play the late cue. Play the climb cue. Play the summit cue. Play the puff cue. |
| leaving a quiz, then staying | `cloudballoon/index.html?state=question&dialog=leave` | Press Keep answering. Press Escape. |
| the last ten seconds behind About and the storage notice | `cloudballoon/index.html?state=question&signal=10&notice=1` | Open About. Wait longer than the remaining time. Press Escape. Dismiss the storage notice. Wait for time to run out. |
| choose a length, open a short area, then reopen a larger area | `cloudballoon/index.html?state=setup` | Choose a length of 40 questions. Check that 40 is selected in Storage. Press Back. Open Cost, where the entire 18-question pool is offered. Press Back. Open Compute. Check that Compute restores 40. |
| retry a failed area load | `cloudballoon/index.html?state=setup&area=cost&load=failed` | Press Try again. Press Start. |
| show the two source chips | `cloudballoon/index.html?state=evidence` | Check the named AWS page link. |
| toggle a numbered pick before confirming | `cloudballoon/index.html?state=picktwo` | Clear the selected answer. Pick an answer. Confirm the answers. Press Next question. |

## Motion

The motion comparison captures the 3 [registered states](states.md) that animate on arrival.

These scenes start motion through an action and capture the indicated moments.

| Scene | Opens At | Steps | Held At (ms) |
|---|---|---|---|
| a right answer's verdict | `cloudballoon/index.html?state=question` | Pick the right answer. | 0, 200, 600, 1000 |
| a wrong answer's verdict | `cloudballoon/index.html?state=question` | Pick a wrong answer. | 0, 200, 600, 1000 |
| the last answer, then the end | `cloudballoon/index.html?state=question&q=8` | Pick the lifecycle actions answer. Press Next to open the results. | 0, 300, 900, 1700 |
| the summit's rays | `cloudballoon/index.html?state=summit` | — | 0, 1000, 4000, 5000, 20000 |
