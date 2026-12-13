import { Scene } from 'phaser';
import { DrawingZone } from './DrawingZone';
import { Enemy } from './Enemy';
import { AudioSynthesizer } from './AudioSynthesizer';

export class Game extends Scene {
    constructor() {
        super('Game');
    }
    
    init(data) {
        this.upgradeData = data || {};
    }

    create() {
        this.gameState = 'playing';
        this.gold = this.upgradeData.gold || 0;
        this.wave = this.upgradeData.wave || 1;
        this.enemies = [];
        this.enemySpawnTimer = 0;
        this.enemiesInWave = 0;
        this.enemiesKilled = 0;
        
        // Castle health
        this.castleHealth = 100;
        this.maxCastleHealth = 100;
        
        // Audio
        this.audio = new AudioSynthesizer();
        this.audio.init();
        
        // Setup camera
        this.cameras.main.setBackgroundColor(0xf5f5dc);
        
        // Create split screen
        this.createSplitScreen();
        
        // Create drawing zone with upgrade levels
        this.drawingZone = new DrawingZone(this, 20, 100, 300, 500);
        
        // Apply upgrades if passed from shop
        for (let i = 0; i < (this.upgradeData.maxInkLevel || 1) - 1; i++) {
            this.drawingZone.upgradeMaxInk(20);
        }
        for (let i = 0; i < (this.upgradeData.inkRegenLevel || 1) - 1; i++) {
            this.drawingZone.upgradeInkRegen(0.1);
        }
        for (let i = 0; i < (this.upgradeData.inkWeightLevel || 1) - 1; i++) {
            this.drawingZone.upgradeWeight(0.001);
        }
        
        // Create castle
        this.createCastle();
        
        // Create ground
        this.createGround();
        
        // UI
        this.createUI();
        
        // Physics collision events
        this.setupCollisions();
        
        // Start first wave
        this.startWave();
        
        // CrazyGames SDK
        this.triggerGameplayStart();
    }
    
    createSplitScreen() {
        // Divider line
        const divider = this.add.graphics();
        divider.lineStyle(3, 0x333333, 1);
        divider.lineBetween(350, 0, 350, this.scale.height);
        
        // Labels
        this.add.text(170, 50, 'DRAWING ZONE', {
            fontFamily: 'Arial Black',
            fontSize: 24,
            color: '#333333'
        }).setOrigin(0.5);
        
        this.add.text(687, 50, 'BATTLEFIELD', {
            fontFamily: 'Arial Black',
            fontSize: 24,
            color: '#333333'
        }).setOrigin(0.5);
    }
    
    createCastle() {
        const castleX = 200;
        const castleY = this.scale.height - 100;
        
        // Castle body
        const castleGraphics = this.add.graphics();
        castleGraphics.fillStyle(0x8b4513, 1);
        castleGraphics.fillRect(castleX - 60, castleY - 80, 120, 80);
        
        // Castle tower
        castleGraphics.fillStyle(0x654321, 1);
        castleGraphics.fillRect(castleX - 30, castleY - 120, 60, 40);
        
        // Flag
        castleGraphics.fillStyle(0xff0000, 1);
        castleGraphics.fillRect(castleX, castleY - 140, 30, 20);
        
        // Castle physics body
        this.castleBody = this.matter.bodies.rectangle(castleX, castleY - 40, 120, 80, {
            isStatic: true,
            label: 'castle'
        });
        this.matter.world.add(this.castleBody);
    }
    
    createGround() {
        const groundY = this.scale.height - 50;
        
        // Ground graphics
        const groundGraphics = this.add.graphics();
        groundGraphics.fillStyle(0x8b7355, 1);
        groundGraphics.fillRect(350, groundY, this.scale.width - 350, 50);
        
        // Ground physics
        this.groundBody = this.matter.bodies.rectangle(
            (350 + this.scale.width) / 2,
            groundY + 25,
            this.scale.width - 350,
            50,
            {
                isStatic: true,
                label: 'ground'
            }
        );
        this.matter.world.add(this.groundBody);
    }
    
    createUI() {
        // Wave display
        this.waveText = this.add.text(687, 80, `Wave: ${this.wave}`, {
            fontFamily: 'Arial Black',
            fontSize: 28,
            color: '#333333'
        }).setOrigin(0.5);
        
        // Gold display
        this.goldText = this.add.text(687, 120, `Gold: ${this.gold}`, {
            fontFamily: 'Arial Black',
            fontSize: 24,
            color: '#b8860b'
        }).setOrigin(0.5);
        
        // Castle health bar
        this.add.text(200, this.scale.height - 160, 'CASTLE', {
            fontFamily: 'Arial',
            fontSize: 14,
            color: '#333333'
        }).setOrigin(0.5);
        
        this.healthBarBg = this.add.rectangle(200, this.scale.height - 140, 100, 15, 0xcccccc);
        this.healthBarBg.setStrokeStyle(2, 0x333333, 1);
        
        this.healthBarFill = this.add.rectangle(150, this.scale.height - 140, 98, 11, 0x00ff00);
        this.healthBarFill.setOrigin(0, 0.5);
    }
    
    setupCollisions() {
        this.matter.world.on('collisionstart', (event) => {
            const pairs = event.pairs;
            
            pairs.forEach(pair => {
                const bodyA = pair.bodyA;
                const bodyB = pair.bodyB;
                
                // Check for projectile hitting enemy
                if ((bodyA.label === 'projectile' && bodyB.label === 'enemy') ||
                    (bodyB.label === 'projectile' && bodyA.label === 'enemy')) {
                    this.handleProjectileHit(bodyA, bodyB);
                }
                
                // Check for enemy hitting castle
                if ((bodyA.label === 'enemy' && bodyB.label === 'castle') ||
                    (bodyB.label === 'enemy' && bodyA.label === 'castle')) {
                    this.handleCastleHit(bodyA, bodyB);
                }
            });
        });
    }
    
    handleProjectileHit(bodyA, bodyB) {
        const projectileBody = bodyA.label === 'projectile' ? bodyA : bodyB;
        const enemyBody = bodyA.label === 'enemy' ? bodyA : bodyB;
        
        // Find the enemy
        const enemy = this.enemies.find(e => e.body === enemyBody);
        if (enemy) {
            enemy.takeDamage(1);
            
            // Play thud sound
            this.audio.playThudSound();
            
            // Create spark effect
            this.createSparkEffect(enemy.x, enemy.y);
            
            // Camera shake
            this.cameras.main.shake(100, 0.005);
            
            // Hit stop
            this.time.timeScale = 0.1;
            this.time.delayedCall(50, () => {
                this.time.timeScale = 1;
            });
        }
    }
    
    handleCastleHit(bodyA, bodyB) {
        const enemyBody = bodyA.label === 'enemy' ? bodyA : bodyB;
        
        this.castleHealth -= 10;
        this.updateHealthBar();
        
        // Find and remove the enemy
        const enemy = this.enemies.find(e => e.body === enemyBody);
        if (enemy) {
            enemy.destroy();
            this.enemies = this.enemies.filter(e => e !== enemy);
        }
        
        // Camera shake
        this.cameras.main.shake(200, 0.02);
        
        // Screen flash
        this.cameras.main.flash(200, 255, 0, 0);
        
        if (this.castleHealth <= 0) {
            this.gameOver();
        }
    }
    
    createSparkEffect(x, y) {
        const sparkGraphics = this.add.graphics();
        
        for (let i = 0; i < 8; i++) {
            const angle = (Math.PI * 2 / 8) * i;
            const length = 10 + Math.random() * 10;
            
            sparkGraphics.lineStyle(2, 0xffff00, 1);
            sparkGraphics.beginPath();
            sparkGraphics.moveTo(x, y);
            sparkGraphics.lineTo(
                x + Math.cos(angle) * length,
                y + Math.sin(angle) * length
            );
            sparkGraphics.strokePath();
        }
        
        this.time.delayedCall(100, () => sparkGraphics.destroy());
    }
    
    createDeathEffect(x, y) {
        const particles = this.add.particles(x, y, 'death', {
            speed: { min: 50, max: 150 },
            angle: { min: 0, max: 360 },
            scale: { start: 0.5, end: 0 },
            lifespan: 500,
            quantity: 10
        });
        
        // Create particle texture
        if (!this.textures.exists('death')) {
            const graphics = this.add.graphics();
            graphics.fillStyle(0x333333, 1);
            graphics.fillCircle(4, 4, 4);
            graphics.generateTexture('death', 8, 8);
            graphics.destroy();
        }
        
        this.time.delayedCall(500, () => particles.destroy());
    }
    
    startWave() {
        this.enemiesInWave = 5 + this.wave * 3;
        this.enemiesKilled = 0;
        this.enemySpawnTimer = 0;
        
        this.waveText.setText(`Wave: ${this.wave}`);
    }
    
    spawnEnemy() {
        const spawnX = this.scale.width + 50;
        const spawnY = this.scale.height - 100;
        
        // Determine enemy type based on wave
        let type = 'runner';
        const rand = Math.random();
        
        if (this.wave >= 2 && rand < 0.3) {
            type = 'knight';
        }
        if (this.wave >= 3 && rand < 0.1) {
            type = 'catapult';
        }
        
        const enemy = new Enemy(this, spawnX, spawnY, type);
        this.enemies.push(enemy);
    }
    
    update() {
        if (this.gameState !== 'playing') return;
        
        // Update drawing zone
        this.drawingZone.update();
        
        // Update enemies
        this.enemies.forEach(enemy => enemy.update());
        
        // Remove dead enemies
        this.enemies = this.enemies.filter(e => !e.isDead);
        
        // Spawn enemies
        if (this.enemiesInWave > 0) {
            this.enemySpawnTimer++;
            if (this.enemySpawnTimer >= 120) {
                this.enemySpawnTimer = 0;
                this.spawnEnemy();
                this.enemiesInWave--;
            }
        } else if (this.enemies.length === 0) {
            // Wave complete
            this.waveComplete();
        }
    }
    
    waveComplete() {
        this.wave++;
        this.audio.playVictorySound();
        
        // Show wave complete message
        const message = this.add.text(
            this.scale.width / 2,
            this.scale.height / 2,
            'WAVE COMPLETE!',
            {
                fontFamily: 'Arial Black',
                fontSize: 48,
                color: '#00ff00',
                stroke: '#000000',
                strokeThickness: 6
            }
        ).setOrigin(0.5);
        
        this.time.delayedCall(2000, () => {
            message.destroy();
            this.scene.start('Shop', { gold: this.gold, wave: this.wave });
        });
    }
    
    addGold(amount) {
        this.gold += Math.floor(amount);
        this.goldText.setText(`Gold: ${this.gold}`);
    }
    
    updateHealthBar() {
        const percent = this.castleHealth / this.maxCastleHealth;
        this.healthBarFill.width = 98 * percent;
        
        if (percent < 0.3) {
            this.healthBarFill.fillColor = 0xff0000;
        } else if (percent < 0.6) {
            this.healthBarFill.fillColor = 0xffaa00;
        } else {
            this.healthBarFill.fillColor = 0x00ff00;
        }
    }
    
    gameOver() {
        this.gameState = 'gameover';
        this.audio.playGameOverSound();
        this.triggerGameplayStop();
        
        this.time.delayedCall(1000, () => {
            this.scene.start('GameOver', { gold: this.gold, wave: this.wave });
        });
    }
    
    triggerGameplayStart() {
        if (typeof window.CrazyGames !== 'undefined' && window.CrazyGames.SDK) {
            try {
                window.CrazyGames.SDK.gameplayStart();
            } catch (e) {
                console.log('CrazyGames SDK gameplayStart failed (likely localhost):', e);
            }
        }
    }
    
    triggerGameplayStop() {
        if (typeof window.CrazyGames !== 'undefined' && window.CrazyGames.SDK) {
            try {
                window.CrazyGames.SDK.gameplayStop();
            } catch (e) {
                console.log('CrazyGames SDK gameplayStop failed (likely localhost):', e);
            }
        }
    }
}

