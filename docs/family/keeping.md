# Browser Storage

Cloud Balloon and Cloud Forest keep answer IDs in the browser. Forest also keeps typed player names and a resumable table. All four products share the sound preference on one origin, the same scheme, host and port.

## Browser Keys

Open the [browser key registry](../../src/shared/config/storage-keys.mjs) to change what the browser stores or to assign a storage owner. An area history has one key per area. Its name begins with the product and ends with the area's ID. The bar shares one sound key.

<!-- Keys from src/shared/config/storage-keys.mjs -->

| Key | Product | Holds | Written When | Version |
| --- | --- | --- | --- | --- |
| `cloudballoon.answered.<area>` | Cloud Balloon | the area's question IDs answered right | a right answer is confirmed | 2 |
| `cloudforest.answered.<area>` | Cloud Forest | the area's card IDs answered right | a right verdict is accepted | 1 |
| `cloudforest.table-checkpoint.last-card` | Cloud Forest | the Last card game in progress, including the turn and the clocks | after each accepted move, removed when the game ends, game choice opens or the game expires | 18 |
| `cloudforest.table-checkpoint.ladder` | Cloud Forest | the Ladder game in progress, including the turn and the clocks | after each accepted move, removed when the game ends, game choice opens or the game expires | 18 |
| `cloudforest.table-checkpoint.collect` | Cloud Forest | the Collect game in progress, including the turn and the clocks | after each accepted move, removed when the game ends, game choice opens or the game expires | 18 |
| `cloudforest.table-checkpoint.flash` | Cloud Forest | the Flash cards game in progress, including the turn and the clocks | after each accepted move, removed when the game ends, game choice opens or the game expires | 18 |
| `cloudforest.current-table-key` | Cloud Forest | the key of the one game in progress | a snapshot is first committed, removed with the snapshot | — |
| `cloudforest.settings` | Cloud Forest | typed names by slot and the current table settings | a name changes, a game starts, or game choice opens | 7 |
| `sound` | all four | `off` while silenced; no key while sound is on | the sound switch is pressed | — |

<!-- End Keys -->

The keys stay stable across storage format changes. JSON values carry the format version. Answer histories keep IDs oldest first. A value that fails its format or shape check is removed when read. The sound preference uses the value in the table.

## Answer History

An area history holds one entry per question answered right. Forest records the accepted verdict for any seat and keeps the first right answer's position in the area's history. Balloon moves a right answer to the newest position. Reveals, misses, timeouts and unfinished picks leave history intact.

The managers skip IDs outside its current question set. An exhausted selection can offer questions again under its draw rules while the recorded IDs stay. Clearing the site's data in the browser empties the histories. [Quiz Draw](../cloudballoon/rules/quiz.md#draw-questions), [Forest Draw](../cloudforest/overview.md#draw-cards)

## Unavailable Storage

A refused read or write keeps that store's working value in memory for the visit. A notice explains when the browser cannot keep progress. If a Forest write fails before publishing a replacement, the last whole durable table remains available on reload.

## Concurrent Tabs

Forest compares the table ID and revision under an origin-wide Web Lock when the browser provides it. A successful Start owns the latest position. A move from an older position pauses that tab and shows the newer-table notice. A replacement writes the whole snapshot, publishes its key and then removes the former snapshot.

Balloon rereads its area before recording a right answer. Its read and write are separate, so simultaneous answers in one area can leave either update as the stored result.

## Resume and End

Cloud Balloon opens the quiz list on reload. Its only product store holds right answers. [Quiz Storage](../cloudballoon/rules/quiz.md#review-and-reload)

Cloud Forest saves its game position after accepted moves, cover changes and active-play checkpoints. Reload validates its format, rules, data and position, discards older formats, unpointed snapshots and games older than two weeks since their last accepted move, and restores the same phase behind pause. A plain visit without a compatible position opens **Choose a game**.

Finishing a game, choosing **End game** from its pause or confirming **Leave** from the table clears the position. **Restart game** starts a fresh table with the same choices. Returning from a game’s rules resumes both clocks. If the browser refuses to clear the save, Forest opens **Choose a game** for that visit and shows its storage notice. **Play again** opens setup with the finished table's seats and choices, and **Start** creates the next position. Going to **Choose a game** restores the setup defaults and keeps the names typed in each slot. The former version-seven settings key moves its valid record to the stable key. Older or mismatched settings open with empty names and default setup.

## Shared Origin

A shared origin lets the four products read one sound setting. Opening a review address with `?sound=off` makes the page silent and leaves the saved preference intact.

Requests carry no stored values. Soup and Sunset have no product-specific keys. The foot states the privacy rules, and each product's About says what it keeps. [Family Contract](contract.md#page-rules)

## Storage Owners

Each key has one owner. Games, settings and answer history have independent failure handling. Game actions reach the three owners through the play session.

<!-- Owners from src/shared/config/storage-keys.mjs -->

| Owner | Scope | Keys | Actions |
| --- | --- | --- | --- |
| Balloon answers | the product | `cloudballoon.answered.<area>` | read an area and add a right answer |
| Forest answers | the product | `cloudforest.answered.<area>` | read an area, add a right answer and count what is left |
| Forest saved-game | the product | `cloudforest.table-checkpoint.last-card`, `cloudforest.table-checkpoint.ladder`, `cloudforest.table-checkpoint.collect`, `cloudforest.table-checkpoint.flash`, `cloudforest.current-table-key` | restore, replace and clear the game in progress, and prune unused snapshots of the current format and remove retired snapshots |
| Forest settings | the product | `cloudforest.settings` | read and commit table settings and retain typed names through a reset |
| the sound | the family | `sound` | say whether sound is on, switch it, forget |

<!-- End Owners -->
