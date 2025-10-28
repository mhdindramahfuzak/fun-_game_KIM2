const socket = io();

const numberDisplay = document.getElementById('monitor-number');
const numberContainer = document.getElementById('monitor-number-container');

function setMonitorText(text, isWaiting = false) {
    numberDisplay.textContent = text;
    if (isWaiting) {
        numberDisplay.style.fontSize = '10vw'; // Ukuran lebih kecil saat menunggu
        numberDisplay.style.opacity = '0.7';
    } else {
        numberDisplay.style.fontSize = '40vw'; // Ukuran normal saat angka muncul
         numberDisplay.style.opacity = '1';
    }
}

socket.on('connect', () => {
    setMonitorText('Terhubung...', true);
    socket.emit('GET_GAME_STATE');
});

socket.on('GAME_STATE_UPDATE', (gameState) => {
    if (gameState.status === 'idle' || gameState.status === 'stopped') {
        setMonitorText('Menunggu Game Dimulai...', true);
        numberContainer.classList.remove('animate');
    } else if (gameState.status === 'paused') {
        setMonitorText('DIJEDA', true); // Tampilkan DIJEDA lebih kecil juga
        numberContainer.classList.remove('animate');
    } else {
        // Jika running, tampilkan angka terakhir atau 'Mulai!' dengan font besar
        setMonitorText(gameState.lastNumber || 'Mulai!');
    }
});

socket.on('NEW_NUMBER', (number) => {
    setMonitorText(number); // Set font besar
    numberContainer.classList.add('animate');
    setTimeout(() => {
        numberContainer.classList.remove('animate');
    }, 2500);
});

socket.on('GAME_START', () => {
    setMonitorText('Mulai!');
    numberContainer.classList.remove('animate');
});

socket.on('GAME_STOP', (data) => {
    setMonitorText('SELESAI!', true); // Selesai juga kecil
    numberContainer.classList.remove('animate');
    // alert(data.message); // Mungkin tidak perlu alert di monitor
});

socket.on('GAME_PAUSE_TOGGLE', (isPaused) => {
    setMonitorText(isPaused ? 'DIJEDA' : (gameState.lastNumber || '-'), isPaused); // Tampilkan DIJEDA kecil, atau angka terakhir besar
     numberContainer.classList.remove('animate');
});

// Ambil gameState global sederhana untuk referensi saat pause toggle
let gameState = { lastNumber: null };
socket.on('GAME_STATE_UPDATE', (newState) => { gameState = newState; });