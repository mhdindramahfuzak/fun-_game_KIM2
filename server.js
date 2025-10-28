import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';

// --- Setup Server ---
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.static(path.join(__dirname, 'public')));

// --- Routing Halaman ---
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/game', (req, res) => res.sendFile(path.join(__dirname, 'public', 'game.html')));
app.get('/display', (req, res) => res.sendFile(path.join(__dirname, 'public', 'display.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html'))); // Sesuaikan .html atau .htm
app.get('/monitor', (req, res) => res.sendFile(path.join(__dirname, 'public', 'monitor.html')));

// --- State Management Game ---
const ADMIN_PASSWORD = 'admin123';
let gameState = {
  status: 'idle', // idle, running, paused, stopped
  numberPool: [], // Angka 1-90 yang akan dikocok
  calledNumbers: new Set(),
  lastNumber: null,
  winners: [],
  maxWinners: 10,
  winCondition: '1_row',
  activeTicketColor: 'putih', // Tiket mana yang aktif untuk ronde ini
  gameInterval: null, // Timer untuk panggil angka otomatis
  callIntervalDuration: 6000, // Default 6 detik
};
let players = new Map();

// --- Fungsi Helper Game ---
function shuffle(array) { /* ... (sama seperti sebelumnya) ... */ }
function generateTicket(color) { /* ... (sama seperti sebelumnya, 3x2) ... */ }

// Fungsi memulai permainan (dipicu oleh Admin dengan setting)
function startGame(settings) {
  if (gameState.status === 'running' || gameState.status === 'paused') return;

  console.log('Permainan dimulai oleh Admin!', settings);
  gameState.status = 'running';
  gameState.numberPool = shuffle(Array.from({ length: 90 }, (_, i) => i + 1)); // Kocok angka baru
  gameState.calledNumbers.clear();
  gameState.winners = [];
  gameState.lastNumber = null;
  gameState.maxWinners = settings.maxWinners || 10;
  gameState.winCondition = settings.winCondition || '1_row';
  gameState.activeTicketColor = settings.activeTicketColor || 'putih'; // Set tiket aktif
  gameState.callIntervalDuration = (settings.callIntervalSeconds || 6) * 1000; // Ambil interval dari admin

  players.forEach(player => { /* ... (reset status tiket pemain, sama) ... */ });

  io.emit('GAME_START', {
      winCondition: gameState.winCondition,
      activeTicketColor: gameState.activeTicketColor // Kirim info tiket aktif
  });
  io.emit('GAME_STATE_UPDATE', gameState);

  // Mulai panggil angka otomatis
  startAutoCall();
}

// Fungsi untuk memulai interval pemanggilan angka
function startAutoCall() {
    if (gameState.gameInterval) clearInterval(gameState.gameInterval); // Hapus timer lama jika ada

    gameState.gameInterval = setInterval(() => {
        if (gameState.numberPool.length > 0) {
            const newNumber = gameState.numberPool.pop();
            gameState.calledNumbers.add(newNumber);
            gameState.lastNumber = newNumber;

            io.emit('NEW_NUMBER', newNumber); // Broadcast angka baru
            io.emit('GAME_STATE_UPDATE', gameState); // Update state (penting untuk admin grid)
            console.log(`Memanggil angka: ${newNumber}`);
        } else {
            stopGame('Angka habis! Permainan seri.');
        }
    }, gameState.callIntervalDuration); // Gunakan durasi dari setting
}

// Fungsi menghentikan permainan
function stopGame(message = 'Permainan dihentikan.') {
  if (gameState.status === 'idle' || gameState.status === 'stopped') return;
  if (gameState.gameInterval) clearInterval(gameState.gameInterval); // Hentikan timer

  gameState.status = 'stopped';
  gameState.gameInterval = null;
  io.emit('GAME_STOP', { message });
  io.emit('GAME_STATE_UPDATE', gameState);
  console.log(message);
}

// Fungsi Pause/Resume (dipicu Admin atau Display)
function togglePauseGame() {
    if (gameState.status !== 'running' && gameState.status !== 'paused') return;

    if (gameState.status === 'running') {
        // Mau Pause
        if (gameState.gameInterval) clearInterval(gameState.gameInterval);
        gameState.gameInterval = null;
        gameState.status = 'paused';
        console.log('Permainan dipause.');
    } else {
        // Mau Resume
        gameState.status = 'running';
        startAutoCall(); // Mulai lagi intervalnya
        console.log('Permainan dilanjutkan.');
    }
    io.emit('GAME_PAUSE_TOGGLE', gameState.status === 'paused'); // Kirim status pause baru
    io.emit('GAME_STATE_UPDATE', gameState);
}

// --- Logika Koneksi Socket.IO ---
io.on('connection', (socket) => {
  console.log(`Klien baru terhubung: ${socket.id}`);

  // Event Login Pemain (Sama, validasi nama unik)
  socket.on('PLAYER_LOGIN', (name) => { /* ... (sama seperti sebelumnya) ... */ });

  // Event Halaman Game Pemain (Sama)
  socket.on('GET_PLAYER_DATA', (playerId) => { /* ... (sama seperti sebelumnya) ... */ });

  // Event Halaman Admin, Display, Monitor (Sama)
  socket.on('GET_GAME_STATE', () => { /* ... (sama seperti sebelumnya) ... */ });

  // Event Admin (Start, Stop)
  socket.on('ADMIN_LOGIN', (password) => { /* ... (sama seperti sebelumnya) ... */ });
  socket.on('ADMIN_START_GAME', (settings) => {
    if (socket.data.isAdmin) startGame(settings);
  });
  socket.on('ADMIN_STOP_GAME', () => {
    if (socket.data.isAdmin) stopGame();
  });

  // Event Pause/Resume (Bisa dari Admin atau Display)
  socket.on('TOGGLE_PAUSE_REQUEST', () => {
      // Tidak perlu cek isAdmin di sini, Display juga boleh request
      togglePauseGame();
  });

  // Hapus ADMIN_CALL_NUMBER

  // Event Klaim Kemenangan (Validasi tiket aktif ditambahkan)
  socket.on('CLAIM_WIN', (ticketId) => {
    const playerId = socket.data.playerId;
    const player = players.get(playerId);

    if (!player || (gameState.status !== 'running' && gameState.status !== 'paused')) {
        return socket.emit('CLAIM_DENIED', 'Gagal klaim: Permainan tidak aktif.');
    }
    if (gameState.winners.length >= gameState.maxWinners) {
       return socket.emit('CLAIM_DENIED', 'Maaf, kuota pemenang sudah terpenuhi.');
    }

    const ticket = player.tickets.find(t => t.id === ticketId);
    if (!ticket) return socket.emit('CLAIM_DENIED', 'Tiket tidak ditemukan.');

    // ---> VALIDASI BARU: Cek apakah tiket ini adalah tiket yang aktif <---
    if (ticket.color !== gameState.activeTicketColor) {
        return socket.emit('CLAIM_DENIED', `Klaim gagal: Hanya tiket warna ${gameState.activeTicketColor} yang aktif saat ini.`);
    }

    // Validasi Kondisi Menang (1_row, 2_rows, full_house) - Sama seperti V3
    let isWinner = false;
    let winDescription = '';
    // ... (Logika cek completedRowsCount, isFullHouse, dan validasi berdasarkan gameState.winCondition SAMA seperti V3) ...
     if (gameState.winCondition === '1_row') {
        let winningRowIndex = -1;
        for(let i=0; i < ticket.rows.length; i++){
            if(!ticket.wonRows[i] && ticket.rows[i].every(num => gameState.calledNumbers.has(num))){
                winningRowIndex = i;
                break;
            }
        }
        if (winningRowIndex !== -1) {
            isWinner = true;
            winDescription = `Baris ${winningRowIndex + 1}`;
            ticket.wonRows[winningRowIndex] = true;
        }
    } else if (gameState.winCondition === '2_rows') {
        let newlyCompletedRows = [];
        ticket.rows.forEach((row, index) => {
            if(!ticket.wonRows[index] && row.every(num => gameState.calledNumbers.has(num))){
                newlyCompletedRows.push(index);
            }
        });
        if(newlyCompletedRows.length >= 2){
             isWinner = true;
             winDescription = `2 Baris`; // Deskripsi simpel
             // Tandai kedua baris (atau lebih jika ada yg komplit bersamaan)
             newlyCompletedRows.forEach(idx => ticket.wonRows[idx] = true);
        }
    } else if (gameState.winCondition === 'full_house') {
        let isFullHouse = ticket.allNumbers.every(num => gameState.calledNumbers.has(num));
        if (!ticket.isComplete && isFullHouse) {
            isWinner = true;
            winDescription = 'Full House';
            ticket.isComplete = true;
        }
    }


    // Proses Hasil Validasi (Sama seperti V3)
    if (isWinner) {
      const winData = { /* ... (sama) ... */ };
      gameState.winners.push(winData);
      console.log(`KLAIM SUKSES: ${player.name} menang ${winDescription}.`);
      socket.emit('CLAIM_APPROVED', winData);
      io.emit('WINNER_ANNOUNCEMENT', winData);
      io.emit('GAME_STATE_UPDATE', gameState); // Update semua klien

      if (gameState.winners.length >= gameState.maxWinners) {
        setTimeout(() => {
             if(gameState.status === 'running' || gameState.status === 'paused'){
                 stopGame('Kuota pemenang telah tercapai!');
             }
        }, 1000);
      }
    } else {
      console.log(`KLAIM GAGAL/PALSU: ${player.name} di tiket ${ticketId}`);
      socket.emit('CLAIM_DENIED', `Klaim Anda tidak valid untuk target "${gameState.winCondition.replace('_', ' ')}" di tiket ${ticket.color} ini!`);
    }
  });

  // Disconnect (Sama)
  socket.on('disconnect', () => { /* ... (sama) ... */ });
});

// --- Jalankan Server ---
const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => { /* ... (sama, pastikan info /monitor ada) ... */ });