# System Configuration

The sound sheet measures product sounds in a silent recording and draws their levels and duration. The [sound measurement settings](../../src/apps/system/config/sounds.json) configure that recording, the drawings and tile feedback.

## About Links

Set the text and font licence destinations for the System About sheet in the [About settings](../../src/apps/system/config/about.json).

| Key | Destination |
|---|---|
| `documentationLicence` | The licence for the site text. |
| `fontsLicence` | The licence for the bundled fonts. |

## Measurement and Drawing

Every cue has its own recording slot. The measurement finds the sound between the first and last samples above the silence threshold and uses that span for the drawing.

| Key | Effect |
|---|---|
| `rate` | Sets the offline sample rate in samples per second. |
| `slot` | Reserves this many seconds per cue in the recording. |
| `silence` | Sets the amplitude threshold for the start and end of a sound. |
| `window` | Sets the length in seconds over which a stretch’s loudness is measured. A longer window averages more of the sound. |
| `hop` | Sets the step in seconds between measured stretches. |
| `bars` | Sets the number of bars in each drawing. |
| `floor` | Sets the level in decibels at or below which a bar has no height. |
| `ceiling` | Labels the top of the level scale in the key. |
| `span` | Sets the minimum time shown by the drawing. A longer cue extends the span so it fits. |

## Tile Feedback

Press a sound tile to hear the cue and light the tile. Its lit time follows the measured duration plus the product’s tap delay.

| Key | Effect |
|---|---|
| `tap` | Adds the configured delay in seconds to the lit time. |
| `unmeasured` | Supplies a duration in seconds when there is no measurement, before adding the delay. |
