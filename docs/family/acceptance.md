# Before you report: what a page must pass

Open the built pages under `dist/` in a browser at 360 and at 1440 wide, in each theme the page has. Look at every screen your change touches, top to bottom, on its longest content. A "no" to any line is a defect: mend it and look again. Report each line you checked with the page and the width, then run what `node scripts/runners/tests-for-change.mjs` prints, each with its count line and exit code.

## Command Verdicts

Acceptance requires current build files, a test selection for each product and the family, and a complete address run. The address summary must match the registered views and applicable action counts, including Balloon's narrow views.

```sh
node tests/runners/accept.mjs all
node tests/runners/accept.mjs all --release
```

Both forms exercise the current build and require the complete address plan. Release acceptance keeps the browser step mandatory.

The acceptance log keeps the child output and tags each address finding with its product and step. When an all-product run refuses a step, it prints the single-product command to compare on the same build and inputs. If the failure appears only in the combined run, change one shared input per repeat to establish its cause.

## Every site
1. Each button is one of its site's kinds (Cloud Soup: Button, Mark, Service button, Search field; Cloud Balloon: Main, Quiet, Stop; Cloud Sunset: Main, Quiet, Tile; Cloud Forest: Action, Tool, Quiet, Leave). None has a colour or shadow of its own.
2. A part that recurs (a setup window, a seat plate, a row of source links, a list of sources) shows the same slots wherever it stands.
3. Every window has the family shape and a solid shadow offset 12 px right and down. Check its approved colour and a contrast above 1.15:1 against the ground directly under the shadow. Close belongs in the footer. A confirmation keeps its safe action first.
4. Gaps of one relationship (heading to content, control to control, content to actions) are equal; no empty band at a window's foot; no plate touches the heading under it.
5. At both widths, each window action fits its label and padding. A single action meets the right edge of the text column. Two meet its left and right edges. Three stay on one row with equal gaps between them. Check that the divider spans the content above the actions. Forest and Balloon setup choices stretch across their fields.
6. Each line of a button label is centred on the face. A link that wraps in a sentence uses a line height of 1.9 with a full selection and focus treatment on each line. Compare the painted fragments while the link is selected and focused.
7. Check that each service icon uses its registered artwork at full strength. Where the design calls for a frame, check the rendered corners, backing and containment at both widths. Judge the finish of the frame by eye.
8. Links to AWS documentation carry no "#" fragment. Check the family bar against the [family navigation rules](contract.md#common-page-frame). Links leaving the project open a new tab.
9. "Search the web" reads exactly so, ink on a white face, with the face, height, states and focus of its neighbouring link buttons; no tooltip, no magnifying glass, no vendor's sign; it opens a new tab; its address comes from the family generator as one short plain question.
10. The Soup footer keeps Terms beside About this page as long as the pair fits.
11. In Balloon, Space outside a field or another control presses Next question after a right, wrong or timed-out answer (FR.29).
12. Compare the visible slots and their order with the cases. Judge any additional content or artwork against the approved design by eye.
13. No line, label, count or mark says what the screen already shows. Every visible word comes from a locale file. One thing has one word everywhere. Texts are short and exact; the games' texts hold no semicolon.
14. The build uses one motion sequence. Forest's card flights and lantern follow the system motion setting. The capture harness settles motion at a known time (FR.06).
15. Every transition and animation takes its duration and easing from the family scale. The motion check rejects raw timing in stylesheets and inline shorthands (FR.07).
16. Compare the rendered gaps between neighbours of the same relationship at both widths. The difference is at most 1 px. The collapsing-margin plant must fail (FR.24).
17. Escape closes the top window or layer. Escape resumes play from Forest’s ordinary pause and leaves a required suit choice in place. Space outside a field or control presses the current main action, including Forest's setup Next and Balloon's report actions, or scrolls a reading page (FR.26).
18. The keyboard check rejects any product binding on a family key. Soup owns its reading arrows. Forest owns Enter in a name field and on the pause owl (FR.27).
19. The generated keyboard guides give the scope and action of each family or product key and pass the document check (FR.28).
20. The family bar names CTales and keeps the products and sound switch in view. Check the phone layout through 40 rem of bar width and the horizontal layout above it.

## Cloud Soup
- Check source placement against the [family contract](contract.md#evidence). The numbered source list shows domain, ellipsis and filename. At 360 the domain and ellipsis stay together on the first line. Keep the filename whole where it fits and prefer path boundaries, periods, underscores and changes of case when it is wider than the line. The number column fits two digits and a closing parenthesis with one list gap before the address.
- The title plate and tile wear the group’s colour. Soup supplies its own cycle for area and group marks. Rules is green, Parts blue, Choosing crimson and Cost yellow.
- Search the web uses ink on a white Mark beside each subheading’s plate and flows below when it needs another line.
- The side menu: the areas, then the open area's services with icons at one level, no arrows, each icon fitting its row.
- One table type: headings aligned to their values, a condition under its value, no link inside. Facts read as a section, with no heavy rule.
- At 360 the current tab's outline stays off its neighbour.

## Cloud Balloon
- After an answer: one explanation on its own plate after the choices, no label, no links under it; no "Your pick" or "Answer" label.
- One row of links an answer: "Cloud Soup", "AWS page", "Search the web", on one line at 360.
- "Next question" ends the content under the setup window's divider; nothing empty below it.
- The setup opens at its settled size; a small group's setup shows the area and the time only.
- The ordinary report puts Retry missed on the left and Start new on the right. The summit puts Other quizzes on the left and Start new on the right. Each action keeps its own width.
- The missed list: rows fold and open, hairlines between them, the open row blue, no bold phrase, in the order question, pick, right answer, links.
- Answered-question history has no reset control. Questions and answers have no icons.

## Cloud Forest
- The result offers New game at the left and Play again at the right. Play again opens setup with the same choices. End game and New game keep typed names and restore the other defaults. Answered-card history has no reset control.
- At 360 px a hand has one 336 px rail and leaves a 40 px strip of each overlapping card. The rail scrolls when the whole hand exceeds it. The desktop hand keeps a small tilt where the cards fit and a rail where they need more room. On either view, focus brings the full card into reach.
- Only a lit card reacts to the pointer; it comes to the front, lit, without sliding out; its neighbours stay.
- Cards, the pile mark, the owl plate and seat plates use one grey cast at the appropriate height. A rising card has a gold outline. A window keeps its own shadow (FR.08).
- At each card size the face, back, joker and special share one rim and outside radius. The index and Collect's framed artwork use the same inset (FR.09).
- A caption stays inside its rim, takes at most two lines and shows an ellipsis if it runs out of room. In an overlapping hand it fits the strip in view (FR.10).
- Use original service artwork on the seat's earned list at full strength. The collected mark keeps equal insets. The artwork on a card keeps its frame (FR.11).
- One seat plate in every game: the portrait centred on a circle (red outline in turn), the name, the game's figure, "N right M missed".
- The light is flat and crisp: the lantern's own pool round its foot, a spotlight on the seat in turn only, a soft shade over the table outside the hands; the same at 360.
- A turn plays in order in every case: played, flies, the question opens, verdict, effect, next seat; the runs show no state out of that order.
- Special cards: the effect in the corner over the suit mark, a patterned edge, no seal; each sign says exactly what its rule does. Four joker pictures in one manner.
- The pile names the suit to follow in every state; the owl gives its next-act prompt once, then repeats it when selected.
- No "Pile", "Deck" or "Pause" label; no question kind anywhere; an empty pile draws nothing; the deal lays one card a place.
- Every figure stands centred on its stump; names sit in a box of fixed height.
- The game tile opens the first table setting. Its Rules link opens the reading with a deck link and Close at the right of the footer. The layout puts each rule beside its drawing. Each rule’s numbers live in its rule config.
- The game clock shows elapsed hours, minutes and seconds under the game's name. It advances every second during play and holds through a pause.
- Every setting changes something a player feels.
- No file names a removed or renamed game (Throw, Sets, Table talk, All at once).

## Cloud Sunset
- The head holds no state links and no search, with equal space above and below; the search stands after the filters at both widths.
- An entry’s link buttons share a style. Each label is centred, the external mark has its own slot at the right, and Search the web comes last.
- At 1440 the intro's last line ends on the menu plate's lower edge and the mark's top meets the menu's top; the cloud's shadow is as high as the sun's lowest stripe.
