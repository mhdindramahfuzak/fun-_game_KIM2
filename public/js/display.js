const socket = io();

const lastNumberDisplay = document.getElementById('last-number-display');
const numberBoard = document.getElementById('number-board');
const winnerToast = document.getElementById('winner-toast');
const pauseButton = document.getElementById('display-pause-button'); // Tombol pause

function initBoard() { /* ... (Sama) ... */ }
function markNumberOnBoard(number) { /* ... (Sama) ... */ }
function showWinnerToast(winData) { /* ... (Sama) ... */ }

// Hapus updateGameInfo

// --- Event Listener Tombol ---
pauseButton.addEventListener('click', () => {
    socket.emit('TOGGLE_PAUSE_REQUEST'); // Kirim request pause/resume ke server
});

// --- Event Listener Server ---
socket.on('connect', () => {
  socket.emit('GET_GAME_STATE');
});

socket.on('GAME_STATE_UPDATE', (gameState) => {
  lastNumberDisplay.innerText = gameState.lastNumber || '-';
  // Update Tombol Pause
  pauseButton.disabled = (gameState.status !== 'running' && gameState.status !== 'paused');
  pauseButton.textContent = gameState.status === 'paused' ? 'LANJUTKAN' : 'PAUSE';

  initBoard();
  gameState.calledNumbers.forEach(markNumberOnBoard);
});

socket.on('NEW_NUMBER', (number) => {
  lastNumberDisplay.innerText = number;
  markNumberOnBoard(number);
});

socket.on('WINNER_ANNOUNCEMENT', (winData) => {
  showWinnerToast(winData);
  // Tidak perlu update list/count di sini lagi
});

socket.on('GAME_START', (data) => {
  lastNumberDisplay.innerText = '-';
  pauseButton.disabled = false;
  pauseButton.textContent = 'PAUSE';
  initBoard();
});

socket.on('GAME_STOP', (data) => {
  lastNumberDisplay.innerText = 'STOP';
  pauseButton.disabled = true;
  pauseButton.textContent = 'PAUSE';
});

socket.on('GAME_PAUSE_TOGGLE', (isPaused) => {
    pauseButton.textContent = isPaused ? 'LANJUTKAN' : 'PAUSE';
});

// --- Inisialisasi ---
initBoard();