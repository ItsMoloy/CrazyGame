import { Scene } from 'phaser';

export class Preloader extends Scene {
    constructor() {
        super('Preloader');
    }

    init() {
        // Simple loading screen
        this.cameras.main.setBackgroundColor(0xf5f5dc);
        
        const cx = this.scale.width / 2;
        const cy = this.scale.height / 2;
        
        // Loading text
        this.add.text(cx, cy, 'LOADING...', {
            fontFamily: 'Arial Black',
            fontSize: 32,
            color: '#333333'
        }).setOrigin(0.5);
    }

    preload() {
        // No external assets needed - using Phaser Graphics
    }

    create() {
        // Move to the MainMenu
        this.time.delayedCall(500, () => {
            this.scene.start('MainMenu');
        });
    }
}
