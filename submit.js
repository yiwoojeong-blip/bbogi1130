/**
 * 우리 반 발표자 & 순서 추첨기 - 메인 로직 (submit.js)
 * - 명단 파싱, 유효성 검사, localStorage 자동 저장
 * - 한 명씩 뽑기 (슬롯머신 감속 애니메이션 + 질문 연동)
 * - 전체 순서 정하기 (Fisher-Yates 셔플 + 클립보드 복사)
 * - Web Audio API 효과음 (틱 사운드 & 당첨 팡파르)
 */

(() => {
  "use strict";

  // =========================================================================
  // 1. 상수 및 상태 관리
  // =========================================================================
  const STORAGE_KEYS = {
    ROSTER: "classroom_picker_roster_v1",
    HISTORY: "classroom_picker_history_v1",
    SETTINGS: "classroom_picker_settings_v1"
  };

  const SAMPLE_ROSTER = [
    "김민준", "이서연", "박도윤", "최지우",
    "정하은", "강시우", "조서현", "윤예준",
    "장수빈", "임지호", "한유진", "오현우"
  ].join("\n");

  const state = {
    mode: "single", // "single" | "order"
    soundEnabled: true,
    excludePicked: true,
    dedupe: true,
    assignOrderQuestions: false,
    pickedHistory: [], // 뽑힌 학생 이름 배열 (순서대로 누적)
    currentOrder: [], // [{ name, question }]
    isAnimating: false,
    activeTimerId: null
  };

  // =========================================================================
  // 2. DOM 요소 참조
  // =========================================================================
  const el = {
    drawForm: document.getElementById("drawForm"),
    studentInput: document.getElementById("studentInput"),
    saveIndicator: document.getElementById("saveIndicator"),
    totalCount: document.getElementById("totalCount"),
    remainingCount: document.getElementById("remainingCount"),
    excludePickedCheckbox: document.getElementById("excludePickedCheckbox"),
    dedupeCheckbox: document.getElementById("dedupeCheckbox"),
    dupRemovedBadge: document.getElementById("dupRemovedBadge"),
    sampleRosterBtn: document.getElementById("sampleRosterBtn"),
    clearRosterBtn: document.getElementById("clearRosterBtn"),

    soundToggleBtn: document.getElementById("soundToggleBtn"),
    soundIcon: document.getElementById("soundIcon"),
    soundLabel: document.getElementById("soundLabel"),
    resetHistoryBtn: document.getElementById("resetHistoryBtn"),
    fullscreenBtn: document.getElementById("fullscreenBtn"),

    tabSingle: document.getElementById("tabSingle"),
    tabOrder: document.getElementById("tabOrder"),
    panelSingle: document.getElementById("panelSingle"),
    panelOrder: document.getElementById("panelOrder"),

    singleStageBox: document.getElementById("singleStageBox"),
    stageStatusBadge: document.getElementById("stageStatusBadge"),
    winnerDisplay: document.getElementById("winnerDisplay"),
    questionBox: document.getElementById("questionBox"),
    questionCategory: document.getElementById("questionCategory"),
    questionText: document.getElementById("questionText"),
    rerollQuestionBtn: document.getElementById("rerollQuestionBtn"),
    pickOneBtn: document.getElementById("pickOneBtn"),

    shuffleOrderBtn: document.getElementById("shuffleOrderBtn"),
    copyOrderBtn: document.getElementById("copyOrderBtn"),
    assignOrderQuestionsCheckbox: document.getElementById("assignOrderQuestionsCheckbox"),
    orderResultGrid: document.getElementById("orderResultGrid"),

    historySection: document.getElementById("historySection"),
    pickedCount: document.getElementById("pickedCount"),
    historyList: document.getElementById("historyList"),

    confettiCanvas: document.getElementById("confettiCanvas"),
    toast: document.getElementById("toast")
  };

  // =========================================================================
  // 3. Web Audio API 효과음 엔진 (외부 음원 없이 합성)
  // =========================================================================
  const SoundFX = (() => {
    let audioCtx = null;

    function getContext() {
      if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return null;
        audioCtx = new AudioContextClass();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    }

    /**
     * 추첨 회전 틱(Tick) 소리
     * @param {number} progress 0.0 ~ 1.0 진행도 (끝으로 갈수록 음정이 미세하게 올라감)
     */
    function playTick(progress = 0.5) {
      if (!state.soundEnabled) return;
      const ctx = getContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "triangle";
      const baseFreq = 500 + Math.min(Math.max(progress, 0), 1) * 340;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.65, now + 0.045);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.055);
    }

    /**
     * 당첨 팡파르 효과음 (밝은 장조 아르페지오 + 화음)
     */
    function playFanfare() {
      if (!state.soundEnabled) return;
      const ctx = getContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      // C5 -> E5 -> G5 -> C6 경쾌한 상승 팡파르
      const notes = [
        { freq: 523.25, start: 0.0, duration: 0.16, vol: 0.16 },
        { freq: 659.25, start: 0.1, duration: 0.16, vol: 0.16 },
        { freq: 783.99, start: 0.2, duration: 0.18, vol: 0.18 },
        { freq: 1046.5, start: 0.31, duration: 0.55, vol: 0.22 }
      ];

      notes.forEach((n) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(n.freq, now + n.start);

        gain.gain.setValueAtTime(0.001, now + n.start);
        gain.gain.linearRampToValueAtTime(n.vol, now + n.start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.duration);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + n.start);
        osc.stop(now + n.start + n.duration + 0.02);
      });

      // 마지막 울림에 따뜻한 화음(E5 + G5) 추가
      [659.25, 783.99].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + 0.31);

        gain.gain.setValueAtTime(0.001, now + 0.31);
        gain.gain.linearRampToValueAtTime(0.09, now + 0.35);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + 0.31);
        osc.stop(now + 0.88);
      });
    }

    /**
     * 가벼운 확인음 (복사, 질문 교체, 효과음 켜기 등)
     */
    function playChime() {
      if (!state.soundEnabled) return;
      const ctx = getContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(740, now);
      osc.frequency.exponentialRampToValueAtTime(987.77, now + 0.09);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.15);
    }

    return { playTick, playFanfare, playChime };
  })();

  // =========================================================================
  // 4. 경량 컨페티(축하 꽃가루) 캔버스 효과
  // =========================================================================
  const ConfettiFX = (() => {
    let particles = [];
    let rafId = null;

    const COLORS = ["#4f46e5", "#2563eb", "#10b981", "#f59e0b", "#ec4899", "#06b6d4"];

    function launch() {
      const canvas = el.confettiCanvas;
      if (!canvas) return;
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;

      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cx = rect.width / 2;
      const cy = rect.height * 0.42;

      particles = [];
      for (let i = 0; i < 64; i++) {
        const angle = (Math.random() * Math.PI * 2);
        const speed = 3 + Math.random() * 7.5;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 3.2,
          size: 6 + Math.random() * 6,
          color: COLORS[i % COLORS.length],
          rotation: Math.random() * 360,
          rotSpeed: (Math.random() - 0.5) * 14,
          alpha: 1,
          gravity: 0.18 + Math.random() * 0.08
        });
      }

      if (rafId) cancelAnimationFrame(rafId);

      function render() {
        ctx.clearRect(0, 0, rect.width, rect.height);
        let alive = 0;

        for (const p of particles) {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += p.gravity;
          p.vx *= 0.985;
          p.rotation += p.rotSpeed;
          p.alpha -= 0.014;

          if (p.alpha > 0.02) {
            alive++;
            ctx.save();
            ctx.globalAlpha = Math.max(p.alpha, 0);
            ctx.translate(p.x, p.y);
            ctx.rotate((p.rotation * Math.PI) / 180);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
            ctx.restore();
          }
        }

        if (alive > 0) {
          rafId = requestAnimationFrame(render);
        } else {
          ctx.clearRect(0, 0, rect.width, rect.height);
          rafId = null;
        }
      }

      rafId = requestAnimationFrame(render);
    }

    return { launch };
  })();

  // =========================================================================
  // 5. 핵심 알고리즘 및 유틸리티 (파싱, 셔플, 토스트, 저장)
  // =========================================================================

  /**
   * 학생 명단 파싱 (줄바꿈 또는 쉼표 구분, 공백 정리, 중복 제거 옵션 지원)
   * @param {string} rawText
   * @param {boolean} dedupe
   * @returns {{ students: string[], removedDuplicates: number }}
   */
  function parseStudents(rawText, dedupe) {
    const rawItems = String(rawText || "")
      .split(/[\r\n,]+/)
      .map((name) => name.trim())
      .filter((name) => name.length > 0);

    if (!dedupe) {
      return { students: rawItems, removedDuplicates: 0 };
    }

    const seen = new Set();
    const unique = [];
    for (const name of rawItems) {
      if (!seen.has(name)) {
        seen.add(name);
        unique.push(name);
      }
    }

    return {
      students: unique,
      removedDuplicates: rawItems.length - unique.length
    };
  }

  /**
   * 이미 뽑힌 학생 제외 옵션을 반영해 현재 추첨 가능한 후보 목록을 계산합니다.
   * (중복 이름이 허용된 경우에도 뽑힌 횟수만큼만 차감)
   */
  function getEligibleStudents(allStudents) {
    if (!state.excludePicked) {
      return [...allStudents];
    }

    const pickedCounts = new Map();
    for (const name of state.pickedHistory) {
      pickedCounts.set(name, (pickedCounts.get(name) || 0) + 1);
    }

    const remaining = [];
    for (const name of allStudents) {
      const count = pickedCounts.get(name) || 0;
      if (count > 0) {
        pickedCounts.set(name, count - 1);
      } else {
        remaining.push(name);
      }
    }
    return remaining;
  }

  /**
   * Fisher-Yates 셔플 알고리즘 (원본 배열을 변경하지 않고 새 배열 반환)
   * @template T
   * @param {T[]} list
   * @returns {T[]}
   */
  function fisherYatesShuffle(list) {
    const arr = [...list];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /**
   * 안전한 HTML 이스케이프
   */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * 토스트 알림 표시
   */
  let toastTimeout = null;
  function showToast(message, type = "default") {
    el.toast.textContent = message;
    el.toast.className = "toast-container show" + (type !== "default" ? ` ${type}` : "");

    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      el.toast.classList.remove("show");
    }, 2800);
  }

  /**
   * localStorage 저장 / 복원
   */
  let saveBadgeTimer = null;
  function saveRosterToStorage() {
    try {
      localStorage.setItem(STORAGE_KEYS.ROSTER, el.studentInput.value);
      el.saveIndicator.textContent = "자동 저장됨";
      el.saveIndicator.style.opacity = "1";
      if (saveBadgeTimer) clearTimeout(saveBadgeTimer);
      saveBadgeTimer = setTimeout(() => {
        el.saveIndicator.style.opacity = "0.78";
      }, 1200);
    } catch {
      // 스토리지 접근 불가 환경 무시
    }
  }

  function saveHistoryToStorage() {
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(state.pickedHistory));
    } catch {
      // 무시
    }
  }

  function saveSettingsToStorage() {
    try {
      localStorage.setItem(
        STORAGE_KEYS.SETTINGS,
        JSON.stringify({
          mode: state.mode,
          soundEnabled: state.soundEnabled,
          excludePicked: state.excludePicked,
          dedupe: state.dedupe,
          assignOrderQuestions: state.assignOrderQuestions
        })
      );
    } catch {
      // 무시
    }
  }

  function loadFromStorage() {
    try {
      const savedRoster = localStorage.getItem(STORAGE_KEYS.ROSTER);
      if (savedRoster !== null) {
        el.studentInput.value = savedRoster;
      }

      const savedHistory = localStorage.getItem(STORAGE_KEYS.HISTORY);
      if (savedHistory) {
        const parsed = JSON.parse(savedHistory);
        if (Array.isArray(parsed)) {
          state.pickedHistory = parsed.filter((item) => typeof item === "string" && item.trim() !== "");
        }
      }

      const savedSettings = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        if (parsed && typeof parsed === "object") {
          if (parsed.mode === "single" || parsed.mode === "order") state.mode = parsed.mode;
          if (typeof parsed.soundEnabled === "boolean") state.soundEnabled = parsed.soundEnabled;
          if (typeof parsed.excludePicked === "boolean") state.excludePicked = parsed.excludePicked;
          if (typeof parsed.dedupe === "boolean") state.dedupe = parsed.dedupe;
          if (typeof parsed.assignOrderQuestions === "boolean") {
            state.assignOrderQuestions = parsed.assignOrderQuestions;
          }
        }
      }
    } catch {
      // 파싱 실패 시 기본값 유지
    }
  }

  // =========================================================================
  // 6. UI 동기화 및 렌더링
  // =========================================================================

  function updateRosterStats() {
    const { students, removedDuplicates } = parseStudents(el.studentInput.value, state.dedupe);
    const eligible = getEligibleStudents(students);

    el.totalCount.textContent = String(students.length);
    el.remainingCount.textContent = String(eligible.length);

    if (state.dedupe && removedDuplicates > 0) {
      el.dupRemovedBadge.textContent = `중복 ${removedDuplicates}건 제외됨`;
    } else {
      el.dupRemovedBadge.textContent = "";
    }
  }

  function updateSoundButtonUI() {
    el.soundToggleBtn.setAttribute("aria-pressed", String(state.soundEnabled));
    if (state.soundEnabled) {
      el.soundToggleBtn.classList.remove("btn-sound-off");
      el.soundToggleBtn.classList.add("btn-sound-on");
      el.soundIcon.textContent = "🔊";
      el.soundLabel.textContent = "효과음 켜짐";
    } else {
      el.soundToggleBtn.classList.remove("btn-sound-on");
      el.soundToggleBtn.classList.add("btn-sound-off");
      el.soundIcon.textContent = "🔇";
      el.soundLabel.textContent = "효과음 꺼짐";
    }
  }

  function switchMode(newMode) {
    if (state.isAnimating) return;
    state.mode = newMode;
    saveSettingsToStorage();

    const isSingle = newMode === "single";

    el.tabSingle.classList.toggle("active", isSingle);
    el.tabSingle.setAttribute("aria-selected", String(isSingle));
    el.panelSingle.classList.toggle("active", isSingle);

    el.tabOrder.classList.toggle("active", !isSingle);
    el.tabOrder.setAttribute("aria-selected", String(!isSingle));
    el.panelOrder.classList.toggle("active", !isSingle);

    el.historySection.style.display = isSingle ? "" : "none";
  }

  function renderHistory() {
    el.pickedCount.textContent = String(state.pickedHistory.length);

    if (state.pickedHistory.length === 0) {
      el.historyList.innerHTML = '<span class="history-empty">아직 뽑힌 학생이 없습니다.</span>';
      return;
    }

    // 최신 당첨자가 맨 앞에 오도록 역순 렌더링 (번호는 뽑힌 순서 그대로 표시)
    const chipsHtml = state.pickedHistory
      .map((name, idx) => ({ name, order: idx + 1, isLatest: idx === state.pickedHistory.length - 1 }))
      .reverse()
      .map(
        (item) =>
          `<span class="history-chip${item.isLatest ? " latest" : ""}">` +
          `<span class="chip-num">${item.order}</span>` +
          `<span>${escapeHtml(item.name)}</span>` +
          `</span>`
      )
      .join("");

    el.historyList.innerHTML = chipsHtml;
  }

  function displayQuestion(questionObj) {
    const q = questionObj || { category: "기본", text: "자유롭게 발표를 시작해 주세요!" };
    el.questionCategory.textContent = q.category;
    el.questionCategory.setAttribute("data-cat", q.category);
    el.questionText.textContent = q.text;
    el.questionBox.classList.remove("hidden");
  }

  function resetSingleDisplay() {
    el.singleStageBox.classList.remove("spinning", "winner");
    el.stageStatusBadge.textContent = "추첨 대기 중";
    el.winnerDisplay.className = "winner-name-slot placeholder";
    el.winnerDisplay.textContent = "아래 버튼을 눌러 발표자를 뽑아보세요!";
    el.questionBox.classList.add("hidden");
  }

  function setControlsDisabled(disabled) {
    el.pickOneBtn.disabled = disabled;
    el.shuffleOrderBtn.disabled = disabled;
    el.tabSingle.disabled = disabled;
    el.tabOrder.disabled = disabled;
    el.resetHistoryBtn.disabled = disabled;
    el.sampleRosterBtn.disabled = disabled;
    el.clearRosterBtn.disabled = disabled;
  }

  // =========================================================================
  // 7. 모드 1: [한 명씩 뽑기] 슬롯머신 애니메이션
  // =========================================================================

  function startSinglePick() {
    if (state.isAnimating) return;

    const { students } = parseStudents(el.studentInput.value, state.dedupe);
    if (students.length === 0) {
      showToast("학생 명단을 먼저 입력해 주세요!", "error");
      el.studentInput.focus();
      return;
    }

    const eligible = getEligibleStudents(students);
    if (eligible.length === 0) {
      showToast("모든 학생이 이미 뽑혔습니다! '기록 초기화'를 누르거나 제외 옵션을 해제해 주세요.", "error");
      return;
    }

    // 최종 당첨자 균등 무작위 결정
    const finalWinner = eligible[Math.floor(Math.random() * eligible.length)];

    state.isAnimating = true;
    setControlsDisabled(true);

    el.singleStageBox.classList.remove("winner");
    el.singleStageBox.classList.add("spinning");
    el.stageStatusBadge.textContent = "🎰 발표자 추첨 중...";
    el.questionBox.classList.add("hidden");
    el.winnerDisplay.className = "winner-name-slot rolling";

    // 후보가 1명만 남았을 때는 짧은 카운트다운 후 바로 공개
    if (eligible.length === 1) {
      const countdown = ["두구두구...", "마지막 발표자는...", "잠시 후 공개!"];
      let idx = 0;

      const stepCountdown = () => {
        if (idx < countdown.length) {
          el.winnerDisplay.textContent = countdown[idx];
          SoundFX.playTick(0.3 + idx * 0.25);
          idx++;
          state.activeTimerId = setTimeout(stepCountdown, 320);
        } else {
          finishSinglePick(finalWinner);
        }
      };

      stepCountdown();
      return;
    }

    // 후보가 2명 이상일 때: 슬롯머신처럼 빠르게 돌다가 서서히 감속
    const totalSteps = 28;
    let currentStep = 0;
    let prevDisplayed = "";

    const runSlotTick = () => {
      const progress = currentStep / totalSteps; // 0.0 -> 1.0

      if (currentStep >= totalSteps) {
        finishSinglePick(finalWinner);
        return;
      }

      // 직전 표시된 이름과 겹치지 않게 무작위 표시
      let candidate;
      let guard = 0;
      do {
        candidate = eligible[Math.floor(Math.random() * eligible.length)];
        guard++;
      } while (candidate === prevDisplayed && guard < 10);

      prevDisplayed = candidate;
      el.winnerDisplay.textContent = candidate;
      SoundFX.playTick(progress);

      currentStep++;
      // Cubic Ease-In 간격 증가: 초반 ~42ms -> 후반 ~340ms
      const nextDelay = Math.round(42 + Math.pow(progress, 2.7) * 300);
      state.activeTimerId = setTimeout(runSlotTick, nextDelay);
    };

    runSlotTick();
  }

  function finishSinglePick(winnerName) {
    state.isAnimating = false;
    state.activeTimerId = null;
    setControlsDisabled(false);

    // 당첨자 UI 연출
    el.singleStageBox.classList.remove("spinning");
    el.singleStageBox.classList.add("winner");
    el.stageStatusBadge.textContent = "🎉 오늘의 발표자 당첨!";

    // 애니메이션 클래스 재적용을 위해 리플로우 유도
    el.winnerDisplay.className = "winner-name-slot";
    void el.winnerDisplay.offsetWidth;
    el.winnerDisplay.textContent = winnerName;
    el.winnerDisplay.classList.add("pop-in");

    // questions.js의 getRandomQuestion() 호출해 발표 질문/미션 표시
    const question = typeof getRandomQuestion === "function"
      ? getRandomQuestion()
      : { category: "기본", text: "오늘의 주제로 발표를 시작해 주세요!" };
    displayQuestion(question);

    // 효과음 및 꽃가루
    SoundFX.playFanfare();
    ConfettiFX.launch();

    // 기록 누적 및 저장
    state.pickedHistory.push(winnerName);
    saveHistoryToStorage();
    renderHistory();
    updateRosterStats();
  }

  // =========================================================================
  // 8. 모드 2: [전체 순서 정하기] Fisher-Yates 셔플 & 클립보드 복사
  // =========================================================================

  function renderOrderGrid(orderItems, isPreview = false) {
    const withQuestions = state.assignOrderQuestions && !isPreview;
    el.orderResultGrid.classList.toggle("with-questions", withQuestions);

    const html = orderItems
      .map((item, index) => {
        const rank = index + 1;
        const rankClass = rank <= 3 ? ` rank-${rank}` : "";
        const questionHtml =
          withQuestions && item.question
            ? `<div class="order-question"><strong>[${escapeHtml(item.question.category)}]</strong> ${escapeHtml(item.question.text)}</div>`
            : "";

        return (
          `<article class="order-card${rankClass}">` +
          `<div class="order-card-top">` +
          `<span class="order-rank">${rank}</span>` +
          `<span class="order-name">${escapeHtml(item.name)}</span>` +
          `</div>` +
          questionHtml +
          `</article>`
        );
      })
      .join("");

    el.orderResultGrid.innerHTML = html;
  }

  function startFullOrderShuffle() {
    if (state.isAnimating) return;

    const { students } = parseStudents(el.studentInput.value, state.dedupe);
    if (students.length === 0) {
      showToast("학생 명단을 먼저 입력해 주세요!", "error");
      el.studentInput.focus();
      return;
    }

    state.isAnimating = true;
    setControlsDisabled(true);
    el.copyOrderBtn.disabled = true;

    // 짧은 셔플 애니메이션(6틱)으로 시각적 재미 제공
    const previewTicks = 6;
    let tick = 0;

    const stepShufflePreview = () => {
      if (tick < previewTicks) {
        const tempList = fisherYatesShuffle(students).map((name) => ({ name, question: null }));
        renderOrderGrid(tempList, true);
        SoundFX.playTick(tick / previewTicks);
        tick++;
        state.activeTimerId = setTimeout(stepShufflePreview, 70 + tick * 20);
        return;
      }

      // 최종 Fisher-Yates 셔플 결과 확정
      const finalNames = fisherYatesShuffle(students);

      // 질문 함께 배정 옵션이 켜져 있으면 PRESENTATION_QUESTIONS도 셔플해 중복 최소화 배정
      let questionPool = [];
      if (state.assignOrderQuestions && typeof PRESENTATION_QUESTIONS !== "undefined" && Array.isArray(PRESENTATION_QUESTIONS)) {
        questionPool = fisherYatesShuffle(PRESENTATION_QUESTIONS);
      }

      state.currentOrder = finalNames.map((name, idx) => {
        let assignedQuestion = null;
        if (state.assignOrderQuestions) {
          if (questionPool.length > 0) {
            assignedQuestion = questionPool[idx % questionPool.length];
          } else if (typeof getRandomQuestion === "function") {
            assignedQuestion = getRandomQuestion();
          }
        }
        return { name, question: assignedQuestion };
      });

      state.isAnimating = false;
      state.activeTimerId = null;
      setControlsDisabled(false);
      el.copyOrderBtn.disabled = false;

      renderOrderGrid(state.currentOrder, false);
      SoundFX.playFanfare();
      ConfettiFX.launch();
      showToast(`총 ${state.currentOrder.length}명의 발표 순서가 정해졌습니다!`, "success");
    };

    stepShufflePreview();
  }

  /**
   * 확정된 전체 발표 순서를 클립보드에 복사 (Clipboard API + file:// 환경 폴백 지원)
   */
  async function copyOrderToClipboard() {
    if (!state.currentOrder || state.currentOrder.length === 0) {
      showToast("먼저 '전체 순서 섞기'를 실행해 주세요.", "error");
      return;
    }

    const lines = state.currentOrder.map((item, idx) => {
      const base = `${idx + 1}. ${item.name}`;
      if (item.question) {
        return `${base} - [${item.question.category}] ${item.question.text}`;
      }
      return base;
    });

    const textToCopy = `[발표 순서 - 총 ${state.currentOrder.length}명]\n` + lines.join("\n");

    let copied = false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(textToCopy);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied) {
      // 로컬 file:// 프로토콜 등에서의 폴백 복사
      const tempArea = document.createElement("textarea");
      tempArea.value = textToCopy;
      tempArea.style.position = "fixed";
      tempArea.style.left = "-9999px";
      document.body.appendChild(tempArea);
      tempArea.select();
      try {
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      }
      document.body.removeChild(tempArea);
    }

    if (copied) {
      SoundFX.playChime();
      showToast("발표 순서가 클립보드에 복사되었습니다!", "success");
    } else {
      showToast("클립보드 복사에 실패했습니다. 브라우저 권한을 확인해 주세요.", "error");
    }
  }

  // =========================================================================
  // 9. 이벤트 리스너 등록
  // =========================================================================

  function bindEvents() {
    // 폼 제출 이벤트 -> 현재 모드에 따라 추첨 실행
    el.drawForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (state.mode === "single") {
        startSinglePick();
      } else {
        startFullOrderShuffle();
      }
    });

    // 학생 명단 입력 -> 실시간 자동 저장 및 인원 계산
    el.studentInput.addEventListener("input", () => {
      saveRosterToStorage();
      updateRosterStats();
    });

    // 예시 명단 채우기
    el.sampleRosterBtn.addEventListener("click", () => {
      el.studentInput.value = SAMPLE_ROSTER;
      saveRosterToStorage();
      updateRosterStats();
      SoundFX.playChime();
      showToast("예시 학생 명단(12명)을 불러왔습니다.");
    });

    // 명단 비우기
    el.clearRosterBtn.addEventListener("click", () => {
      if (el.studentInput.value.trim() === "") return;
      el.studentInput.value = "";
      saveRosterToStorage();
      updateRosterStats();
      showToast("학생 명단을 비웠습니다.");
    });

    // '이미 뽑힌 학생 제외' 체크박스
    el.excludePickedCheckbox.addEventListener("change", () => {
      state.excludePicked = el.excludePickedCheckbox.checked;
      saveSettingsToStorage();
      updateRosterStats();
    });

    // '중복 이름 제거' 체크박스
    el.dedupeCheckbox.addEventListener("change", () => {
      state.dedupe = el.dedupeCheckbox.checked;
      saveSettingsToStorage();
      updateRosterStats();
    });

    // '효과음 켜기/끄기' 버튼
    el.soundToggleBtn.addEventListener("click", () => {
      state.soundEnabled = !state.soundEnabled;
      saveSettingsToStorage();
      updateSoundButtonUI();
      if (state.soundEnabled) {
        SoundFX.playChime();
        showToast("효과음이 켜졌습니다.");
      } else {
        showToast("효과음이 꺼졌습니다.");
      }
    });

    // '기록 초기화' 버튼
    el.resetHistoryBtn.addEventListener("click", () => {
      if (state.isAnimating) return;

      state.pickedHistory = [];
      state.currentOrder = [];
      saveHistoryToStorage();
      renderHistory();
      updateRosterStats();
      resetSingleDisplay();

      el.copyOrderBtn.disabled = true;
      el.orderResultGrid.classList.remove("with-questions");
      el.orderResultGrid.innerHTML =
        '<div class="order-empty-state">' +
        '<div class="empty-emoji">📋</div>' +
        "<p>'전체 순서 섞기' 버튼을 누르면 모든 학생의 발표 순서가 무작위로 배정됩니다.</p>" +
        "</div>";

      SoundFX.playChime();
      showToast("추첨 기록과 화면이 초기화되었습니다.");
    });

    // 전체화면 전환 버튼
    el.fullscreenBtn.addEventListener("click", () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {
          showToast("전체화면 모드를 지원하지 않는 환경입니다.", "error");
        });
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });

    document.addEventListener("fullscreenchange", () => {
      el.fullscreenBtn.textContent = document.fullscreenElement ? "✕ 전체화면 종료" : "⛶ 전체화면";
    });

    // 모드 전환 탭
    el.tabSingle.addEventListener("click", () => switchMode("single"));
    el.tabOrder.addEventListener("click", () => switchMode("order"));

    // 질문만 다시 뽑기 버튼
    el.rerollQuestionBtn.addEventListener("click", () => {
      if (state.isAnimating) return;
      if (typeof getRandomQuestion === "function") {
        displayQuestion(getRandomQuestion());
        SoundFX.playChime();
      }
    });

    // 전체 순서 섞기 / 복사하기 / 질문 함께 배정
    el.shuffleOrderBtn.addEventListener("click", startFullOrderShuffle);
    el.copyOrderBtn.addEventListener("click", copyOrderToClipboard);
    el.assignOrderQuestionsCheckbox.addEventListener("change", () => {
      state.assignOrderQuestions = el.assignOrderQuestionsCheckbox.checked;
      saveSettingsToStorage();
    });

    // Space 키 단축키 (명단 입력 중이 아닐 때 바로 추첨)
    document.addEventListener("keydown", (event) => {
      if (event.code !== "Space") return;
      const tag = document.activeElement?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "BUTTON") return;

      event.preventDefault();
      if (state.mode === "single") {
        startSinglePick();
      } else {
        startFullOrderShuffle();
      }
    });
  }

  // =========================================================================
  // 10. 앱 초기화
  // =========================================================================

  function init() {
    loadFromStorage();

    // 저장된 설정을 UI 요소에 반영
    el.excludePickedCheckbox.checked = state.excludePicked;
    el.dedupeCheckbox.checked = state.dedupe;
    el.assignOrderQuestionsCheckbox.checked = state.assignOrderQuestions;

    updateSoundButtonUI();
    switchMode(state.mode);
    renderHistory();
    updateRosterStats();
    bindEvents();
  }

  init();
})();
