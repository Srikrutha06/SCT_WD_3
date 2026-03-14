/**
 * game.js — Tic-Tac-Toe
 * Task 03 — Handles: game state, click events, win detection,
 *            draw detection, CPU AI (minimax), scoreboard, mode switching
 */

// ── Win combos ─────────────────────────────────────────────────────────────
const WIN_COMBOS = [
  [0,1,2], [3,4,5], [6,7,8], // rows
  [0,3,6], [1,4,7], [2,5,8], // cols
  [0,4,8], [2,4,6],           // diagonals
];

// Win-line coordinates for SVG (col/row in 3-unit grid, centre of cells)
// Each entry is [x1,y1,x2,y2] in the 3×3 SVG viewBox
const WIN_LINE_COORDS = [
  [0.5,0.5, 2.5,0.5], // row 0
  [0.5,1.5, 2.5,1.5], // row 1
  [0.5,2.5, 2.5,2.5], // row 2
  [0.5,0.5, 0.5,2.5], // col 0
  [1.5,0.5, 1.5,2.5], // col 1
  [2.5,0.5, 2.5,2.5], // col 2
  [0.5,0.5, 2.5,2.5], // diag \
  [2.5,0.5, 0.5,2.5], // diag /
];

// ── State ──────────────────────────────────────────────────────────────────
let board       = Array(9).fill(null); // null | 'X' | 'O'
let currentPlayer = 'X';               // 'X' always starts
let gameActive  = true;
let mode        = 'pvp';               // 'pvp' | 'cpu'
let cpuThinking = false;
const score     = { X: 0, O: 0, draw: 0 };

// ── DOM refs ───────────────────────────────────────────────────────────────
const boardEl      = document.getElementById('board');
const cells        = document.querySelectorAll('.cell');
const statusText   = document.getElementById('statusText');
const numX         = document.getElementById('numX');
const numO         = document.getElementById('numO');
const drawCount    = document.getElementById('drawCount');
const labelO       = document.getElementById('labelO');
const dotX         = document.getElementById('dotX');
const dotO         = document.getElementById('dotO');
const scoreCardX   = document.getElementById('scoreX');
const scoreCardO   = document.getElementById('scoreO');
const overlay      = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlaySub   = document.getElementById('overlaySub');
const overlayEmoji = document.getElementById('overlayEmoji');
const winLineSvg   = document.getElementById('winLineSvg');
const winLineEl    = document.getElementById('winLine');
const btnReset     = document.getElementById('btnReset');
const btnClear     = document.getElementById('btnClear');
const btnPlayAgain = document.getElementById('btnPlayAgain');
const modeBtns     = document.querySelectorAll('.mode-btn');

// ── Helpers ────────────────────────────────────────────────────────────────

function setStatus(text, thinking = false) {
  statusText.className = thinking ? 'status-text thinking' : 'status-text';
  statusText.textContent = text;
}

function setTurnIndicator(player) {
  dotX.classList.toggle('active', player === 'X');
  dotO.classList.toggle('active', player === 'O');
  scoreCardX.classList.toggle('active-player', player === 'X');
  scoreCardO.classList.toggle('active-player', player === 'O');
}

function updateScoreDisplay() {
  numX.textContent    = score.X;
  numO.textContent    = score.O;
  drawCount.textContent = score.draw;
}

function setCpuMode(isCpu) {
  labelO.textContent = isCpu ? 'CPU' : 'Player 2';
}

// ── Check for win ──────────────────────────────────────────────────────────

/**
 * Returns { winner: 'X'|'O', combo: number[] } or null
 */
function checkWin(b) {
  for (let i = 0; i < WIN_COMBOS.length; i++) {
    const [a, c, d] = WIN_COMBOS[i];
    if (b[a] && b[a] === b[c] && b[a] === b[d]) {
      return { winner: b[a], comboIndex: i };
    }
  }
  return null;
}

function checkDraw(b) {
  return b.every(cell => cell !== null);
}

// ── Draw win line on SVG ───────────────────────────────────────────────────

function drawWinLine(comboIndex, winner) {
  const [x1, y1, x2, y2] = WIN_LINE_COORDS[comboIndex];
  winLineEl.setAttribute('x1', x1);
  winLineEl.setAttribute('y1', y1);
  winLineEl.setAttribute('x2', x2);
  winLineEl.setAttribute('y2', y2);
  winLineSvg.classList.toggle('o-wins', winner === 'O');

  // Animate stroke-dashoffset
  requestAnimationFrame(() => {
    winLineEl.classList.add('draw-line');
  });
}

function resetWinLine() {
  winLineEl.classList.remove('draw-line');
  winLineEl.setAttribute('x1', 0);
  winLineEl.setAttribute('y1', 0);
  winLineEl.setAttribute('x2', 0);
  winLineEl.setAttribute('y2', 0);
}

// ── Mark winning cells ─────────────────────────────────────────────────────

function highlightWinners(combo) {
  combo.forEach((idx, i) => {
    setTimeout(() => {
      cells[idx].classList.add('winner');
    }, i * 80);
  });
}

// ── Show result overlay ────────────────────────────────────────────────────

function showOverlay(type, winner) {
  if (type === 'win') {
    const isX = winner === 'X';
    const isCpu = mode === 'cpu' && !isX;
    overlayEmoji.textContent = isCpu ? '🤖' : '🎉';
    overlayTitle.textContent = isCpu ? 'CPU Wins!' :
      (mode === 'pvp' ? `Player ${winner} Wins!` : 'You Win!');
    overlaySub.textContent = isCpu ? 'Better luck next time' : 'Well played!';
    overlayTitle.style.color = isX ? 'var(--x-color)' : 'var(--o-color)';
  } else {
    overlayEmoji.textContent = '🤝';
    overlayTitle.textContent = "It's a Draw!";
    overlayTitle.style.color = 'var(--text)';
    overlaySub.textContent   = 'Evenly matched';
  }
  overlay.classList.add('show');
}

// ── Handle a move ──────────────────────────────────────────────────────────

function makeMove(index, player) {
  if (board[index] || !gameActive) return false;

  board[index] = player;
  const cell = cells[index];
  cell.textContent = player;
  cell.classList.add(player.toLowerCase(), 'taken');
  cell.setAttribute('aria-label', `Cell ${index + 1}: ${player}`);

  return true;
}

function processAfterMove() {
  const result = checkWin(board);

  if (result) {
    const { winner, comboIndex } = result;
    gameActive = false;
    boardEl.classList.add('disabled');
    score[winner]++;
    updateScoreDisplay();
    highlightWinners(WIN_COMBOS[comboIndex]);
    drawWinLine(comboIndex, winner);

    setTimeout(() => {
      setStatus(`${getPlayerLabel(winner)} wins! 🎉`);
      showOverlay('win', winner);
    }, 500);
    return;
  }

  if (checkDraw(board)) {
    gameActive = false;
    boardEl.classList.add('disabled');
    score.draw++;
    updateScoreDisplay();
    setTimeout(() => {
      setStatus("It's a draw!");
      showOverlay('draw');
    }, 300);
    return;
  }

  // Switch player
  currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
  setTurnIndicator(currentPlayer);

  if (mode === 'cpu' && currentPlayer === 'O' && gameActive) {
    triggerCpuMove();
  } else {
    setStatus(`${getPlayerLabel(currentPlayer)}'s turn`);
  }
}

function getPlayerLabel(player) {
  if (mode === 'pvp') return `Player ${player}`;
  return player === 'X' ? 'You' : 'CPU';
}

// ── CPU AI — Minimax ───────────────────────────────────────────────────────

function triggerCpuMove() {
  boardEl.classList.add('disabled');
  cpuThinking = true;
  setStatus('CPU thinking', true);

  // Small delay for UX feel
  setTimeout(() => {
    const idx = getBestMove(board);
    cpuThinking = false;
    boardEl.classList.remove('disabled');
    makeMove(idx, 'O');
    processAfterMove();
  }, 500 + Math.random() * 300);
}

/**
 * Returns the best move index for 'O' using minimax
 */
function getBestMove(b) {
  let bestScore = -Infinity;
  let bestIdx   = -1;

  for (let i = 0; i < 9; i++) {
    if (!b[i]) {
      b[i] = 'O';
      const s = minimax(b, false, -Infinity, Infinity, 0);
      b[i] = null;
      if (s > bestScore) { bestScore = s; bestIdx = i; }
    }
  }
  return bestIdx;
}

function minimax(b, isMaximising, alpha, beta, depth) {
  const result = checkWin(b);
  if (result) return result.winner === 'O' ? 10 - depth : depth - 10;
  if (checkDraw(b)) return 0;

  if (isMaximising) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (!b[i]) {
        b[i] = 'O';
        best = Math.max(best, minimax(b, false, alpha, beta, depth + 1));
        b[i] = null;
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break; // alpha-beta pruning
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (!b[i]) {
        b[i] = 'X';
        best = Math.min(best, minimax(b, true, alpha, beta, depth + 1));
        b[i] = null;
        beta = Math.min(beta, best);
        if (beta <= alpha) break;
      }
    }
    return best;
  }
}

// ── Ghost hover (show current player's symbol faintly on hover) ────────────

function updateGhostClass() {
  boardEl.classList.remove('ghost-x', 'ghost-o');
  if (gameActive && !(mode === 'cpu' && currentPlayer === 'O')) {
    boardEl.classList.add(currentPlayer === 'X' ? 'ghost-x' : 'ghost-o');
  }
}

// ── Reset game ─────────────────────────────────────────────────────────────

function resetGame() {
  board         = Array(9).fill(null);
  currentPlayer = 'X';
  gameActive    = true;
  cpuThinking   = false;

  cells.forEach(cell => {
    cell.textContent = '';
    cell.className   = 'cell';
    cell.setAttribute('aria-label', `Cell ${parseInt(cell.dataset.index) + 1}`);
  });

  boardEl.classList.remove('disabled');
  overlay.classList.remove('show');
  resetWinLine();
  setTurnIndicator('X');
  updateGhostClass();
  setStatus(`${getPlayerLabel('X')}'s turn`);
}

// ── Mode switch ────────────────────────────────────────────────────────────

function setMode(newMode) {
  mode = newMode;
  modeBtns.forEach(b => b.classList.toggle('active', b.dataset.mode === newMode));
  setCpuMode(newMode === 'cpu');
  resetGame();
}

// ── Event listeners ────────────────────────────────────────────────────────

// Cell clicks
boardEl.addEventListener('click', (e) => {
  const cell = e.target.closest('.cell');
  if (!cell || !gameActive || cpuThinking) return;
  if (mode === 'cpu' && currentPlayer === 'O') return; // CPU's turn

  const index = parseInt(cell.dataset.index);
  if (!makeMove(index, currentPlayer)) return;
  processAfterMove();
  updateGhostClass();
});

// New game
btnReset.addEventListener('click', resetGame);
btnPlayAgain.addEventListener('click', resetGame);

// Clear score
btnClear.addEventListener('click', () => {
  score.X = 0; score.O = 0; score.draw = 0;
  updateScoreDisplay();
  resetGame();
});

// Mode buttons
modeBtns.forEach(btn => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});

// ── Keyboard support ───────────────────────────────────────────────────────
document.addEventListener('keydown', (e) => {
  // 1–9 keys map to cells
  if (e.key >= '1' && e.key <= '9') {
    const idx = parseInt(e.key) - 1;
    if (!gameActive || cpuThinking) return;
    if (mode === 'cpu' && currentPlayer === 'O') return;
    if (!board[idx]) {
      cells[idx].focus();
      if (makeMove(idx, currentPlayer)) {
        processAfterMove();
        updateGhostClass();
      }
    }
  }
  if (e.key === 'r' || e.key === 'R') resetGame();
  if (e.key === 'Escape') overlay.classList.remove('show');
});

// ── Init ───────────────────────────────────────────────────────────────────
updateScoreDisplay();
setTurnIndicator('X');
setStatus("Player X's turn");
updateGhostClass();