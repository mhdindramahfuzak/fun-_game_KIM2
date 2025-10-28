const socket = io();

// --- Elemen DOM ---
const loginContainer = document.getElementById('admin-login-container');
const dashboard = document.getElementById('admin-dashboard');
const loginButton = document.getElementById('admin-login-button');
const passwordInput = document.getElementById('admin-password');

const startButton = document.getElementById('admin-start-button');
const stopButton = document.getElementById('admin-stop-button');
const pauseButton = document.getElementById('admin-pause-button');
const winnersLog = document.getElementById('winners-log'); // UL
const numberGrid = document.getElementById('admin-number-grid');
const winConditionSelect = document.getElementById('win-condition');
const maxWinnersInput = document.getElementById('max-winners');
const activeTicketSelect = document.getElementById('active-ticket');
const callIntervalInput = document.getElementById('call-interval');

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
        button.disabled = true; // Semua disable by default
        numberGrid.appendChild(button);
    }
}

// HAPUS handleNumberCallClick

function updateDashboard(gameState) {
  currentGameStatus = gameState.status;

  // Update Tombol Kontrol Utama
  let statusTextDisplay = `Status: ${gameState.status.toUpperCase()}`;
   if (gameState.status === 'paused') {
      statusTextDisplay = 'Status: DIJEDA';
      pauseButton.textContent = 'LANJUTKAN';
  } else {
      pauseButton.textContent = 'PAUSE';
  }

  if (gameState.status === 'running' || gameState.status === 'paused') {
    startButton.disabled = true;
    stopButton.disabled = false;
    pauseButton.disabled = false;
    winConditionSelect.disabled = true;
    maxWinnersInput.disabled = true;
    activeTicketSelect.disabled = true;
    callIntervalInput.disabled = true;
  } else {
    startButton.disabled = false;
    stopButton.disabled = true;
    pauseButton.disabled = true;
    pauseButton.textContent = 'PAUSE / LANJUTKAN';
    winConditionSelect.disabled = false;
    maxWinnersInput.disabled = false;
    activeTicketSelect.disabled = false;
    callIntervalInput.disabled = false;
  }

  // Update Grid Angka Penanda (Jadi Hijau jika dipanggil)
  document.querySelectorAll('.number-button').forEach(button => {
      const num = parseInt(button.dataset.number);
      // Warna diatur berdasarkan apakah ada di calledNumbers
      if (gameState.calledNumbers.has(num)) {
          button.classList.add('called-green');
      } else {
          button.classList.remove('called-green');
      }
      // Semua tombol di grid ini selalu disable
      button.disabled = true;
  });

   // Update Info Box di Admin
   infoStatus.textContent = statusTextDisplay; // Tampilkan status di box info
   infoTarget.textContent = `Target: ${gameState.winCondition.replace('_', ' ')}`;
   infoActiveTicket.textContent = `Tiket Aktif: ${capitalizeFirstLetter(gameState.activeTicketColor)}`;
   infoInterval.textContent = `Interval: ${gameState.callIntervalDuration / 1000} detik`;
   infoWinnerCount.textContent = `Pemenang: ${gameState.winners.length} / ${gameState.maxWinners}`;

  // Update Log Pemenang (UL)
  winnersLog.innerHTML = gameState.winners
    .map(win => `<li>[${win.time}] <strong>${win.name}</strong> menang ${win.description}</li>`)
    .reverse()
    .join('');
}

// --- Event Listener Tombol Admin ---
loginButton.addEventListener('click', () => { socket.emit('ADMIN_LOGIN', passwordInput.value); });

startButton.addEventListener('click', () => {
  const settings = {
      winCondition: winConditionSelect.value,
      maxWinners: parseInt(maxWinnersInput.value) || 10,
      activeTicketColor: activeTicketSelect.value, // Ambil warna tiket
      callIntervalSeconds: parseInt(callIntervalInput.value) || 6 // Ambil interval
  };
  if (settings.maxWinners < 1) { alert('Maksimal pemenang minimal 1.'); return; }
  if (settings.callIntervalSeconds < 2) { alert('Interval minimal 2 detik.'); return; }

  if (confirm(`Mulai permainan?\nTarget: ${settings.winCondition.replace('_',' ')}\nMaks Pemenang: ${settings.maxWinners}\nTiket Aktif: ${settings.activeTicketColor}\nInterval: ${settings.callIntervalSeconds} detik`)) {
    socket.emit('ADMIN_START_GAME', settings);
  }
});

stopButton.addEventListener('click', () => { if (confirm('Yakin ingin MENGHENTIKAN permainan?')) { socket.emit('ADMIN_STOP_GAME'); } });
pauseButton.addEventListener('click', () => { socket.emit('TOGGLE_PAUSE_REQUEST'); }); // Kirim request

// --- Event Listener Server ---
socket.on('ADMIN_AUTHORIZED', () => {
  loginContainer.style.display = 'none';
  dashboard.style.display = 'block';
  createNumberGrid(); // Buat grid saat login
  socket.emit('GET_GAME_STATE'); // Minta state awal
});
socket.on('ADMIN_DENIED', () => { alert('Password salah!'); });
socket.on('GAME_STATE_UPDATE', (gameState) => { updateDashboard(gameState); });
// Listener spesifik tidak diperlukan lagi, GAME_STATE_UPDATE sudah cukup

function capitalizeFirstLetter(string = '') { // Tambahkan default
    if (!string) return '';
    return string.charAt(0).toUpperCase() + string.slice(1);
}