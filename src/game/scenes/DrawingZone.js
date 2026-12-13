export class DrawingZone {
    constructor(scene, x, y, width, height) {
        this.scene = scene;
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        
        this.isDrawing = false;
        this.points = [];
        this.graphics = null;
        
        // Ink system
        this.maxInk = 100;
        this.currentInk = this.maxInk;
        this.inkRegenRate = 0.2;
        this.inkCostPerPoint = 0.5;
        
        // Physics properties
        this.bodyDensity = 0.002;
        this.bodyFriction = 0.5;
        this.bodyRestitution = 0.3;
        
        this.createGraphics();
        this.createInkBar();
        this.setupInput();
    }
    
    createGraphics() {
        // Drawing zone background
        const bg = this.scene.add.rectangle(
            this.x + this.width / 2,
            this.y + this.height / 2,
            this.width,
            this.height,
            0xffffff,
            0.3
        );
        bg.setStrokeStyle(3, 0x333333, 1);
        
        // Grid pattern
        const gridGraphics = this.scene.add.graphics();
        gridGraphics.lineStyle(1, 0xcccccc, 0.5);
        
        const gridSize = 30;
        for (let gx = this.x; gx <= this.x + this.width; gx += gridSize) {
            gridGraphics.lineBetween(gx, this.y, gx, this.y + this.height);
        }
        for (let gy = this.y; gy <= this.y + this.height; gy += gridSize) {
            gridGraphics.lineBetween(this.x, gy, this.x + this.width, gy);
        }
        
        // Label
        this.scene.add.text(
            this.x + this.width / 2,
            this.y + 20,
            'DRAW HERE',
            {
                fontFamily: 'Arial',
                fontSize: 16,
                color: '#666666'
            }
        ).setOrigin(0.5);
    }
    
    createInkBar() {
        const barX = this.x + this.width / 2;
        const barY = this.y + this.height - 30;
        const barWidth = this.width - 40;
        const barHeight = 15;
        
        // Background
        this.inkBarBg = this.scene.add.rectangle(barX, barY, barWidth, barHeight, 0xcccccc);
        this.inkBarBg.setStrokeStyle(2, 0x333333, 1);
        
        // Fill
        this.inkBarFill = this.scene.add.rectangle(
            barX - barWidth / 2 + 2,
            barY,
            barWidth - 4,
            barHeight - 4,
            0x333333
        );
        this.inkBarFill.setOrigin(0, 0.5);
        
        // Label
        this.scene.add.text(barX, barY - 15, 'INK', {
            fontFamily: 'Arial',
            fontSize: 12,
            color: '#333333'
        }).setOrigin(0.5);
    }
    
    setupInput() {
        // Mouse/touch input
        const zone = this.scene.add.rectangle(
            this.x + this.width / 2,
            this.y + this.height / 2,
            this.width,
            this.height,
            0x000000,
            0
        );
        zone.setInteractive();
        
        zone.on('pointerdown', (pointer) => {
            if (this.currentInk > 5) {
                this.startDrawing(pointer.x, pointer.y);
            }
        });
        
        zone.on('pointermove', (pointer) => {
            if (this.isDrawing && this.currentInk > 0) {
                this.addPoint(pointer.x, pointer.y);
            }
        });
        
        zone.on('pointerup', () => {
            this.stopDrawing();
        });
        
        zone.on('pointerout', () => {
            this.stopDrawing();
        });
    }
    
    startDrawing(x, y) {
        this.isDrawing = true;
        this.points = [{ x, y }];
        
        this.graphics = this.scene.add.graphics();
        this.graphics.lineStyle(4, 0x333333, 1);
        this.graphics.beginPath();
        this.graphics.moveTo(x, y);
    }
    
    addPoint(x, y) {
        if (this.currentInk < this.inkCostPerPoint) {
            this.stopDrawing();
            return;
        }
        
        // Check if point is far enough from last point
        const lastPoint = this.points[this.points.length - 1];
        const dist = Math.sqrt((x - lastPoint.x) ** 2 + (y - lastPoint.y) ** 2);
        
        if (dist > 5) {
            this.points.push({ x, y });
            this.graphics.lineTo(x, y);
            this.graphics.strokePath();
            
            this.currentInk -= this.inkCostPerPoint;
            this.updateInkBar();
            
            // Play drawing sound
            this.scene.audio?.playDrawSound();
        }
    }
    
    stopDrawing() {
        if (!this.isDrawing) return;
        
        this.isDrawing = false;
        
        if (this.points.length > 2) {
            this.createPhysicsBody();
        }
        
        if (this.graphics) {
            this.graphics.destroy();
            this.graphics = null;
        }
        
        this.points = [];
    }
    
    createPhysicsBody() {
        // Calculate center and bounds
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        this.points.forEach(p => {
            minX = Math.min(minX, p.x);
            minY = Math.min(minY, p.y);
            maxX = Math.max(maxX, p.x);
            maxY = Math.max(maxY, p.y);
        });
        
        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;
        const width = maxX - minX;
        const height = maxY - minY;
        
        // Create Matter.js body from points
        const adjustedPoints = this.points.map(p => ({
            x: p.x - centerX,
            y: p.y - centerY
        }));
        
        const body = this.scene.matter.bodies.fromVertices(
            centerX,
            centerY,
            [adjustedPoints],
            {
                density: this.bodyDensity,
                friction: this.bodyFriction,
                restitution: this.bodyRestitution,
                label: 'projectile'
            },
            true
        );
        
        // Add visual representation
        const graphics = this.scene.add.graphics();
        graphics.lineStyle(4, 0x333333, 1);
        graphics.beginPath();
        this.points.forEach((p, i) => {
            if (i === 0) graphics.moveTo(p.x, p.y);
            else graphics.lineTo(p.x, p.y);
        });
        graphics.strokePath();
        
        // Sync graphics with physics body
        const container = this.scene.add.container(centerX, centerY);
        container.add(graphics);
        
        // Launch the body towards the battlefield
        const launchVelocity = {
            x: 8 + Math.random() * 4,
            y: -3 - Math.random() * 2
        };
        
        this.scene.matter.body.setVelocity(body, launchVelocity);
        this.scene.matter.body.setAngularVelocity(body, (Math.random() - 0.5) * 0.1);
        
        // Play launch sound
        this.scene.audio?.playLaunchSound();
        
        // Cleanup after some time
        this.scene.time.delayedCall(8000, () => {
            this.scene.matter.world.remove(body);
            container.destroy();
        });
    }
    
    update() {
        // Regenerate ink
        if (!this.isDrawing && this.currentInk < this.maxInk) {
            this.currentInk = Math.min(this.maxInk, this.currentInk + this.inkRegenRate);
            this.updateInkBar();
        }
    }
    
    updateInkBar() {
        const percent = this.currentInk / this.maxInk;
        const barWidth = this.width - 44;
        this.inkBarFill.width = barWidth * percent;
        
        // Change color based on ink level
        if (percent < 0.3) {
            this.inkBarFill.fillColor = 0xff4444;
        } else if (percent < 0.6) {
            this.inkBarFill.fillColor = 0xffaa00;
        } else {
            this.inkBarFill.fillColor = 0x333333;
        }
    }
    
    upgradeMaxInk(amount) {
        this.maxInk += amount;
        this.currentInk = this.maxInk;
        this.updateInkBar();
    }
    
    upgradeInkRegen(amount) {
        this.inkRegenRate += amount;
    }
    
    upgradeWeight(amount) {
        this.bodyDensity += amount;
    }
    
    destroy() {
        if (this.graphics) {
            this.graphics.destroy();
        }
        this.inkBarBg?.destroy();
        this.inkBarFill?.destroy();
    }
}
