const socket = io();

const numberDisplay = document.getElementById('monitor-number');
const numberContainer = document.getElementById('monitor-number-container');

// Fungsi untuk mengatur teks dan ukuran font
function setMonitorText(text, isWaitingOrPaused = false) {
    numberDisplay.textContent = text;
    // Gunakan class untuk mengatur style, lebih fleksibel
    if (isWaitingOrPaused) {
        numberDisplay.classList.add('waiting');
        numberDisplay.classList.remove('active-number');
    } else {
        numberDisplay.classList.remove('waiting');
        numberDisplay.classList.add('active-number');
    }
}

let lastGameState = { lastNumber: null };

socket.on('connect', () => {
    setMonitorText('Terhubung...', true);
    socket.emit('GET_GAME_STATE');
});

socket.on('GAME_STATE_UPDATE', (gameState) => {
    lastGameState = gameState; // Simpan state terbaru
    if (gameState.status === 'idle' || gameState.status === 'stopped') {
        setMonitorText('Menunggu Game...', true);
        numberContainer.classList.remove('animate');
    } else if (gameState.status === 'paused') {
        setMonitorText('DIJEDA', true);
        numberContainer.classList.remove('animate');
    } else { // running
        // Tampilkan angka terakhir jika ada, atau 'Mulai!' jika baru mulai
        setMonitorText(gameState.lastNumber || 'Mulai!', !gameState.lastNumber); // 'Mulai!' dianggap waiting
    }
});

socket.on('NEW_NUMBER', (number) => {
    setMonitorText(number); // Tampilkan angka baru (otomatis besar)
    numberContainer.classList.add('animate');
    setTimeout(() => {
        numberContainer.classList.remove('animate');
    }, 2500);
});

socket.on('GAME_START', () => {
    setMonitorText('Mulai!', true); // Mulai! juga kecil dulu
    numberContainer.classList.remove('animate');
});

socket.on('GAME_STOP', (data) => {
    setMonitorText('SELESAI!', true);
    numberContainer.classList.remove('animate');
});

socket.on('GAME_PAUSE_TOGGLE', (isPaused) => {
    // Saat lanjut, tampilkan lagi angka terakhir yg tersimpan (besar)
    setMonitorText(isPaused ? 'DIJEDA' : (lastGameState.lastNumber || '-'), isPaused);
     numberContainer.classList.remove('animate');
});