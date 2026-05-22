// app.js (unchanged from previous, but included for completeness)
// ---------- STORAGE KEYS ----------
const STORAGE_TASKS = 'studyplanner_tasks';
const STORAGE_GOAL = 'studyplanner_daily_goal';
const STORAGE_STUDY_HISTORY = 'studyplanner_minutes_history';
const STORAGE_DARK_MODE = 'studyplanner_darkmode';

// ---------- GLOBAL VARIABLES ----------
let tasks = [];               // { id, text, completed }
let dailyGoalMinutes = 120;  // default
let studyMinutesMap = {};    // { "YYYY-MM-DD": minutes }

// Pomodoro state
let timerInterval = null;
let currentMode = 'study';   // 'study' or 'break'
let timeLeftSeconds = 25 * 60; // 25min
const STUDY_TIME = 25 * 60;    // 1500 sec
const BREAK_TIME = 5 * 60;      // 300 sec
let timerRunning = false;

// Chart instance
let studyChart = null;

// DOM elements
const taskContainer = document.getElementById('taskListContainer');
const newTaskInput = document.getElementById('newTaskInput');
const addTaskBtn = document.getElementById('addTaskBtn');
const goalInput = document.getElementById('goalInput');
const updateGoalBtn = document.getElementById('updateGoalBtn');
const goalValueDisplay = document.getElementById('goalValueDisplay');
const progressMinutesDisplay = document.getElementById('progressMinutesDisplay');
const goalFillBar = document.getElementById('goalFillBar');
const goalPercentageSpan = document.getElementById('goalPercentage');
const timerDisplayDiv = document.getElementById('timerDisplay');
const timerModeLabel = document.getElementById('timerModeLabel');
const startBtn = document.getElementById('startTimerBtn');
const pauseBtn = document.getElementById('pauseTimerBtn');
const resetBtn = document.getElementById('resetTimerBtn');
const darkModeToggle = document.getElementById('darkModeToggle');

// ---------- HELPER: DATE utilities ----------
function getTodayKey() {
  const today = new Date();
  return today.toISOString().split('T')[0]; // YYYY-MM-DD
}

function getLast7Days() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().split('T')[0]);
  }
  return days;
}

function getMinutesForDate(dateStr) {
  return studyMinutesMap[dateStr] || 0;
}

function addStudyMinutesToToday(additionalMinutes) {
  const today = getTodayKey();
  const current = getMinutesForDate(today);
  const newTotal = current + additionalMinutes;
  studyMinutesMap[today] = newTotal;
  saveStudyHistory();
  updateDailyGoalUI();
  updateChartData();
  return newTotal;
}

function saveStudyHistory() {
  localStorage.setItem(STORAGE_STUDY_HISTORY, JSON.stringify(studyMinutesMap));
}

function loadStudyHistory() {
  const stored = localStorage.getItem(STORAGE_STUDY_HISTORY);
  if (stored) {
    studyMinutesMap = JSON.parse(stored);
  } else {
    studyMinutesMap = {};
    const weekDays = getLast7Days();
    weekDays.forEach(date => {
      if (!studyMinutesMap[date]) studyMinutesMap[date] = 0;
    });
  }
  const today = getTodayKey();
  if (!studyMinutesMap[today]) studyMinutesMap[today] = 0;
  saveStudyHistory();
}

// ---------- DAILY GOAL UI ----------
function updateDailyGoalUI() {
  const today = getTodayKey();
  const studiedToday = getMinutesForDate(today);
  const goal = dailyGoalMinutes;
  const percent = Math.min(100, Math.floor((studiedToday / goal) * 100)) || 0;
  goalFillBar.style.width = `${percent}%`;
  progressMinutesDisplay.innerText = `${studiedToday} min`;
  goalValueDisplay.innerText = goal;
  goalPercentageSpan.innerText = `${percent}%`;
}

// ---------- TASKS MANAGER ----------
function renderTasks() {
  if (!taskContainer) return;
  if (tasks.length === 0) {
    taskContainer.innerHTML = `<div style="text-align:center; padding:20px; opacity:0.6;">✨ No tasks yet. Add a study task!</div>`;
    return;
  }
  taskContainer.innerHTML = '';
  tasks.forEach(task => {
    const taskDiv = document.createElement('div');
    taskDiv.className = 'task-item';
    taskDiv.dataset.id = task.id;
    const leftDiv = document.createElement('div');
    leftDiv.className = 'task-left';
    const checkBox = document.createElement('input');
    checkBox.type = 'checkbox';
    checkBox.checked = task.completed;
    checkBox.addEventListener('change', (e) => {
      task.completed = e.target.checked;
      saveTasks();
      renderTasks();
    });
    const taskTextSpan = document.createElement('span');
    taskTextSpan.className = 'task-text';
    if (task.completed) taskTextSpan.classList.add('completed-task');
    taskTextSpan.innerText = task.text;
    leftDiv.appendChild(checkBox);
    leftDiv.appendChild(taskTextSpan);
    const delBtn = document.createElement('button');
    delBtn.innerText = '🗑️';
    delBtn.className = 'delete-task';
    delBtn.addEventListener('click', () => {
      tasks = tasks.filter(t => t.id !== task.id);
      saveTasks();
      renderTasks();
    });
    taskDiv.appendChild(leftDiv);
    taskDiv.appendChild(delBtn);
    taskContainer.appendChild(taskDiv);
  });
}

function addTask(text) {
  const trimmed = text.trim();
  if (!trimmed) return;
  const newTask = {
    id: Date.now() + Math.random(),
    text: trimmed,
    completed: false
  };
  tasks.push(newTask);
  saveTasks();
  renderTasks();
  newTaskInput.value = '';
}

function saveTasks() {
  localStorage.setItem(STORAGE_TASKS, JSON.stringify(tasks));
}

function loadTasks() {
  const stored = localStorage.getItem(STORAGE_TASKS);
  if (stored) {
    tasks = JSON.parse(stored);
  } else {
    tasks = [
      { id: 1, text: '📖 Read AI research paper', completed: false },
      { id: 2, text: '🧠 Complete ML exercises', completed: false },
      { id: 3, text: '🍅 Try Pomodoro technique', completed: false }
    ];
    saveTasks();
  }
  renderTasks();
}

// ---------- GOAL MANAGEMENT ----------
function setDailyGoal(minutes) {
  if (isNaN(minutes) || minutes < 1) minutes = 60;
  dailyGoalMinutes = minutes;
  localStorage.setItem(STORAGE_GOAL, dailyGoalMinutes);
  goalInput.value = dailyGoalMinutes;
  updateDailyGoalUI();
}

function loadGoal() {
  const stored = localStorage.getItem(STORAGE_GOAL);
  if (stored) {
    dailyGoalMinutes = parseInt(stored, 10);
  } else {
    dailyGoalMinutes = 120;
  }
  goalInput.value = dailyGoalMinutes;
  updateDailyGoalUI();
}

// ---------- CHART.JS LOGIC ----------
function getWeeklyData() {
  const last7 = getLast7Days();
  const minutesData = last7.map(date => getMinutesForDate(date));
  const labels = last7.map(date => {
    const d = new Date(date);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  });
  return { labels, minutesData };
}

function initChart() {
  const ctx = document.getElementById('studyChart').getContext('2d');
  const { labels, minutesData } = getWeeklyData();
  if (studyChart) studyChart.destroy();
  studyChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Study Minutes',
        data: minutesData,
        backgroundColor: 'rgba(59, 130, 246, 0.7)',
        borderRadius: 12,
        borderSkipped: false,
        barPercentage: 0.65,
        categoryPercentage: 0.8,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: { position: 'top', labels: { color: 'var(--text-primary)' } },
        tooltip: { callbacks: { label: (ctx) => `${ctx.raw} minutes studied` } }
      },
      scales: {
        y: { beginAtZero: true, title: { display: true, text: 'Minutes', color: 'var(--text-secondary)' }, grid: { color: 'var(--border)' } },
        x: { ticks: { color: 'var(--text-primary)' }, grid: { display: false } }
      }
    }
  });
}

function updateChartData() {
  if (!studyChart) {
    initChart();
    return;
  }
  const { labels, minutesData } = getWeeklyData();
  studyChart.data.labels = labels;
  studyChart.data.datasets[0].data = minutesData;
  studyChart.update();
}

// ---------- POMODORO CORE ----------
function updateTimerDisplay() {
  const mins = Math.floor(timeLeftSeconds / 60);
  const secs = timeLeftSeconds % 60;
  timerDisplayDiv.innerText = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function setModeUI() {
  if (currentMode === 'study') {
    timerModeLabel.innerHTML = '📖 STUDY SESSION · FOCUS';
    timerModeLabel.style.color = 'var(--accent)';
  } else {
    timerModeLabel.innerHTML = '☕ BREAK TIME · RELAX';
    timerModeLabel.style.color = 'var(--success)';
  }
}

function stopTimerInternal() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  timerRunning = false;
}

function startTimer() {
  if (timerRunning) return;
  if (timeLeftSeconds <= 0) {
    handleTimerComplete();
    return;
  }
  timerRunning = true;
  timerInterval = setInterval(() => {
    if (!timerRunning) return;
    if (timeLeftSeconds <= 1) {
      stopTimerInternal();
      handleTimerComplete();
    } else {
      timeLeftSeconds--;
      updateTimerDisplay();
    }
  }, 1000);
}

function pauseTimer() {
  stopTimerInternal();
  timerRunning = false;
}

function resetTimer() {
  pauseTimer();
  currentMode = 'study';
  timeLeftSeconds = STUDY_TIME;
  updateTimerDisplay();
  setModeUI();
  timerRunning = false;
}

function handleTimerComplete() {
  if (currentMode === 'study') {
    addStudyMinutesToToday(25);
    if (Notification.permission === 'granted') {
      new Notification('✅ Study session completed! +25 minutes added to goal.');
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission();
    }
    currentMode = 'break';
    timeLeftSeconds = BREAK_TIME;
    updateTimerDisplay();
    setModeUI();
    startTimer();
  } else {
    currentMode = 'study';
    timeLeftSeconds = STUDY_TIME;
    updateTimerDisplay();
    setModeUI();
    startTimer();
  }
}

// ---------- DARK MODE ----------
function initDarkMode() {
  const saved = localStorage.getItem(STORAGE_DARK_MODE);
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = saved === 'true' || (saved === null && prefersDark);
  if (isDark) {
    document.body.classList.add('dark');
  } else {
    document.body.classList.remove('dark');
  }
  updateChartTheme();
}

function toggleDarkMode() {
  document.body.classList.toggle('dark');
  const isDarkNow = document.body.classList.contains('dark');
  localStorage.setItem(STORAGE_DARK_MODE, isDarkNow);
  updateChartTheme();
}

function updateChartTheme() {
  if (studyChart) {
    const textColor = getComputedStyle(document.body).getPropertyValue('--text-primary').trim();
    const gridColor = getComputedStyle(document.body).getPropertyValue('--border').trim();
    studyChart.options.plugins.legend.labels.color = textColor || (document.body.classList.contains('dark') ? '#f1f5f9' : '#1e2a3e');
    studyChart.options.scales.y.grid.color = gridColor || '#e2e8f0';
    studyChart.options.scales.y.title.color = textColor;
    studyChart.update();
  }
}

// ---------- INITIAL LOAD & EVENT LISTENERS ----------
function loadAllData() {
  loadTasks();
  loadGoal();
  loadStudyHistory();
  updateDailyGoalUI();
  initChart();
  resetTimer();
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

// Event binding
addTaskBtn.addEventListener('click', () => addTask(newTaskInput.value));
newTaskInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') addTask(newTaskInput.value); });
updateGoalBtn.addEventListener('click', () => {
  let newGoal = parseInt(goalInput.value, 10);
  if (isNaN(newGoal) || newGoal < 1) newGoal = 60;
  setDailyGoal(newGoal);
});
startBtn.addEventListener('click', startTimer);
pauseBtn.addEventListener('click', pauseTimer);
resetBtn.addEventListener('click', resetTimer);
darkModeToggle.addEventListener('click', toggleDarkMode);

window.addEventListener('load', () => {
  loadAllData();
  initDarkMode();
  setTimeout(() => updateChartTheme(), 100);
});

window.addEventListener('storage', (e) => {
  if (e.key === STORAGE_STUDY_HISTORY) {
    loadStudyHistory();
    updateDailyGoalUI();
    updateChartData();
  }
  if (e.key === STORAGE_TASKS) {
    loadTasks();
  }
  if (e.key === STORAGE_GOAL) {
    loadGoal();
    updateDailyGoalUI();
  }
});

// Optional debug API (accessible via console)
window.debugAPI = { addStudyMinutesToToday, tasks, studyMinutesMap };