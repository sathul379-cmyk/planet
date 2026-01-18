
import { SimplexNoise } from './Utils.js';

export const PlanetVertex = `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vPosition;
varying float vHeight;
uniform float uTime;
${SimplexNoise}

float fbm(vec3 p) {
    float value = 0.0;
    float amplitude = 0.5;
    float frequency = 1.0;
    for (int i = 0; i < 6; i++) {
        value += amplitude * snoise(p * frequency);
        frequency *= 2.0;
        amplitude *= 0.5;
    }
    return value;
}

void main() {
  vUv = uv;
  vNormal = normal;
  
  // Base noise
  float noiseVal = fbm(position * 1.5 + uTime * 0.0); 
  float height = noiseVal;
  
  // Ridged noise for mountains
  if (height > 0.1) {
    height += 0.5 * abs(snoise(position * 4.0));
  }
  
  vHeight = height;
  
  // Displacement
  float displacement = 0.0;
  if (height > 0.0) {
      displacement = height * 0.15; 
  } else {
      displacement = height * 0.02; 
  }

  vec3 newPosition = position + normal * displacement;
  vPosition = newPosition;
  
  gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
}
`;

export const PlanetFragment = `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vPosition;
varying float vHeight;

void main() {
  vec3 deepOcean = vec3(0.0, 0.05, 0.2);
  vec3 shallowOcean = vec3(0.0, 0.2, 0.6);
  vec3 sand = vec3(0.8, 0.76, 0.6);
  vec3 grass = vec3(0.1, 0.5, 0.1);
  vec3 forest = vec3(0.05, 0.3, 0.05);
  vec3 rock = vec3(0.4, 0.35, 0.3);
  vec3 snow = vec3(1.0, 1.0, 1.0);
  
  vec3 color;
  
  // Biome mixing
  if (vHeight < -0.2) {
      color = deepOcean;
  } else if (vHeight < 0.0) {
      color = mix(deepOcean, shallowOcean, (vHeight + 0.2) / 0.2);
  } else if (vHeight < 0.05) {
      color = sand;
  } else if (vHeight < 0.25) {
      color = mix(grass, forest, (vHeight - 0.05) / 0.2);
  } else if (vHeight < 0.5) {
      color = mix(forest, rock, (vHeight - 0.25) / 0.25);
  } else {
      color = mix(rock, snow, (vHeight - 0.5) / 0.3);
  }
  
  // Lighting
  vec3 lightDir = normalize(vec3(5.0, 3.0, 5.0));
  float diff = max(dot(vNormal, lightDir), 0.0);
  
  // Specular
  float specular = 0.0;
  if (vHeight < 0.0) {
     vec3 viewDir = normalize(cameraPosition - vPosition);
     vec3 reflectDir = reflect(-lightDir, vNormal);
     specular = pow(max(dot(viewDir, reflectDir), 0.0), 32.0);
  }
  
  vec3 finalColor = color * (0.2 + 0.8 * diff) + vec3(specular * 0.5);
  gl_FragColor = vec4(finalColor, 1.0);
}
`;

export const AtmosphereVertex = `
varying vec3 vNormal;
void main() {
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const AtmosphereFragment = `
varying vec3 vNormal;
void main() {
  float intensity = pow(0.6 - dot(vNormal, vec3(0, 0, 1.0)), 2.0);
  gl_FragColor = vec4(0.3, 0.6, 1.0, 1.0) * intensity * 1.5;
}
`;

export const CloudVertex = `
varying vec2 vUv;
varying vec3 vNormal;
void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const CloudFragment = `
varying vec2 vUv;
uniform float uTime;
${SimplexNoise}

float fbm(vec3 p) {
    float value = 0.0;
    float amp = 0.5;
    for(int i=0; i<4; i++){
        value += amp * snoise(p);
        p *= 2.0;
        amp *= 0.5;
    }
    return value;
}

void main() {
  vec3 pos = vec3(vUv * 5.0, uTime * 0.05);
  float noise = fbm(pos);
  float opacity = smoothstep(0.4, 0.7, noise);
  if (opacity < 0.1) discard;
  gl_FragColor = vec4(0.95, 0.95, 1.0, opacity * 0.8);
}
`;

export const AuroraVertex = `
varying vec2 vUv;
varying vec3 vNormal;
void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const AuroraFragment = `
varying vec2 vUv;
uniform float uTime;
${SimplexNoise}
void main() {
  float n = snoise(vec3(vUv.x * 20.0, vUv.y * 5.0, uTime * 0.2));
  float polarMask = smoothstep(0.7, 1.0, abs(vUv.y - 0.5) * 2.0);
  if (polarMask < 0.1) discard;
  float strength = smoothstep(0.4, 0.6, n) * polarMask;
  vec3 col = mix(vec3(0.0, 1.0, 0.5), vec3(0.5, 0.0, 1.0), n);
  gl_FragColor = vec4(col, strength * 0.6);
}
`;
