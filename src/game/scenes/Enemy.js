export class Enemy {
    constructor(scene, x, y, type = 'runner') {
        this.scene = scene;
        this.type = type;
        this.x = x;
        this.y = y;
        
        // Enemy properties based on type
        this.setupProperties();
        
        // Create graphics
        this.createGraphics();
        
        // Create physics body
        this.createPhysicsBody();
        
        // Health
        this.health = this.maxHealth;
        this.isDead = false;
    }
    
    setupProperties() {
        switch (this.type) {
            case 'runner':
                this.speed = 1.5;
                this.maxHealth = 1;
                this.width = 20;
                this.height = 40;
                this.color = 0x333333;
                this.coinValue = 10;
                this.bodyDensity = 0.001;
                break;
            case 'knight':
                this.speed = 0.8;
                this.maxHealth = 3;
                this.width = 30;
                this.height = 45;
                this.color = 0x666666;
                this.coinValue = 25;
                this.bodyDensity = 0.003;
                break;
            case 'catapult':
                this.speed = 0.3;
                this.maxHealth = 5;
                this.width = 50;
                this.height = 40;
                this.color = 0x8b4513;
                this.coinValue = 50;
                this.bodyDensity = 0.005;
                break;
        }
    }
    
    createGraphics() {
        this.graphics = this.scene.add.graphics();
        this.draw();
    }
    
    draw() {
        this.graphics.clear();
        
        const w = this.width;
        const h = this.height;
        
        // Body
        this.graphics.fillStyle(this.color, 1);
        
        if (this.type === 'runner') {
            // Stick figure style
            this.graphics.lineStyle(3, this.color, 1);
            // Head
            this.graphics.strokeCircle(0, -h/2 - 10, 8);
            // Body
            this.graphics.lineBetween(0, -h/2, 0, 0);
            // Arms
            this.graphics.lineBetween(0, -h/2 + 5, -10, -h/2 + 15);
            this.graphics.lineBetween(0, -h/2 + 5, 10, -h/2 + 15);
            // Legs
            this.graphics.lineBetween(0, 0, -8, h/2);
            this.graphics.lineBetween(0, 0, 8, h/2);
        } else if (this.type === 'knight') {
            // Armored figure with shield
            this.graphics.fillRect(-w/2, -h/2, w, h);
            // Helmet
            this.graphics.fillStyle(0x444444, 1);
            this.graphics.fillRect(-w/3, -h/2 - 15, w/1.5, 15);
            // Shield
            this.graphics.fillStyle(0x888888, 1);
            this.graphics.fillRect(w/2, -h/3, 8, h/1.5);
        } else if (this.type === 'catapult') {
            // Catapult base
            this.graphics.fillRect(-w/2, -h/4, w, h/2);
            // Arm
            this.graphics.fillRect(-2, -h/2, 4, h);
            // Bucket
            this.graphics.fillStyle(0x654321, 1);
            this.graphics.fillRect(-10, -h - 5, 20, 10);
        }
        
        // Health bar
        if (this.health < this.maxHealth) {
            const healthPercent = this.health / this.maxHealth;
            this.graphics.fillStyle(0xff0000, 1);
            this.graphics.fillRect(-w/2, -h/2 - 25, w, 5);
            this.graphics.fillStyle(0x00ff00, 1);
            this.graphics.fillRect(-w/2, -h/2 - 25, w * healthPercent, 5);
        }
    }
    
    createPhysicsBody() {
        this.body = this.scene.matter.bodies.rectangle(
            this.x,
            this.y,
            this.width,
            this.height,
            {
                density: this.bodyDensity,
                friction: 0.8,
                frictionStatic: 1,
                restitution: 0.1,
                label: 'enemy',
                isStatic: false
            }
        );
        
        this.scene.matter.world.add(this.body);
        
        // Sync graphics with body
        this.updatePosition();
    }
    
    update() {
        if (this.isDead) return;
        
        // Move towards player castle
        const targetX = 200; // Castle position
        const direction = targetX < this.x ? -1 : 1;
        
        this.scene.matter.body.setVelocity(this.body, {
            x: this.speed * direction,
            y: this.body.velocity.y
        });
        
        this.updatePosition();
    }
    
    updatePosition() {
        this.x = this.body.position.x;
        this.y = this.body.position.y;
        this.graphics.setPosition(this.x, this.y);
        this.graphics.setRotation(this.body.angle);
    }
    
    takeDamage(amount) {
        this.health -= amount;
        this.draw();
        
        if (this.health <= 0) {
            this.die();
        }
    }
    
    die() {
        this.isDead = true;
        
        // Spawn coins
        this.spawnCoins();
        
        // Death effect
        this.scene.createDeathEffect(this.x, this.y);
        
        // Remove physics body
        this.scene.matter.world.remove(this.body);
        
        // Remove graphics with animation
        this.scene.tweens.add({
            targets: this.graphics,
            alpha: 0,
            scale: 0.5,
            duration: 300,
            onComplete: () => this.graphics.destroy()
        });
    }
    
    spawnCoins() {
        const coinCount = Math.ceil(this.coinValue / 10);
        
        for (let i = 0; i < coinCount; i++) {
            const coin = this.scene.add.circle(
                this.x + (Math.random() - 0.5) * 30,
                this.y + (Math.random() - 0.5) * 30,
                8,
                0xffd700
            );
            
            coin.setStrokeStyle(2, 0xb8860b, 1);
            
            // Animate coin
            this.scene.tweens.add({
                targets: coin,
                y: coin.y - 30,
                alpha: 0,
                duration: 1000 + i * 100,
                onComplete: () => {
                    this.scene.addGold(this.coinValue / coinCount);
                    coin.destroy();
                }
            });
        }
        
        // Play coin sound
        this.scene.audio?.playCoinSound();
    }
    
    destroy() {
        if (!this.isDead) {
            this.scene.matter.world.remove(this.body);
        }
        this.graphics.destroy();
    }
}
