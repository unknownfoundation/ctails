# Cloud Balloon

Cloud Balloon is a solo quiz about AWS services and terms. Choose a quiz by area or mix areas in one sitting. The fox rides in an aerostat that rises with a right answer and sinks with a miss.

## Play a Sitting

“Set the quiz” offers the number of questions and the time per question. [Quiz Rules](rules/quiz.md) gives the steps from choosing a quiz to reading the verdicts. The report shows your score and lets you review and retry the misses.

## Review a Quiz State

[States](states.md) gives review addresses for setup, timed questions, verdicts and reports. A review address opens a specific example without adding its answers to your history. [Keyboard](keyboard.md) lists the mapped actions on the quiz page.

The [Design System](ui-design-system.html#verdict) shows the quiz’s questions, verdicts and other states. Use [Cases](cases.md) for frame, press and motion coverage. A comparison needs a [reference build or design](../repository/testing.md#browser-runs).

## Maintain the Quiz

[Data](data.md) follows a question from the area part to its linked card. [Configuration](config.md) owns the quiz, review and sound settings. [Assets](assets.md) gives the app’s drawings and where they appear.

Edit Balloon’s labels in its locale namespaces. The [interface words reference](../family/locales.md) explains how the app combines its words with the family’s.

| File or Folder | What to Open It For |
|---|---|
| [App locales](../../src/apps/cloudballoon/locales/) | Edit setup, question, verdict and report text. |
| [Page registry](../../src/apps/cloudballoon/pages.json) | Set the review parameters and examples. |
| [Build manifest](../../src/apps/cloudballoon/build.json) | Set the resources included in the product build. |

Build-time readers give the components the catalogue and review examples. The browser loads area parts for play. The [repository conventions](../repository/conventions.md) explain the product’s build and source layout. See [Build](../repository/build.md) for the product’s build and output.
