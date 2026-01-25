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

// 게임 상태
let gameState = 'loading'; // loading, waiting, transition, playing, gameOver, entering
let message = { text: '', color: 'red', timer: 0 };
let resultImage = { image: null, timer: 0 };
let scrollX = 0; // 카메라 위치
let gameOverTimer = 0; // 게임 오버 대기 타이머

// --- 클래스 정의 ---

// 동물 클래스
class Animal {
    constructor(x, y, width, height, name, data) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.name = name;
        this.data = data; // 원본 데이터 참조
        this.ailments = [];
        this.state = 'hurt'; // 'hurt' (아픔, 기본) or 'happy' (치료완료)
        
        // 스프라이트 시트 설정 (초기값)
        this.spriteWidth = 300; 
        this.spriteHeight = 300;
    }

    draw() {
        const atlas = imageManager.images.animals;
        if (atlas && atlas.complete) {
            // 스프라이트 시트 크기에 맞춰 1칸 크기 동적 계산 (2x3 구조: 가로 2상태, 세로 3동물)
            this.spriteWidth = atlas.width / 2;
            this.spriteHeight = atlas.height / 3;

            // 스프라이트 좌표 계산
            // 열(Column): 상태 (hurt=0, happy=1)
            // 행(Row): 동물 종류 (spriteIndex)
            const col = this.state === 'happy' ? 1 : 0;
            const row = this.data.spriteIndex;
            
            // 미세 조정 (각 동물별 offset 적용)
            const offsetX = this.data.offsetX || 0;
            const offsetY = this.data.offsetY || 0;
            
            const sx = col * this.spriteWidth + offsetX;
            const sy = row * this.spriteHeight + offsetY;

            ctx.drawImage(
                atlas, 
                sx, sy, this.spriteWidth, this.spriteHeight, // 소스(잘라낼) 영역
                this.x, this.y, this.width, this.height      // 그릴 영역
            );
        } else {
            ctx.fillStyle = 'gray';
            ctx.fillRect(this.x, this.y, this.width, this.height);
        }
        
        // 아픈 상태일 때만 증상 표시 (행복할 땐 깨끗하게)
        if (this.state === 'hurt') {
            this.ailments.forEach(ailment => ailment.draw(this));
        }

        // 디버깅용: 동물 영역 표시 (빨간 테두리)
        // ctx.strokeStyle = 'red';
        // ctx.lineWidth = 2;
        // ctx.strokeRect(this.x, this.y, this.width, this.height);
    }
}

// 아픈 부위 클래스
class Ailment {
    constructor(x, y, radius, color, name, requiredTool, resultImageKey) {
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.color = color;
        this.name = name;
        this.requiredTool = requiredTool;
        this.resultImageKey = resultImageKey;
    }

    draw(animal) {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(animal.x + this.x, animal.y + this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.font = 'bold 20px Arial'; // bold 추가
        ctx.textAlign = 'center';
        
        // 텍스트 위치
        const textX = animal.x + this.x;
        const textY = animal.y + this.y - this.radius - 10;
        
        // 텍스트 테두리 (가독성 확보)
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 3;
        ctx.strokeText(this.name, textX, textY);
        
        // 텍스트 채우기
        ctx.fillStyle = 'black';
        ctx.fillText(this.name, textX, textY);
    }
}

// 도구 클래스
class Tool {
    constructor(x, y, width, height, spriteIndex, name, offsetX = 0, offsetY = 0) {
        this.x = x;
        this.y = y;
        this.initialX = x;
        this.initialY = y;
        this.width = width;
        this.height = height;
        this.spriteIndex = spriteIndex; // 도구 인덱스 (0~5)
        this.name = name;
        this.isDragging = false;
        this.dragOffsetX = 0;
        this.dragOffsetY = 0;
        this.offsetX = offsetX;
        this.offsetY = offsetY; 
    }

    draw() {
        const atlas = imageManager.images.tools;
        if (!atlas || !atlas.complete) return;

        const COLS = 3;
        const ROWS = 2;

        const spriteWidth = atlas.width / COLS;
        const spriteHeight = atlas.height / ROWS;

        const col = this.spriteIndex % COLS;
        const row = Math.floor(this.spriteIndex / COLS);

        const sx = col * spriteWidth;
        const sy = row * spriteHeight;

        const padding = 25;     // ⭐ 여백 (줄일수록 타이트)
        const radius = 10;     // 둥근 정도

        const boxX = this.x + padding;
        const boxY = this.y + padding;
        const boxW = 85;
        const boxH = 85;

        // ✅ 1. 라운드 배경 + 보더
        drawRoundRect(ctx, boxX, boxY, boxW, boxH, radius);

        ctx.fillStyle = "#F2F8FF";     // 배경색
        ctx.fill();

        ctx.lineWidth = 3;
        ctx.strokeStyle = "#4A90E2";  // 보더색
        ctx.stroke();

        // ✅ 2. 내부를 클리핑 (이미지가 둥근 영역 밖으로 못 나가게)
        ctx.save();
        drawRoundRect(ctx, boxX, boxY, boxW, boxH, radius);
        ctx.clip();

        const adjust = TOOL_OFFSET[this.spriteIndex] || { x:0, y:0, scale:1 };

        const imgW = boxW * adjust.scale;
        const imgH = boxH * adjust.scale;

        // 가운데 정렬 + 개별 오프셋
        const imgX = boxX + (boxW - imgW) / 2 + adjust.x;
        const imgY = boxY + (boxH - imgH) / 2 + adjust.y;

        ctx.drawImage(
            atlas,
            sx, sy, spriteWidth, spriteHeight,
            imgX, imgY, imgW, imgH
        );

        ctx.restore();
    }

    resetPosition() {
        this.x = this.initialX;
        this.y = this.initialY;
    }
}

function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}


// --- 데이터 정의 ---

const animalsData = [
    { name: '강아지', width: 200, height: 200, spriteIndex: 0, offsetX: 0, offsetY: -30 },
    { name: '토끼', width: 200, height: 200, spriteIndex: 1, offsetX: 0, offsetY: -55 },
    { name: '고양이', width: 200, height: 200, spriteIndex: 2, offsetX: 0, offsetY: -100 },
];

const ailmentsData = [
    { name: '가시', radius: 8, color: 'rgba(0, 0, 0, 0.8)', requiredTool: '핀셋', resultImageKey: 'tweezers_result' },
    { name: '열', radius: 15, color: 'rgba(255, 0, 0, 0.5)', requiredTool: '체온계', resultImageKey: 'thermometer_result' },
    { name: '감기', radius: 12, color: 'rgba(100, 100, 255, 0.6)', requiredTool: '주사기', resultImageKey: 'syringe_result' },
    { name: '상처', radius: 10, color: 'rgba(220, 20, 60, 0.7)', requiredTool: '밴드', resultImageKey: 'bandaid_result' },
    { name: '찰과상', radius: 10, color: 'rgba(220, 20, 60, 0.7)', requiredTool: '소독약', resultImageKey: 'disinfectant_result' },
    { name: '골절', radius: 18, color: 'rgba(100, 100, 100, 0.7)', requiredTool: '엑스레이', resultImageKey: 'xray_result' },
];

const toolData = [
    { name: '핀셋', spriteIndex: 0 },
    { name: '체온계', spriteIndex: 1 },
    { name: '주사기', spriteIndex: 2 },
    { name: '소독약', spriteIndex: 3 },
    { name: '엑스레이', spriteIndex: 4 },
    { name: '밴드', spriteIndex: 5 },
];

const TOOL_OFFSET = {
    0: { x: -15,  y: 0,  scale: 1.3 },  // 핀셋
    1: { x: -10,  y: 0, scale: 1.3 }, // 체온계
    2: { x: 15, y: 0,  scale: 1.3 },  // 주사기
    3: { x: -15,  y: 5,  scale: 1.3 }, // 소독약
    4: { x: 0,  y: 5, scale: 1.3 },  // 엑스레이
    5: { x: 10, y: 5,  scale: 1.3 },  // 밴드
};


// 게임 변수
let currentAnimal = null; // 진료 중인 동물 (Animal 객체)
let waitingAnimals = []; // 대기 중인 동물들 (Animal 객체 배열)
const tools = [];
let draggedTool = null;

function setupTools() {
    tools.length = 0;
    const toolWidth = 130;
    const toolHeight = 130;
    const toolSpacing = 10;
    const startX = (world.width - (toolData.length * (toolWidth + toolSpacing) - toolSpacing)) / 2;
    const startY = world.height - 130;

    toolData.forEach((data, index) => {
        const x = startX + index * (toolWidth + toolSpacing);
        // Tool 생성자 인자 변경: image 객체 대신 spriteIndex 전달        
        tools.push(new Tool(x, startY, toolWidth, toolHeight, data.spriteIndex, data.name));                 
    });
}

// 대기실 동물 생성 (리필)
function refillWaitingRoom() {
    waitingAnimals = [];
    const count = 3;
    const startX = 100;
    const spacing = 200;
    
    for (let i = 0; i < count; i++) {
        const data = animalsData[Math.floor(Math.random() * animalsData.length)];
        const x = startX + i * spacing;
        const y = (world.height - data.height) / 2 + 50; // 50px 아래로 이동
        waitingAnimals.push(new Animal(x, y, data.width, data.height, data.name, data));
    }
}

// UI 요소 참조
const patientInfoEl = document.getElementById('patient-info');
const symptomListEl = document.getElementById('symptom-list');
const historyListEl = document.getElementById('history-list');
const treatedCountEl = document.getElementById('treated-count');
let treatedTotalCount = 0;
let currentTreatmentLog = []; // 현재 환자의 치료 로그

// 진료 기록부 UI 업데이트 함수들
function updateCurrentPatientUI(animal) {
    if (!patientInfoEl || !symptomListEl) return; // 안전장치

    symptomListEl.innerHTML = ''; // 초기화
    currentTreatmentLog = []; // 로그 초기화
    
    if (!animal) {
        patientInfoEl.innerHTML = '<p>대기 중...</p>';
        return;
    }

    patientInfoEl.innerHTML = `<p>${animal.name} 환자</p>`;
    
    // 증상 목록 생성
    animal.ailments.forEach((ailment, index) => {
        const li = document.createElement('li');
        li.id = `ailment-${index}`;
        li.textContent = ailment.name;
        symptomListEl.appendChild(li);
    });
}

function markAilmentAsTreated(ailmentName) {
    if (!symptomListEl) return;
    const items = symptomListEl.getElementsByTagName('li');
    for (let item of items) {
        if (item.textContent === ailmentName && !item.classList.contains('treated')) {
            item.classList.add('treated');
            item.innerHTML += ' ✅';
            break;
        }
    }
}

function addHistoryRecord(animal) {
    if (!historyListEl) return;
    const li = document.createElement('li');
    const time = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    
    // 상세 내역 텍스트 생성
    const details = currentTreatmentLog.map(log => `${log.ailment}(${log.tool})`).join(', ');
    
    li.innerHTML = `<strong>${time} - ${animal.name}</strong><br><span style="font-size:0.85em; color:#555;">${details} 완치</span>`;
    historyListEl.prepend(li); // 최신순
    
    treatedTotalCount++;
    if (treatedCountEl) treatedCountEl.textContent = treatedTotalCount;
}

// 초기화
function initWaitingRoom() {
    refillWaitingRoom();
    scrollX = 0;
    currentAnimal = null;
    gameState = 'waiting';
    updateCurrentPatientUI(null);
}

// 다음 턴 준비 (자동 진행)
function nextTurn() {
    // scrollX는 진료실 위치(world.width) 유지
    if (waitingAnimals.length === 0) {
        refillWaitingRoom();
    }
    
    currentAnimal = waitingAnimals.pop();
    
    // 동물 위치를 화면 왼쪽 밖으로 설정 (진료실은 world.width 부터 시작)
    // world.width(800) 보다 왼쪽에서 시작해야 함.
    currentAnimal.x = world.width - 300; 
    currentAnimal.y = (world.height - currentAnimal.height) / 2 - 50 + 100; // 기존 -50에 +50 -> 중앙 정렬
    
    gameState = 'entering';
    // 입장 시 UI는 아직 대기중 표시가 자연스러울 수 있으나, 편의상 여기서 업데이트하지 않음
}

// 진료실 이동 애니메이션 시작
function startTransition() {
    if (waitingAnimals.length === 0) return;
    
    // 가장 오른쪽(배열의 마지막) 동물 선택
    currentAnimal = waitingAnimals.pop();
    currentAnimal.startX = currentAnimal.x; // 이동 시작 위치 저장
    gameState = 'transition';
}

function generateAilments(animal) {
    animal.ailments = [];
    const ailmentCount = Math.floor(Math.random() * 3) + 1;
    let usedIndexes = [];
    for (let i = 0; i < ailmentCount; i++) {
        let ailmentIndex;
        do {
            ailmentIndex = Math.floor(Math.random() * ailmentsData.length);
        } while (usedIndexes.includes(ailmentIndex));
        usedIndexes.push(ailmentIndex);
        const ailmentData = ailmentsData[ailmentIndex];
        
        // 동물 내부 좌표계 기준 (이미지 밖으로 나가는 것 방지 위해 중앙 위주 배치)
        // 너비/높이의 30% ~ 70% 범위 내 생성
        const ailmentX = (Math.random() * 0.4 + 0.3) * animal.width;
        const ailmentY = (Math.random() * 0.4 + 0.3) * animal.height;
        
        animal.ailments.push(new Ailment(ailmentX, ailmentY, ailmentData.radius, ailmentData.color, ailmentData.name, ailmentData.requiredTool, ailmentData.resultImageKey));
    }
    updateCurrentPatientUI(animal); // UI 업데이트
}

function showMessage(text, color, duration = 120) {
    message.text = text;
    message.color = color;
    message.timer = duration;
}

// 메인 루프
function gameLoop() {
    // 1. 업데이트 (애니메이션 등)
    if (gameState === 'transition') {
        const speed = 10; // 스크롤 속도
        if (scrollX < world.width) {
            scrollX += speed;
            if (scrollX > world.width) scrollX = world.width; // 초과 방지

            // 진행률에 따른 동물 이동 (Lerp)
            const progress = scrollX / world.width;
            const targetX = world.width + 160;
            currentAnimal.x = currentAnimal.startX + (targetX - currentAnimal.startX) * progress;
        } else {
            // 도착 완료
            scrollX = world.width;
            currentAnimal.x = world.width + 160;
            currentAnimal.y = (world.height - currentAnimal.height) / 2 - 50 + 100; // 중앙 정렬
            
            generateAilments(currentAnimal);
            setupTools();
            gameState = 'playing';
        }
    }
    
    if (gameState === 'entering') {
        const speed = 2;
        const targetX = world.width + 150; // 진료대 위치
        
        if (currentAnimal.x < targetX) {
            currentAnimal.x += speed;
        } else {
            currentAnimal.x = targetX;
            generateAilments(currentAnimal);
            setupTools();
            gameState = 'playing';
        }
    }
    
    if (gameState === 'gameOver') {
        gameOverTimer--;
        if (gameOverTimer <= 0) {
            nextTurn();
        }
    }

    // 2. 그리기
    ctx.clearRect(0, 0, world.width, world.height);

    ctx.save();
    ctx.translate(-scrollX, 0); // 카메라 이동 효과

    // --- 대기실 (0 ~ world.width) ---
    ctx.fillStyle = '#f0f8ff'; // 대기실 배경색 (하늘색 톤)
    ctx.fillRect(0, 0, world.width, world.height);
    
    // 대기실 바닥 라인
    ctx.strokeStyle = '#ccc';
    ctx.beginPath();
    ctx.moveTo(0, world.height - 100);
    ctx.lineTo(world.width, world.height - 100);
    ctx.stroke();

    // 대기 중인 동물들 그리기
    waitingAnimals.forEach(animal => animal.draw());
    
    // 대기실 텍스트
    if (gameState === 'waiting') {
        ctx.fillStyle = 'black';
        ctx.font = '30px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('아픈  친구들이 있어요 클릭해서 진료를 시작 해주세요!', world.width / 2, 100);
    }

    // --- 진료실 (world.width ~ world.width * 2) ---
    const bg = imageManager.images.background;
    if (bg && bg.complete) {
        ctx.drawImage(bg, world.width, 0, world.width, world.height);
    } else {
        ctx.fillStyle = '#fff';
        ctx.fillRect(world.width, 0, world.width, world.height);
    }

    // 의사 선생님 (진료실)
    const doctorImg = imageManager.images.doctor;
    if (doctorImg && doctorImg.complete) {
        const doctorWidth = 250;
        const doctorHeight = 250;
        const doctorX = world.width + (world.width - (doctorWidth/2)) / 2; // 진료실 중앙
        const doctorY = (world.height - doctorHeight) / 2 - 50;
        ctx.drawImage(doctorImg, doctorX, doctorY, doctorWidth, doctorHeight);
    }

    // 이동 중이거나 진료 중인 동물 그리기
    if (currentAnimal) {
        currentAnimal.draw();
    }

    ctx.restore(); // 좌표계 복구

    // --- UI (고정 위치) ---
    // 로딩 화면
    if (gameState === 'loading') {
        ctx.fillStyle = 'black';
        ctx.font = '30px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('이미지 로딩중...', world.width / 2, world.height / 2);
    }

    // 플레이 중 UI
    if (gameState === 'playing' || gameState === 'gameOver') {
        tools.forEach(tool => tool.draw());

        // 결과 이미지
        if (resultImage.timer > 0) {
            const resultImg = resultImage.image;
            if (resultImg && resultImg.complete) {
                const imgWidth = 200;
                const imgHeight = 200;
                ctx.drawImage(resultImg, world.width - imgWidth - 10, 10, imgWidth, imgHeight);
            }
            resultImage.timer--;
        }

        // 게임 오버 메시지
        if (gameState === 'gameOver') {
            const text = '치료 성공!';
            const x = world.width / 2;
            const y = world.height - 60;

            ctx.font = 'bold 40px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            // ✅ 그림자
            ctx.shadowColor = 'rgba(0,0,0,0.4)';
            ctx.shadowBlur = 8;
            ctx.shadowOffsetX = 3;
            ctx.shadowOffsetY = 3;

            // ✅ 텍스트 크기 측정 (배경 박스용)
            const metrics = ctx.measureText(text);
            const paddingX = 30;
            const paddingY = 18;
            const boxW = metrics.width + paddingX * 2;
            const boxH = 50 + paddingY;

            const boxX = x - boxW / 2;
            const boxY = y - boxH / 2;

            // ✅ 반투명 배경 박스
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.beginPath();
            ctx.roundRect(boxX, boxY, boxW, boxH, 16);
            ctx.fill();

            // 그림자 리셋 (배경에만 적용)
            ctx.shadowColor = 'transparent';

            // ✅ 텍스트 외곽선
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#1E88E5';
            ctx.strokeText(text, x, y);

            // ✅ 텍스트 본문
            ctx.fillStyle = '#0D47A1';
            ctx.fillText(text, x, y);
        }

    }

    // 메시지 토스트
    if (message.timer > 0) {
        const text = message.text;
        const x = world.width / 2;
        const y = world.height - 60;

        ctx.font = 'bold 40px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // ✅ 그림자
        ctx.shadowColor = 'rgba(0,0,0,0.4)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetX = 3;
        ctx.shadowOffsetY = 3;

        // ✅ 텍스트 크기 측정 (배경 박스용)
        const metrics = ctx.measureText(text);
        const paddingX = 30;
        const paddingY = 18;
        const boxW = metrics.width + paddingX * 2;
        const boxH = 50 + paddingY;

        const boxX = x - boxW / 2;
        const boxY = y - boxH / 2;

        // ✅ 반투명 배경 박스
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 16);
        ctx.fill();

        // 그림자 리셋 (배경에만 적용)
        ctx.shadowColor = 'transparent';

        // ✅ 텍스트 외곽선
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#1E88E5';
        ctx.strokeText(text, x, y);

        // ✅ 텍스트 본문
        ctx.fillStyle = message.color;
        ctx.fillText(text, x, y);
        message.timer--;
    }

    requestAnimationFrame(gameLoop);
}

// 입력 처리
function handleInteractionStart(pos) {
    if (gameState === 'waiting') {
        startTransition();
        return;
    }

    // gameOver 상태에서는 입력 무시 (자동 진행)

    if (gameState === 'playing') {
        for (let i = tools.length - 1; i >= 0; i--) {
            const tool = tools[i];
            // 도구 클릭 판정
            if (pos.x >= tool.x && pos.x <= tool.x + tool.width && pos.y >= tool.y && pos.y <= tool.y + tool.height) {
                draggedTool = tool;
                tool.isDragging = true;
                tool.dragOffsetX = pos.x - tool.x;
                tool.dragOffsetY = pos.y - tool.y;
                break;
            }
        }
    }
}

function handleInteractionMove(pos) {
    if (draggedTool) {
        draggedTool.x = pos.x - draggedTool.dragOffsetX;
        draggedTool.y = pos.y - draggedTool.dragOffsetY;
    }
}

function handleInteractionEnd() {
    if (draggedTool && currentAnimal && currentAnimal.ailments.length > 0) {
        // 화면상 동물 좌표
        const screenAnimalX = currentAnimal.x - scrollX;
        const screenAnimalY = currentAnimal.y;
        
        const toolCenterX = draggedTool.x + draggedTool.width / 2;
        const toolCenterY = draggedTool.y + draggedTool.height / 2;

        // 1. 도구 범위 내에 있는 모든 상처(ailment)를 찾는다.
        const candidates = [];
        currentAnimal.ailments.forEach((ailment, index) => {
            const ailmentCenterX = screenAnimalX + ailment.x;
            const ailmentCenterY = screenAnimalY + ailment.y;
            const distance = Math.sqrt(Math.pow(toolCenterX - ailmentCenterX, 2) + Math.pow(toolCenterY - ailmentCenterY, 2));
            
            if (distance < ailment.radius + (draggedTool.width / 4)) {
                candidates.push({ ailment, index });
            }
        });

        // 2. 후보군 중에서 현재 도구로 치료 가능한 상처가 있는지 확인한다.
        const match = candidates.find(c => c.ailment.requiredTool === draggedTool.name);

        if (match) {
            // 치료 성공
            resultImage.image = imageManager.images[match.ailment.resultImageKey];
            resultImage.timer = 240; // 4초
            
            // UI 업데이트: 치료 완료 표시
            markAilmentAsTreated(match.ailment.name);
            currentTreatmentLog.push({ ailment: match.ailment.name, tool: draggedTool.name });
            
            // 배열에서 제거 (splice는 인덱스가 밀릴 수 있으므로 주의해야 하지만, 여기선 하나만 제거하고 리턴하므로 괜찮음)
            // 단, candidates에는 원본 인덱스를 저장해뒀으므로 그것을 사용.
            currentAnimal.ailments.splice(match.index, 1);
            
            if (currentAnimal.ailments.length === 0) {
                gameState = 'gameOver';
                gameOverTimer = 300; // 5초 대기 (결과 이미지 볼 시간 확보)
                currentAnimal.state = 'happy'; // 치료 완료 -> 행복한 표정
                addHistoryRecord(currentAnimal); // 히스토리 추가
            }
        } else if (candidates.length > 0) {
            // 범위 내에 상처는 있지만 맞는 도구가 아님
            showMessage('잘못된 도구예요!', 'red');
        }
    }
    if (draggedTool) {
        draggedTool.isDragging = false;
        draggedTool.resetPosition();
        draggedTool = null;
    }
}

// 이벤트 리스너 등록
canvas.addEventListener('mousedown', (e) => handleInteractionStart({ x: e.offsetX, y: e.offsetY }));
canvas.addEventListener('mousemove', (e) => handleInteractionMove({ x: e.offsetX, y: e.offsetY }));
canvas.addEventListener('mouseup', handleInteractionEnd);
canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    handleInteractionStart({ x: touch.clientX - rect.left, y: touch.clientY - rect.top });
}, { passive: false });
canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    handleInteractionMove({ x: touch.clientX - rect.left, y: touch.clientY - rect.top });
}, { passive: false });
canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    handleInteractionEnd();
});

// 게임 시작
imageManager.loadImages(() => {
    console.log("모든 이미지 로딩 완료!");
    initWaitingRoom();
    gameLoop();
});