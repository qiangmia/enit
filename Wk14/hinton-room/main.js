(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const BEST_KEY = "enit_hinton_best_score_v1";
  const MISSIONS = window.HINTON_MISSIONS || [];
  const RANKS = window.HINTON_RANKS || [];
  const QUESTIONS = (window.ENIT_DEFAULT_QUESTIONS || [])
    .filter((q) => q.week === 15 && q.category === "Hinton video" && q.type === "mc")
    .sort((a, b) => a.id - b.id);

  const state = {
    started: false,
    index: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    correctCount: 0,
    answered: false,
    hintUsed: false,
    records: []
  };

  window.__hintonErrors = [];
  window.addEventListener("error", function (event) {
    window.__hintonErrors.push(String((event && event.message) || "error"));
  });

  function readBest() {
    try {
      return Math.max(0, Number(localStorage.getItem(BEST_KEY)) || 0);
    } catch (error) {
      return 0;
    }
  }

  function saveBest(value) {
    try {
      localStorage.setItem(BEST_KEY, String(value));
    } catch (error) {
      return;
    }
  }

  function missionFor(q) {
    return MISSIONS.find((mission) => mission.id === q.mission) || MISSIONS[0];
  }

  function currentMission() {
    return missionFor(QUESTIONS[state.index]);
  }

  function missionRecordCount(missionId) {
    return state.records.filter((record) => record.mission === missionId).length;
  }

  function missionQuestionCount(missionId) {
    return QUESTIONS.filter((q) => q.mission === missionId).length;
  }

  function resetState() {
    state.started = false;
    state.index = 0;
    state.score = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.correctCount = 0;
    state.answered = false;
    state.hintUsed = false;
    state.records = [];
  }

  function renderPreview() {
    const list = $("mission-preview-list");
    list.replaceChildren();
    MISSIONS.forEach((mission) => {
      const li = document.createElement("li");
      const number = document.createElement("span");
      number.className = "preview-number";
      number.textContent = mission.number;
      const copy = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = mission.title;
      const label = document.createElement("span");
      label.textContent = mission.label;
      copy.append(title, label);
      li.append(number, copy);
      list.appendChild(li);
    });
  }

  function renderMissionList() {
    const list = $("mission-list");
    list.replaceChildren();
    const active = currentMission();
    MISSIONS.forEach((mission) => {
      const complete = missionRecordCount(mission.id) === missionQuestionCount(mission.id);
      const current = mission.id === active.id;
      const li = document.createElement("li");
      li.className = complete ? "is-complete" : (current ? "is-current" : "");
      if (current) li.setAttribute("aria-current", "step");

      const index = document.createElement("span");
      index.className = "mission-index";
      index.textContent = mission.number;
      const title = document.createElement("span");
      title.textContent = mission.title;
      const status = document.createElement("span");
      status.className = "mission-state";
      status.textContent = complete ? "Done" : (current ? "Now" : "Next");
      li.append(index, title, status);
      list.appendChild(li);
    });
  }

  function updateHud() {
    const mission = currentMission();
    const missionNumber = MISSIONS.findIndex((item) => item.id === mission.id) + 1;
    $("hud-mission").textContent = missionNumber + " / " + MISSIONS.length;
    $("hud-question").textContent = (state.index + 1) + " / " + QUESTIONS.length;
    $("hud-score").textContent = state.score;
    $("hud-streak").textContent = state.streak;
    $("hud-best").textContent = Math.max(readBest(), state.score);
  }

  function renderQuestion(focusPrompt) {
    const q = QUESTIONS[state.index];
    const mission = missionFor(q);
    const missionNumber = MISSIONS.findIndex((item) => item.id === mission.id) + 1;

    $("question-kicker").textContent = "Mission " + mission.number + " · " + mission.label;
    $("question-title").textContent = mission.title;
    $("mission-brief").textContent = mission.brief;
    $("question-prompt").textContent = q.question;
    $("question-stamp").className = "status-stamp";
    $("question-stamp").textContent = "Decision pending";
    $("question-card").classList.remove("is-correct", "is-wrong");

    const options = $("options");
    options.replaceChildren();
    q.options.forEach((text, optionIndex) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "option";
      button.dataset.option = String(optionIndex);
      button.setAttribute("aria-label", String.fromCharCode(65 + optionIndex) + ". " + text);

      const letter = document.createElement("span");
      letter.className = "option-letter";
      letter.setAttribute("aria-hidden", "true");
      letter.textContent = String.fromCharCode(65 + optionIndex);
      const copy = document.createElement("span");
      copy.textContent = text;
      button.append(letter, copy);
      button.addEventListener("click", function () {
        chooseAnswer(optionIndex);
      });
      options.appendChild(button);
    });

    const feedback = $("feedback");
    feedback.hidden = true;
    feedback.className = "feedback";
    feedback.replaceChildren();

    $("hint").disabled = false;
    $("hint").textContent = "Use a hint";
    $("next").hidden = true;
    $("next").textContent = state.index === QUESTIONS.length - 1 ? "See results" : "Next decision";

    updateHud();
    renderMissionList();
    if (focusPrompt) $("question-prompt").focus({ preventScroll: true });
  }

  function chooseAnswer(optionIndex) {
    if (state.answered) return;
    const selected = $("options").querySelector('[data-option="' + optionIndex + '"]');
    if (!selected || selected.disabled) return;

    state.answered = true;
    const q = QUESTIONS[state.index];
    const mission = missionFor(q);
    const correct = optionIndex === q.answer;
    const points = correct ? (state.hintUsed ? 50 : 100) : 0;

    state.score += points;
    if (correct) {
      state.streak += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      state.correctCount += 1;
    } else {
      state.streak = 0;
    }

    state.records.push({
      id: q.id,
      mission: mission.id,
      missionNumber: mission.number,
      missionTitle: mission.title,
      question: q.question,
      selected: optionIndex,
      selectedText: q.options[optionIndex],
      answer: q.answer,
      answerText: q.options[q.answer],
      explain: q.explain,
      correct: correct,
      points: points,
      hintUsed: state.hintUsed
    });

    $("options").querySelectorAll(".option").forEach((button) => {
      button.disabled = true;
      const index = Number(button.dataset.option);
      if (index === q.answer) button.classList.add("is-correct");
      if (index === optionIndex && !correct) button.classList.add("is-wrong");
    });

    $("question-card").classList.add(correct ? "is-correct" : "is-wrong");
    $("question-stamp").className = "status-stamp " + (correct ? "is-correct" : "is-wrong");
    $("question-stamp").textContent = correct ? "Correct" : "Review";

    const feedback = $("feedback");
    feedback.className = "feedback " + (correct ? "is-good" : "is-bad");
    feedback.replaceChildren();
    const heading = document.createElement("h3");
    heading.tabIndex = -1;
    heading.textContent = correct ? "Correct decision." : "Not quite.";
    feedback.appendChild(heading);

    if (!correct) {
      const answer = document.createElement("p");
      answer.className = "correct-answer";
      answer.textContent = "Best answer: " + String.fromCharCode(65 + q.answer) + ". " + q.options[q.answer];
      feedback.appendChild(answer);
    }

    const explanation = document.createElement("p");
    explanation.textContent = q.explain;
    feedback.appendChild(explanation);
    feedback.hidden = false;

    $("hint").disabled = true;
    $("hint").textContent = state.hintUsed ? "Hint used" : "Hint unavailable";
    $("next").hidden = false;
    updateHud();
    renderMissionList();
    heading.focus({ preventScroll: true });
  }

  function useHint() {
    if (state.answered || state.hintUsed) return;
    const q = QUESTIONS[state.index];
    const wrong = q.options
      .map((text, index) => index)
      .filter((index) => index !== q.answer);
    if (!wrong.length) return;

    state.hintUsed = true;
    const eliminated = wrong[0];
    const button = $("options").querySelector('[data-option="' + eliminated + '"]');
    button.disabled = true;
    button.classList.add("is-eliminated");
    button.setAttribute("aria-label", "Eliminated: " + q.options[eliminated]);
    $("hint").disabled = true;
    $("hint").textContent = "Hint used · 50 points available";
    $("question-stamp").textContent = "Hint used";
  }

  function nextQuestion() {
    if (!state.answered) return;
    if (state.index === QUESTIONS.length - 1) {
      finishGame();
      return;
    }
    state.index += 1;
    state.answered = false;
    state.hintUsed = false;
    renderQuestion(true);
    $("question-card").scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function startGame() {
    resetState();
    state.started = true;
    $("intro").hidden = true;
    $("results").hidden = true;
    $("game").hidden = false;
    renderQuestion(true);
    window.scrollTo(0, 0);
  }

  function renderReview() {
    const list = $("review-list");
    list.replaceChildren();
    const missed = state.records.filter((record) => !record.correct);
    if (!missed.length) {
      const perfect = document.createElement("p");
      perfect.className = "small";
      perfect.textContent = "Perfect run. You did not miss any decisions.";
      list.appendChild(perfect);
      return;
    }

    missed.forEach((record) => {
      const item = document.createElement("article");
      item.className = "review-item";
      const heading = document.createElement("h4");
      heading.textContent = "Mission " + record.missionNumber + " · " + record.missionTitle;
      const question = document.createElement("p");
      question.textContent = record.question;
      const selected = document.createElement("p");
      const selectedLabel = document.createElement("span");
      selectedLabel.className = "review-label";
      selectedLabel.textContent = "Your answer: ";
      selected.append(selectedLabel, document.createTextNode(record.selectedText));
      const answer = document.createElement("p");
      const answerLabel = document.createElement("span");
      answerLabel.className = "review-label";
      answerLabel.textContent = "Best answer: ";
      answer.append(answerLabel, document.createTextNode(record.answerText));
      const explanation = document.createElement("p");
      explanation.textContent = record.explain;
      item.append(heading, question, selected, answer, explanation);
      list.appendChild(item);
    });
  }

  function finishGame() {
    const accuracy = Math.round((state.correctCount / QUESTIONS.length) * 100);
    const rank = RANKS.find((item) => accuracy >= item.min) || RANKS[RANKS.length - 1];
    const previousBest = readBest();
    const best = Math.max(previousBest, state.score);
    saveBest(best);

    $("result-title").textContent = rank.title;
    $("final-score").textContent = state.score;
    $("max-score").textContent = "/ " + (QUESTIONS.length * 100);
    $("final-accuracy").textContent = accuracy + "%";
    $("final-streak").textContent = state.bestStreak;
    $("final-best").textContent = best;
    $("result-note").textContent = state.correctCount + " of " + QUESTIONS.length + " decisions correct. " + rank.note;
    renderReview();
    $("game").hidden = true;
    $("results").hidden = false;
    $("result-title").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function openVideo() {
    const mission = currentMission();
    const dialog = $("video-dialog");
    const video = $("hinton-video");
    $("video-kicker").textContent = "Mission " + mission.number + " · " + mission.label;
    $("video-title").textContent = mission.title;
    if (!dialog.open) dialog.showModal();
    video.pause();
    video.load();

    function playVideo() {
      const playback = video.play();
      if (playback && typeof playback.catch === "function") playback.catch(function () {});
    }

    function seekAndPlay() {
      if (Math.abs(video.currentTime - mission.videoStart) < 0.01) {
        playVideo();
        return;
      }
      video.addEventListener("seeked", playVideo, { once: true });
      try {
        video.currentTime = mission.videoStart;
      } catch (error) {
        playVideo();
      }
    }

    if (video.readyState >= 1) {
      seekAndPlay();
    } else {
      video.addEventListener("loadedmetadata", seekAndPlay, { once: true });
    }
  }

  $("start").addEventListener("click", startGame);
  $("replay").addEventListener("click", startGame);
  $("hint").addEventListener("click", useHint);
  $("next").addEventListener("click", nextQuestion);
  $("open-video").addEventListener("click", openVideo);
  $("close-video").addEventListener("click", function () {
    $("video-dialog").close();
  });
  $("video-dialog").addEventListener("close", function () {
    $("hinton-video").pause();
  });
  $("video-dialog").addEventListener("click", function (event) {
    if (event.target === $("video-dialog")) $("video-dialog").close();
  });

  document.addEventListener("keydown", function (event) {
    if ($("video-dialog").open || $("game").hidden) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (!state.answered && /^[1-4]$/.test(event.key)) {
      event.preventDefault();
      chooseAnswer(Number(event.key) - 1);
      return;
    }
    if (state.answered && event.key === "Enter") {
      const tag = event.target.tagName;
      if (tag !== "BUTTON" && tag !== "A") {
        event.preventDefault();
        nextQuestion();
      }
    }
  });

  function runQA() {
    const report = $("qa-report");
    try {
      startGame();
      QUESTIONS.forEach((q, index) => {
        chooseAnswer(q.answer);
        const next = $("next");
        if (!next || next.hidden) throw new Error("missing next button at question " + (index + 1));
        next.click();
      });
      if ($("results").hidden) throw new Error("results not shown");
      if ($("final-score").textContent !== String(QUESTIONS.length * 100)) throw new Error("score=" + $("final-score").textContent);
      if ($("final-accuracy").textContent !== "100%") throw new Error("accuracy=" + $("final-accuracy").textContent);
      if (window.__hintonErrors.length) throw new Error(window.__hintonErrors.join(" | "));
      report.textContent = "QA PASS: " + QUESTIONS.length + " questions, score " + $("final-score").textContent + ", accuracy 100%.";
    } catch (error) {
      report.textContent = "QA FAIL: " + String((error && error.message) || error);
    }
    report.hidden = false;
  }

  if (QUESTIONS.length !== 12 || MISSIONS.length !== 6) {
    $("start").disabled = true;
    const warning = document.createElement("p");
    warning.className = "small";
    warning.textContent = "The Hinton question set could not be loaded. Please reload the page.";
    $("intro").querySelector(".actions").appendChild(warning);
    console.error("Hinton game content mismatch", { questions: QUESTIONS.length, missions: MISSIONS.length });
  } else {
    renderPreview();
    updateHud();
    const params = new URLSearchParams(location.search);
    if (params.get("qa") === "1") runQA();
  }
})();
