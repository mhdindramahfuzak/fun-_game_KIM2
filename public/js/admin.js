const socket = io();

// --- Elemen DOM ---
const loginContainer = document.getElementById('admin-login-container');
const dashboard = document.getElementById('admin-dashboard');
const loginButton = document.getElementById('admin-login-button');
const passwordInput = document.getElementById('admin-password');

const startButton = document.getElementById('admin-start-button');
const stopButton = document.getElementById('admin-stop-button');
const pauseButton = document.getElementById('admin-pause-button');
const adminStatus = document.getElementById('admin-status'); // Teks status utama
const winnersLog = document.getElementById('winners-log'); // Log pemenang (UL)
const numberGrid = document.getElementById('admin-number-grid');
const winConditionSelect = document.getElementById('win-condition');
const maxWinnersInput = document.getElementById('max-winners');
const activeTicketSelect = document.getElementById('active-ticket'); // Select tiket aktif
const callIntervalInput = document.getElementById('call-interval'); // Input interval

// DOM untuk Info Box
const infoStatus = document.getElementById('info-status');
const infoTarget = document.getElementById('info-target');
const infoActiveTicket = document.getElementById('info-active-ticket');
const infoInterval = document.getElementById('info-interval');
const infoWinnerCount = document.getElementById('info-winner-count');

let currentGameStatus = 'idle';

// --- Fungsi ---
function createNumberGrid() {
    numberGrid.innerHTML = '';
    for (let i = 1; i <= 90; i++) {
        const button = document.createElement('button');
        button.classList.add('number-button');
        button.dataset.number = i;
        button.textContent = i;
        // HAPUS event listener handleNumberCallClick
        numberGrid.appendChild(button);
    }
}

// HAPUS handleNumberCallClick

function updateDashboard(gameState) {
  currentGameStatus = gameState.status;

  // Update Teks Status Utama & Tombol Kontrol
  let statusText = `Status: ${gameState.status.toUpperCase()}`;
   if (gameState.status === 'paused') {
      statusText = 'Status: DIJEDA';
      pauseButton.textContent = 'LANJUTKAN';
  } else {
      pauseButton.textContent = 'PAUSE';
  }
  adminStatus.innerText = statusText; // Status utama

  if (gameState.status === 'running' || gameState.status === 'paused') {
    startButton.disabled = true;
    stopButton.disabled = false;
    pauseButton.disabled = false;
    winConditionSelect.disabled = true;
    maxWinnersInput.disabled = true;
    activeTicketSelect.disabled = true; // Disable pilihan tiket
    callIntervalInput.disabled = true; // Disable pilihan interval
  } else {
    startButton.disabled = false;
    stopButton.disabled = true;
    pauseButton.disabled = true;
    pauseButton.textContent = 'PAUSE / LANJUTKAN';
    winConditionSelect.disabled = false;
    maxWinnersInput.disabled = false;
    activeTicketSelect.disabled = false; // Enable pilihan tiket
    callIntervalInput.disabled = false; // Enable pilihan interval
  }

  // Update Grid Angka (Jadi Hijau jika dipanggil, disable SEMUA)
  document.querySelectorAll('.number-button').forEach(button => {
      const num = parseInt(button.dataset.number);
      button.disabled = true; // Semua disable, hanya penanda
      if (gameState.calledNumbers.has(num)) {
          button.classList.add('called-green'); // Tambah class hijau
          button.classList.remove('called'); // Hapus class abu-abu jika ada
      } else {
          button.classList.remove('called-green');
          button.classList.remove('called');
      }
  });

   // Update Info Box
   infoStatus.textContent = `Status: ${statusText.split(': ')[1]}`; // Ambil status dari teks utama
   infoTarget.textContent = `Target: ${gameState.winCondition.replace('_', ' ')}`;
   infoActiveTicket.textContent = `Tiket Aktif: ${capitalizeFirstLetter(gameState.activeTicketColor)}`;
   infoInterval.textContent = `Interval: ${gameState.callIntervalDuration / 1000} detik`;
   infoWinnerCount.textContent = `Pemenang: ${gameState.winners.length} / ${gameState.maxWinners}`;

  // Update Log Pemenang (UL)
  winnersLog.innerHTML = gameState.winners
    .map(win => `<li>[${win.time}] <strong>${win.name}</strong> menang ${win.description} (Tiket: ${win.ticketId.slice(-4)})</li>`) // Tampilkan ID tiket juga
    .reverse()
    .join('');
}

// --- Event Listener Tombol Admin ---
loginButton.addEventListener('click', () => { /* ... (Sama) ... */ });

startButton.addEventListener('click', () => {
  const settings = {
      winCondition: winConditionSelect.value,
      maxWinners: parseInt(maxWinnersInput.value) || 10,
      activeTicketColor: activeTicketSelect.value, // Ambil warna tiket aktif
      callIntervalSeconds: parseInt(callIntervalInput.value) || 6 // Ambil interval
  };
  if (settings.maxWinners < 1) { /* ... (Sama) ... */ }
  if (settings.callIntervalSeconds < 2) {
      alert('Interval pemanggilan minimal 2 detik.');
      return;
  }

  if (confirm(`Mulai permainan?\nTarget: ${settings.winCondition.replace('_',' ')}\nMaks Pemenang: ${settings.maxWinners}\nTiket Aktif: ${settings.activeTicketColor}\nInterval: ${settings.callIntervalSeconds} detik`)) {
    socket.emit('ADMIN_START_GAME', settings);
  }
});

stopButton.addEventListener('click', () => { /* ... (Sama) ... */ });
pauseButton.addEventListener('click', () => {
    socket.emit('TOGGLE_PAUSE_REQUEST'); // Kirim request generik
});

// --- Event Listener Server ---
socket.on('ADMIN_AUTHORIZED', () => { /* ... (Sama, panggil createNumberGrid) ... */ });
socket.on('ADMIN_DENIED', () => { /* ... (Sama) ... */ });
socket.on('GAME_STATE_UPDATE', (gameState) => { updateDashboard(gameState); });
// Tidak perlu listener spesifik untuk NEW_NUMBER atau WINNER_ANNOUNCEMENT lagi

// Helper
function capitalizeFirstLetter(string) { return string.charAt(0).toUpperCase() + string.slice(1); }

// --- Inisialisasi ---
// Grid dibuat setelah login