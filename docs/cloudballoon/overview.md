# Cloud Balloon

Cloud Balloon is a solo quiz about AWS services and terms. Choose a quiz by area or mix areas in one sitting. The fox rides in an aerostat that rises with a right answer and sinks with a miss.

## Play a Sitting

“Set the quiz” offers the number of questions and the time per question. [Quiz Rules](rules/quiz.md) gives the steps from choosing a quiz to reading the verdicts. The report shows your score and lets you review and retry the misses.

## Review a Quiz State

The [page registry](../../src/cloudballoon/page-registry.mjs) gives review addresses for setup, timed questions, verdicts and reports, and the [address parameters](../../src/cloudballoon/parameters.mjs) say what each takes. A review address opens a specific example without adding its answers to your history. The [keyboard map](../../src/cloudballoon/config/keyboard.mjs) lists the mapped actions on the quiz page.

The Design System shows the quiz’s questions, verdicts and other states. A comparison needs a [reference build or design](../development/tests.md#browser-runs).

## Maintain the Quiz

The records under [`data/cloudballoon/`](../../data/cloudballoon/) hold the questions and their linked cards. The [settings](../../src/cloudballoon/config/) own the site and sound choices, and the [quiz rules](../../src/cloudballoon/features/quiz/config/quiz-rules.mjs) own the quiz’s. [Assets](assets.md) gives the app’s drawings and where they appear.

Edit Balloon’s labels in its locale namespaces. The [interface words reference](../family/locales.md) explains how the app combines its words with the family’s.

| File or Folder | What to Open It For |
|---|---|
| [App locales](../../src/cloudballoon/locales/) | Edit setup, question, verdict and report text. |
| [Page registry](../../src/cloudballoon/page-registry.mjs) | Set the review parameters and examples. |
| `src/cloudballoon/build/config.mjs` | Set the resources included in the product build. |

Build-time readers give the components the catalogue and review examples. The browser loads area parts for play. The [Development Structure](../development/structure.md) explain the product’s build and source layout. See [Build](../development/build.md) for the product’s build and output.
