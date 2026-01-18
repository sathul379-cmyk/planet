
import * as THREE from 'three';
import { PlanetVertex, PlanetFragment, AtmosphereVertex, AtmosphereFragment, CloudVertex, CloudFragment, AuroraVertex, AuroraFragment } from './Shaders.js';

export class Planet {
    constructor(scene) {
        this.scene = scene;
        this.radius = 10;
        this.mesh = null;
        this.atmosphere = null;
        this.clouds = null;
        this.aurora = null;
        this.moon = null;
        this.init();
    }

    init() {
        // 1. Planet
        const geometry = new THREE.IcosahedronGeometry(this.radius, 128);
        const material = new THREE.ShaderMaterial({
            vertexShader: PlanetVertex,
            fragmentShader: PlanetFragment,
            uniforms: { uTime: { value: 0 } }
        });
        this.mesh = new THREE.Mesh(geometry, material);
        this.scene.add(this.mesh);
        
        // 2. Atmosphere
        const atmoGeometry = new THREE.IcosahedronGeometry(this.radius * 1.2, 64);
        const atmoMaterial = new THREE.ShaderMaterial({
            vertexShader: AtmosphereVertex,
            fragmentShader: AtmosphereFragment,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            transparent: true
        });
        this.atmosphere = new THREE.Mesh(atmoGeometry, atmoMaterial);
        this.scene.add(this.atmosphere);
        
        // 3. Clouds
        const cloudGeo = new THREE.IcosahedronGeometry(this.radius * 1.05, 64);
        const cloudMat = new THREE.ShaderMaterial({
            vertexShader: CloudVertex,
            fragmentShader: CloudFragment,
            uniforms: { uTime: { value: 0 } },
            transparent: true,
            side: THREE.DoubleSide
        });
        this.clouds = new THREE.Mesh(cloudGeo, cloudMat);
        this.scene.add(this.clouds);
        
        // 4. Aurora
        const auroraGeo = new THREE.IcosahedronGeometry(this.radius * 1.1, 64);
        const auroraMat = new THREE.ShaderMaterial({
            vertexShader: AuroraVertex,
            fragmentShader: AuroraFragment,
            uniforms: { uTime: { value: 0 } },
            transparent: true,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
        });
        this.aurora = new THREE.Mesh(auroraGeo, auroraMat);
        this.scene.add(this.aurora);
        
        // 5. Moon
        const moonGeo = new THREE.IcosahedronGeometry(2, 32);
        const moonMat = new THREE.MeshStandardMaterial({
            color: 0x888888,
            roughness: 0.9
        });
        this.moon = new THREE.Mesh(moonGeo, moonMat);
        this.scene.add(this.moon);
        this.moon.position.set(30, 10, 0);
    }
    
    update(time) {
        if (this.mesh) this.mesh.material.uniforms.uTime.value = time;
        if (this.clouds) {
            this.clouds.material.uniforms.uTime.value = time;
            this.clouds.rotation.y = time * 0.05;
        }
        if (this.aurora) {
            this.aurora.material.uniforms.uTime.value = time;
        }
        if (this.moon) {
            const r = 40;
            this.moon.position.x = r * Math.cos(time * 0.1);
            this.moon.position.z = r * Math.sin(time * 0.1);
            this.moon.rotation.y = time * 0.2;
        }
    }
}
