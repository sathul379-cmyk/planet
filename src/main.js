
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Planet } from './Planet.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 2000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
document.body.appendChild(renderer.domElement);

// Stars
const starGeo = new THREE.BufferGeometry();
const starCount = 5000;
const starPos = new Float32Array(starCount * 3);
for(let i=0; i<starCount*3; i++) {
    starPos[i] = (Math.random() - 0.5) * 1000;
}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({color: 0xffffff, size: 0.5});
const stars = new THREE.Points(starGeo, starMat);
scene.add(stars);

// Planet
const planet = new Planet(scene);

// Lights
const ambientLight = new THREE.AmbientLight(0x111111);
scene.add(ambientLight);
const sunLight = new THREE.DirectionalLight(0xffffff, 1.5);
sunLight.position.set(50, 30, 50);
scene.add(sunLight);

// Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 12;
controls.maxDistance = 100;
camera.position.set(0, 0, 30);

// Player Toggle
let isPlayerMode = false;
const playerObj = new THREE.Object3D();
scene.add(playerObj);

window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP') {
        isPlayerMode = !isPlayerMode;
        if (isPlayerMode) {
            controls.enabled = false;
            const dir = camera.position.clone().normalize();
            playerObj.position.copy(dir.multiplyScalar(planet.radius + 1.0));
            playerObj.lookAt(0,0,0);
        } else {
            controls.enabled = true;
        }
    }
});

const clock = new THREE.Clock();
function animate() {
    requestAnimationFrame(animate);
    const time = clock.getElapsedTime();
    planet.update(time);
    controls.update();
    renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
