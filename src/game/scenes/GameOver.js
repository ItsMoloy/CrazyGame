import { Scene } from 'phaser';

export class GameOver extends Scene {
    constructor() {
        super('GameOver');
    }

    init(data) {
        this.gold = data.gold || 0;
        this.wave = data.wave || 1;
    }

    create() {
        this.cameras.main.setBackgroundColor(0xf5f5dc);
        
        const cx = this.scale.width / 2;
        const cy = this.scale.height / 2;
        
        // Dark overlay
        const overlay = this.add.graphics();
        overlay.fillStyle(0x000000, 0.5);
        overlay.fillRect(0, 0, this.scale.width, this.scale.height);
        
        // Game Over text
        this.add.text(cx, cy - 120, 'GAME OVER', {
            fontFamily: 'Arial Black',
            fontSize: 64,
            color: '#333333',
            stroke: '#ffffff',
            strokeThickness: 4,
            align: 'center'
        }).setOrigin(0.5);
        
        // Wave display
        this.add.text(cx, cy - 40, 'Wave Reached', {
            fontFamily: 'Arial',
            fontSize: 20,
            color: '#ffffff'
        }).setOrigin(0.5);
        
        this.add.text(cx, cy, this.wave.toString(), {
            fontFamily: 'Arial Black',
            fontSize: 48,
            color: '#ffff00',
            stroke: '#000000',
            strokeThickness: 4
        }).setOrigin(0.5);
        
        // Gold display
        this.add.text(cx, cy + 50, 'Gold Earned', {
            fontFamily: 'Arial',
            fontSize: 20,
            color: '#ffffff'
        }).setOrigin(0.5);
        
        this.add.text(cx, cy + 90, this.gold.toString(), {
            fontFamily: 'Arial Black',
            fontSize: 48,
            color: '#ffd700',
            stroke: '#000000',
            strokeThickness: 4
        }).setOrigin(0.5);
        
        // Retry button
        const retryButton = this.add.container(cx, cy + 180);
        
        const buttonBg = this.add.graphics();
        buttonBg.fillStyle(0x00cc00, 1);
        buttonBg.fillRoundedRect(-100, -30, 200, 60, 15);
        retryButton.add(buttonBg);
        
        const buttonText = this.add.text(0, 0, 'TRY AGAIN', {
            fontFamily: 'Arial Black',
            fontSize: 24,
            color: '#ffffff'
        }).setOrigin(0.5);
        retryButton.add(buttonText);
        
        retryButton.setSize(200, 60);
        retryButton.setInteractive({ useHandCursor: true });
        
        retryButton.on('pointerover', () => {
            buttonBg.clear();
            buttonBg.fillStyle(0x00ee00, 1);
            buttonBg.fillRoundedRect(-100, -30, 200, 60, 15);
        });
        
        retryButton.on('pointerout', () => {
            buttonBg.clear();
            buttonBg.fillStyle(0x00cc00, 1);
            buttonBg.fillRoundedRect(-100, -30, 200, 60, 15);
        });
        
        retryButton.on('pointerdown', () => {
            this.handleRetry();
        });
        
        // Menu button
        const menuButton = this.add.container(cx, cy + 260);
        
        const menuBg = this.add.graphics();
        menuBg.fillStyle(0x666666, 1);
        menuBg.fillRoundedRect(-80, -25, 160, 50, 12);
        menuButton.add(menuBg);
        
        const menuText = this.add.text(0, 0, 'MENU', {
            fontFamily: 'Arial Black',
            fontSize: 20,
            color: '#ffffff'
        }).setOrigin(0.5);
        menuButton.add(menuText);
        
        menuButton.setSize(160, 50);
        menuButton.setInteractive({ useHandCursor: true });
        
        menuButton.on('pointerover', () => {
            menuBg.clear();
            menuBg.fillStyle(0x888888, 1);
            menuBg.fillRoundedRect(-80, -25, 160, 50, 12);
        });
        
        menuButton.on('pointerout', () => {
            menuBg.clear();
            menuBg.fillStyle(0x666666, 1);
            menuBg.fillRoundedRect(-80, -25, 160, 50, 12);
        });
        
        menuButton.on('pointerdown', () => {
            this.scene.start('MainMenu');
        });
    }
    
    handleRetry() {
        // Request CrazyGames ad before retry
        if (typeof window.CrazyGames !== 'undefined' && window.CrazyGames.SDK) {
            try {
                window.CrazyGames.SDK.requestAd('midgame', {
                    adFinished: () => {
                        this.scene.start('Game');
                    },
                    adError: (error) => {
                        console.log('Ad error (likely localhost):', error);
                        this.scene.start('Game');
                    },
                    adStarted: () => {
                        // Pause game audio if needed
                    }
                });
            } catch (e) {
                console.log('CrazyGames SDK ad request failed (likely localhost):', e);
                this.scene.start('Game');
            }
        } else {
            // No SDK available, just restart
            this.scene.start('Game');
        }
    }
}
