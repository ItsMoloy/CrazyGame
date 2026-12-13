import { Scene } from 'phaser';

export class Shop extends Scene {
    constructor() {
        super('Shop');
    }

    init(data) {
        this.gold = data.gold || 0;
        this.wave = data.wave || 1;
        
        // Upgrade levels
        this.maxInkLevel = 1;
        this.inkRegenLevel = 1;
        this.inkWeightLevel = 1;
        
        // Costs
        this.maxInkCost = 50;
        this.inkRegenCost = 50;
        this.inkWeightCost = 50;
    }

    create() {
        this.cameras.main.setBackgroundColor(0xf5f5dc);
        
        const cx = this.scale.width / 2;
        const cy = this.scale.height / 2;
        
        // Title
        this.add.text(cx, 80, 'SHOP', {
            fontFamily: 'Arial Black',
            fontSize: 48,
            color: '#333333'
        }).setOrigin(0.5);
        
        // Gold display
        this.goldText = this.add.text(cx, 130, `Gold: ${this.gold}`, {
            fontFamily: 'Arial Black',
            fontSize: 28,
            color: '#b8860b'
        }).setOrigin(0.5);
        
        // Wave display
        this.add.text(cx, 170, `Next Wave: ${this.wave}`, {
            fontFamily: 'Arial',
            fontSize: 20,
            color: '#333333'
        }).setOrigin(0.5);
        
        // Upgrade buttons
        this.createUpgradeButtons();
        
        // Continue button
        this.createContinueButton();
    }
    
    createUpgradeButtons() {
        const cx = this.scale.width / 2;
        const startY = 220;
        const spacing = 80;
        
        // Max Ink upgrade
        this.createUpgradeButton(
            cx,
            startY,
            'Max Ink',
            this.maxInkLevel,
            this.maxInkCost,
            () => this.upgradeMaxInk()
        );
        
        // Ink Regen upgrade
        this.createUpgradeButton(
            cx,
            startY + spacing,
            'Ink Regen',
            this.inkRegenLevel,
            this.inkRegenCost,
            () => this.upgradeInkRegen()
        );
        
        // Ink Weight upgrade
        this.createUpgradeButton(
            cx,
            startY + spacing * 2,
            'Ink Weight',
            this.inkWeightLevel,
            this.inkWeightCost,
            () => this.upgradeInkWeight()
        );
    }
    
    createUpgradeButton(x, y, name, level, cost, callback) {
        const container = this.add.container(x, y);
        
        // Background
        const bg = this.add.graphics();
        bg.fillStyle(0xffffff, 1);
        bg.fillRoundedRect(-150, -25, 300, 50, 10);
        bg.setStrokeStyle(3, 0x333333, 1);
        container.add(bg);
        
        // Name and level
        const text = this.add.text(-100, 0, `${name} (Lv ${level})`, {
            fontFamily: 'Arial Black',
            fontSize: 20,
            color: '#333333'
        }).setOrigin(0, 0.5);
        container.add(text);
        
        // Cost
        const costText = this.add.text(100, 0, `${cost}g`, {
            fontFamily: 'Arial Black',
            fontSize: 18,
            color: '#b8860b'
        }).setOrigin(1, 0.5);
        container.add(costText);
        
        // Make interactive
        const hitbox = this.add.rectangle(0, 0, 300, 50, 0x000000, 0);
        hitbox.setInteractive({ useHandCursor: true });
        container.add(hitbox);
        
        hitbox.on('pointerdown', () => {
            if (this.gold >= cost) {
                callback();
            }
        });
        
        hitbox.on('pointerover', () => {
            bg.clear();
            bg.fillStyle(0xeeeeee, 1);
            bg.fillRoundedRect(-150, -25, 300, 50, 10);
            bg.setStrokeStyle(3, 0x333333, 1);
        });
        
        hitbox.on('pointerout', () => {
            bg.clear();
            bg.fillStyle(0xffffff, 1);
            bg.fillRoundedRect(-150, -25, 300, 50, 10);
            bg.setStrokeStyle(3, 0x333333, 1);
        });
        
        // Store references
        container.upgradeName = name;
        container.costText = costText;
        container.cost = cost;
        container.callback = callback;
        
        this.upgradeButtons = this.upgradeButtons || [];
        this.upgradeButtons.push(container);
    }
    
    upgradeMaxInk() {
        this.gold -= this.maxInkCost;
        this.maxInkLevel++;
        this.maxInkCost = Math.floor(this.maxInkCost * 1.5);
        this.updateUI();
        
        // Apply upgrade
        if (this.scene.get('Game')) {
            const gameScene = this.scene.get('Game');
            if (gameScene.drawingZone) {
                gameScene.drawingZone.upgradeMaxInk(20);
            }
        }
    }
    
    upgradeInkRegen() {
        this.gold -= this.inkRegenCost;
        this.inkRegenLevel++;
        this.inkRegenCost = Math.floor(this.inkRegenCost * 1.5);
        this.updateUI();
        
        // Apply upgrade
        if (this.scene.get('Game')) {
            const gameScene = this.scene.get('Game');
            if (gameScene.drawingZone) {
                gameScene.drawingZone.upgradeInkRegen(0.1);
            }
        }
    }
    
    upgradeInkWeight() {
        this.gold -= this.inkWeightCost;
        this.inkWeightLevel++;
        this.inkWeightCost = Math.floor(this.inkWeightCost * 1.5);
        this.updateUI();
        
        // Apply upgrade
        if (this.scene.get('Game')) {
            const gameScene = this.scene.get('Game');
            if (gameScene.drawingZone) {
                gameScene.drawingZone.upgradeWeight(0.001);
            }
        }
    }
    
    updateUI() {
        this.goldText.setText(`Gold: ${this.gold}`);
        
        // Update button costs
        this.upgradeButtons.forEach(btn => {
            btn.costText.setText(`${btn.cost}g`);
            
            // Update level text
            const text = btn.getAt(1);
            if (btn.upgradeName === 'Max Ink') {
                text.setText(`Max Ink (Lv ${this.maxInkLevel})`);
            } else if (btn.upgradeName === 'Ink Regen') {
                text.setText(`Ink Regen (Lv ${this.inkRegenLevel})`);
            } else if (btn.upgradeName === 'Ink Weight') {
                text.setText(`Ink Weight (Lv ${this.inkWeightLevel})`);
            }
        });
    }
    
    createContinueButton() {
        const cx = this.scale.width / 2;
        const y = this.scale.height - 100;
        
        const container = this.add.container(cx, y);
        
        const bg = this.add.graphics();
        bg.fillStyle(0x00cc00, 1);
        bg.fillRoundedRect(-100, -30, 200, 60, 15);
        container.add(bg);
        
        const text = this.add.text(0, 0, 'NEXT WAVE', {
            fontFamily: 'Arial Black',
            fontSize: 24,
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 4
        }).setOrigin(0.5);
        container.add(text);
        
        const hitbox = this.add.rectangle(0, 0, 200, 60, 0x000000, 0);
        hitbox.setInteractive({ useHandCursor: true });
        container.add(hitbox);
        
        hitbox.on('pointerover', () => {
            bg.clear();
            bg.fillStyle(0x00ee00, 1);
            bg.fillRoundedRect(-100, -30, 200, 60, 15);
        });
        
        hitbox.on('pointerout', () => {
            bg.clear();
            bg.fillStyle(0x00cc00, 1);
            bg.fillRoundedRect(-100, -30, 200, 60, 15);
        });
        
        hitbox.on('pointerdown', () => {
            this.scene.start('Game', {
                gold: this.gold,
                wave: this.wave,
                maxInkLevel: this.maxInkLevel,
                inkRegenLevel: this.inkRegenLevel,
                inkWeightLevel: this.inkWeightLevel
            });
        });
    }
}
