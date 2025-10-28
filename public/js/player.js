// Kode player.js dari V4 sebelumnya sudah mencakup:
// - Navigasi antar tiket (putih, kuning, hijau)
// - Menampilkan hanya satu tiket dalam satu waktu
// - Memperhatikan gameState.activeTicketColor untuk status & tombol klaim
// - Logika klaim per tiket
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
let myTickets = [];
let clientCalledNumbers = new Set();
let currentWinCondition = '';
let currentActiveTicketColor = '';
let currentlyDisplayedColor = 'putih';

// --- Fungsi ---
function renderSingleTicket(ticket) {
    if (!ticket) {
        ticketDisplayArea.innerHTML = '<h3>Tiket tidak ditemukan</h3>';
        return;
    }
    ticketDisplayArea.className = `ticket-section ticket-${ticket.color}`;
    let ticketHTML = `<h3>Tiket ${capitalizeFirstLetter(ticket.color)}</h3>`;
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
    const isActive = ticket.color === currentActiveTicketColor;
    const isAlreadyWon = ticket.wonRows.some(won => won) || ticket.isComplete;
    ticketHTML += `<div class="prize-buttons">
        <button class="claim-button" data-ticket-id="${ticket.id}" ${!isActive || isAlreadyWon ? 'disabled' : ''}>
            ${isAlreadyWon ? 'Klaim Sukses' : (isActive ? 'Klaim Tiket Ini!' : 'Tiket Tidak Aktif')}
        </button>
      </div>`;
    ticketDisplayArea.innerHTML = ticketHTML;
    ticketDisplayArea.querySelectorAll('.number-cell').forEach(cell => {
        cell.addEventListener('click', handleNumberClick);
    });
    const claimButton = ticketDisplayArea.querySelector('.claim-button');
    if (claimButton) { // Tambahkan pengecekan null
        claimButton.addEventListener('click', handleClaimClick);
    }
    updateTicketStatusInfo(ticket.color);
    checkWinConditionOnTicket(ticket.id);
    if(isAlreadyWon) {
        const btn = ticketDisplayArea.querySelector('.claim-button');
        if (btn) { // Tambahkan pengecekan null
           btn.style.backgroundColor = '#28a745';
        }
    }
}

function handleNavClick(e) {
    const targetColor = e.target.dataset.color;
    if (targetColor === currentlyDisplayedColor) return;
    currentlyDisplayedColor = targetColor;
    ticketNavButtons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.color === targetColor);
    });
    const ticketToRender = myTickets.find(t => t.color === targetColor);
    renderSingleTicket(ticketToRender);
}

function markNumberOnDisplayedTicket(number) {
    const displayedTicketId = ticketDisplayArea.querySelector('.claim-button')?.dataset.ticketId;
    if (!displayedTicketId || !number) return; // Tambahkan pengecekan null untuk number
    const cell = ticketDisplayArea.querySelector(`.number-cell[data-number="${number}"][data-ticket-id="${displayedTicketId}"]`);
    if (cell) {
        cell.classList.add('marked');
        checkWinConditionOnTicket(displayedTicketId);
    }
}

function updateTicketStatusInfo(displayedColor) {
    if (!currentActiveTicketColor) {
        ticketStatusInfo.textContent = '';
        return;
    }
    if (displayedColor === currentActiveTicketColor) {
        ticketStatusInfo.textContent = `Tiket ${capitalizeFirstLetter(displayedColor)} ini AKTIF!`;
        ticketStatusInfo.style.color = 'green';
    } else {
        ticketStatusInfo.textContent = `Tiket ${capitalizeFirstLetter(displayedColor)} ini TIDAK AKTIF. Beralih ke tiket ${capitalizeFirstLetter(currentActiveTicketColor)}.`;
         ticketStatusInfo.style.color = 'red';
    }
}

function handleNumberClick(e) {
  const cell = e.target;
  const number = parseInt(cell.dataset.number);
  const ticketId = cell.dataset.ticketId;

  if (clientCalledNumbers.has(number)) {
    cell.classList.add('marked');
    checkWinConditionOnTicket(ticketId); // Panggil pengecekan kondisi
  } else {
    cell.classList.add('shake');
    setTimeout(() => cell.classList.remove('shake'), 300);
  }
}

function checkWinConditionOnTicket(ticketId) {
    const ticket = myTickets.find(t => t.id === ticketId);
    if (!ticket) return;

    // Hanya periksa jika tiket ini sedang ditampilkan
    const displayedTicketId = ticketDisplayArea.querySelector('.claim-button')?.dataset.ticketId;
     if (ticket.id !== displayedTicketId) return; // Jangan update tombol yg tidak tampil

    const claimButton = ticketDisplayArea.querySelector(`.claim-button[data-ticket-id="${ticketId}"]`);
    if (!claimButton || claimButton.innerText === 'Klaim Sukses') return;

    // Tombol hanya bisa aktif jika tiketnya adalah tiket aktif ronde ini
    if (ticket.color !== currentActiveTicketColor) {
        claimButton.disabled = true;
        claimButton.innerText = 'Tiket Tidak Aktif';
        return;
    }

    // Cek kondisi menang berdasarkan target
    let canClaim = false;
    let completedRowsCount = 0;
    ticket.rows.forEach(row => {
        if (row.every(num => clientCalledNumbers.has(num))) {
            completedRowsCount++;
        }
    });
    let isFullHouse = ticket.allNumbers.every(num => clientCalledNumbers.has(num));

    if (currentWinCondition === '1_row' && completedRowsCount >= 1) {
        canClaim = true;
    } else if (currentWinCondition === '2_rows' && completedRowsCount >= 2) {
        canClaim = true;
    } else if (currentWinCondition === 'full_house' && isFullHouse) {
        canClaim = true;
    }

    claimButton.disabled = !canClaim;
    claimButton.innerText = 'Klaim Tiket Ini!'; // Reset teks jika belum menang tapi aktif
}

function handleClaimClick(e) {
  const button = e.target;
  const ticketId = button.dataset.ticketId;
  socket.emit('CLAIM_WIN', ticketId);
  button.disabled = true;
  button.innerText = 'Memvalidasi...';
}

function updateGameStatusUI(status, message = '', winCondition = '', activeColor = '') {
  statusBar.className = `status-${status}`;
  let statusText = message;
  currentWinCondition = winCondition;
  currentActiveTicketColor = activeColor; // Simpan

  const conditionText = winCondition ? winCondition.replace('_', ' ') : '?';
  const activeColorText = activeColor ? capitalizeFirstLetter(activeColor) : '?';
  winConditionDisplay.textContent = conditionText;
  activeTicketColorDisplay.textContent = activeColorText; // Tampilkan tiket aktif

  if (status === 'running') { statusText = 'Permainan Berlangsung...'; }
  else if (status === 'paused') { statusText = 'Permainan Dijeda...'; }
  else if (status === 'stopped') { /* Biarkan message */ }
  else { statusText = 'Menunggu Admin...'; }

  statusBar.firstChild.textContent = statusText + ' | Target: ';
  updateTicketStatusInfo(currentlyDisplayedColor);
}

function capitalizeFirstLetter(string = '') { // Tambahkan default value
    if (!string) return '';
    return string.charAt(0).toUpperCase() + string.slice(1);
}

// --- Logika Utama Saat Halaman Dimuat ---
if (!playerId || !playerName) { window.location.href = '/'; }
else {
  playerNameDisplay.innerText = playerName;
  socket.emit('GET_PLAYER_DATA', playerId);
  ticketNavButtons.forEach(button => button.addEventListener('click', handleNavClick));
}

// --- Event Listener dari Server ---
socket.on('PLAYER_DATA', (player) => {
  myTickets = player.tickets;
  // Coba render tiket aktif dulu jika ada, kalau tidak baru putih
  const initialTicketColor = currentActiveTicketColor || 'putih';
  const initialTicket = myTickets.find(t => t.color === initialTicketColor) || myTickets.find(t=>t.color === 'putih');
  currentlyDisplayedColor = initialTicket?.color || 'putih';
  ticketNavButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.color === currentlyDisplayedColor));
  renderSingleTicket(initialTicket); // Render tiket awal
  socket.emit('GET_GAME_STATE'); // Minta state setelah tiket siap
});

socket.on('GAME_STATE_UPDATE', (gameState) => {
  clientCalledNumbers = new Set(gameState.calledNumbers);
  lastNumberDisplay.innerText = gameState.lastNumber || '-';
  const oldActiveColor = currentActiveTicketColor;
  currentActiveTicketColor = gameState.activeTicketColor;
  updateGameStatusUI(gameState.status, '', gameState.winCondition, gameState.activeTicketColor);

  // Jika warna aktif berubah, update info tiket yg TAMPIL
  if (oldActiveColor !== currentActiveTicketColor) {
      updateTicketStatusInfo(currentlyDisplayedColor);
  }

  // Update tanda di tiket yg sedang ditampilkan
  markNumberOnDisplayedTicket(gameState.lastNumber); // Cukup tandai angka terakhir
  // Check win condition lagi untuk tiket yg tampil
  const displayedTicketId = ticketDisplayArea.querySelector('.claim-button')?.dataset.ticketId;
   if(displayedTicketId) checkWinConditionOnTicket(displayedTicketId);
});

socket.on('NEW_NUMBER', (number) => {
  clientCalledNumbers.add(number);
  lastNumberDisplay.innerText = number;
  markNumberOnDisplayedTicket(number); // Tandai hanya jika TAMPIL
});

socket.on('CLAIM_APPROVED', (winData) => {
    alert(`SELAMAT! Klaim Anda untuk ${winData.description} DISAHKAN!`);
    // Cari tiket yg menang di data kita
    const wonTicket = myTickets.find(t => t.id === winData.ticketId);
    if(wonTicket){
        // Update status menang internal
        if(winData.description.startsWith('Baris')){
            const rowIndex = parseInt(winData.description.split(' ')[1]) - 1;
            wonTicket.wonRows[rowIndex] = true;
        } else if(winData.description === 'Full House'){
            wonTicket.isComplete = true;
        } else if (winData.description === '2 Baris'){
             // Cari 2 baris yg baru komplit dan tandai (logika kompleks, bisa disederhanakan)
             let markedCount = 0;
             for(let i=0; i < wonTicket.rows.length && markedCount < 2; i++){
                 if(!wonTicket.wonRows[i] && wonTicket.rows[i].every(num => clientCalledNumbers.has(num))){
                     wonTicket.wonRows[i] = true;
                     markedCount++;
                 }
             }
        }
    }
    // Jika tiket yang menang sedang ditampilkan, update tombolnya
    const displayedTicketId = ticketDisplayArea.querySelector('.claim-button')?.dataset.ticketId;
    if (winData.ticketId === displayedTicketId) {
        const button = ticketDisplayArea.querySelector('.claim-button');
        if (button) {
            button.innerText = 'Klaim Sukses';
            button.style.backgroundColor = '#28a745';
            button.disabled = true;
        }
    }
});

socket.on('CLAIM_DENIED', (message) => {
  alert(message);
  // Cari tombol di tiket yg TAMPIL dan sedang 'memvalidasi'
  const displayedTicketId = ticketDisplayArea.querySelector('.claim-button')?.dataset.ticketId;
  const validatingButton = ticketDisplayArea.querySelector(`.claim-button[data-ticket-id="${displayedTicketId}"]:disabled:not([style*="background-color"])`);
  if (validatingButton) {
    validatingButton.disabled = false; // Aktifkan lagi
    validatingButton.innerText = 'Klaim Tiket Ini!';
    // Re-check kondisinya
    checkWinConditionOnTicket(validatingButton.dataset.ticketId);
  }
});

socket.on('ERROR_REDIRECT', (message) => { /* ... (Sama) ... */ });

socket.on('GAME_START', (data) => {
  currentActiveTicketColor = data.activeTicketColor; // Update warna aktif
  updateGameStatusUI('running', 'Permainan dimulai!', data.winCondition, data.activeTicketColor);
  clientCalledNumbers.clear();

  // Reset status menang internal SEMUA tiket
   myTickets.forEach(t => {
      t.wonRows = [false,false];
      t.isComplete = false;
  });
  // Render ulang tiket yang sedang tampil (atau tiket aktif baru) untuk reset visual
  const ticketToRender = myTickets.find(t => t.color === currentlyDisplayedColor) || myTickets.find(t => t.color === currentActiveTicketColor);
  if (ticketToRender) { // Pastikan tiket ada
    currentlyDisplayedColor = ticketToRender.color; // Update warna yg tampil jika perlu
    renderSingleTicket(ticketToRender);
  } else if (myTickets.length > 0) { // Jika tidak ketemu tiket aktif/default, render yg pertama
     currentlyDisplayedColor = myTickets[0].color;
     renderSingleTicket(myTickets[0]);
  } else {
      ticketDisplayArea.innerHTML = '<h3>Tidak ada tiket</h3>'; // Handle jika tiket kosong
  }
  // Pastikan tombol navigasi sesuai
  ticketNavButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.color === currentlyDisplayedColor));
});

socket.on('GAME_STOP', (data) => {
    updateGameStatusUI('stopped', data.message);
    const claimButton = ticketDisplayArea.querySelector('.claim-button');
    if (claimButton) claimButton.disabled = true;
});

socket.on('GAME_PAUSE_TOGGLE', (isPaused) => {
    updateGameStatusUI(isPaused ? 'paused' : 'running', '', currentWinCondition, currentActiveTicketColor);
    // Tombol klaim tidak perlu diubah saat pause/resume, checkWinConditionOnTicket akan mengaturnya
    const displayedTicketId = ticketDisplayArea.querySelector('.claim-button')?.dataset.ticketId;
    if(displayedTicketId) checkWinConditionOnTicket(displayedTicketId);
});