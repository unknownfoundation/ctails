# Flash Cards

Finish with the most points. Pick a face-up card and answer its question.

## Set The Table

- One or two seats get one board of 20. Three seats get one board of 30. Four seats get two boards of 20.
- The deal looks for an ace and steps down through court, middle and low if needed.
- Each seat starts at the initial score. The game draws the starting seat.
- Captions on cards starts on. Switch it off under Answer timer to pick by points alone.

## Take A Turn

1. Pick a face-up card. The card shows its points before you pick it.
2. With Choose, pick and confirm the answer. With Say, answer aloud, press Show answer and mark your own answer.
3. Right adds the printed points to your score.
4. A miss or an expired answer subtracts the printed points, down to the score floor.
5. The card turns face down in its original place.
6. Press Continue. The next seat clockwise picks. At four seats, clear the opening board and the field marks the next one.

Start at the score floor and get a low card right. If you then miss a court card worth more than your score, you are back at the floor.

## Finish And Place

- Repeat cards stay unlit until the table clears the unasked questions. Press Continue after the last verdict on the final board to end the game.
- More points puts a seat higher. More right answers settles equal scores.
- Seats with equal scores and equal right-answer counts share a place. The next place skips the seats tied.

## Answer Clock And Keeping

Choose the [answer timer](../../../src/cloudforest/config/site.mjs) in setup. It starts when you pick a card, and confirming or pressing Show answer stops it. If time runs out, the game reveals the answer and records a miss. Pause stops both clocks. Press Space or click outside the owl to keep playing. Reopening puts you behind Pause with the same board, scores and question.

Opening Rules holds both clocks. Back returns directly to play. End game on the table asks whether to keep playing, restart or leave; End game in Pause returns to game choice at once.

## Settings

These values come from the product’s rules configuration.

<!-- Written by scripts/generate/build-rules-documents.mjs from config/rules/flash.mjs; not edited by hand. -->

| Key | Value |
|---|---|
| `answerBandsByType` | simple (low, middle), middle (court), hard (ace) |
| `boardCountBySeats` | forSeats1 1, forSeats2 1, forSeats3 1, forSeats4 2 |
| `boardSizeBySeats` | forSeats1 20, forSeats2 20, forSeats3 30, forSeats4 20 |
| `caption` | area |
| `captionShown` | true |
| `hardPlacesPerBoard` | 1 |
| `initialScore` | 0 |
| `pointsByPrintedBand` | low 100, middle 200, court 300, ace 300 |
| `seats` | 1, 2, 3, 4 |
| `ways` | pick, aloud |

The values come from the [rule settings](../../../src/cloudforest/config/rules/flash.mjs).
