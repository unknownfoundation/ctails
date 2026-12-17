# Played Games

The Forest runner plays the live engines with seeded choices and a simulated clock. Its results describe those players and their settings, including seat position, time and game length.

## Run a Setting

Choose a game, seat count and setting. Use the height for Ladder, an opening hand size for Last card or Collect, and the default setting for Flash. The command below uses every configured timer.

```sh
node tests/runners/forest-simulator/forest-runs.mjs --game=ladder --seats=3 --setting=10 --games=12
```

Select a single timer with `--timer`. Select areas with their IDs joined by `+`. The full matrix includes each offered answer mode, narrow pools, accuracy profiles, several speeds for Ladder, and hand and strategy trials.

```sh
node tests/runners/forest-simulator/forest-runs.mjs --matrix --game=collect --seats=3 --games=1
```

## Read the Results

Output is one tab-separated table. Each table cell after the header is a JSON value. Turn and active-minute distributions use completed games. Win share gives one credit for each completed game and divides it equally among tied first places. The table counts goal, spent board, spent supply and unfinished trials separately.

A game that reaches the configured observation limit contributes to the unfinished column. Its cutoff records the root seed, game index, engine seed and step. The reported turn bound comes from the step limit and the minimum actions needed for a turn. It caps the observation, while the live rules allow another pass through the questions. The settings file defines the trial counts, answer fractions, player accuracy and observation limit. [Runner settings](../../src/cloudforest/config/forest-runs.mjs)

## Replay a Result

Copy the exact cell ID, root seed and game index from the table or error line. The fingerprint identifies the input set. Errors in play exit with a diagnostic on standard error. Invalid command inputs exit before playing.

```sh
node tests/runners/forest-simulator/forest-runs.mjs --cell="$CELL" --seed="$SEED" --game-index="$INDEX"
```
