class SoundEngine {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.notes = {
            'C': 261.63,
            'D': 293.66,
            'E': 329.63,
            'G': 392.00,
            'A': 440.00
        };
    }

    playTone(note, duration = 0.5) {
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }

        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();

        osc.type = 'sine'; // Pure tone, can be changed to 'triangle' for more bite
        osc.frequency.value = this.notes[note];

        osc.connect(gainNode);
        gainNode.connect(this.ctx.destination);

        const now = this.ctx.currentTime;

        // Envelope to avoid clicking
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(0.3, now + 0.05); // Attack
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration); // Decay

        osc.start(now);
        osc.stop(now + duration);
    }

    playError() {
        if (this.ctx.state === 'suspended') this.ctx.resume();

        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.value = 150; // Low pitch for error

        osc.connect(gainNode);
        gainNode.connect(this.ctx.destination);

        const now = this.ctx.currentTime;
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(0.3, now + 0.05);
        gainNode.gain.linearRampToValueAtTime(0, now + 0.4);

        osc.start(now);
        osc.stop(now + 0.4);
    }
}

class Game {
    constructor() {
        this.sequence = [];
        this.playerSequence = [];
        this.score = 0;
        this.isPlaying = false;
        this.isPlayerTurn = false;
        this.soundEngine = new SoundEngine();
        this.notes = ['C', 'D', 'E', 'G', 'A'];
        this.maxSequenceLength = Infinity;

        // UI Elements
        this.pads = document.querySelectorAll('.pad');
        this.startBtn = document.getElementById('start-btn');
        this.scoreDisplay = document.getElementById('score-value');
        this.messageDisplay = document.getElementById('message-display');
        this.maxLengthSelect = document.getElementById('max-length');
        this.exportBtn = document.getElementById('export-btn');
        this.history = [];

        this.init();
    }

    init() {
        this.startBtn.addEventListener('click', () => this.startGame());

        this.pads.forEach(pad => {
            pad.addEventListener('mousedown', (e) => this.handlePadInput(e));
            pad.addEventListener('touchstart', (e) => {
                e.preventDefault(); // Prevent double firing on touch devices
                this.handlePadInput(e);
            });
        });

        this.maxLengthSelect.addEventListener('change', (e) => {
            this.maxSequenceLength = e.target.value === 'Infinity' ? Infinity : parseInt(e.target.value);
        });

        this.exportBtn.addEventListener('click', () => this.exportHistory());
    }

    startGame() {
        if (this.isPlaying) return;

        this.isPlaying = true;
        this.sequence = [];
        this.playerSequence = [];
        this.score = 0;
        this.updateScore();
        this.startBtn.textContent = 'Playing...';
        this.startBtn.disabled = true;
        this.startBtn.style.opacity = '0.5';
        this.maxLengthSelect.disabled = true;
        this.messageDisplay.textContent = 'Watch carefully...';

        // Start first round
        setTimeout(() => this.nextRound(), 1000);
    }

    nextRound() {
        this.playerSequence = [];
        this.isPlayerTurn = false;
        this.messageDisplay.textContent = 'Watch carefully...';

        // Add random note
        const randomNote = this.notes[Math.floor(Math.random() * this.notes.length)];
        this.sequence.push(randomNote);

        this.playSequence();
    }

    async playSequence() {
        for (let i = 0; i < this.sequence.length; i++) {
            await new Promise(resolve => setTimeout(resolve, 800)); // Increased gap between notes
            this.activatePad(this.sequence[i]);
        }

        setTimeout(() => {
            this.isPlayerTurn = true;
            this.messageDisplay.textContent = 'Your turn!';
        }, 800);
    }

    activatePad(note) {
        const pad = document.querySelector(`.pad[data-note="${note}"]`);
        if (!pad) return;

        pad.classList.add('active');
        this.soundEngine.playTone(note, 0.6); // Slightly longer tone

        setTimeout(() => {
            pad.classList.remove('active');
        }, 500); // Longer active state for better visibility
    }

    handlePadInput(e) {
        if (!this.isPlayerTurn) return;

        const pad = e.target;
        const note = pad.dataset.note;

        // Visual feedback immediately for responsiveness
        pad.classList.add('active');
        this.soundEngine.playTone(note);
        setTimeout(() => pad.classList.remove('active'), 200);

        this.playerSequence.push(note);
        this.checkInput(this.playerSequence.length - 1);
    }

    checkInput(index) {
        if (this.playerSequence[index] !== this.sequence[index]) {
            this.gameOver();
            return;
        }

        if (this.playerSequence.length === this.sequence.length) {
            this.isPlayerTurn = false;
            this.score++;
            this.updateScore();

            if (this.sequence.length >= this.maxSequenceLength) {
                this.gameWin();
            } else {
                this.messageDisplay.textContent = 'Good job!';
                setTimeout(() => this.nextRound(), 1000);
            }
        }
    }

    gameWin() {
        this.isPlaying = false;
        this.messageDisplay.textContent = 'You Win!';
        this.startBtn.textContent = 'PLAY AGAIN';
        this.startBtn.disabled = false;
        this.startBtn.style.opacity = '1';
        this.maxLengthSelect.disabled = false;

        // Victory animation/sound could go here
        // For now, just a happy sound sequence
        ['C', 'E', 'G', 'C'].forEach((note, i) => {
            setTimeout(() => this.soundEngine.playTone(note, 0.2), i * 150);
        });
    }

    gameOver() {
        this.isPlayerTurn = false;
        this.isPlaying = false;
        this.soundEngine.playError();
        this.messageDisplay.textContent = 'Game Over! Try again.';
        this.startBtn.textContent = 'RETRY';
        this.startBtn.disabled = false;
        this.startBtn.style.opacity = '1';
        this.maxLengthSelect.disabled = false;

        if (this.sequence.length > 3) {
            this.history.push(this.sequence.slice(0, -1).join('-')); // Save successful part
            this.exportBtn.style.display = 'inline-block';
        }

        // Shake effect on board
        document.querySelector('.game-board').animate([
            { transform: 'translateX(0)' },
            { transform: 'translateX(-10px)' },
            { transform: 'translateX(10px)' },
            { transform: 'translateX(0)' }
        ], {
            duration: 400
        });
    }

    updateScore() {
        this.scoreDisplay.textContent = this.score;
    }

    exportHistory() {
        if (this.history.length === 0) return;

        const content = "Musical Memory Game - History\n\n" + this.history.map((seq, i) => `Melody ${i + 1}: ${seq}`).join('\n');
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = 'my-melodies.txt';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
}

// Initialize game when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    const game = new Game();
});
