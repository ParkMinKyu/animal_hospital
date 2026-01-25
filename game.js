// game.js - 동물병원 게임 로직

// 캔버스 설정
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// 게임 월드 설정
const world = {
    width: canvas.width,
    height: canvas.height,
};

// 이미지 URL 목록을 별도의 상수로 정의
const imageUrls = {
    dog: 'assets/dog.png',
    cat: 'assets/cat.png',
    rabbit: 'assets/rabbit.png',
    tweezers: 'assets/tweezers.png',
    thermometer: 'assets/thermometer.png',
    syringe: 'assets/syringe.png',
    disinfectant: 'assets/disinfectant.png',
    xray: 'assets/xray.png',
    bandaid: 'assets/bandaid.png', // 밴드 이미지 추가
    background: 'assets/background.png',
    doctor: 'assets/doctor.png',
    // 결과 이미지 추가
    tweezers_result: 'assets/tweezers_result.png',
    thermometer_result: 'assets/thermometer_result.png',
    syringe_result: 'assets/syringe_result.png',
    disinfectant_result: 'assets/disinfectant_result.png',
    xray_result: 'assets/xray_result.png',
    bandaid_result: 'assets/bandaid_result.png' // 밴드 결과 이미지 추가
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

// 게임 상태 및 메시지
let gameState = 'loading';
let message = { text: '', color: 'red', timer: 0 };
let resultImage = { image: null, timer: 0 }; // 결과 이미지 표시 객체

// 동물 클래스
class Animal {
    constructor(x, y, width, height, image, name) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.image = image;
        this.name = name;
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
        ctx.fillStyle = 'black';
        ctx.font = '20px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(this.name, animal.x + this.x, animal.y + this.y - this.radius - 10);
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

// 게임 데이터
let currentAnimal = null;
const tools = [];
const animals = [
    { name: '강아지', width: 200, height: 200, imageKey: 'dog' },
    { name: '고양이', width: 180, height: 180, imageKey: 'cat' },
    { name: '토끼', width: 150, height: 220, imageKey: 'rabbit' },
];
const ailments = [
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

function spawnAnimal() {
    message.timer = 0;
    resultImage.timer = 0;
    tools.forEach(tool => tool.resetPosition());
    const animalData = animals[Math.floor(Math.random() * animals.length)];
    const x = 50;
    const y = (world.height - animalData.height) / 2 - 50;
    currentAnimal = new Animal(x, y, animalData.width, animalData.height, imageManager.images[animalData.imageKey], animalData.name);
    currentAnimal.ailments = [];

    // 1, 2, 또는 3개의 아픈 부위 생성
    const ailmentCount = Math.floor(Math.random() * 3) + 1;
    let usedIndexes = [];
    for (let i = 0; i < ailmentCount; i++) {
        let ailmentIndex;
        do {
            ailmentIndex = Math.floor(Math.random() * ailments.length);
        } while (usedIndexes.includes(ailmentIndex));
        usedIndexes.push(ailmentIndex);
        const ailmentData = ailments[ailmentIndex];
        const ailmentX = (Math.random() * 0.6 + 0.2) * currentAnimal.width;
        const ailmentY = (Math.random() * 0.6 + 0.2 + (i * 0.2)) % 0.8 * currentAnimal.height;
        currentAnimal.ailments.push(new Ailment(ailmentX, ailmentY, ailmentData.radius, ailmentData.color, ailmentData.name, ailmentData.requiredTool, ailmentData.resultImageKey));
    }
}

function showMessage(text, color, duration = 120) {
    message.text = text;
    message.color = color;
    message.timer = duration;
}

function gameLoop() {
    const bg = imageManager.images.background;
    if (bg && bg.complete) ctx.drawImage(bg, 0, 0, world.width, world.height);
    else ctx.clearRect(0, 0, world.width, world.height);

    if (gameState === 'loading' || gameState === 'start') {
        ctx.fillStyle = 'black';
        ctx.font = '30px Arial';
        ctx.textAlign = 'center';
        const text = gameState === 'loading' ? '이미지 로딩중...' : '클릭하여 게임 시작';
        ctx.fillText(text, world.width / 2, world.height / 2);
    } else {
        if (currentAnimal) currentAnimal.draw();
        tools.forEach(tool => tool.draw());

        const doctorImg = imageManager.images.doctor;
        if (doctorImg && doctorImg.complete) {
            const doctorWidth = 250;
            const doctorHeight = 250;
            const doctorX = (world.width - doctorWidth) / 2;
            const doctorY = (world.height - doctorHeight) / 2 - 50;
            ctx.drawImage(doctorImg, doctorX, doctorY, doctorWidth, doctorHeight);
        }

        if (resultImage.timer > 0) {
            const resultImg = resultImage.image;
            if (resultImg && resultImg.complete) {
                const imgWidth = 200;
                const imgHeight = 200;
                ctx.drawImage(resultImg, world.width - imgWidth - 10, 10, imgWidth, imgHeight);
            }
            resultImage.timer--;
        }
        
        if (gameState === 'gameOver') {
            ctx.fillStyle = 'blue';
            ctx.font = '40px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('치료 성공!', world.width / 2, world.height / 2 - 40);
            ctx.font = '20px Arial';
            ctx.fillText('클릭하면 다음 동물이 찾아와요', world.width / 2, world.height / 2);
        }
    }

    if (message.timer > 0) {
        ctx.fillStyle = message.color;
        ctx.font = '30px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(message.text, world.width / 2, world.height / 2);
        message.timer--;
    }
    requestAnimationFrame(gameLoop);
}

function handleInteractionStart(pos) {
    if (gameState === 'start' || gameState === 'gameOver') {
        gameState = 'playing';
        spawnAnimal();
        return;
    }
    if (gameState === 'playing') {
        for (let i = tools.length - 1; i >= 0; i--) {
            const tool = tools[i];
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
        let treatedAilmentIndex = -1;
        let treatedAilment = null;

        currentAnimal.ailments.forEach((ailment, index) => {
            const ailmentCenterX = currentAnimal.x + ailment.x;
            const ailmentCenterY = currentAnimal.y + ailment.y;
            const toolCenterX = draggedTool.x + draggedTool.width / 2;
            const toolCenterY = draggedTool.y + draggedTool.height / 2;
            const distance = Math.sqrt(Math.pow(toolCenterX - ailmentCenterX, 2) + Math.pow(toolCenterY - ailmentCenterY, 2));
            if (distance < ailment.radius + (draggedTool.width / 4)) {
                if (draggedTool.name === ailment.requiredTool) {
                    treatedAilmentIndex = index;
                    treatedAilment = ailment;
                } else {
                    showMessage('잘못된 도구예요!', 'red');
                }
            }
        });

        if (treatedAilment) {
            resultImage.image = imageManager.images[treatedAilment.resultImageKey];
            resultImage.timer = 180; // 3초간 표시
            currentAnimal.ailments.splice(treatedAilmentIndex, 1);
            if (currentAnimal.ailments.length === 0) {
                gameState = 'gameOver';
            }
        }
    }
    if (draggedTool) {
        draggedTool.isDragging = false;
        draggedTool.resetPosition();
        draggedTool = null;
    }
}

let draggedTool = null;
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
    gameState = 'start';
    setupTools();
    gameLoop();
});