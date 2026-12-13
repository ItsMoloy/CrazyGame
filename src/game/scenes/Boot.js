import { Scene } from 'phaser';

export class Boot extends Scene {
    constructor() {
        super('Boot');
    }

    preload() {
        // No external assets needed - using Phaser Graphics
    }

    create() {
        this.scene.start('Preloader');
    }
}
