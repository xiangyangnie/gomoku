// 游戏常量
const SIZE = 15;
const CELL = 30;
const PAD = 15;

// 游戏状态
let board, current, active, history;
let gameReady = false;

// DOM 元素
const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const currentPiece = document.getElementById('currentPiece');
const currentText = document.getElementById('currentText');
const winner = document.getElementById('winner');
const undoBtn = document.getElementById('undoBtn');
const guessResult = document.getElementById('guessResult');

/**
 * 播放音效
 * @param {'place' | 'win'} type - 音效类型
 */
function playSound(type) {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    if (type === 'win') {
      // 获胜音效：和弦上行
      oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime);
      oscillator.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1);
      oscillator.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.2);
      gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      oscillator.start(audioCtx.currentTime);
      oscillator.stop(audioCtx.currentTime + 0.4);
    } else {
      // 落子音效：短促的滴声
      oscillator.frequency.setValueAtTime(300, audioCtx.currentTime);
      gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
      oscillator.start(audioCtx.currentTime);
      oscillator.stop(audioCtx.currentTime + 0.1);
    }
  } catch (e) {
    // 不支持 AudioContext 时静默失败
  }
}

/**
 * 响应式调整棋盘大小
 */
function resizeBoard() {
  const maxWidth = Math.min(window.innerWidth - 40, 450);
  const size = Math.floor(maxWidth / SIZE) * SIZE;
  canvas.style.width = size + 'px';
  canvas.style.height = size + 'px';
}

window.addEventListener('resize', resizeBoard);

/**
 * 初始化游戏
 */
function init() {
  board = Array(SIZE).fill(null).map(() => Array(SIZE).fill(null));
  current = 'black';
  active = false;
  gameReady = false;
  history = [];
  winner.textContent = '';
  undoBtn.style.display = 'none';
  guessResult.textContent = '请选择玩家1猜大或猜小，猜中者执黑先下';
  resizeBoard();
  updateInfo();
  draw();
}

/**
 * 猜大小决定先手
 * @param {'big' | 'small'} guess - 玩家1选择猜大或猜小
 */
function chooseGuess(guess) {
  if (gameReady) return;

  const number = Math.floor(Math.random() * 10) + 1;
  const actual = number >= 6 ? 'big' : 'small';
  const player1Wins = guess === actual;

  current = player1Wins ? 'black' : 'white';
  active = true;
  gameReady = true;
  updateInfo();

  const sizeText = actual === 'big' ? '大' : '小';
  const winnerText = player1Wins
    ? '玩家1猜中，玩家1执黑先下。'
    : '玩家1猜错，玩家2执黑先下。';
  guessResult.textContent = `随机数是 ${number}（${sizeText}），${winnerText}`;
}

/**
 * 更新当前玩家信息显示
 */
function updateInfo() {
  currentPiece.className = 'piece ' + current;
  currentText.textContent = current === 'black' ? '黑方' : '白方';
}

/**
 * 绘制棋盘和棋子
 */
function draw() {
  // 清空画布
  ctx.fillStyle = '#dcb35c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 绘制网格线
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1;
  for (let i = 0; i < SIZE; i++) {
    ctx.beginPath();
    ctx.moveTo(PAD, PAD + i * CELL);
    ctx.lineTo(PAD + (SIZE - 1) * CELL, PAD + i * CELL);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(PAD + i * CELL, PAD);
    ctx.lineTo(PAD + i * CELL, PAD + (SIZE - 1) * CELL);
    ctx.stroke();
  }

  // 绘制星位
  ctx.fillStyle = '#000';
  [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]].forEach(([r, c]) => {
    ctx.beginPath();
    ctx.arc(PAD + c * CELL, PAD + r * CELL, 3, 0, Math.PI * 2);
    ctx.fill();
  });

  // 绘制棋子
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c]) {
        drawPiece(r, c, board[r][c]);
      }
    }
  }
}

/**
 * 绘制单个棋子
 * @param {number} r - 行索引
 * @param {number} c - 列索引
 * @param {'black' | 'white'} type - 棋子类型
 */
function drawPiece(r, c, type) {
  const x = PAD + c * CELL;
  const y = PAD + r * CELL;
  const radius = CELL / 2 - 2;

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);

  if (type === 'black') {
    const gradient = ctx.createRadialGradient(x - 5, y - 5, 0, x, y, radius);
    gradient.addColorStop(0, '#555');
    gradient.addColorStop(1, '#000');
    ctx.fillStyle = gradient;
  } else {
    const gradient = ctx.createRadialGradient(x - 5, y - 5, 0, x, y, radius);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(1, '#ccc');
    ctx.fillStyle = gradient;
    ctx.strokeStyle = '#999';
    ctx.stroke();
  }

  ctx.fill();
}

/**
 * 获取点击位置的棋盘坐标
 * @param {MouseEvent} e - 鼠标事件
 * @returns {{r: number, c: number} | null}
 */
function getPos(e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (canvas.width / rect.width);
  const y = (e.clientY - rect.top) * (canvas.height / rect.height);
  const c = Math.round((x - PAD) / CELL);
  const r = Math.round((y - PAD) / CELL);

  if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) {
    return { r, c };
  }
  return null;
}

/**
 * 处理棋盘点击事件
 * @param {MouseEvent} e - 鼠标事件
 */
canvas.onclick = (e) => {
  if (!active) return;

  const pos = getPos(e);
  if (!pos || board[pos.r][pos.c]) return;

  // 记录历史
  history.push({ r: pos.r, c: pos.c, type: current });
  undoBtn.style.display = 'inline-block';

  board[pos.r][pos.c] = current;
  draw();
  playSound('place');

  // 检查胜利
  if (checkWin(pos.r, pos.c, current)) {
    winner.textContent = (current === 'black' ? '黑方' : '白方') + '获胜！';
    playSound('win');
    active = false;
    return;
  }

  // 检查平局
  if (isDraw()) {
    winner.textContent = '平局！';
    active = false;
    return;
  }

  // 切换玩家
  current = current === 'black' ? 'white' : 'black';
  updateInfo();
};

/**
 * 悔棋功能
 */
function undo() {
  if (history.length === 0 || !active) return;

  const last = history.pop();
  board[last.r][last.c] = null;
  current = last.type;
  updateInfo();
  draw();

  if (history.length === 0) {
    undoBtn.style.display = 'none';
  }
}

/**
 * 检查是否获胜
 * @param {number} r - 行索引
 * @param {number} c - 列索引
 * @param {'black' | 'white'} type - 棋子类型
 * @returns {boolean}
 */
function checkWin(r, c, type) {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];

  for (const [dr, dc] of dirs) {
    let count = 1;

    // 正方向
    for (let i = 1; i < 5; i++) {
      const nr = r + dr * i;
      const nc = c + dc * i;
      if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE || board[nr][nc] !== type) break;
      count++;
    }

    // 反方向
    for (let i = 1; i < 5; i++) {
      const nr = r - dr * i;
      const nc = c - dc * i;
      if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE || board[nr][nc] !== type) break;
      count++;
    }

    if (count >= 5) return true;
  }

  return false;
}

/**
 * 检查是否平局（棋盘已满）
 * @returns {boolean}
 */
function isDraw() {
  return board.every(row => row.every(c => c));
}

// 启动游戏
init();
