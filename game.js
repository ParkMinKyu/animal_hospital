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
    animals: 'assets/all.png',
    animals2: 'assets/all2.png',
    tools: 'assets/dogu.png',
    background: 'assets/background.png',
    waiting_bg: 'assets/background1.jpeg',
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
            img.onload = () => { if (++this.loadedCount === this.totalCount) callback(); };
            img.onerror = () => { console.error(`이미지 실패: ${this.imageUrls[key]}`); if (++this.loadedCount === this.totalCount) callback(); };
        }
    }
};

// 효과음 재생 컨텍스트 (아이패드 대응 핵심)
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

// 오디오 로딩 관리 (Web Audio API 기반 - 아이패드 완벽 대응)
const audioManager = {
    buffers: {},
    loadedCount: 0,
    totalCount: 0,
    
    async loadAudios(callback) {
        const audioUrls = new Set();
        animalsData.forEach(animal => {
            if (animal.enterSound) audioUrls.add(animal.enterSound);
            if (animal.curedSound) audioUrls.add(animal.curedSound);
        });
        
        this.totalCount = audioUrls.size;
        if (this.totalCount === 0) { callback(); return; }

        for (const url of audioUrls) {
            try {
                const response = await fetch(url);
                const arrayBuffer = await response.arrayBuffer();
                const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
                this.buffers[url] = audioBuffer;
                if (++this.loadedCount === this.totalCount) callback();
            } catch (e) {
                console.error(`오디오 실패: ${url}`, e);
                if (++this.loadedCount === this.totalCount) callback();
            }
        }
    }
};

function playSuccessSound() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1046.5, audioCtx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + 0.5);
}

function playFailSound() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(164.81, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(82.41, audioCtx.currentTime + 0.2);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.2);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + 0.2);
}

function getHashBasedFrequency(name) {
    let hash = 0; for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return 300 + (Math.abs(hash) % 300);
}

function playGenericEnterSound(animalName) {
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(), base = getHashBasedFrequency(animalName);
    osc.type = 'sine'; osc.frequency.setValueAtTime(base, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(base * 1.2, audioCtx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);
    osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); osc.stop(audioCtx.currentTime + 0.5);
}

function playGenericCuredSound(animalName) {
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(), base = getHashBasedFrequency(animalName);
    osc.type = 'triangle'; osc.frequency.setValueAtTime(base, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(base * 1.5, audioCtx.currentTime + 0.1);
    osc.frequency.exponentialRampToValueAtTime(base * 0.8, audioCtx.currentTime + 0.4);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1.0);
    osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); osc.stop(audioCtx.currentTime + 1.0);
}

function playSound(src, animalName, soundType) {
    if (audioManager.buffers[src]) {
        const source = audioCtx.createBufferSource();
        source.buffer = audioManager.buffers[src];
        source.connect(audioCtx.destination);
        source.start(0);
    } else {
        if (soundType === 'enter') playGenericEnterSound(animalName);
        else if (soundType === 'cured') playGenericCuredSound(animalName);
    }
}

// --- 배경음악 (BGM) ---
let bgmOscillator = null, bgmGain = null, noteIndex = 0;
const notes = [
    { freq: 261.63, duration: 0.2 }, { freq: 293.66, duration: 0.2 }, { freq: 329.63, duration: 0.2 }, { freq: 349.23, duration: 0.2 },
    { freq: 392.00, duration: 0.2 }, { freq: 440.00, duration: 0.2 }, { freq: 493.88, duration: 0.2 }, { freq: 523.25, duration: 0.2 }
];

function playNextNote() {
    if (!bgmOscillator) return;
    const note = notes[noteIndex];
    if (note.freq > 0) {
        bgmOscillator.frequency.setValueAtTime(note.freq, audioCtx.currentTime);
        bgmGain.gain.setValueAtTime(0.05, audioCtx.currentTime);
        bgmGain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + note.duration);
    }
    noteIndex = (noteIndex + 1) % notes.length;
    setTimeout(playNextNote, note.duration * 1000);
}

function startBGM() {
    if (bgmOscillator) return;
    bgmOscillator = audioCtx.createOscillator(); bgmGain = audioCtx.createGain();
    bgmOscillator.type = 'sine'; bgmOscillator.connect(bgmGain); bgmGain.connect(audioCtx.destination);
    bgmOscillator.start(); playNextNote();
}

// 게임 상태 및 변수
let gameState = 'loading', message = { text: '', color: 'red', timer: 0 }, resultImage = { image: null, timer: 0 };
let scrollX = 0, gameOverTimer = 0, currentAnimal = null, waitingAnimals = [], tools = [], draggedTool = null, minigame = null;
let treatedTotalCount = 0, currentTreatmentLog = [];
const patientInfoEl = document.getElementById('patient-info'), symptomListEl = document.getElementById('symptom-list');
const historyListEl = document.getElementById('history-list'), treatedCountEl = document.getElementById('treated-count');

class Animal {
    constructor(x, y, width, height, name, data) {
        this.x = x; this.y = y; this.width = width; this.height = height; this.name = name; this.data = data;
        this.ailments = []; this.state = 'hurt'; this.speechBubble = null; this.activeAilmentIndex = 0; this.isAilmentVisible = true;
    }
    draw() {
        const atlasKey = this.data.atlasKey || 'animals', atlas = imageManager.images[atlasKey];
        if (atlas && atlas.complete) {
            const sw = atlas.width / 2, sh = atlas.height / 3;
            const col = this.state === 'happy' ? 1 : 0, row = this.data.spriteIndex;
            const ox = this.data.offsetX || 0, oy = this.data.offsetY || 0;
            
            // cropW, cropH 적용 (없으면 기본 sw, sh 사용)
            const cw = this.data.cropW || sw;
            const ch = this.data.cropH || sh;

            // --- [임시 가이드 로직 시작] ---
            // ctx.save();
            // 1. 원본 한 칸 전체를 흐릿하게 보여줌
            // ctx.globalAlpha = 0.3;
            // ctx.drawImage(atlas, col * sw, row * sh, sw, sh, this.x, this.y, this.width, this.height);
            
            // // 2. 현재 자르고 있는 영역(빨간색) 표시
            // ctx.globalAlpha = 1.0;
            // ctx.strokeStyle = 'red';
            // ctx.lineWidth = 3;
            // ctx.setLineDash([]); // 실선
            // 이 수식은 현재 drawImage가 가져가는 상대적인 영역을 계산합니다.
            // ctx.strokeRect(this.x, this.y, this.width, this.height); 
            // ctx.restore();
            // --- [임시 가이드 로직 끝] ---

            ctx.drawImage(atlas, col * sw + ox, row * sh + oy, cw, ch, this.x, this.y, this.width, this.height);
        }
        if (this.state === 'hurt' && this.isAilmentVisible && this.ailments[this.activeAilmentIndex]) this.ailments[this.activeAilmentIndex].draw(this);
        if (this.speechBubble) this.speechBubble.draw();

        // // 동물 영역 보더 표시 (추가됨)
        // ctx.strokeStyle = 'rgba(222, 43, 23, 0.6)';
        // ctx.lineWidth = 2;
        // ctx.setLineDash([6, 4]);
        // ctx.strokeRect(this.x, this.y, this.width, this.height);
        // ctx.setLineDash([]);
    }
    update() { if (this.speechBubble) { this.speechBubble.update(); if (this.speechBubble.timer <= 0) this.speechBubble = null; } }
}

class SpeechBubble {
    constructor(animal, text, duration = 300) { this.animal = animal; this.text = text; this.timer = duration; this.padding = 15; this.arrowHeight = 10; this.radius = 10; }
    update() { if (this.timer > 0) this.timer--; }
    draw() {
        if (this.timer <= 0) return;
        ctx.font = 'bold 18px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const m = ctx.measureText(this.text), bw = m.width + this.padding * 2, bh = 18 + this.padding * 2;
        const bx = this.animal.x + (this.animal.width / 2) - (bw / 2), by = this.animal.y - bh - this.arrowHeight - 10;
        ctx.fillStyle = 'white'; ctx.strokeStyle = '#333'; ctx.lineWidth = 2;
        const x = bx, y = by, w = bw, h = bh, r = this.radius, ax = this.animal.x + this.animal.width / 2;
        ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(ax + 10, y + h); ctx.lineTo(ax, y + h + this.arrowHeight); ctx.lineTo(ax - 10, y + h);
        ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
        ctx.fill(); ctx.stroke(); ctx.fillStyle = '#333'; ctx.fillText(this.text, bx + bw / 2, by + bh / 2);
    }
}

class Ailment {
    constructor(x, y, radius, color, name, requiredTool, resultImageKey) { this.x = x; this.y = y; this.radius = radius; this.color = color; this.name = name; this.requiredTool = requiredTool; this.resultImageKey = resultImageKey; }
    draw(animal) {
        ctx.fillStyle = this.color; ctx.beginPath(); ctx.arc(animal.x + this.x, animal.y + this.y, this.radius, 0, Math.PI * 2); ctx.fill();
        ctx.font = 'bold 20px Arial'; ctx.textAlign = 'center'; const tx = animal.x + this.x, ty = animal.y + this.y - this.radius - 10;
        ctx.strokeStyle = 'white'; ctx.lineWidth = 3; ctx.strokeText(this.name, tx, ty); ctx.fillStyle = 'black'; ctx.fillText(this.name, tx, ty);
    }
}

class Tool {
    constructor(x, y, width, height, spriteIndex, name) { this.x = x; this.y = y; this.initialX = x; this.initialY = y; this.width = width; this.height = height; this.spriteIndex = spriteIndex; this.name = name; this.dragOffsetX = 0; this.dragOffsetY = 0; }
    draw() {
        const atlas = imageManager.images.tools; if (!atlas || !atlas.complete) return;
        const sw = atlas.width / 3, sh = atlas.height / 2, col = this.spriteIndex % 3, row = Math.floor(this.spriteIndex / 3);
        const padding = 25, r = 10, bx = this.x + padding, by = this.y + padding, bw = 85, bh = 85;
        drawRoundRect(ctx, bx, by, bw, bh, r); ctx.fillStyle = "#F2F8FF"; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = "#4A90E2"; ctx.stroke();
        ctx.save(); drawRoundRect(ctx, bx, by, bw, bh, r); ctx.clip();
        const adj = TOOL_OFFSET[this.spriteIndex] || { x:0, y:0, scale:1 }, iw = bw * adj.scale, ih = bh * adj.scale;
        ctx.drawImage(atlas, col * sw, row * sh, sw, sh, bx + (bw - iw) / 2 + adj.x, by + (bh - ih) / 2 + adj.y, iw, ih); ctx.restore();
    }
    resetPosition() { this.x = this.initialX; this.y = this.initialY; }
}

function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

const animalsData = [
    { name: '강아지', width: 180, height: 180, cropW: 380, cropH: 420, spriteIndex: 0, offsetX: 80, offsetY: 50, atlasKey: 'animals', enterSound: 'assets/강아지_enter.mp3', curedSound: 'assets/강아지_cured.mp3' },
    { name: '토끼', width: 140, height: 180, cropW: 350, cropH: 460, spriteIndex: 1, offsetX: 100, offsetY: -40, atlasKey: 'animals', enterSound: 'assets/토끼_enter.mp3', curedSound: 'assets/토끼_cured.mp3' },
    { name: '고양이', width: 180, height: 180, cropW: 480, cropH: 470, spriteIndex: 2, offsetX: 40, offsetY: -80, atlasKey: 'animals', enterSound: 'assets/고양이_enter.mp3', curedSound: 'assets/고양이_cured.mp3' },
    { name: '카피바라', width: 200, height: 150, cropW: 480, cropH: 350, spriteIndex: 0, offsetX: 50, offsetY: 150, atlasKey: 'animals2', enterSound: 'assets/카피바라_enter.mp3', curedSound: 'assets/카피바라_cured.mp3' },
    { name: '햄스터', width: 180, height: 180, cropW: 370, cropH: 400, spriteIndex: 2, offsetX: 80, offsetY: 0, atlasKey: 'animals2', enterSound: 'assets/햄스터_enter.mp3', curedSound: 'assets/햄스터_cured.mp3' }
];

const ailmentsData = [
    { name: '가시', radius: 8, color: 'rgba(0,0,0,0.8)', requiredTool: '핀셋', resultImageKey: 'tweezers_result', dialogues: ["으앙, 뭐가 박혔어요. 핀셋으로 빼주세요.", "자꾸 따끔거려요. 핀셋으로 빼주세요.", "이것 좀 핀셋으로 빼주세요!"] },
    { name: '열', radius: 15, color: 'rgba(255,0,0,0.5)', requiredTool: '체온계', resultImageKey: 'thermometer_result', dialogues: ["머리가 어지러워요. 체온계로 열을 재주세요.", "몸이 불덩이 같아요. 체온계로 열을 재주세요.", "자꾸 으슬으슬 추워요. 체온계로 열을 재주세요."] },
    { name: '감기', radius: 12, color: 'rgba(100,100,255,0.6)', requiredTool: '주사기', resultImageKey: 'syringe_result', dialogues: ["콧물이 계속 나요. 주사를 놔주세요.", "콜록콜록, 기침이 나와요. 주사를 놔주세요.", "목이 아파서 힘들어요. 주사를 놔주세요."] },
    { name: '상처', radius: 10, color: 'rgba(220,20,60,0.7)', requiredTool: '밴드', resultImageKey: 'bandaid_result', dialogues: ["피가 나요, 아야! 밴드를 붙여 주세요.", "넘어져서 다쳤어요. 밴드를 붙여 주세요.", "상처가 쓰라려요. 밴드를 붙여 주세요."] },
    { name: '찰과상', radius: 10, color: 'rgba(220,20,60,0.7)', requiredTool: '소독약', resultImageKey: 'disinfectant_result', dialogues: ["살이 까졌어요. 소독해 주세요.", "피부가 쓰라리고 아파요. 소독해 주세요.", "소독해주세요."] },
    { name: '골절', radius: 18, color: 'rgba(100,100,100,0.7)', requiredTool: '엑스레이', resultImageKey: 'xray_result', dialogues: ["뼈가 부러진 것 같아요. 엑스레이 찍어주세요.", "움직일 수가 없어요! 엑스레이 찍어주세요.", "너무 아파서 걷기 힘들어요. 엑스레이 찍어주세요."] }
];

const toolData = [
    { name: '핀셋', spriteIndex: 0, interactionType: 'rub', distance: 300 },
    { name: '체온계', spriteIndex: 1, interactionType: 'hold', duration: 500 },
    { name: '주사기', spriteIndex: 2, interactionType: 'hold', duration: 1000 },
    { name: '소독약', spriteIndex: 3, interactionType: 'rub', distance: 800 },
    { name: '엑스레이', spriteIndex: 4, interactionType: 'multi-click', clicks: 3 },
    { name: '밴드', spriteIndex: 5, interactionType: 'multi-click', clicks: 2 }
];

const TOOL_OFFSET = { 0: { x: -15, y: 0, scale: 1.3 }, 1: { x: -10, y: 0, scale: 1.3 }, 2: { x: 15, y: 0, scale: 1.3 }, 3: { x: -15, y: 5, scale: 1.3 }, 4: { x: 0, y: 5, scale: 1.3 }, 5: { x: 10, y: 5, scale: 1.3 } };

function drawMinigameProgress() {
    if (!minigame || !minigame.tool) return;
    const progress = Math.min(1, minigame.progress / minigame.required), bw = 100, bh = 15;
    const bx = minigame.tool.x + (minigame.tool.width - bw) / 2, by = minigame.tool.y - bh - 5;
    ctx.fillStyle = '#ddd'; ctx.fillRect(bx, by, bw, bh); ctx.fillStyle = '#4CAF50'; ctx.fillRect(bx, by, bw * progress, bh); ctx.strokeStyle = '#333'; ctx.strokeRect(bx, by, bw, bh);
}

function setupTools() {
    tools = []; const tw = 130, th = 130, ts = 10, sx = (world.width - (toolData.length * (tw + ts) - ts)) / 2, sy = world.height - 130;
    toolData.forEach((d, i) => tools.push(new Tool(sx + i * (tw + ts), sy, tw, th, d.spriteIndex, d.name)));
}

function refillWaitingRoom() {
    waitingAnimals = []; const count = 3, sx = 100, sp = 200;
    for (let i = 0; i < count; i++) {
        const d = animalsData[Math.floor(Math.random() * animalsData.length)];
        const x = sx + i * sp, y = (world.height - (d.height || 200)) / 2 + 50;
        waitingAnimals.push(new Animal(x, y, d.width || 200, d.height || 200, d.name, d));
    }
}

function setupNewPatient(a) {
    currentTreatmentLog = []; if (!a) { patientInfoEl.innerHTML = '<p>대기 중...</p>'; symptomListEl.innerHTML = ''; return; }
    patientInfoEl.innerHTML = `<p>${a.name} 환자</p>`; updateSymptomListUI(a);
}

function updateSymptomListUI(a) {
    if (!symptomListEl || !a) return;
    symptomListEl.innerHTML = '';
    for (let i = 0; i <= a.activeAilmentIndex && i < a.ailments.length; i++) {
        const li = document.createElement('li'); li.textContent = a.ailments[i].name;
        if (i < a.activeAilmentIndex) { li.classList.add('treated'); li.innerHTML += ' ✅'; }
        symptomListEl.appendChild(li);
    }
}

function markAilmentAsTreated(name) {
    const items = symptomListEl.getElementsByTagName('li');
    for (let item of items) if (item.textContent.trim().startsWith(name) && !item.classList.contains('treated')) { item.classList.add('treated'); item.innerHTML += ' ✅'; break; }
}

function addHistoryRecord(a) {
    const li = document.createElement('li'), time = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    const det = currentTreatmentLog.map(log => `${log.ailment}(${log.tool})`).join(', ');
    li.innerHTML = `<strong>${time} - ${a.name}</strong><br><span style="font-size:0.85em; color:#555;">${det} 완치</span>`;
    historyListEl.prepend(li); treatedTotalCount++; treatedCountEl.textContent = treatedTotalCount;
}

function generateAilments(a) {
    a.ailments = []; const count = Math.floor(Math.random() * 3) + 1; let used = [];
    for (let i = 0; i < count; i++) {
        let idx; do { idx = Math.floor(Math.random() * ailmentsData.length); } while (used.includes(idx));
        used.push(idx); const d = ailmentsData[idx];
        a.ailments.push(new Ailment((Math.random() * 0.4 + 0.3) * a.width, (Math.random() * 0.4 + 0.3) * a.height, d.radius, d.color, d.name, d.requiredTool, d.resultImageKey));
    }
    if (a.ailments.length > 0) {
        const info = ailmentsData.find(ad => ad.name === a.ailments[0].name);
        const msg = Math.floor(Math.random() * info.dialogues.length);
        a.speechBubble = new SpeechBubble(a, info.dialogues[msg], 300);
        speak(info.dialogues[msg]);
    }
    setupNewPatient(a);
}

function completeMinigame() {
    playSuccessSound(); currentAnimal.speechBubble = new SpeechBubble(currentAnimal, "고마워요!", 180);
    speak("고마워요");
    currentAnimal.isAilmentVisible = false; //resultImage.image = imageManager.images[minigame.ailment.resultImageKey]; resultImage.timer = 240;
    markAilmentAsTreated(minigame.ailment.name); currentTreatmentLog.push({ ailment: minigame.ailment.name, tool: minigame.tool.name });
    minigame.tool.resetPosition(); minigame = null;
    setTimeout(() => {
        currentAnimal.activeAilmentIndex++;
        if (currentAnimal.activeAilmentIndex < currentAnimal.ailments.length) {
            const next = currentAnimal.ailments[currentAnimal.activeAilmentIndex], info = ailmentsData.find(ad => ad.name === next.name);
            const msg = Math.floor(Math.random() * info.dialogues.length);
            currentAnimal.speechBubble = new SpeechBubble(currentAnimal, info.dialogues[msg], 300);
            updateSymptomListUI(currentAnimal); currentAnimal.isAilmentVisible = true;
            speak(info.dialogues[msg]);
        } else { playSound(currentAnimal.data.curedSound, currentAnimal.name, 'cured'); gameState = 'gameOver'; gameOverTimer = 300; currentAnimal.state = 'happy'; addHistoryRecord(currentAnimal); }
    }, 3000);
}

function handleMouseDown(pos) {    
    if (audioCtx.state === 'suspended') audioCtx.resume();
    if (gameState === 'waiting') { startTransition(); return; }
    if (gameState !== 'playing') return;
    if (minigame) {
        const t = minigame.tool; if (pos.x >= t.x && pos.x <= t.x + t.width && pos.y >= t.y && pos.y <= t.y + t.height) {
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
        minigame.startTime = null; // 떼면 정지 (실시간 처리는 gameLoop에서)
    }
    if (draggedTool) {
        const screenX = currentAnimal.x - scrollX, active = currentAnimal.ailments[currentAnimal.activeAilmentIndex];
        const dist = Math.sqrt(Math.pow((draggedTool.x + draggedTool.width / 2) - (screenX + active.x), 2) + Math.pow((draggedTool.y + draggedTool.height / 2) - (currentAnimal.y + active.y), 2));
        let reset = true;
        if (dist < active.radius + 32 && draggedTool.name === active.requiredTool) {
            const tInfo = toolData.find(t => t.name === draggedTool.name);
            if (tInfo.interactionType === 'drag') {
                playSuccessSound(); currentAnimal.speechBubble = new SpeechBubble(currentAnimal, "고마워요!", 180); currentAnimal.isAilmentVisible = false;
                speak("고마워요");
                resultImage.image = imageManager.images[active.resultImageKey]; resultImage.timer = 240; markAilmentAsTreated(active.name);
                currentTreatmentLog.push({ ailment: active.name, tool: draggedTool.name });
                setTimeout(() => {
                    currentAnimal.activeAilmentIndex++;
                    if (currentAnimal.activeAilmentIndex < currentAnimal.ailments.length) {
                        const n = currentAnimal.ailments[currentAnimal.activeAilmentIndex], ni = ailmentsData.find(ad => ad.name === n.name);
                        currentAnimal.speechBubble = new SpeechBubble(currentAnimal, ni.dialogues[Math.floor(Math.random() * ni.dialogues.length)], 300); updateSymptomListUI(currentAnimal); currentAnimal.isAilmentVisible = true;
                    } else { playSound(currentAnimal.data.curedSound, currentAnimal.name, 'cured'); gameState = 'gameOver'; gameOverTimer = 300; currentAnimal.state = 'happy'; addHistoryRecord(currentAnimal); }
                }, 3000);
            } else {
                reset = false; draggedTool.x = screenX + active.x - draggedTool.width / 2; draggedTool.y = currentAnimal.y + active.y - draggedTool.height / 2;
                minigame = { tool: draggedTool, ailment: active, type: tInfo.interactionType, progress: 0, required: tInfo.duration || tInfo.distance || tInfo.clicks, startTime: null };
                const msg = minigame.type === 'hold' ? "꾸욱 눌러주세요!" : minigame.type === 'rub' ? "문질러주세요!" : "클릭해주세요!";
                currentAnimal.speechBubble = new SpeechBubble(currentAnimal, msg, 180);
                speak(msg);
            }
        } else if (dist < active.radius + 32) { playFailSound(); currentAnimal.speechBubble = new SpeechBubble(currentAnimal, "아야! 그게 아니에요!", 180); speak("아야 그게 아니에요"); }
        if (reset) draggedTool.resetPosition(); draggedTool = null;
    }
}

function gameLoop() {
    if (gameState === 'transition') {
        scrollX += 5; // 속도를 5로 조정 (부드럽고 적당한 속도)
        if (scrollX >= world.width) { 
            scrollX = world.width; 
            currentAnimal.y = (world.height - (currentAnimal.height || 200)) / 2 + 50; 
            generateAilments(currentAnimal); 
            setupTools(); 
            gameState = 'playing'; 
        }
        currentAnimal.x = currentAnimal.startX + (world.width + 160 - currentAnimal.startX) * (scrollX / world.width);
    }
    if (gameState === 'entering') {
        if (currentAnimal.x < world.width + 150) currentAnimal.x += 2;
        else { currentAnimal.x = world.width + 150; playSound(currentAnimal.data.enterSound, currentAnimal.name, 'enter'); generateAilments(currentAnimal); setupTools(); gameState = 'playing'; }
    }
    if (gameState === 'gameOver' && --gameOverTimer <= 0) nextTurn();
    if (currentAnimal) currentAnimal.update();
    if (minigame && minigame.type === 'hold' && minigame.startTime) {
        minigame.progress = Date.now() - minigame.startTime;
        if (minigame.progress >= minigame.required) { minigame.progress = minigame.required; completeMinigame(); }
    }
    ctx.clearRect(0, 0, world.width, world.height); ctx.save(); ctx.translate(-scrollX, 0);
    
    // 대기실 배경 (0 ~ world.width)
    const wbg = imageManager.images.waiting_bg;
    if (wbg && wbg.complete) {
        ctx.drawImage(wbg, 0, 0, world.width, world.height);
    } else {
        ctx.fillStyle = '#f0f8ff'; ctx.fillRect(0, 0, world.width, world.height);
    }

    // 진료실 배경 (world.width ~ world.width * 2)
    const bg = imageManager.images.background; 
    if (bg && bg.complete) {
        ctx.drawImage(bg, world.width, 0, world.width, world.height);
    } else {
        ctx.fillStyle = '#fff'; ctx.fillRect(world.width, 0, world.width, world.height);
    }

    waitingAnimals.forEach(a => a.draw());
    const doc = imageManager.images.doctor; if (doc && doc.complete) ctx.drawImage(doc, world.width + 350, (world.height - 250) / 2 - 50, 225, 300);
    if (currentAnimal) currentAnimal.draw(); ctx.restore();

    // 대기실 텍스트 (translate 바깥에 배치하여 고정 표시)
    if (gameState === 'waiting') { 
        ctx.fillStyle = 'black'; ctx.font = '30px Arial'; ctx.textAlign = 'center'; 
        ctx.fillText('아픈 친구들이 있어요. 기록부의 시작하기를 눌러 시작 해주세요!', world.width / 2, 100); 
    }

    if (gameState === 'loading') { ctx.fillStyle = 'black'; ctx.font = '30px Arial'; ctx.textAlign = 'center'; ctx.fillText('이미지 로딩중...', world.width / 2, world.height / 2); }
    if (gameState === 'playing' || gameState === 'gameOver') { tools.forEach(t => t.draw()); drawMinigameProgress(); }
    if (resultImage.timer > 0) { const ri = resultImage.image; if (ri && ri.complete) ctx.drawImage(ri, world.width - 210, 10, 200, 200); resultImage.timer--; }
    if (gameState === 'gameOver') drawToast('치료 성공!', '#0D47A1', '#1E88E5');
    if (message.timer > 0) { drawToast(message.text, message.color, '#1E88E5'); message.timer--; }
    requestAnimationFrame(gameLoop);
}

function drawToast(txt, col, strk) {
    const x = world.width / 2, y = world.height - 60; ctx.font = 'bold 40px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const m = ctx.measureText(txt), bw = m.width + 60, bh = 68;
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.roundRect(x - bw / 2, y - bh / 2, bw, bh, 16); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = strk; ctx.strokeText(txt, x, y); ctx.fillStyle = col; ctx.fillText(txt, x, y);
}

function initWaitingRoom() { refillWaitingRoom(); scrollX = 0; currentAnimal = null; gameState = 'waiting'; setupNewPatient(null); }
function startTransition() { if (waitingAnimals.length > 0) { currentAnimal = waitingAnimals.pop(); currentAnimal.startX = currentAnimal.x; gameState = 'transition'; } }
function nextTurn() { 
    if (waitingAnimals.length === 0) refillWaitingRoom(); 
    currentAnimal = waitingAnimals.pop(); 
    currentAnimal.x = world.width - 300; 
    currentAnimal.y = (world.height - currentAnimal.height) / 2 + 50; 
    gameState = 'entering'; 
}

canvas.addEventListener('mousedown', (e) => { unlockTTS(); handleMouseDown({ x: e.offsetX, y: e.offsetY }) });
canvas.addEventListener('mousemove', (e) => handleMouseMove({ x: e.offsetX, y: e.offsetY }));
canvas.addEventListener('mouseup', (e) => handleMouseUp({ x: e.offsetX, y: e.offsetY }));
canvas.addEventListener('touchstart', (e) => { unlockTTS(); e.preventDefault(); const t = e.touches[0], r = canvas.getBoundingClientRect(); handleMouseDown({ x: t.clientX - r.left, y: t.clientY - r.top }); }, { passive: false });
canvas.addEventListener('touchmove', (e) => { e.preventDefault(); const t = e.touches[0], r = canvas.getBoundingClientRect(); handleMouseMove({ x: t.clientX - r.left, y: t.clientY - r.top }); }, { passive: false });
canvas.addEventListener('touchend', (e) => { e.preventDefault(); handleMouseUp(); });

imageManager.loadImages(() => { audioManager.loadAudios(() => { initWaitingRoom(); gameLoop(); }); });

let audioUnlocked = false;

function unlockTTS() {
  if (audioUnlocked) return;

  const u = new SpeechSynthesisUtterance(" ");
  speechSynthesis.speak(u);
  audioUnlocked = true;

  console.log("🔊 TTS unlocked");
}

let voicesReady = false;

function loadVoices() {
  const voices = speechSynthesis.getVoices();
  if (voices.length > 0) {
    voicesReady = true;
  }
}

// iOS 대응
speechSynthesis.onvoiceschanged = loadVoices;

function speak(text) {
  if (!voicesReady) {
    loadVoices();
  }

  const utter = new SpeechSynthesisUtterance(text);

  // 영어가 제일 안정적
  utter.lang = "ko-KR";
  utter.rate = 0.95;   // 아이용
  utter.pitch = 1.4;   // 동물 느낌
  utter.volume = 1.0;

  speechSynthesis.cancel(); // 중복 방지
  speechSynthesis.speak(utter);
}

document.getElementById("startBtn").addEventListener("click", () => {
  // 🔓 오디오 세션 언락
  const dummy = new SpeechSynthesisUtterance(" ");
  speechSynthesis.speak(dummy);
  document.getElementById("startBtn").style.display = "none";
  startTransition()
  // 실제 대사
  speak("진료를 시작합니다.");
});