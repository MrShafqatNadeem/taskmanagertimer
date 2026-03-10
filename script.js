// --- State ---
const state = {
    tasks: [
        { id: 1, name: 'Reading', defaultTime: 25 * 60 },
        { id: 2, name: 'Coding', defaultTime: 25 * 60 }
    ],
    activeTaskId: null,
    logs: [],
    
    // Timer
    mode: 'pomodoro', // 'pomodoro' | 'stopwatch'
    status: 'stopped', // 'stopped' | 'running' | 'paused'
    timeRemaining: 25 * 60, // in seconds (for pomodoro)
    timeElapsed: 0, // for stopwatch
    intervalId: null,
    
    currentSessionStartTime: null,

    // File Handle
    fileHandle: null
};

// --- DOM Elements ---
const DOM = {
    fullscreenBtn: document.getElementById('fullscreenBtn'),
    activeTaskDisplay: document.getElementById('activeTaskDisplay'),
    timerDisplay: document.getElementById('timerDisplay'),
    modePomodoroBtn: document.getElementById('modePomodoroBtn'),
    modeStopwatchBtn: document.getElementById('modeStopwatchBtn'),
    startPauseBtn: document.getElementById('startPauseBtn'),
    resetBtn: document.getElementById('resetBtn'),
    newTaskInput: document.getElementById('newTaskInput'),
    newTaskHoursInput: document.getElementById('newTaskHoursInput'),
    newTaskMinsInput: document.getElementById('newTaskMinsInput'),
    addTaskBtn: document.getElementById('addTaskBtn'),
    taskList: document.getElementById('taskList'),
    logList: document.getElementById('logList'),
    saveLogFileBtn: document.getElementById('saveLogFileBtn'),
    loadLogFileBtn: document.getElementById('loadLogFileBtn'),
    completionSound: document.getElementById('completionSound'),
};

// --- Initialization ---
function init() {
    renderTasks();
    updateTimerDisplay();
    setupEventListeners();
    startClock();
}

function startClock() {
    const clockEl = document.getElementById('liveClock');
    const dateEl = document.getElementById('liveDate');
    
    function update() {
        const now = new Date();
        if (clockEl) clockEl.textContent = now.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        if (dateEl) dateEl.textContent = now.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    }
    update();
    setInterval(update, 1000);
}

// --- Event Listeners ---
function setupEventListeners() {
    DOM.fullscreenBtn.addEventListener('click', toggleFullscreen);
    
    DOM.startPauseBtn.addEventListener('click', toggleTimer);
    DOM.resetBtn.addEventListener('click', resetTimer);
    
    DOM.modePomodoroBtn.addEventListener('click', () => setMode('pomodoro'));
    DOM.modeStopwatchBtn.addEventListener('click', () => setMode('stopwatch'));
    
    DOM.addTaskBtn.addEventListener('click', addTask);
    
    const handleEnter = (e) => { if (e.key === 'Enter') addTask(); };
    DOM.newTaskInput.addEventListener('keypress', handleEnter);
    if(DOM.newTaskHoursInput) DOM.newTaskHoursInput.addEventListener('keypress', handleEnter);
    if(DOM.newTaskMinsInput) DOM.newTaskMinsInput.addEventListener('keypress', handleEnter);

    DOM.saveLogFileBtn.addEventListener('click', saveLogsToFile);
    DOM.loadLogFileBtn.addEventListener('click', loadLogsFromFile);
}

// --- Fullscreen ---
function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
            console.error(`Error attempting to enable fullscreen: ${err.message}`);
        });
    } else {
        document.exitFullscreen();
    }
}

// --- Formatting ---
function formatDurationLabel(totalSeconds) {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    if (h > 0) {
        return m > 0 ? `${h}h ${m}m` : `${h}h`;
    }
    return `${m}m`;
}

function formatTime(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    if (h > 0) return `${h}:${m}:${s}`;
    return `${m}:${s}`;
}

// --- Task Management ---
function renderTasks() {
    DOM.taskList.innerHTML = '';
    state.tasks.forEach(task => {
        const li = document.createElement('li');
        const isActive = state.activeTaskId === task.id;
        
        li.className = `flex justify-between items-center p-4 rounded-xl cursor-pointer transition z-40 relative group ${isActive ? 'bg-indigo-600/30 border border-indigo-400/60 shadow-[0_0_20px_rgba(79,70,229,0.2)]' : 'bg-slate-900/40 hover:bg-slate-800 border border-transparent hover:border-slate-700'}`;
        li.onclick = () => selectTask(task.id);
        
        const nameSpan = document.createElement('span');
        const timeLabel = formatDurationLabel(task.defaultTime);
        nameSpan.innerHTML = `${task.name} <span class="text-xs text-indigo-300 ml-3 font-mono bg-indigo-900/50 px-2 py-1 rounded-md border border-indigo-500/30 shadow-inner whitespace-nowrap">${timeLabel}</span>`;
        nameSpan.className = `font-semibold flex items-center w-full justify-between pointer-events-none ${isActive ? 'text-indigo-100' : 'text-slate-300 group-hover:text-white'}`;

        const deleteBtn = document.createElement('button');
        deleteBtn.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>';
        deleteBtn.className = 'text-slate-500 hover:text-red-400 p-2 transition-colors pointer-events-auto z-50 rounded-full hover:bg-red-400/10 ml-2 shadow-sm';
        deleteBtn.onclick = (e) => {
            e.stopPropagation();
            deleteTask(task.id);
        };

        li.appendChild(nameSpan);
        li.appendChild(deleteBtn);
        DOM.taskList.appendChild(li);
    });

    // Update active display
    const activeTask = state.tasks.find(t => t.id === state.activeTaskId);
    if (activeTask) {
        DOM.activeTaskDisplay.textContent = activeTask.name;
        DOM.activeTaskDisplay.classList.add('text-white', 'text-4xl', 'md:text-5xl', 'lg:text-7xl', 'drop-shadow-[0_0_20px_rgba(255,255,255,0.4)]');
        DOM.activeTaskDisplay.classList.remove('text-slate-400', 'text-2xl', 'md:text-4xl', 'lg:text-5xl');
    } else {
        DOM.activeTaskDisplay.textContent = 'Select a Task';
        DOM.activeTaskDisplay.classList.remove('text-white', 'text-4xl', 'md:text-5xl', 'lg:text-7xl', 'drop-shadow-[0_0_20px_rgba(255,255,255,0.4)]');
        DOM.activeTaskDisplay.classList.add('text-slate-400', 'text-2xl', 'md:text-4xl', 'lg:text-5xl');
    }
}

function selectTask(id) {
    if (state.status === 'running') return; // Don't switch while running
    state.activeTaskId = id;
    
    // Set timer to this task's time if in pomodoro mode
    const task = state.tasks.find(t => t.id === id);
    if (state.mode === 'pomodoro' && task) {
        state.timeRemaining = task.defaultTime;
        updateTimerDisplay();
    }
    
    renderTasks();
}

function addTask() {
    const name = DOM.newTaskInput.value.trim();
    let hours = parseInt(DOM.newTaskHoursInput ? DOM.newTaskHoursInput.value : 0);
    let mins = parseInt(DOM.newTaskMinsInput ? DOM.newTaskMinsInput.value : 25);
    
    if (isNaN(hours) || hours < 0) hours = 0;
    if (isNaN(mins) || mins < 0) mins = 0;
    
    let timeInSeconds = (hours * 3600) + (mins * 60);
    if (timeInSeconds <= 0) timeInSeconds = 25 * 60; // default to 25m

    if (name) {
        state.tasks.push({ id: Date.now(), name, defaultTime: timeInSeconds });
        DOM.newTaskInput.value = '';
        if (DOM.newTaskHoursInput) DOM.newTaskHoursInput.value = '';
        if (DOM.newTaskMinsInput) DOM.newTaskMinsInput.value = '25';
        renderTasks();
    }
}

function deleteTask(id) {
    if (state.status === 'running' && state.activeTaskId === id) {
        alert("Cannot delete active task while running.");
        return;
    }
    state.tasks = state.tasks.filter(t => t.id !== id);
    if (state.activeTaskId === id) state.activeTaskId = null;
    renderTasks();
}

// --- Timer Logic ---
function setMode(mode) {
    if (state.status === 'running') return;
    state.mode = mode;
    
    if (mode === 'pomodoro') {
        DOM.modePomodoroBtn.classList.replace('text-slate-400', 'text-white');
        DOM.modePomodoroBtn.classList.add('bg-indigo-600', 'shadow-md');
        DOM.modeStopwatchBtn.classList.replace('text-white', 'text-slate-400');
        DOM.modeStopwatchBtn.classList.remove('bg-indigo-600', 'shadow-md');
        
        let defaultTime = 25 * 60;
        if (state.activeTaskId) {
            const task = state.tasks.find(t => t.id === state.activeTaskId);
            if (task) defaultTime = task.defaultTime;
        }
        state.timeRemaining = defaultTime;
    } else {
        DOM.modeStopwatchBtn.classList.replace('text-slate-400', 'text-white');
        DOM.modeStopwatchBtn.classList.add('bg-indigo-600', 'shadow-md');
        DOM.modePomodoroBtn.classList.replace('text-white', 'text-slate-400');
        DOM.modePomodoroBtn.classList.remove('bg-indigo-600', 'shadow-md');
        state.timeElapsed = 0;
    }
    updateTimerDisplay();
}

function updateTimerDisplay() {
    if (state.mode === 'pomodoro') {
        DOM.timerDisplay.textContent = formatTime(state.timeRemaining);
        
        if (state.status === 'running' && state.timeRemaining <= 60 && state.timeRemaining > 0) {
            DOM.timerDisplay.classList.add('ending-soon');
        } else {
            DOM.timerDisplay.classList.remove('ending-soon');
        }
        
    } else {
        DOM.timerDisplay.textContent = formatTime(state.timeElapsed);
        DOM.timerDisplay.classList.remove('ending-soon');
    }
}

function toggleTimer() {
    if (!state.activeTaskId) {
        alert("Please select a task first!");
        // highlight the active task display to hint user
        DOM.activeTaskDisplay.classList.add('text-red-400');
        setTimeout(() => DOM.activeTaskDisplay.classList.remove('text-red-400'), 1000);
        return;
    }

    if (state.status === 'running') {
        pauseTimer();
    } else {
        startTimer();
    }
}

function startTimer() {
    state.status = 'running';
    DOM.startPauseBtn.textContent = 'Pause';
    DOM.startPauseBtn.classList.replace('bg-indigo-600', 'bg-amber-500');
    DOM.startPauseBtn.classList.replace('hover:bg-indigo-500', 'hover:bg-amber-400');
    DOM.startPauseBtn.classList.replace('shadow-[0_0_40px_rgba(79,70,229,0.4)]', 'shadow-[0_0_40px_rgba(245,158,11,0.4)]');

    if (!state.currentSessionStartTime) {
        state.currentSessionStartTime = new Date();
    }

    state.intervalId = setInterval(() => {
        if (state.mode === 'pomodoro') {
            if (state.timeRemaining > 0) {
                state.timeRemaining--;
            } else {
                finishSession();
            }
        } else {
            state.timeElapsed++;
        }
        updateTimerDisplay();
    }, 1000);
}

function pauseTimer() {
    state.status = 'paused';
    clearInterval(state.intervalId);
    DOM.startPauseBtn.textContent = 'Resume';
    DOM.startPauseBtn.classList.replace('bg-amber-500', 'bg-indigo-600');
    DOM.startPauseBtn.classList.replace('hover:bg-amber-400', 'hover:bg-indigo-500');
    DOM.startPauseBtn.classList.replace('shadow-[0_0_40px_rgba(245,158,11,0.4)]', 'shadow-[0_0_40px_rgba(79,70,229,0.4)]');
    DOM.timerDisplay.classList.remove('ending-soon');
}

function resetTimer() {
    if (state.status === 'running' || state.status === 'paused') {
        const confirmReset = confirm("Are you sure you want to reset? This session will be logged.");
        if (confirmReset) {
            finishSession(true);
        }
    } else {
        setMode(state.mode); // Just resets display
    }
}

function finishSession(isManualReset = false) {
    clearInterval(state.intervalId);
    state.status = 'stopped';
    DOM.startPauseBtn.textContent = 'Start';
    DOM.startPauseBtn.classList.remove('bg-amber-500', 'hover:bg-amber-400', 'shadow-[0_0_40px_rgba(245,158,11,0.4)]');
    DOM.startPauseBtn.classList.add('bg-indigo-600', 'hover:bg-indigo-500', 'shadow-[0_0_40px_rgba(79,70,229,0.4)]');
    DOM.timerDisplay.classList.remove('ending-soon');

    const endTime = new Date();
    const task = state.tasks.find(t => t.id === state.activeTaskId);
    const defaultTimeSec = task ? task.defaultTime : 25 * 60;

    const durationSec = state.mode === 'pomodoro' 
        ? (defaultTimeSec - state.timeRemaining) 
        : state.timeElapsed;
    
    if (durationSec > 0 && task) {
        const logEntry = {
            task: task.name,
            startTime: state.currentSessionStartTime.toISOString(),
            endTime: endTime.toISOString(),
            duration: durationSec
        };
        state.logs.unshift(logEntry);
        renderLogs();
        
        // Auto-save logic if handle exists
        if (state.fileHandle) {
            writeLogsToFileHandle();
        } else {
            DOM.saveLogFileBtn.classList.add('animate-pulse', 'bg-emerald-500');
        }
    }

    state.currentSessionStartTime = null;
    
    // Auto reset for display
    const resetTimeSec = task ? task.defaultTime : 25 * 60;
    if (state.mode === 'pomodoro') state.timeRemaining = resetTimeSec;
    else state.timeElapsed = 0;
    updateTimerDisplay();

    if (!isManualReset && state.mode === 'pomodoro') {
        if(DOM.completionSound) DOM.completionSound.play().catch(e => console.log('Audio play failed:', e));
        
        if(Notification.permission === 'granted') {
            new Notification('Time\'s Up!', { body: `Finished task: ${task.name}`});
        }
        
    }
}

// --- History & File API (Unmodified Log parsing) ---
function renderLogs() {
    DOM.logList.innerHTML = '';
    if (state.logs.length === 0) {
        DOM.logList.innerHTML = '<li class="text-center text-slate-500 italic mt-12">No logs found. Finish a session or load a file.</li>';
        return;
    }

    state.logs.forEach(log => {
        const li = document.createElement('li');
        li.className = 'flex justify-between items-center py-3 border-b border-slate-700/50 last:border-0 hover:bg-slate-800/40 px-3 rounded-lg transition';
        
        const start = new Date(log.startTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        
        const details = document.createElement('div');
        details.innerHTML = `<span class="font-bold text-slate-200 text-base">${log.task}</span> <span class="text-slate-500 text-xs ml-3 tracking-wider">${start}</span>`;
        
        const duration = document.createElement('div');
        duration.className = 'text-indigo-400 font-mono text-sm bg-indigo-900/40 px-3 py-1 rounded-md border border-indigo-500/20 shadow-inner font-semibold whitespace-nowrap';
        duration.textContent = formatDurationLabel(log.duration); // use formatTime to show full if needed, or formatDurationLabel

        li.appendChild(details);
        li.appendChild(duration);
        DOM.logList.appendChild(li);
    });
}

function parseFileTextToLogs(text) {
    const lines = text.trim().split('\n');
    const logs = [];
    lines.forEach(line => {
        if (!line.trim()) return;
        const [taskPrefix, ...rest] = line.split('|');
        if (rest.length === 0) return; // invalid
        const parts = rest.map(p => p.trim());
        const taskMatches = taskPrefix.trim().match(/Task: (.+)/);
        const taskName = taskMatches ? taskMatches[1] : 'Unknown';
        
        const startTimeStr = parts.find(p => p.startsWith('Start:'))?.replace('Start:', '').trim();
        const endTimeStr = parts.find(p => p.startsWith('End:'))?.replace('End:', '').trim();
        const durationStr = parts.find(p => p.startsWith('Duration:'))?.replace('Duration:', '').trim();
        
        if (taskName && startTimeStr && durationStr) {
            const timeParts = durationStr.replace('s', '').split(':');
            let durationSec = 0;
            // Parse HH:MM:SS or MM:SS from history file
            if (timeParts.length === 3) {
                durationSec = parseInt(timeParts[0]) * 3600 + parseInt(timeParts[1]) * 60 + parseInt(timeParts[2]);
            } else if (timeParts.length === 2) {
                durationSec = parseInt(timeParts[0]) * 60 + parseInt(timeParts[1]);
            }
            logs.push({
                task: taskName,
                startTime: startTimeStr,
                endTime: endTimeStr || startTimeStr,
                duration: durationSec
            });
        }
    });
    return logs;
}

function generateTextFromLogs() {
    return state.logs.map(log => 
        `Task: ${log.task} | Start: ${log.startTime} | End: ${log.endTime} | Duration: ${formatTime(log.duration)}s`
    ).join('\n');
}

async function loadLogsFromFile() {
    try {
        if (!window.showOpenFilePicker) {
            alert("Your browser doesn't support the File System Access API. Cannot open file.");
            return;
        }

        const [fileHandle] = await window.showOpenFilePicker({
            types: [
                {
                    description: 'Text Files',
                    accept: {
                        'text/plain': ['.txt'],
                    },
                },
            ],
            multiple: false
        });

        const file = await fileHandle.getFile();
        const text = await file.text();
        
        state.logs = parseFileTextToLogs(text);
        state.fileHandle = fileHandle; // Save handle for future writes
        
        renderLogs();
        DOM.saveLogFileBtn.classList.remove('animate-pulse', 'bg-emerald-500');

    } catch (err) {
        if (err.name !== 'AbortError') {
            console.error(err);
            alert("Failed to load file.");
        }
    }
}

async function saveLogsToFile() {
    try {
        if (!window.showSaveFilePicker) {
            alert("Your browser doesn't support the File System Access API. Cannot save file.");
            return;
        }

        if (!state.fileHandle) {
            state.fileHandle = await window.showSaveFilePicker({
                suggestedName: 'history.txt',
                types: [
                    {
                        description: 'Text Files',
                        accept: { 'text/plain': ['.txt'] },
                    },
                ],
            });
        }

        await writeLogsToFileHandle();
    } catch (err) {
        if (err.name !== 'AbortError') {
            console.error(err);
            alert("Failed to save file.");
            state.fileHandle = null;
        }
    }
}

async function writeLogsToFileHandle() {
    if (!state.fileHandle) return;
    try {
        const writable = await state.fileHandle.createWritable();
        const content = generateTextFromLogs();
        await writable.write(content);
        await writable.close();
        
        DOM.saveLogFileBtn.classList.remove('animate-pulse', 'bg-emerald-500');
        const textOriginal = DOM.saveLogFileBtn.textContent;
        DOM.saveLogFileBtn.textContent = "Saved ✓";
        setTimeout(() => DOM.saveLogFileBtn.textContent = textOriginal, 2000);
    } catch (err) {
        console.error(err);
        alert("Failed to write to file.");
        state.fileHandle = null; // reset if permission denied
    }
}

// Ensure notification permission
if ("Notification" in window) {
    if (Notification.permission !== "granted" && Notification.permission !== "denied") {
        Notification.requestPermission();
    }
}

// Start
init();
