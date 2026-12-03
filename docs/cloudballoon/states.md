<!-- Written by scripts/generate/docs.mjs from pages.json; not edited by hand. -->

# States

Open a registered address to select a page state. The [frame cases](cases.md#frames) show which addresses the default frame comparison opens.

## The Quiz

Choose an area, play a quiz and read its report. Review addresses open individual examples directly.

`cloudballoon/index.html`

| Parameter | Opens |
|---|---|
| `area` | The id of an area on the home page, or all for a mixed quiz. Most reviews default to Storage. A review tied to a particular question opens the area that holds it. |
| `clean` | In a question review, every earlier answer is right. Without this parameter the second question is a miss if it precedes the one shown. |
| `dialog` | away opens “Paused” after a hidden tab, leave opens “Leave the quiz?” over a question, and about opens “About this page”. |
| `length` | The preferred length in Set the quiz. A retired length uses the closest configured choice, within the selected pool’s capacity. |
| `load` | loading or failed, the waiting and retry forms of Set the quiz |
| `notice` | 1 opens the lost-progress dialog for corrupt or unknown-format answers. unavailable shows the quiet line for a browser that refuses a read or write. |
| `picked` | 1 leaves one choice selected in a two-answer question review. Otherwise both picks are selected. |
| `q` | Position in the review quiz, limited to its length. The usual position is question 3. The long-statement review uses question 4, and the two-pick review uses question 6. |
| `signal` | 60, 30 or 10 seconds left on the question clock. Choose a longer time than the threshold to see its signal and announcement. |
| `sound` | off: the bar's sound switch off |
| `state` | The screen or example to open, as listed below. The plain address opens the home with its entrance. |
| `steps` | Review length from 2 to 30, limited to the available questions. In an area’s setup, a value below the first offered size previews a smaller pool. |
| `time` | 60, 120 or 180 seconds per question. The default is 60. |

| Address Suffix | Shows | Plays |
|---|---|---|
| `(plain)` | the home as a plain visit opens it: the large masthead and the list of quizzes | two clouds part (on a desktop the pair beside the panel) as the aerostat rises with them, then the sun opens its rays once; the masthead's aerostat rises once |
| `?state=end` | the report: five right, three missed and “Missed answers”. The flag’s cloud stands halfway up the sky and the sun grows. |  |
| `?state=evidence` | The Amazon EFS verdict with its Cloud Soup and AWS page chips |  |
| `?state=facts` | A question whose choices are types of one service, before the answer: each choice is its name alone |  |
| `?state=home` | the home: the large masthead and the list of quizzes | the masthead's aerostat rises on entrance and on a press. Pressing the sun opens its rays. Pressing the score aerostat lights its burner and lifts it above its score. |
| `?state=home&dialog=about` | the dialog About this page over the dimmed home |  |
| `?state=home&notice=1` | The lost-progress dialog over the home after a corrupt or unknown-format save. “Got it” dismisses it. |  |
| `?state=home&notice=unavailable` | The home with a quiet line explaining that this browser cannot keep answers. A reader can still open a quiz. |  |
| `?state=home&sound=off` | the home with the bar's sound switch off |  |
| `?state=late` | Question 3 with “Time is up.” and the right answer marked. “Next question” opens question 4. |  |
| `?state=longest-pair` | The longest answer choice in a two-answer question with Confirm ready |  |
| `?state=longest-single` | The longest answer choice in a single-answer question |  |
| `?state=longest-single-stem` | The longest single-answer stem with its choices |  |
| `?state=longstem&area=analytics` | A long question about transforming and delivering events and accessing topics, with its service choices |  |
| `?state=longstem&area=analytics&notice=1` | The lost-progress dialog over the longest two-answer stem, with Confirm ready |  |
| `?state=longstem&area=analytics&notice=1&picked=1` | The lost-progress dialog over the longest two-answer stem, with “Pick 1 more to confirm” |  |
| `?state=noscript` | The static home, sample questions with their answers open, the report and About this page in reading order. The Sound switch and dialog Close button are hidden. |  |
| `?state=paired-evidence` | Two correct answers with their own Cloud Soup and AWS page chips |  |
| `?state=paired-services` | Two correct services with named evidence chips and a follow-up search after the second |  |
| `?state=picktwo` | the pick of two with two choices picked, selection marks and Confirm ready |  |
| `?state=picktwo&picked=1` | the pick of two with one choice picked and “Pick 1 more to confirm” |  |
| `?state=question` | question 3 of 8, the second missed before it: the small masthead, where the quiz stands, the fresh question clock, the stem and its choices |  |
| `?state=question&area=all&time=120&signal=60` | a question of all areas at one minute left: the timer's first signal and its line |  |
| `?state=question&dialog=away` | the paused question waiting for Resume quiz |  |
| `?state=question&dialog=leave` | the dialog Leave the quiz? over a question |  |
| `?state=question&q=1` | The whole aerostat at the start of the first question |  |
| `?state=question&q=5&clean` | question 5 of 8 with every answer before it right: the aerostat four steps up |  |
| `?state=question&q=8&clean` | The whole aerostat seven steps into an eight-question quiz |  |
| `?state=question&signal=10` | a question at ten seconds left, the bar and the figure in their late colour, and the ten-second announcement |  |
| `?state=question&steps=12&clean` | Question 3 of 12 after two right answers, with the aerostat above its starting point |  |
| `?state=question&time=120&signal=30` | The question clock at thirty seconds |  |
| `?state=right` | Question 3 with “Right”, the judged choices, each with its own explanation and “Next question”. The aerostat is one step higher. |  |
| `?state=right&q=6` | A Storage verdict with a Cloud Soup card link and a direct AWS page link. |  |
| `?state=sentence` | A sentence choice wraps in full |  |
| `?state=sentencepair` | A sentence pick of two |  |
| `?state=setup` | “Set the quiz” over the home with the Storage name and icons, all three question-count choices and 1 min per question selected under “Time to answer” |  |
| `?state=setup&area=all&length=60` | All areas with 60 questions selected |  |
| `?state=setup&area=all&load=loading` | Sequential loading progress for All areas |  |
| `?state=setup&area=analytics` | Analytics setup with lengths calculated from the full Analytics pool |  |
| `?state=setup&area=business-applications` | Business applications setup |  |
| `?state=setup&area=compute&length=60` | Compute with sixty questions selected |  |
| `?state=setup&area=cost` | Cost with its entire 18-question pool and no length choices |  |
| `?state=setup&area=databases&length=40` | Databases with forty questions selected |  |
| `?state=setup&area=identity` | Identity with 20 selected and 40 and 60 disabled |  |
| `?state=setup&area=identity&steps=12` | Setup with a 12-question review pool and no length choices |  |
| `?state=setup&area=storage` | Storage setup: the area's name and icons, the lengths and the time per question |  |
| `?state=setup&load=failed` | “The questions did not load.” with “Try again” available and Start disabled |  |
| `?state=setup&load=loading` | “Loading the questions…” with Start disabled |  |
| `?state=setup&time=120` | Time set to two minutes per question |  |
| `?state=sources` | Cloud Soup and AWS page chips for the sentence answer |  |
| `?state=statements` | The verdict of a question whose choices are types: each choice’s value with its attribute’s name, explanation and sources |  |
| `?state=summit` | the summit's yellow report: every answer right and “Nothing missed.” | the rays turn three times by a twelfth and rest within five seconds. Pressing the resting sun repeats the motion |
| `?state=wrong` | Question 3 with “Not this one”, the judged choices with their explanations and sources |  |
| `?state=wrong140` | question 4 answered wrong, a long statement for the selected answer |  |
