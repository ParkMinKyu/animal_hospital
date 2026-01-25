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
    dog: 'assets/dog.png',
    cat: 'assets/cat.png',
    rabbit: 'assets/rabbit.png',
    tweezers: 'assets/tweezers.png',
    thermometer: 'assets/thermometer.png',
    syringe: 'assets/syringe.png',
    disinfectant: 'assets/disinfectant.png',
    xray: 'assets/xray.png',
    bandaid: 'assets/bandaid.png',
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

// 동물 클래스
class Animal {
    constructor(x, y, width, height, image, name, data) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.image = image;
        this.name = name;
        this.data = data; // 원본 데이터 참조
        this.ailments = [];
    }

    draw() {
        if (this.image && this.image.complete) {
            ctx.drawImage(this.image, this.x, this.y, this.width, this.height);
        } else {
            ctx.fillStyle = 'gray';
            ctx.fillRect(this.x, this.y, this.width, this.height);
        }
        this.ailments.forEach(ailment => ailment.draw(this));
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
    constructor(x, y, width, height, image, name) {
        this.x = x;
        this.y = y;
        this.initialX = x;
        this.initialY = y;
        this.width = width;
        this.height = height;
        this.image = image;
        this.name = name;
        this.isDragging = false;
        this.dragOffsetX = 0;
        this.dragOffsetY = 0;
    }

    draw() {
        if (this.image && this.image.complete) {
            ctx.drawImage(this.image, this.x, this.y, this.width, this.height);
        } else {
            ctx.fillStyle = 'lightgray';
            ctx.fillRect(this.x, this.y, this.width, this.height);
        }
    }

    resetPosition() {
        this.x = this.initialX;
        this.y = this.initialY;
    }
}

// 데이터 정의
const animalsData = [
    { name: '강아지', width: 200, height: 200, imageKey: 'dog' },
    { name: '고양이', width: 180, height: 180, imageKey: 'cat' },
    { name: '토끼', width: 150, height: 220, imageKey: 'rabbit' },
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
    { name: '핀셋', imageKey: 'tweezers' },
    { name: '체온계', imageKey: 'thermometer' },
    { name: '주사기', imageKey: 'syringe' },
    { name: '소독약', imageKey: 'disinfectant' },
    { name: '엑스레이', imageKey: 'xray' },
    { name: '밴드', imageKey: 'bandaid' },
];

// 게임 변수
let currentAnimal = null; // 진료 중인 동물 (Animal 객체)
let waitingAnimals = []; // 대기 중인 동물들 (Animal 객체 배열)
const tools = [];
let draggedTool = null;

function setupTools() {
    tools.length = 0;
    const toolWidth = 65;
    const toolHeight = 65;
    const toolSpacing = 10;
    const startX = (world.width - (toolData.length * (toolWidth + toolSpacing) - toolSpacing)) / 2;
    const startY = world.height - 85;

    toolData.forEach((data, index) => {
        const x = startX + index * (toolWidth + toolSpacing);
        tools.push(new Tool(x, startY, toolWidth, toolHeight, imageManager.images[data.imageKey], data.name));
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
        waitingAnimals.push(new Animal(x, y, data.width, data.height, imageManager.images[data.imageKey], data.name, data));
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
    // 이름으로 매칭하여 처리 (단순화를 위해)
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
    const li = document.createElement('li');
    const time = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    
    // 상세 내역 텍스트 생성
    const details = currentTreatmentLog.map(log => `${log.ailment}(${log.tool})`).join(', ');
    
    li.innerHTML = `<strong>${time} - ${animal.name}</strong><br><span style="font-size:0.85em; color:#555;">${details} 완치</span>`;
    historyListEl.prepend(li); // 최신순
    
    treatedTotalCount++;
    treatedCountEl.textContent = treatedTotalCount;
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
    // 입장 시작 시 미리 UI에 표시하지 않고, 도착하거나 증상이 생성될 때 표시하는 것이 자연스러움.
    // 하지만 entering 상태에서 미리 보여주는 것도 나쁘지 않음. 
    // 여기선 증상이 생성된 후(generateAilments 호출 후)에 업데이트해야 정확함.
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
            const targetX = world.width + 50;
            currentAnimal.x = currentAnimal.startX + (targetX - currentAnimal.startX) * progress;
        } else {
            // 도착 완료
            scrollX = world.width;
            currentAnimal.x = world.width + 50;
            currentAnimal.y = (world.height - currentAnimal.height) / 2 - 50 + 100; // 중앙 정렬
            
            generateAilments(currentAnimal);
            setupTools();
            gameState = 'playing';
        }
    }
    
    if (gameState === 'entering') {
        const speed = 2;
        const targetX = world.width + 50; // 진료대 위치
        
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
        ctx.fillText('진료할 친구를 클릭해주세요!', world.width / 2, 100);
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
        const doctorX = world.width + (world.width - doctorWidth) / 2; // 진료실 중앙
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
            ctx.fillStyle = 'blue';
            ctx.font = '40px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('치료 성공!', world.width / 2, world.height / 2 - 40);
        }
    }

    // 메시지 토스트
    if (message.timer > 0) {
        ctx.fillStyle = message.color;
        ctx.font = '30px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(message.text, world.width / 2, world.height / 2);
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
