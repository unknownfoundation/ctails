# Cloud Balloon Quiz Rules

One player answers questions about AWS services and terms. Choose an area or “All areas”, then choose a sitting length and a time per question.

## Choose a Sitting

“Set the quiz” shows every configured length and disables choices larger than the area’s pool. The pool includes questions you already answered. If the pool is smaller than the shortest length, Start uses every question in it. An area with even one eligible question has its own quiz and contributes that question to “All areas”.

Your length and time choices last for the visit. A smaller pool opens at the largest available length at or below your length choice. The time starts at its configured default on a new visit.

## Draw Questions

The draw uses unanswered questions first. A single-area quiz samples at even intervals from a random start. It orders candidates by band, difficulty, group, first service, seeded tie-break and ID. “All areas” gives each place to the least represented area with room. It favours bands below their share of the pool, then groups and services that appear less often in the sitting.

When a sitting needs more questions, the oldest answered questions in its pool come back first. A fresh start gives an exhausted area its full pool again and preserves its recorded right answers. The quiz shuffles the resulting question order and the choices.

[Answer History](../../family/keeping.md#answer-history) explains when the browser saves right answers.

## Answer a Question

Choices can be names, values or sentences. A question whose choices are types of one service shows each choice by its name alone; the verdict then gives each type’s value, with the attribute’s name before it.

A question with two right choices says “Pick 2” above its choices, and its choices are check boxes. Each choice in a verdict gives its own explanation, followed by its supporting card and AWS page where available. [Data](../data.md#from-question-to-verdict) traces one of those links.

| Action | Review address | What the player sees or hears |
|---|---|---|
| Open an area | `?state=setup` | “Set the quiz” opens over the dimmed home. Focus moves to its title and the controls behind it are inert. It shows the area name and icons and offers the question length when the pool can fill one and shows the time per question. Back, Escape or a press on the dimmed background returns focus to the row. Start waits while the questions load. All areas reports its progress by area. If loading fails, “Try again” repeats the request. |
| Press Start | `?state=question` | The first card lands and its stem takes focus. Its heading gives a screen reader the question's position, score and time left. The tab title names the quiz. |
| Answer a single-choice question | `?state=right`, `?state=wrong` | Pressing a choice locks the answer and moves focus to the verdict. Selecting text inside a choice with the pointer leaves it unanswered. |
| Answer “Pick two” | `?state=picktwo&picked=1`, `?state=picktwo` | Each press numbers the choice in pick order. Pressing it again removes it. The status announces the count. Confirm accepts two picks and opens the verdict. |
| Read the answer | `?state=statements`, `?state=evidence` | Statements appear under the choices that have them. The Cloud Soup and AWS page chips open the supporting card and documentation in new tabs. |
| Press “Next question” | `?state=question&q=5&clean` | The next card lands and its stem takes focus with a fresh clock. On the last question, “See where you are” opens the report and focuses its heading. |
| Read the report | `?state=end`, `?state=summit` | The aerostat rises out of view, the sun grows and the flag shows the right-answer count. “Missed answers” lists each missed question with the player's picks or “No answer in time”. Open any missed question to read it alongside other missed questions. A wrong pick can show an additional explanation when it gives a distinct reason. A perfect score opens the yellow summit report with “Nothing missed.” and plays the summit sound. |
| Choose what to play next | `?state=end` | “Retry missed” keeps the other results and shuffles the missed questions’ choices. “Start new” draws another sitting in the same topic with the same length and time. Questions from the previous sitting come back when the pool runs short. The masthead returns to the quiz list. |
| Leave during a question or verdict | `?state=question&dialog=leave` | Following the small masthead or another product in the bar in the same tab opens “Leave the quiz?” Choose “Leave quiz” to follow the link or “Keep answering” to return. A link opened in a new tab bypasses the dialog. |

The sound switch in the family bar controls the quiz sounds. A quiz row or answer choice plays the choice tick. Setup buttons and length choices play the soft press.

## Answer Clock

“Start”, “Next question” and “Retry missed” open a question with the chosen time. The clock runs down continuously and announces each warning threshold once per question. The [answer clock specimens](../ui-design-system.html#answer-clock) show its readings and signals. Nothing adds time during a question.

The clock rests on a verdict, while a dialog or storage notice covers the question, and while the tab is hidden. Returning to the tab opens “Paused”. “Resume quiz” resumes from the time left.

At zero the horn sounds once and “Time is up.” appears. The quiz marks the right answer and records a miss. The report lists an expired question as “No answer in time”.

## Right and Wrong

A point requires an exact match to the set of right choices. The [verdict](../ui-design-system.html#verdict) distinguishes picked answers, omitted right answers and locked choices. The controls give screen readers “Right” or “Wrong”.

Confirm becomes available when both picks are made. After a verdict, “Next question” advances the sitting and “See where you are” opens the last question’s report. The [question card](../ui-design-system.html#question) shows where the action sits.

| Verdict | What Happens |
|---|---|
| “Right” | The aerostat rises one step and the sun opens its rays. The right-answer notes play before the climb sound. |
| “Not this one” | The aerostat drops one step, stopping at the ground. A cloud crosses the sun and the wrong-answer notes play. |

## Replay the Drawings

The large logo’s aerostat rises on entry and rises again when pressed. Press the sun to replay its rays. Press the score aerostat to light its burner, hear the cue and lift it briefly. [States](../states.md) gives the address for the summit and its drawing.

## Settings

These values come from the product’s rules configuration.

<!-- Written by scripts/generate/rules.mjs from config/rules/quiz.json; not edited by hand. -->

| Key | Value |
|---|---|
| `climb` | right 1, miss -1, floor 0 |
| `length` | 20, 40, 60 |
| `signals` | signal 10, at 10, figure 10; signal 30, at 30, figure 30; signal 60, at 60, figure 1 |
| `time` | choices (60, 120, 180), chosen 120 |
| `twoAnswersEnabled` | true |

The [configuration reference](../config.md) describes the settings.

## Review and Reload

Review addresses open examples by question ID and keep their answers out of saved history. The fox in the basket is the quiz’s player.

A plain reload opens the list of quizzes. When storage is available, right answers carry across visits. If storage fails, the quiz keeps answers for the visit and shows a notice. “Got it” returns focus to the first quiz row, current question, next-question button or report heading, according to the screen.
