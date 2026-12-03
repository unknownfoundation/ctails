  // Keep link destinations available before a visitor copies or opens them.
  const retirementQuestions = [...document.querySelectorAll('.row[data-end] [data-ask-ai="retirement"]')].map(link => {
    const row = link.closest(ROW);
    const service = row.querySelector(ROW_NAME).textContent;
    const destination = state => askAiAddress("retirement", { service, state }, key => words.askAi[key]);
    return { link, finish: indexOf(row.dataset.end), ended: destination(words.askAi.ended), ahead: destination(words.askAi.ahead) };
  });
  function updateRetirementQuestions(day) {
    for (const { link, finish, ended, ahead } of retirementQuestions) {
      const destination = finish <= day ? ended : ahead;
      if (link.getAttribute("href") !== destination) link.setAttribute("href", destination);
    }
  }
