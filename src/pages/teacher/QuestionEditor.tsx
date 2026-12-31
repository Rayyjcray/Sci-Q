import {
  blankQuestion,
  type QuestContent,
  type QuestionInput,
} from './questContent'

export function QuestionEditor({
  quest,
  onChange,
}: {
  quest: QuestContent
  onChange: (questions: QuestionInput[]) => void
}) {
  const { questions, type, feedback } = quest
  return (
    <section className="master-questions">
      <h2>Questions</h2>
      {questions.map((q, i) => {
        const number = i + 1
        function update(patch: Partial<QuestionInput>) {
          onChange(
            questions.map((item, n) =>
              n === i ? { ...item, ...patch } : item,
            ),
          )
        }
        return (
          <fieldset key={i}>
            <legend>Question {number}</legend>
            <label>
              Prompt
              <textarea
                className="in"
                rows={2}
                maxLength={1000}
                value={q.prompt}
                onChange={(e) => update({ prompt: e.target.value })}
              />
            </label>
            {type === 'short_answer' ? (
              <label>
                Correct answer
                <input
                  className="in"
                  maxLength={250}
                  value={q.answer}
                  onChange={(e) => update({ answer: e.target.value })}
                />
                <small>Capitalization doesn’t matter.</small>
              </label>
            ) : (
              <div
                role="radiogroup"
                aria-label={'Correct choice for question ' + number}
              >
                <small>
                  {type === 'true_false'
                    ? 'Select the correct answer.'
                    : 'Enter the choices and mark the correct one.'}
                </small>
                {(type === 'true_false' ? ['True', 'False'] : q.choices).map(
                  (choice, j) => (
                    <div className="master-choice" key={j}>
                      <label>
                        <input
                          type="radio"
                          name={'correct-' + number}
                          aria-label={
                            type === 'true_false'
                              ? choice
                              : 'Mark choice ' + (j + 1) + ' correct'
                          }
                          checked={q.correct === j}
                          onChange={() => update({ correct: j })}
                        />
                        {type === 'true_false'
                          ? choice
                          : String.fromCharCode(65 + j)}
                      </label>
                      {type === 'multiple_choice' && (
                        <input
                          className="in"
                          aria-label={'Choice ' + (j + 1)}
                          value={choice}
                          maxLength={250}
                          onChange={(e) =>
                            update({
                              choices: q.choices.map((value, k) =>
                                k === j ? e.target.value : value,
                              ),
                            })
                          }
                        />
                      )}
                    </div>
                  ),
                )}
                {type === 'multiple_choice' && (
                  <div className="master-row">
                    {q.choices.length < 4 && (
                      <button
                        type="button"
                        className="lobby-picker"
                        onClick={() => update({ choices: [...q.choices, ''] })}
                      >
                        + Add choice
                      </button>
                    )}
                    {q.choices.length > 2 && (
                      <button
                        type="button"
                        className="lobby-picker"
                        onClick={() =>
                          update({
                            choices: q.choices.slice(0, -1),
                            correct:
                              q.correct === q.choices.length - 1
                                ? -1
                                : q.correct,
                          })
                        }
                      >
                        Remove last choice
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            {feedback && (
              <label>
                Explanation (optional)
                <textarea
                  className="in"
                  rows={2}
                  maxLength={600}
                  placeholder="Shown after answering"
                  value={q.explanation}
                  onChange={(e) => update({ explanation: e.target.value })}
                />
              </label>
            )}
            {questions.length > 1 && (
              <button
                type="button"
                className="lobby-picker"
                onClick={() => onChange(questions.filter((_, n) => n !== i))}
              >
                Remove question {number}
              </button>
            )}
          </fieldset>
        )
      })}
      {questions.length < 30 && (
        <button
          type="button"
          className="lobby-button"
          onClick={() => onChange([...questions, blankQuestion()])}
        >
          + Add question
        </button>
      )}
    </section>
  )
}
