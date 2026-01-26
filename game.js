// game.js - 동물병원 게임 로직

// 캔버스 설정
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// 게임 월드 설정
const world = {
    width: canvas.width,
    height: canvas.height,
};

// 이미지 URL 목록
const imageUrls = {
    animals: 'assets/all.png', // 통합 스프라이트 시트
    animals2: 'assets/all2.png', // 두번째 통합 스프라이트 시트
    tools: 'assets/dogu.png',   // 도구 통합 스프라이트 시트 (3x3)
    background: 'assets/background.png',
    doctor: 'assets/doctor.png',
    tweezers_result: 'assets/tweezers_result.png',
    thermometer_result: 'assets/thermometer_result.png',
    syringe_result: 'assets/syringe_result.png',
    disinfectant_result: 'assets/disinfectant_result.png',
    xray_result: 'assets/xray_result.png',
    bandaid_result: 'assets/bandaid_result.png'
};

// 이미지 로딩 관리
const imageManager = {
    images: {},
    imageUrls: imageUrls,
    loadedCount: 0,
    totalCount: Object.keys(imageUrls).length,

    loadImages(callback) {
        for (const key in this.imageUrls) {
            const img = new Image();
            img.src = this.imageUrls[key];
            this.images[key] = img;
            img.onload = () => {
                this.loadedCount++;
                if (this.loadedCount === this.totalCount) {
                    callback();
                }
            };
            img.onerror = () => {
                console.error(`이미지 로딩 실패: ${this.imageUrls[key]}`);
                this.loadedCount++;
                if (this.loadedCount === this.totalCount) {
                    callback();
                }
            };
        }
    }
};

// 오디오 로딩 관리
const audioManager = {
    audios: {},
    loadedCount: 0,
    totalCount: 0,
    
    loadAudios(callback) {
        const audioUrls = new Set();
        animalsData.forEach(animal => {
            if (animal.enterSound) audioUrls.add(animal.enterSound);
            if (animal.curedSound) audioUrls.add(animal.curedSound);
        });
        
        this.totalCount = audioUrls.size;
        if (this.totalCount === 0) {
            callback();
            return;
        }

        audioUrls.forEach(url => {
            const audio = new Audio();
            audio.src = url;
            this.audios[url] = audio;
            
            audio.addEventListener('canplaythrough', () => {
                this.loadedCount++;
                if (this.loadedCount === this.totalCount) {
                    callback();
                }
            }, { once: true });
            
            audio.onerror = () => {
                console.error(`오디오 로딩 실패: ${url}`);
                this.loadedCount++;
                if (this.loadedCount === this.totalCount) {
                    callback();
                }
            };
        });
    }
};

// 효과음 재생 (Web Audio API)
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSuccessSound() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
    oscillator.frequency.exponentialRampToValueAtTime(1046.5, audioCtx.currentTime + 0.1); // C6
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.5);
}

function playFailSound() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(164.81, audioCtx.currentTime); // E3
    oscillator.frequency.exponentialRampToValueAtTime(82.41, audioCtx.currentTime + 0.2); // E2
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.2);
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.2);
}

function getHashBasedFrequency(name) {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return 300 + (Math.abs(hash) % 300);
}

function playGenericEnterSound(animalName) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    const baseFreq = getHashBasedFrequency(animalName);
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(baseFreq, audioCtx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(baseFreq * 1.2, audioCtx.currentTime + 0.1);
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.5);
}

function playGenericCuredSound(animalName) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    const baseFreq = getHashBasedFrequency(animalName);
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(baseFreq, audioCtx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, audioCtx.currentTime + 0.1);
    oscillator.frequency.exponentialRampToValueAtTime(baseFreq * 0.8, audioCtx.currentTime + 0.4);
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1.0);
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 1.0);
}

function playSound(src, animalName, soundType) {
    if (audioManager.audios[src] && audioManager.audios[src].readyState > 2) {
        audioManager.audios[src].currentTime = 0;
        audioManager.audios[src].play().catch(e => console.error("오디오 재생 실패:", e));
    } else {
        if (soundType === 'enter') playGenericEnterSound(animalName);
        else if (soundType === 'cured') playGenericCuredSound(animalName);
    }
}

// --- 배경음악 (BGM) ---
let bgmOscillator = null;
let bgmGain = null;
let noteIndex = 0;
const notes = [
    { freq: 261.63, duration: 0.2 }, { freq: 293.66, duration: 0.2 }, { freq: 329.63, duration: 0.2 }, { freq: 349.23, duration: 0.2 },
    { freq: 392.00, duration: 0.2 }, { freq: 440.00, duration: 0.2 }, { freq: 493.88, duration: 0.2 }, { freq: 523.25, duration: 0.2 },
    { freq: 493.88, duration: 0.2 }, { freq: 440.00, duration: 0.2 }, { freq: 392.00, duration: 0.2 }, { freq: 349.23, duration: 0.2 },
    { freq: 329.63, duration: 0.2 }, { freq: 293.66, duration: 0.2 }, { freq: 261.63, duration: 0.2 }, { freq: 0, duration: 0.2 }
];

function playNextNote() {
    if (!bgmOscillator) return;
    const note = notes[noteIndex];
    const currentTime = audioCtx.currentTime;
    if (note.freq > 0) {
        bgmOscillator.frequency.setValueAtTime(note.freq, currentTime);
        bgmGain.gain.setValueAtTime(0.08, currentTime);
        bgmGain.gain.exponentialRampToValueAtTime(0.01, currentTime + note.duration);
    } else {
        bgmGain.gain.setValueAtTime(0, currentTime);
    }
    noteIndex = (noteIndex + 1) % notes.length;
    setTimeout(playNextNote, note.duration * 1000);
}

function startBGM() {
    if (bgmOscillator) return;
    bgmOscillator = audioCtx.createOscillator();
    bgmGain = audioCtx.createGain();
    bgmOscillator.type = 'sine';
    bgmOscillator.connect(bgmGain);
    bgmGain.connect(audioCtx.destination);
    bgmOscillator.start();
    playNextNote();
}

// 게임 상태
let gameState = 'loading'; // loading, waiting, transition, playing, gameOver, entering
let message = { text: '', color: 'red', timer: 0 };
let resultImage = { image: null, timer: 0 };
let scrollX = 0; // 카메라 위치
let gameOverTimer = 0; // 게임 오버 대기 타이머

// --- 클래스 정의 ---

class Animal {
    constructor(x, y, width, height, name, data) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.name = name;
        this.data = data;
        this.ailments = [];
        this.state = 'hurt';
        this.speechBubble = null;
        this.activeAilmentIndex = 0;
        this.isAilmentVisible = true;
        this.spriteWidth = 300; 
        this.spriteHeight = 300;
    }

    draw() {
        const atlasKey = this.data.atlasKey || 'animals';
        const atlas = imageManager.images[atlasKey];
        if (atlas && atlas.complete) {
            this.spriteWidth = atlas.width / 2;
            this.spriteHeight = atlas.height / 3;
            const col = this.state === 'happy' ? 1 : 0;
            const row = this.data.spriteIndex;
            const offsetX = this.data.offsetX || 0;
            const offsetY = this.data.offsetY || 0;
            const sx = col * this.spriteWidth + offsetX;
            const sy = row * this.spriteHeight + offsetY;
            ctx.drawImage(atlas, sx, sy, this.spriteWidth, this.spriteHeight, this.x, this.y, this.width, this.height);
        } else {
            ctx.fillStyle = 'gray';
            ctx.fillRect(this.x, this.y, this.width, this.height);
        }
        if (this.state === 'hurt' && this.isAilmentVisible && this.ailments.length > this.activeAilmentIndex) {
            this.ailments[this.activeAilmentIndex].draw(this);
        }
        if (this.speechBubble) this.speechBubble.draw();
    }

    update() {
        if (this.speechBubble) {
            this.speechBubble.update();
            if (this.speechBubble.timer <= 0) this.speechBubble = null;
        }
    }
}

function getKoreanParticle(word, particleI, particleGa) {
    const lastChar = word[word.length - 1];
    const lastCharCode = lastChar.charCodeAt(0);
    if (lastCharCode < 0xAC00 || lastCharCode > 0xD7A3) return particleGa;
    const hasBatchim = (lastCharCode - 0xAC00) % 28 > 0;
    return hasBatchim ? particleI : particleGa;
}

class SpeechBubble {
    constructor(animal, text, duration = 300) {
        this.animal = animal;
        this.text = text;
        this.timer = duration;
        this.padding = 15;
        this.arrowHeight = 10;
        this.radius = 10;
    }
    update() { if (this.timer > 0) this.timer--; }
    draw() {
        if (this.timer <= 0) return;
        ctx.font = 'bold 18px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const metrics = ctx.measureText(this.text);
        const textWidth = metrics.width;
        const textHeight = 18;
        const bubbleWidth = textWidth + this.padding * 2;
        const bubbleHeight = textHeight + this.padding * 2;
        const bubbleX = this.animal.x + (this.animal.width / 2) - (bubbleWidth / 2);
        const bubbleY = this.animal.y - bubbleHeight - this.arrowHeight - 10;
        ctx.fillStyle = 'white';
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        const x = bubbleX, y = bubbleY, w = bubbleWidth, h = bubbleHeight, r = this.radius;
        const arrowX = this.animal.x + this.animal.width / 2;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(arrowX + 10, y + h);
        ctx.lineTo(arrowX, y + h + this.arrowHeight);
        ctx.lineTo(arrowX - 10, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#333';
        ctx.fillText(this.text, bubbleX + bubbleWidth / 2, bubbleY + bubbleHeight / 2);
    }
}

class Ailment {
    constructor(x, y, radius, color, name, requiredTool, resultImageKey) {
        this.x = x; this.y = y; this.radius = radius; this.color = color;
        this.name = name; this.requiredTool = requiredTool; this.resultImageKey = resultImageKey;
    }
    draw(animal) {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(animal.x + this.x, animal.y + this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = 'bold 20px Arial';
        ctx.textAlign = 'center';
        const textX = animal.x + this.x, textY = animal.y + this.y - this.radius - 10;
        ctx.strokeStyle = 'white'; ctx.lineWidth = 3; ctx.strokeText(this.name, textX, textY);
        ctx.fillStyle = 'black'; ctx.fillText(this.name, textX, textY);
    }
}

class Tool {
    constructor(x, y, width, height, spriteIndex, name) {
        this.x = x; this.y = y; this.initialX = x; this.initialY = y;
        this.width = width; this.height = height; this.spriteIndex = spriteIndex; this.name = name;
        this.dragOffsetX = 0; this.dragOffsetY = 0;
    }
    draw() {
        const atlas = imageManager.images.tools;
        if (!atlas || !atlas.complete) return;
        const COLS = 3, ROWS = 2;
        const spriteWidth = atlas.width / COLS, spriteHeight = atlas.height / ROWS;
        const col = this.spriteIndex % COLS, row = Math.floor(this.spriteIndex / COLS);
        const sx = col * spriteWidth, sy = row * spriteHeight;
        const padding = 25, radius = 10, boxX = this.x + padding, boxY = this.y + padding, boxW = 85, boxH = 85;
        drawRoundRect(ctx, boxX, boxY, boxW, boxH, radius);
        ctx.fillStyle = "#F2F8FF"; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = "#4A90E2"; ctx.stroke();
        ctx.save();
        drawRoundRect(ctx, boxX, boxY, boxW, boxH, radius);
        ctx.clip();
        const adjust = TOOL_OFFSET[this.spriteIndex] || { x:0, y:0, scale:1 };
        const imgW = boxW * adjust.scale, imgH = boxH * adjust.scale;
        const imgX = boxX + (boxW - imgW) / 2 + adjust.x, imgY = boxY + (boxH - imgH) / 2 + adjust.y;
        ctx.drawImage(atlas, sx, sy, spriteWidth, spriteHeight, imgX, imgY, imgW, imgH);
        ctx.restore();
    }
    resetPosition() { this.x = this.initialX; this.y = this.initialY; }
}

function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

// --- 데이터 정의 ---

const animalsData = [
    { name: '강아지', width: 200, height: 200, spriteIndex: 0, offsetX: 0, offsetY: -30, atlasKey: 'animals', enterSound: 'assets/강아지_enter.mp3', curedSound: 'assets/강아지_cured.mp3' },
    { name: '토끼', width: 200, height: 200, spriteIndex: 1, offsetX: 0, offsetY: -55, atlasKey: 'animals', enterSound: 'assets/토끼_enter.mp3', curedSound: 'assets/토끼_cured.mp3' },
    { name: '고양이', width: 200, height: 200, spriteIndex: 2, offsetX: 0, offsetY: -100, atlasKey: 'animals', enterSound: 'assets/고양이_enter.mp3', curedSound: 'assets/고양이_cured.mp3' },
    { name: '카피바라', width: 200, height: 200, spriteIndex: 0, offsetX: 0, offsetY: 0, atlasKey: 'animals2', enterSound: 'assets/카피바라_enter.mp3', curedSound: 'assets/카피바라_cured.mp3' },
    { name: '햄스터', width: 200, height: 200, spriteIndex: 2, offsetX: 0, offsetY: -50, atlasKey: 'animals2', enterSound: 'assets/햄스터_enter.mp3', curedSound: 'assets/햄스터_cured.mp3' },
];

const ailmentsData = [
    { name: '가시', radius: 8, color: 'rgba(0, 0, 0, 0.8)', requiredTool: '핀셋', resultImageKey: 'tweezers_result', dialogues: ["으앙, 뭐가 박혔어요.", "자꾸 따끔거려요.", "이것 좀 빼주세요!"] },
    { name: '열', radius: 15, color: 'rgba(255, 0, 0, 0.5)', requiredTool: '체온계', resultImageKey: 'thermometer_result', dialogues: ["머리가 어지러워요.", "몸이 불덩이 같아요.", "자꾸 으슬으슬 추워요."] },
    { name: '감기', radius: 12, color: 'rgba(100, 100, 255, 0.6)', requiredTool: '주사기', resultImageKey: 'syringe_result', dialogues: ["콧물이 계속 나요.", "콜록콜록, 기침이 나와요.", "목이 아파서 힘들어요."] },
    { name: '상처', radius: 10, color: 'rgba(220, 20, 60, 0.7)', requiredTool: '밴드', resultImageKey: 'bandaid_result', dialogues: ["피가 나요, 아야!", "넘어져서 다쳤어요.", "상처가 쓰라려요."] },
    { name: '찰과상', radius: 10, color: 'rgba(220, 20, 60, 0.7)', requiredTool: '소독약', resultImageKey: 'disinfectant_result', dialogues: ["살이 까졌어요.", "피부가 쓰라리고 아파요.", "소독해주세요."] },
    { name: '골절', radius: 18, color: 'rgba(100, 100, 100, 0.7)', requiredTool: '엑스레이', resultImageKey: 'xray_result', dialogues: ["뼈가 부러진 것 같아요.", "움직일 수가 없어요!", "너무 아파서 걷기 힘들어요."] },
];

const toolData = [
    { name: '핀셋', spriteIndex: 0, interactionType: 'drag' },
    { name: '체온계', spriteIndex: 1, interactionType: 'drag' },
    { name: '주사기', spriteIndex: 2, interactionType: 'hold', duration: 1000 },
    { name: '소독약', spriteIndex: 3, interactionType: 'rub', distance: 200 },
    { name: '엑스레이', spriteIndex: 4, interactionType: 'drag' },
    { name: '밴드', spriteIndex: 5, interactionType: 'multi-click', clicks: 5 },
];

const TOOL_OFFSET = { 0: { x: -15, y: 0, scale: 1.3 }, 1: { x: -10, y: 0, scale: 1.3 }, 2: { x: 15, y: 0, scale: 1.3 }, 3: { x: -15, y: 5, scale: 1.3 }, 4: { x: 0, y: 5, scale: 1.3 }, 5: { x: 10, y: 5, scale: 1.3 } };

// 게임 변수
let currentAnimal = null, waitingAnimals = [], tools = [], draggedTool = null, minigame = null, nextAnimalIndex = 0;

function drawMinigameProgress() {
    if (!minigame || !minigame.tool) return;
    const progress = minigame.progress / minigame.required, barWidth = 100, barHeight = 15;
    const barX = minigame.tool.x + (minigame.tool.width - barWidth) / 2, barY = minigame.tool.y - barHeight - 5;
    ctx.fillStyle = '#ddd'; ctx.fillRect(barX, barY, barWidth, barHeight);
    ctx.fillStyle = '#4CAF50'; ctx.fillRect(barX, barY, barWidth * progress, barHeight);
    ctx.strokeStyle = '#333'; ctx.strokeRect(barX, barY, barWidth, barHeight);
}

function setupTools() {
    tools = []; const toolWidth = 130, toolHeight = 130, toolSpacing = 10;
    const startX = (world.width - (toolData.length * (toolWidth + toolSpacing) - toolSpacing)) / 2, startY = world.height - 130;
    toolData.forEach((data, index) => {
        tools.push(new Tool(startX + index * (toolWidth + toolSpacing), startY, toolWidth, toolHeight, data.spriteIndex, data.name));
    });
}

function refillWaitingRoom() {
    waitingAnimals = []; const count = 3, startX = 100, spacing = 200;
    for (let i = 0; i < count; i++) {
        const data = animalsData[Math.floor(Math.random() * animalsData.length)];
        const x = startX + i * spacing, y = (world.height - data.height) / 2 + 50;
        waitingAnimals.push(new Animal(x, y, data.width, data.height, data.name, data));
    }
}

const patientInfoEl = document.getElementById('patient-info'), symptomListEl = document.getElementById('symptom-list');
const historyListEl = document.getElementById('history-list'), treatedCountEl = document.getElementById('treated-count');
let treatedTotalCount = 0, currentTreatmentLog = [];

function setupNewPatient(animal) {
    if (!patientInfoEl || !symptomListEl) return;
    currentTreatmentLog = [];
    if (!animal) { patientInfoEl.innerHTML = '<p>대기 중...</p>'; symptomListEl.innerHTML = ''; return; }
    patientInfoEl.innerHTML = `<p>${animal.name} 환자</p>`; updateSymptomListUI(animal);
}

function updateSymptomListUI(animal) {
    if (!symptomListEl || !animal) return;
    symptomListEl.innerHTML = '';
    for (let i = 0; i <= animal.activeAilmentIndex && i < animal.ailments.length; i++) {
        const li = document.createElement('li'); li.id = `ailment-${i}`; li.textContent = animal.ailments[i].name;
        if (i < animal.activeAilmentIndex) { li.classList.add('treated'); li.innerHTML += ' ✅'; }
        symptomListEl.appendChild(li);
    }
}

function markAilmentAsTreated(ailmentName) {
    if (!symptomListEl) return;
    const items = symptomListEl.getElementsByTagName('li');
    for (let item of items) {
        if (item.textContent.trim().startsWith(ailmentName) && !item.classList.contains('treated')) {
            item.classList.add('treated'); item.innerHTML += ' ✅'; break;
        }
    }
}

function addHistoryRecord(animal) {
    if (!historyListEl) return;
    const li = document.createElement('li'), time = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const details = currentTreatmentLog.map(log => `${log.ailment}(${log.tool})`).join(', ');
    li.innerHTML = `<strong>${time} - ${animal.name}</strong><br><span style="font-size:0.85em; color:#555;">${details} 완치</span>`;
    historyListEl.prepend(li); treatedTotalCount++; if (treatedCountEl) treatedCountEl.textContent = treatedTotalCount;
}

function initWaitingRoom() { refillWaitingRoom(); scrollX = 0; currentAnimal = null; gameState = 'waiting'; setupNewPatient(null); }

function nextTurn() {
    if (waitingAnimals.length === 0) refillWaitingRoom();
    currentAnimal = waitingAnimals.pop();
    currentAnimal.x = world.width - 300; currentAnimal.y = (world.height - currentAnimal.height) / 2 + 50;
    gameState = 'entering';
}

function startTransition() {
    if (waitingAnimals.length === 0) return;
    currentAnimal = waitingAnimals.pop(); currentAnimal.startX = currentAnimal.x; gameState = 'transition';
}

function generateAilments(animal) {
    animal.ailments = []; const ailmentCount = Math.floor(Math.random() * 3) + 1; let usedIdx = [];
    for (let i = 0; i < ailmentCount; i++) {
        let idx; do { idx = Math.floor(Math.random() * ailmentsData.length); } while (usedIdx.includes(idx));
        usedIdx.push(idx); const d = ailmentsData[idx];
        animal.ailments.push(new Ailment((Math.random() * 0.4 + 0.3) * animal.width, (Math.random() * 0.4 + 0.3) * animal.height, d.radius, d.color, d.name, d.requiredTool, d.resultImageKey));
    }
    if (animal.ailments.length > 0) {
        const info = ailmentsData.find(a => a.name === animal.ailments[0].name);
        if (info) animal.speechBubble = new SpeechBubble(animal, info.dialogues[Math.floor(Math.random() * info.dialogues.length)], 300);
    }
    setupNewPatient(animal);
}

function showMessage(text, color, duration = 120) { message.text = text; message.color = color; message.timer = duration; }

function gameLoop() {
    if (gameState === 'transition') {
        scrollX += 10; if (scrollX > world.width) scrollX = world.width;
        const progress = scrollX / world.width;
        currentAnimal.x = currentAnimal.startX + (world.width + 160 - currentAnimal.startX) * progress;
        if (scrollX === world.width) { currentAnimal.y = (world.height - currentAnimal.height) / 2 + 50; generateAilments(currentAnimal); setupTools(); gameState = 'playing'; }
    }
    if (gameState === 'entering') {
        if (currentAnimal.x < world.width + 150) currentAnimal.x += 2;
        else { currentAnimal.x = world.width + 150; playSound(currentAnimal.data.enterSound, currentAnimal.name, 'enter'); generateAilments(currentAnimal); setupTools(); gameState = 'playing'; }
    }
    if (gameState === 'gameOver') { if (--gameOverTimer <= 0) nextTurn(); }
    if (currentAnimal) currentAnimal.update();
    ctx.clearRect(0, 0, world.width, world.height); ctx.save(); ctx.translate(-scrollX, 0);
    ctx.fillStyle = '#f0f8ff'; ctx.fillRect(0, 0, world.width, world.height);
    ctx.strokeStyle = '#ccc'; ctx.beginPath(); ctx.moveTo(0, world.height - 100); ctx.lineTo(world.width, world.height - 100); ctx.stroke();
    waitingAnimals.forEach(a => a.draw());
    if (gameState === 'waiting') { ctx.fillStyle = 'black'; ctx.font = '30px Arial'; ctx.textAlign = 'center'; ctx.fillText('아픈 친구들이 있어요 클릭해서 진료를 시작 해주세요!', world.width / 2, 100); }
    const bg = imageManager.images.background; if (bg && bg.complete) ctx.drawImage(bg, world.width, 0, world.width, world.height);
    const doc = imageManager.images.doctor; if (doc && doc.complete) ctx.drawImage(doc, world.width + (world.width - 125) / 2, (world.height - 250) / 2 - 50, 250, 250);
    if (currentAnimal) currentAnimal.draw(); ctx.restore();
    if (gameState === 'loading') { ctx.fillStyle = 'black'; ctx.font = '30px Arial'; ctx.textAlign = 'center'; ctx.fillText('이미지 로딩중...', world.width / 2, world.height / 2); }
    if (gameState === 'playing' || gameState === 'gameOver') { tools.forEach(t => t.draw()); drawMinigameProgress(); }
    if (resultImage.timer > 0) { const ri = resultImage.image; if (ri && ri.complete) ctx.drawImage(ri, world.width - 210, 10, 200, 200); resultImage.timer--; }
    if (gameState === 'gameOver') { drawToast('치료 성공!', '#0D47A1', '#1E88E5'); }
    if (message.timer > 0) { drawToast(message.text, message.color, '#1E88E5'); message.timer--; }
    requestAnimationFrame(gameLoop);
}

function drawToast(text, color, strokeColor) {
    const x = world.width / 2, y = world.height - 60; ctx.font = 'bold 40px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 8; ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 3;
    const m = ctx.measureText(text), px = 30, py = 18, bw = m.width + px * 2, bh = 50 + py;
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.roundRect(x - bw / 2, y - bh / 2, bw, bh, 16); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.lineWidth = 4; ctx.strokeStyle = strokeColor; ctx.strokeText(text, x, y);
    ctx.fillStyle = color; ctx.fillText(text, x, y);
}

// --- 인터랙션 로직 ---
let lastMousePos = null;

function completeMinigame() {
    playSuccessSound(); currentAnimal.speechBubble = new SpeechBubble(currentAnimal, "고마워요!", 180);
    currentAnimal.isAilmentVisible = false; resultImage.image = imageManager.images[minigame.ailment.resultImageKey]; resultImage.timer = 240;
    markAilmentAsTreated(minigame.ailment.name); currentTreatmentLog.push({ ailment: minigame.ailment.name, tool: minigame.tool.name });
    minigame.tool.resetPosition(); minigame = null;
    setTimeout(() => {
        currentAnimal.activeAilmentIndex++;
        if (currentAnimal.activeAilmentIndex < currentAnimal.ailments.length) {
            const next = currentAnimal.ailments[currentAnimal.activeAilmentIndex];
            const info = ailmentsData.find(a => a.name === next.name);
            if (info) { currentAnimal.speechBubble = new SpeechBubble(currentAnimal, info.dialogues[Math.floor(Math.random() * info.dialogues.length)], 300); updateSymptomListUI(currentAnimal); currentAnimal.isAilmentVisible = true; }
        } else { playSound(currentAnimal.data.curedSound, currentAnimal.name, 'cured'); gameState = 'gameOver'; gameOverTimer = 300; currentAnimal.state = 'happy'; addHistoryRecord(currentAnimal); }
    }, 3000);
}

function handleMouseDown(pos) {
    if (audioCtx.state === 'suspended') { audioCtx.resume().then(() => { /* startBGM(); */ }); }
    if (gameState === 'waiting') { startTransition(); return; }
    if (gameState !== 'playing') return;
    if (minigame) {
        const t = minigame.tool;
        if (pos.x >= t.x && pos.x <= t.x + t.width && pos.y >= t.y && pos.y <= t.y + t.height) {
            if (minigame.type === 'multi-click') { if (++minigame.progress >= minigame.required) completeMinigame(); }
            else if (minigame.type === 'hold') minigame.startTime = Date.now();
            else if (minigame.type === 'rub') lastMousePos = pos;
        }
    } else {
        for (let i = tools.length - 1; i >= 0; i--) {
            const t = tools[i]; if (pos.x >= t.x && pos.x <= t.x + t.width && pos.y >= t.y && pos.y <= t.y + t.height) { draggedTool = t; t.dragOffsetX = pos.x - t.x; t.dragOffsetY = pos.y - t.y; break; }
        }
    }
}

function handleMouseMove(pos) {
    if (draggedTool) { draggedTool.x = pos.x - draggedTool.dragOffsetX; draggedTool.y = pos.y - draggedTool.dragOffsetY; }
    else if (minigame && minigame.type === 'rub' && lastMousePos) {
        const dx = pos.x - lastMousePos.x, dy = pos.y - lastMousePos.y; minigame.progress += Math.sqrt(dx * dx + dy * dy); lastMousePos = pos;
        if (minigame.progress >= minigame.required) { completeMinigame(); lastMousePos = null; }
    }
}

function handleMouseUp(pos) {
    if (minigame && minigame.type === 'rub') lastMousePos = null;
    if (minigame && minigame.type === 'hold' && minigame.startTime) {
        const dur = Date.now() - minigame.startTime; minigame.progress = dur;
        if (dur >= minigame.required) completeMinigame(); else minigame.progress = 0;
        minigame.startTime = null;
    }
    if (draggedTool) {
        const screenAnimalX = currentAnimal.x - scrollX, tCX = draggedTool.x + draggedTool.width / 2, tCY = draggedTool.y + draggedTool.height / 2;
        const active = currentAnimal.ailments[currentAnimal.activeAilmentIndex];
        const aCX = screenAnimalX + active.x, aCY = currentAnimal.y + active.y;
        const dist = Math.sqrt(Math.pow(tCX - aCX, 2) + Math.pow(tCY - aCY, 2));
        if (dist < active.radius + (draggedTool.width / 4) && draggedTool.name === active.requiredTool) {
            const tInfo = toolData.find(t => t.name === draggedTool.name);
            if (tInfo.interactionType === 'drag') {
                playSuccessSound(); currentAnimal.speechBubble = new SpeechBubble(currentAnimal, "고마워요!", 180); currentAnimal.isAilmentVisible = false;
                resultImage.image = imageManager.images[active.resultImageKey]; resultImage.timer = 240; markAilmentAsTreated(active.name);
                currentTreatmentLog.push({ ailment: active.name, tool: draggedTool.name }); draggedTool.resetPosition();
                setTimeout(() => {
                    currentAnimal.activeAilmentIndex++;
                    if (currentAnimal.activeAilmentIndex < currentAnimal.ailments.length) {
                        const n = currentAnimal.ailments[currentAnimal.activeAilmentIndex], ni = ailmentsData.find(a => a.name === n.name);
                        if (ni) { currentAnimal.speechBubble = new SpeechBubble(currentAnimal, ni.dialogues[Math.floor(Math.random() * ni.dialogues.length)], 300); updateSymptomListUI(currentAnimal); currentAnimal.isAilmentVisible = true; }
                    } else { playSound(currentAnimal.data.curedSound, currentAnimal.name, 'cured'); gameState = 'gameOver'; gameOverTimer = 300; currentAnimal.state = 'happy'; addHistoryRecord(currentAnimal); }
                }, 3000);
            } else {
                minigame = { tool: draggedTool, ailment: active, type: tInfo.interactionType, progress: 0, required: tInfo.duration || tInfo.distance || tInfo.clicks, startTime: null };
                let instr = ""; if(minigame.type === 'hold') instr = "꾸욱 눌러주세요!"; else if(minigame.type === 'rub') instr = "문질러주세요!"; else if(minigame.type === 'multi-click') instr = "클릭해주세요!";
                currentAnimal.speechBubble = new SpeechBubble(currentAnimal, instr, 180);
            }
        } else if (dist < active.radius + (draggedTool.width / 4)) { playFailSound(); currentAnimal.speechBubble = new SpeechBubble(currentAnimal, "아야! 그게 아니에요!", 180); showMessage('잘못된 도구예요!', 'red'); }
        draggedTool.resetPosition(); draggedTool = null;
    }
}

canvas.addEventListener('mousedown', (e) => handleMouseDown({ x: e.offsetX, y: e.offsetY }));
canvas.addEventListener('mousemove', (e) => handleMouseMove({ x: e.offsetX, y: e.offsetY }));
canvas.addEventListener('mouseup', (e) => handleMouseUp({ x: e.offsetX, y: e.offsetY }));
canvas.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.touches[0], r = canvas.getBoundingClientRect(); handleMouseDown({ x: t.clientX - r.left, y: t.clientY - r.top }); }, { passive: false });
canvas.addEventListener('touchmove', (e) => { e.preventDefault(); const t = e.touches[0], r = canvas.getBoundingClientRect(); handleMouseMove({ x: t.clientX - r.left, y: t.clientY - r.top }); }, { passive: false });
canvas.addEventListener('touchend', (e) => { e.preventDefault(); handleMouseUp(); });

function startGame() { console.log("모든 에셋 로딩 완료!"); initWaitingRoom(); gameLoop(); }
let imgL = false, audL = false;
imageManager.loadImages(() => { imgL = true; if (audL) startGame(); });
audioManager.loadAudios(() => { audL = true; if (imgL) startGame(); });
