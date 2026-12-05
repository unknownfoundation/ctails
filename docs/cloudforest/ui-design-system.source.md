# Cloud Forest Design System

## Button Family {#buttons}

@button-family cloudforest

## Colour {#colour}

Night frames the cut wood of the table. Paper gives the owl’s words and the question a lighter ground. Gold traces the active plate and the playable card’s edge. Each suit carries its own colour, sign and light field.

@tokens colour

## Type and Spacing {#type}

The display face names the game and the seats. The reading face sets the prompts, answers and controls. The card and its lane set the space available for the caption. A long caption stays inside the face and ends in an ellipsis where the space runs out.

@tokens type

@tokens spacing

## Cards {#cards}

A face puts the rank and suit in the corner, above its picture and caption. The caption names an area. Collect shows the service icon because the players ask for a service. Flash cards puts the point value in the corner. The joker has a corner of suit marks and its own artwork. A special face adds an effect mark. Face, back and joker use the same corner and contour. A single shadow describes how far the card is above the table.

@tokens components

@specimen src/apps/cloudforest/components/shared/card/last-card-face.mjs face,joker,special | Card face and special

@specimen src/apps/cloudforest/components/table/pile/pile.mjs back | Card back

## Table {#table}

The active seat has a gold outline on its plate, an open hand and a pool of light on the bark. The pool lies flat like the stump’s rings and takes the outer tone of the lantern’s glow. It goes out at the seat that has finished and comes on at the next. Waiting seats are muted. Keep the active turn cue and outcome at full contrast. Keep game pieces, hands and the pile in the board’s stacking context.

The [table model](config.md#table-layout) places the seats around the stump on wide screens. A hand uses the largest card width that fits its lane. At the smallest width the row can overlap by the caption margin, then scroll within the lane. On a phone the table stacks and each open hand occupies one sideways-scrolling row. A card under the pointer rises within its own place in the overlap.

The owl’s prompt uses the paper ground. Its words name the active seat and the suit to follow. On the stacked Last card table, the prompt has room for the two-line dealing message so the heap stays in place when the turn prompt appears.

The lantern’s outer step and the hand spotlight use the fireflies’ cream at their own opacities. The Last card spotlight keeps its ellipse centred on the hand. On the wide table it stops short of the painted centre pieces, lantern pool and neighbouring hands and plates. During a question it holds the throwing seat’s pre-throw position.

@specimen src/apps/cloudforest/components/table/table/table.mjs turn,hand-hover,hand-pressed,hand-focus,hand-disabled,waiting-open | Seat plates and hands

@specimen src/apps/cloudforest/components/table/table/table.mjs owl | Owl plate

## Controls {#controls}

Pause, Rules and End game stand together at the top of the table. Their words fit beside the symbols on wide screens. A phone keeps the symbols and their accessible names. The lantern is also a pause control.

@tokens controls

@specimen src/apps/cloudforest/components/table/table/table.mjs tools-rest,tools-hover,tools-pressed,tools-focus,tools-disabled | Table controls

## Windows {#windows}

The answering portrait sits above the centred question window. The window’s offset shadow rests on the lit table. The question stays above the answer and explanation. The band above the ask holds the card’s suit shape, rank and, where shown, the kind of recall it asks for. The clock above the question changes as time runs low. A long answer scrolls inside the window, keeping Confirm, the judging buttons or the next action in sight. Ladder and Flash cards place Missed before Right.

The pause cover sets an unlit lantern beside the sleeping owl. During play the table’s End game tool, the Cloud Forest link and browser Back open the same confirmation with Keep playing, Restart game and Leave. Leave opens game choice unless Back opened the confirmation; then it goes to the preceding page.

The pause’s End game button opens Choose a game. See [Family Windows](../family/ui-design-system.html#windows) for the action row and the shared window types.

On the three-seat desktop podium, shared second gets two badges, one on either side of the winner. Other ties share a badge. On a phone the winner’s figure stands above the compact standings.

@tokens windows

@tokens motion

@specimen src/apps/cloudforest/components/table/question/question.mjs question-open,answer-open | Question window

@specimen src/apps/cloudforest/components/table/pause/pause.mjs pause-open,leave-open | Pause and leave

## Rules and Values {#rules}

[Forest’s tokens](../../src/apps/cloudforest/cloudforest.tokens.json) supply the card, tool and window treatments. [Table Layout](config.md#table-layout) describes the model that places the parts. [Deck Settings](config.md#deck-settings) gives the rank and suit settings behind the card face.

@rule Keep the active turn cue and outcome at full contrast and the game pieces inside the board’s stacking context. | tests/look/family-rules.test.mjs :: Forest outcome, turn and board isolation
@rule Card faces, seats, controls and windows each have a desktop and a phone frame. | tests/look/ui-design-system.test.mjs :: Cloud Forest specimens
