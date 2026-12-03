# Cloud Balloon Design System

## Button Family {#buttons}

@button-family cloudballoon

## Colour {#colour}

The quiz panel keeps a pale surface under the question. Navy carries the text and the pressed edge. Yellow marks the main action and fills the summit report. The sky has its own colours for the three levels of cloud and their shadows.

@tokens colour

The [family palette](../family/ui-design-system.html#colour) supplies right, wrong, picked and warning roles. The choice mark and the verdict words carry the judgement alongside colour.

## Type and Spacing {#type}

The stem and report heading step up with the viewport. The progress line and choice explanations use the family’s reading roles. The clock figure and choice counters use tabular figures where the production styles set them.

@tokens type

@tokens spacing

## Question {#question}

The small masthead, position and score lead to the clock, the stem and the choices. A single-answer choice has a radio mark. A two-answer choice has a check box and the pick instruction above the rows. Chosen rows keep their picked appearance. Once both picks are made, the remaining choices lock and give the reason under their text.

The question scrolls with the page. After a verdict, the Setup rule spans the card's content above Next question or the report action. Confirm, Next question or the report action stays at the foot of the viewport while the card is in view.

@tokens controls

@specimen src/apps/cloudballoon/components/question/question.mjs rest,hover,pressed,focus,picked,disabled,pick-two | Question and choices

## Verdict {#verdict}

Keep the answered outcome at full contrast after a pick. The verdict heading names the result before the choices. Marks and colour show the outcome of each judged choice.

Each choice has its own explanation. Where sources are available, the Cloud Soup and AWS page links follow the explanation and start at the choice plate’s left edge. A two-service answer names both cards and lets the chips flow onto separate rows on a phone. The final supported correct choice carries the follow-up search. [Family source links](../family/ui-design-system.html#source-links)

@specimen src/apps/cloudballoon/components/question/question.mjs right,wrong,late | Verdict

## Answer Clock {#answer-clock}

The clock shows its label and one figure. The bar shows the share of time left and runs down continuously during a question. At the final warning the bar takes the late colour and the figure grows. At expiry the quiz gives a verdict. The zero reading below shows the bar at the threshold.

@tokens motion

@specimen src/apps/cloudballoon/components/question/question.mjs clock,clock-warning,clock-final,clock-expired | Answer clock

## Finish {#finish}

The report shows the score and the misses in play order. Links in an open missed answer start at the left edge of the entry. A perfect sitting opens the yellow summit report. Its actions sit on a pale plate so the yellow action stays distinct.

@specimen src/apps/cloudballoon/components/end-report/end-report.mjs report,summit,finish-hover,finish-pressed,finish-focus,finish-disabled | Finish

## Windows and Phone {#windows}

Leave uses the family confirmation sheet with a stop action. The paused quiz has one resume action. Every modal has a full-width rule above its action row. The setup sheet keeps the choice rows stretched across their available width. [Family Windows](../family/ui-design-system.html#windows)

On wide screens the entrance clouds part beside the quiz panel. On phones they part in the sky above it. The question and report keep the same reading order. The progress line stacks on the phone.

@specimen src/apps/cloudballoon/components/dialogs/dialogs.mjs leave-open,away-open | Quiz windows

## Rules and Values {#rules}

The quiz reads its display roles from [Balloon’s tokens](../../src/apps/cloudballoon/cloudballoon.tokens.json) and the [family roles](../family/ui-design-system.html#styles-and-tokens). The [quiz settings](config.md#quiz-rules) define timer thresholds and the [locale files](../../src/apps/cloudballoon/locales/) supply labels.

@rule Keep the answered outcome at full contrast after a pick. | tests/look/family-rules.test.mjs :: Quiz outcome contrast at both widths
@rule Every question, clock and finish specimen has a desktop and a phone frame. | tests/look/ui-design-system.test.mjs :: Cloud Balloon specimens
