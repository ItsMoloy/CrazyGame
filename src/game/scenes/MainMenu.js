import { Scene } from 'phaser';

export class MainMenu extends Scene {
    constructor() {
        super('MainMenu');
    }

    create() {
        this.cameras.main.setBackgroundColor(0xf5f5dc);
        
        const cx = this.scale.width / 2;
        const cy = this.scale.height / 2;
        
        // Title
        this.add.text(cx, cy - 100, 'BATTLE\nDRAW', {
            fontFamily: 'Arial Black',
            fontSize: 72,
            color: '#333333',
            stroke: '#000000',
            strokeThickness: 4,
            align: 'center'
        }).setOrigin(0.5);
        
        // Subtitle
        this.add.text(cx, cy - 20, 'Draw to Defend!', {
            fontFamily: 'Arial',
            fontSize: 24,
            color: '#666666'
        }).setOrigin(0.5);
        
        // Play button
        const playButton = this.add.container(cx, cy + 80);
        
        const buttonBg = this.add.graphics();
        buttonBg.fillStyle(0x333333, 1);
        buttonBg.fillRoundedRect(-120, -35, 240, 70, 15);
        playButton.add(buttonBg);
        
        const buttonText = this.add.text(0, 0, 'PLAY', {
            fontFamily: 'Arial Black',
            fontSize: 32,
            color: '#ffffff'
        }).setOrigin(0.5);
        playButton.add(buttonText);
        
        playButton.setSize(240, 70);
        playButton.setInteractive({ useHandCursor: true });
        
        playButton.on('pointerover', () => {
            buttonBg.clear();
            buttonBg.fillStyle(0x555555, 1);
            buttonBg.fillRoundedRect(-120, -35, 240, 70, 15);
        });
        
        playButton.on('pointerout', () => {
            buttonBg.clear();
            buttonBg.fillStyle(0x333333, 1);
            buttonBg.fillRoundedRect(-120, -35, 240, 70, 15);
        });
        
        playButton.on('pointerdown', () => {
            this.scene.start('Game');
        });
        
        // Decorative drawing
        this.createDecorativeDrawing();
    }
    
    createDecorativeDrawing() {
        const graphics = this.add.graphics();
        graphics.lineStyle(4, 0x333333, 1);
        
        // Draw a simple sword shape
        const cx = this.scale.width / 2;
        const cy = this.scale.height / 2;
        
        graphics.beginPath();
        graphics.moveTo(cx - 50, cy + 150);
        graphics.lineTo(cx - 30, cy + 150);
        graphics.lineTo(cx - 30, cy + 100);
        graphics.lineTo(cx, cy + 50);
        graphics.lineTo(cx + 30, cy + 100);
        graphics.lineTo(cx + 30, cy + 150);
        graphics.lineTo(cx + 50, cy + 150);
        graphics.strokePath();
    }
}
