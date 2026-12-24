# Cloud Balloon Configuration

Cloud Balloon’s settings control review examples, quiz rules and sound. The build applies them to the initial page and its question parts.

## Site and Review Settings

The [site settings](../../src/cloudballoon/config/site.mjs) choose the default example quiz and set locale text exceptions. The [review settings](../../src/cloudballoon/features/quiz/config/review.mjs) choose the length and misses in the example sitting. The [quiz catalogue](data.md#quiz-records) supplies the artwork.

| Key | Effect |
|---|---|
| `namesWithFigures` | Allows digits in the listed names when the build checks locale text. |
| `quiz` | Selects the area used for the static question examples and default review row. A specific question review can select a different area. |
| `lengthCount` | Sets the number of questions in the static example and the default length of the ordinary review sitting. |
| `missPositionsIndex` | Lists the question positions that count as misses in the example report, starting from zero. |

## Quiz Rules

The [quiz settings](../../src/cloudballoon/features/quiz/config/quiz-rules.mjs) set offered sizes, time per question and which questions can appear. [Quiz Rules](rules/quiz.md#settings) gives the configured values. After changing the rules, [regenerate the quiz guide](../development/commands.md#generate-reference-files) for Cloud Balloon.

| Key | Effect |
|---|---|
| `climb` | Sets the height change on a right answer or miss, and the lowest height. Expiry counts as a miss. |
| `length` | Lists the question counts in ascending order. The first count is the visit’s starting choice. |
| `signals` | Sets each clock signal, its threshold in seconds left and the figure in its announcement. |
| `time.choices` | Sets the time choices in seconds. |
| `time.chosen` | Names the choice every new visit starts with. It is one of `time.choices`. |
| `shouldOfferTwoAnswerQuestions` | Admits questions with two right choices and their review examples. The build filters questions before it counts offers. |

Setup draws from the full eligible pool for its area or All areas. If the pool contains fewer questions than the first offered size, the sitting uses the whole pool.

## Sound Settings

The [sound settings](../../src/cloudballoon/config/sounds.mjs) define cue layers and their output. The build combines them with the shared sound player. The [sound duration tokens](../../src/cloudballoon/styles/tokens.mjs) set each cue’s length.

| Key | Effect |
|---|---|
| `bar` | Sets relative pitch, level and length of each tone in a verdict note. |
| `horn` | Sets the time-up horn’s level, hold, reed pitches and waveform. |
| `limiter` | Sets the threshold, knee and ratio of the output compressor. |
| `silenceShare` | Sets the low positive level used by exponential volume ramps. |
| `sounds` | Maps cue names to layers such as notes, noise, ticks or the horn. |
| `tick` | Sets relative pitch, level and length of each tone in a choice tick. |
| `volumeShare` | Sets the overall output level. |
