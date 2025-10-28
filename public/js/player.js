const socket = io();

const playerId = localStorage.getItem('kim_player_id');
const playerName = localStorage.getItem('kim_player_name');

// --- Elemen DOM ---
const playerNameDisplay = document.getElementById('player-name');
const statusBar = document.getElementById('status-bar');
const lastNumberDisplay = document.getElementById('last-number');
const ticketDisplayArea = document.getElementById('ticket-display-area');
const winConditionDisplay = document.getElementById('win-condition-display');
const activeTicketColorDisplay = document.getElementById('active-ticket-color');
const ticketNavButtons = document.querySelectorAll('.nav-button');
const ticketStatusInfo = document.getElementById('ticket-status-info');

// --- State Klien ---
let myTickets = []; // Simpan semua 3 tiket { id, rows, cols, allNumbers, color, wonRows, isComplete }
let clientCalledNumbers = new Set();
let currentWinCondition = '';
let currentActiveTicketColor = ''; // Warna tiket yg aktif dari server
let currentlyDisplayedColor = 'putih'; // Warna tiket yg sedang ditampilkan

// --- Fungsi ---

// Fungsi BARU: Merender SATU tiket ke area display
function renderSingleTicket(ticket) {
    if (!ticket) {
        ticketDisplayArea.innerHTML = '<h3>Tiket tidak ditemukan</h3>';
        return;
    }

    // Update class warna container utama
    ticketDisplayArea.className = `ticket-section ticket-${ticket.color}`;

    let ticketHTML = `<h3>Tiket ${capitalizeFirstLetter(ticket.color)}</h3>`; // Judul dinamis

    // Grid 3x2
    ticketHTML += `<div class="ticket-grid-3x2">`;
    for (let colIndex = 0; colIndex < 3; colIndex++) {
        ticket.cols[colIndex].forEach(number => {
            ticketHTML += `<div class="number-cell ${clientCalledNumbers.has(number) ? 'marked' : ''}"
                               data-number="${number}"
                               data-ticket-id="${ticket.id}">
                             ${number}
                           </div>`;
        });
    }
    ticketHTML += `</div>`;

    // Tombol Klaim
    const isActive = ticket.color === currentActiveTicketColor;
    const isAlreadyWon = ticket.wonRows.some(won => won) || ticket.isComplete; // Cek apakah sudah pernah menang di tiket ini

    ticketHTML += `<div class="prize-buttons">
        <button class="claim-button" data-ticket-id="${ticket.id}" ${!isActive || isAlreadyWon ? 'disabled' : ''}>
            ${isAlreadyWon ? 'Klaim Sukses' : (isActive ? 'Klaim Tiket Ini!' : 'Tiket Tidak Aktif')}
        </button>
      </div>`;

    ticketDisplayArea.innerHTML = ticketHTML;

    // Tambah event listener lagi SETELAH render
    ticketDisplayArea.querySelectorAll('.number-cell').forEach(cell => {
        cell.addEventListener('click', handleNumberClick);
    });
    ticketDisplayArea.querySelector('.claim-button').addEventListener('click', handleClaimClick);

    // Update info status tiket
    updateTicketStatusInfo(ticket.color);

    // Langsung cek kondisi menang untuk tiket yg baru dirender
    checkWinConditionOnTicket(ticket.id);

    // Update style tombol klaim jika sudah sukses
    if(isAlreadyWon) {
        const btn = ticketDisplayArea.querySelector('.claim-button');
        btn.style.backgroundColor = '#28a745';
    }
}

// Handler untuk klik navigasi tiket
function handleNavClick(e) {
    const targetColor = e.target.dataset.color;
    if (targetColor === currentlyDisplayedColor) return; // Jangan render ulang jika sama

    currentlyDisplayedColor = targetColor;

    // Update tampilan tombol navigasi
    ticketNavButtons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.color === targetColor);
    });

    // Cari data tiket dan render
    const ticketToRender = myTickets.find(t => t.color === targetColor);
    renderSingleTicket(ticketToRender);
}

// Fungsi untuk menandai angka di tiket yang sedang TAMPIL
function markNumberOnDisplayedTicket(number) {
    const displayedTicketId = ticketDisplayArea.querySelector('.claim-button')?.dataset.ticketId;
    if (!displayedTicketId) return;

    const cell = ticketDisplayArea.querySelector(`.number-cell[data-number="${number}"][data-ticket-id="${displayedTicketId}"]`);
    if (cell) {
        cell.classList.add('marked');
        // Cek kondisi menang setelah menandai
        checkWinConditionOnTicket(displayedTicketId);
    }
}

// Fungsi untuk update info status tiket (aktif/tidak)
function updateTicketStatusInfo(displayedColor) {
    if (!currentActiveTicketColor) {
        ticketStatusInfo.textContent = '';
        return;
    }
    if (displayedColor === currentActiveTicketColor) {
        ticketStatusInfo.textContent = `Tiket ${capitalizeFirstLetter(displayedColor)} ini AKTIF untuk ronde ini!`;
        ticketStatusInfo.style.color = 'green';
    } else {
        ticketStatusInfo.textContent = `Tiket ${capitalizeFirstLetter(displayedColor)} ini TIDAK AKTIF. Beralih ke tiket ${capitalizeFirstLetter(currentActiveTicketColor)}.`;
         ticketStatusInfo.style.color = 'red';
    }
}

function handleNumberClick(e) { /* ... (Logika sama, tapi panggil checkWinConditionOnTicket) ... */ }
function checkWinConditionOnTicket(ticketId) { /* ... (Logika sama) ... */ }
function handleClaimClick(e) { /* ... (Logika sama) ... */ }
function updateGameStatusUI(status, message = '', winCondition = '', activeColor = '') { /* ... (Update activeTicketColorDisplay juga) ... */ }
function capitalizeFirstLetter(string) { return string.charAt(0).toUpperCase() + string.slice(1); }


// --- Logika Utama Saat Halaman Dimuat ---
if (!playerId || !playerName) { /* ... (Sama) ... */ }
else {
  playerNameDisplay.innerText = playerName;
  socket.emit('GET_PLAYER_DATA', playerId);
  // Tambahkan listener ke tombol navigasi
  ticketNavButtons.forEach(button => button.addEventListener('click', handleNavClick));
}

// --- Event Listener dari Server ---

socket.on('PLAYER_DATA', (player) => {
  myTickets = player.tickets; // Simpan semua tiket
  // Render tiket default (putih) atau tiket aktif jika game sudah jalan
  const initialTicket = myTickets.find(t => t.color === (currentActiveTicketColor || 'putih'));
  currentlyDisplayedColor = initialTicket?.color || 'putih';
  ticketNavButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.color === currentlyDisplayedColor));
  renderSingleTicket(initialTicket);

  // Minta state game lagi untuk memastikan sinkron
  socket.emit('GET_GAME_STATE');
});

socket.on('GAME_STATE_UPDATE', (gameState) => {
  clientCalledNumbers = new Set(gameState.calledNumbers);
  lastNumberDisplay.innerText = gameState.lastNumber || '-';
  currentActiveTicketColor = gameState.activeTicketColor; // Simpan warna aktif
  updateGameStatusUI(gameState.status, '', gameState.winCondition, gameState.activeTicketColor);

  // Update tanda di tiket yg sedang ditampilkan SAJA
  markNumberOnDisplayedTicket(gameState.lastNumber); // Tandai angka terakhir jika ada di tiket ini
  // Check win condition lagi untuk tiket yg tampil
  const displayedTicketId = ticketDisplayArea.querySelector('.claim-button')?.dataset.ticketId;
   if(displayedTicketId) checkWinConditionOnTicket(displayedTicketId);

   // Update status info & tombol klaim berdasarkan tiket aktif
   updateTicketStatusInfo(currentlyDisplayedColor);
   const claimButton = ticketDisplayArea.querySelector('.claim-button');
   if(claimButton && claimButton.innerText !== 'Klaim Sukses'){
       claimButton.disabled = currentlyDisplayedColor !== currentActiveTicketColor;
       if (!claimButton.disabled) { // Jika aktif, re-check kondisi menang
            checkWinConditionOnTicket(claimButton.dataset.ticketId);
       } else {
            claimButton.innerText = 'Tiket Tidak Aktif';
       }
   }
});

socket.on('NEW_NUMBER', (number) => {
  clientCalledNumbers.add(number);
  lastNumberDisplay.innerText = number;
  // Tandai angka HANYA jika sedang ditampilkan
  markNumberOnDisplayedTicket(number);
});

socket.on('CLAIM_APPROVED', (winData) => { /* ... (Sama, tapi pastikan tombol di tiket yg TAMPIL diupdate) ... */ });
socket.on('CLAIM_DENIED', (message) => { /* ... (Sama, tapi pastikan tombol di tiket yg TAMPIL diupdate) ... */ });
socket.on('ERROR_REDIRECT', (message) => { /* ... (Sama) ... */ });

socket.on('GAME_START', (data) => {
  currentActiveTicketColor = data.activeTicketColor;
  updateGameStatusUI('running', 'Permainan dimulai!', data.winCondition, data.activeTicketColor);
  clientCalledNumbers.clear();

  // Reset tampilan SEMUA tiket (hapus .marked) & tombol (termasuk yg tidak tampil)
  myTickets.forEach(t => {
      t.wonRows = [false,false];
      t.isComplete = false;
  });
  // Render ulang tiket yang sedang tampil (atau tiket aktif) untuk reset visual
  const ticketToRender = myTickets.find(t => t.color === currentlyDisplayedColor) || myTickets.find(t => t.color === currentActiveTicketColor);
  renderSingleTicket(ticketToRender);

  // Pastikan tombol navigasi sesuai
   ticketNavButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.color === currentlyDisplayedColor));
});

socket.on('GAME_STOP', (data) => { /* ... (Sama, disable tombol klaim yg TAMPIL) ... */ });
socket.on('GAME_PAUSE_TOGGLE', (isPaused) => { /* ... (Sama, tombol klaim tidak disable) ... */ });

// Helper untuk update status UI
function updateGameStatusUI(status, message = '', winCondition = '', activeColor = '') {
  statusBar.className = `status-${status}`;
  let statusText = message;
  currentWinCondition = winCondition;
  currentActiveTicketColor = activeColor; // Simpan warna aktif

  const conditionText = winCondition ? winCondition.replace('_', ' ') : '?';
  const activeColorText = activeColor ? capitalizeFirstLetter(activeColor) : '?';
  winConditionDisplay.textContent = conditionText;
  activeTicketColorDisplay.textContent = activeColorText;

  if (status === 'running') {
      statusText = 'Permainan Berlangsung...';
  } else if (status === 'paused') {
       statusText = 'Permainan Dijeda...';
  } else if (status === 'stopped') {
      // Biarkan message dari server
  } else {
       statusText = 'Menunggu Admin...';
  }
  // Set textContent utama status bar
  statusBar.firstChild.textContent = statusText + ' | Target: '; // Update bagian teks saja

  // Update info status tiket yang sedang tampil
  updateTicketStatusInfo(currentlyDisplayedColor);
}

// ... (sisa fungsi helper: handleClaimClick, checkWinConditionOnTicket, dll)
// Pastikan checkWinConditionOnTicket mengupdate tombol klaim yg benar di area display