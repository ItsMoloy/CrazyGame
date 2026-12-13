export class AudioSynthesizer {
    constructor() {
        this.audioContext = null;
        this.initialized = false;
    }

    init() {
        if (this.initialized) return;
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.initialized = true;
        } catch (e) {
            console.warn('Web Audio API not supported');
        }
    }

    resume() {
        if (this.audioContext && this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
    }
    
    playDrawSound() {
        if (!this.audioContext) return;
        this.resume();
        
        const now = this.audioContext.currentTime;
        
        // Create noise for scratch sound
        const bufferSize = this.audioContext.sampleRate * 0.05;
        const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
        const data = buffer.getChannelData(0);
        
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * 0.1;
        }
        
        const noise = this.audioContext.createBufferSource();
        noise.buffer = buffer;
        
        const gainNode = this.audioContext.createGain();
        gainNode.gain.setValueAtTime(0.05, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        
        noise.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        noise.start(now);
        noise.stop(now + 0.05);
    }
    
    playLaunchSound() {
        if (!this.audioContext) return;
        this.resume();
        
        const now = this.audioContext.currentTime;
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(200, now);
        oscillator.frequency.exponentialRampToValueAtTime(100, now + 0.2);
        
        gainNode.gain.setValueAtTime(0.15, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.start(now);
        oscillator.stop(now + 0.2);
    }
    
    playThudSound() {
        if (!this.audioContext) return;
        this.resume();
        
        const now = this.audioContext.currentTime;
        
        // Low impact
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.type = 'square';
        oscillator.frequency.setValueAtTime(80, now);
        oscillator.frequency.exponentialRampToValueAtTime(40, now + 0.15);
        
        gainNode.gain.setValueAtTime(0.3, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.start(now);
        oscillator.stop(now + 0.15);
    }
    
    playCoinSound() {
        if (!this.audioContext) return;
        this.resume();
        
        const now = this.audioContext.currentTime;
        
        [880, 1174.66, 1318.51].forEach((freq, i) => {
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(freq, now + i * 0.05);
            
            gainNode.gain.setValueAtTime(0.1, now + i * 0.05);
            gainNode.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.15);
            
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            oscillator.start(now + i * 0.05);
            oscillator.stop(now + i * 0.05 + 0.15);
        });
    }
    
    playVictorySound() {
        if (!this.audioContext) return;
        this.resume();
        
        const now = this.audioContext.currentTime;
        
        // Victory fanfare
        const melody = [
            { freq: 523.25, duration: 0.2 },  // C5
            { freq: 659.25, duration: 0.2 },  // E5
            { freq: 783.99, duration: 0.2 },  // G5
            { freq: 1046.50, duration: 0.4 }, // C6
        ];
        
        melody.forEach((note, i) => {
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.type = 'triangle';
            oscillator.frequency.setValueAtTime(note.freq, now + i * 0.2);
            
            gainNode.gain.setValueAtTime(0.15, now + i * 0.2);
            gainNode.gain.exponentialRampToValueAtTime(0.001, now + i * 0.2 + note.duration);
            
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            oscillator.start(now + i * 0.2);
            oscillator.stop(now + i * 0.2 + note.duration);
        });
    }
    
    playGameOverSound() {
        if (!this.audioContext) return;
        this.resume();
        
        const now = this.audioContext.currentTime;
        
        // Descending tones
        [392, 349.23, 329.63, 261.63].forEach((freq, i) => {
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.type = 'sawtooth';
            oscillator.frequency.setValueAtTime(freq, now + i * 0.15);
            
            gainNode.gain.setValueAtTime(0.1, now + i * 0.15);
            gainNode.gain.exponentialRampToValueAtTime(0.001, now + i * 0.15 + 0.3);
            
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            oscillator.start(now + i * 0.15);
            oscillator.stop(now + i * 0.15 + 0.3);
        });
    }
}
