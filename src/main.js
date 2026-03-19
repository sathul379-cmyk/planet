import './styles.css';

const MODEL_CONFIGS = {
  atlas58: {
    name: 'Atlas-58',
    tagline: 'A compact image-only latent diffusion model for realistic 512px generation.',
    target: 'Unconditional + retrieval-free image synthesis from image-only training data.',
    params: [
      { label: 'Patch VAE encoder/decoder', value: 11.8 },
      { label: 'Latent diffusion U-Net trunk', value: 34.2 },
      { label: 'Cross-scale attention + timestep stack', value: 7.6 },
      { label: 'Noise predictor heads', value: 2.9 },
      { label: 'EMA / normalization / embeddings', value: 1.5 }
    ],
    notes: [
      'Uses image-only training: no text encoder, no external caption model, no retrieval system.',
      'Learns a 4-channel 64×64 latent for 512×512 decoding.',
      'Focuses capacity on denoising depth, anti-aliased downsampling, and strong perceptual reconstruction.'
    ],
    dataset: '80M curated images with crop consistency filtering and near-duplicate removal.',
    objective: 'v-parameterized diffusion with SNR weighting, patch adversarial VAE loss, and self-distilled EMA guidance.'
  }
};

const app = document.querySelector('#app');
const initialState = {
  seed: 17,
  guidance: 4.2,
  detail: 0.68,
  temperature: 0.45,
  resolution: 512,
  sampleCount: 4,
  config: 'atlas58'
};

const state = { ...initialState };

app.innerHTML = `
  <div class="shell">
    <header class="hero">
      <div>
        <p class="eyebrow">Compact Generative Vision Model</p>
        <h1>Atlas-58 image generator</h1>
        <p class="lede">
          A browser-based concept demo for a <strong>~58M-parameter</strong>, image-only generative model that aims for realistic outputs
          without relying on anything except image training data.
        </p>
      </div>
      <div class="hero-card">
        <span class="pill">58.0M params</span>
        <span class="pill">image-only training</span>
        <span class="pill">latent diffusion</span>
        <span class="pill">512px native target</span>
      </div>
    </header>

    <main class="grid">
      <section class="panel controls-panel">
        <h2>Model controls</h2>
        <div class="control-list">
          <label>
            <span>Seed</span>
            <input id="seed" type="range" min="1" max="999" step="1" value="${state.seed}" />
            <output id="seedValue">${state.seed}</output>
          </label>
          <label>
            <span>Guidance strength</span>
            <input id="guidance" type="range" min="1.5" max="8" step="0.1" value="${state.guidance}" />
            <output id="guidanceValue">${state.guidance.toFixed(1)}</output>
          </label>
          <label>
            <span>Detail emphasis</span>
            <input id="detail" type="range" min="0.2" max="1" step="0.01" value="${state.detail}" />
            <output id="detailValue">${Math.round(state.detail * 100)}%</output>
          </label>
          <label>
            <span>Sampling temperature</span>
            <input id="temperature" type="range" min="0.1" max="0.9" step="0.01" value="${state.temperature}" />
            <output id="temperatureValue">${state.temperature.toFixed(2)}</output>
          </label>
        </div>

        <div class="button-row">
          <button id="reroll">Reroll samples</button>
          <button id="reset" class="secondary">Reset baseline</button>
        </div>

        <div class="spec-card" id="specCard"></div>
      </section>

      <section class="panel viewer-panel">
        <div class="viewer-header">
          <div>
            <h2>Generated sample simulator</h2>
            <p>
              Visualizes the kind of outputs a small latent model would target: coherent lighting, texture hierarchy,
              and a low-frequency composition prior.
            </p>
          </div>
          <div class="resolution-tag">${state.resolution} × ${state.resolution}</div>
        </div>
        <div class="canvas-grid" id="canvasGrid"></div>
      </section>

      <section class="panel architecture-panel">
        <h2>58M parameter budget</h2>
        <div id="paramBars" class="bars"></div>
        <div class="metrics">
          <article>
            <span>Training objective</span>
            <strong id="objectiveText"></strong>
          </article>
          <article>
            <span>Dataset recipe</span>
            <strong id="datasetText"></strong>
          </article>
        </div>
      </section>

      <section class="panel blueprint-panel">
        <h2>Why this shape works at small scale</h2>
        <div class="blueprint">
          <article>
            <h3>1. Aggressive latent compression</h3>
            <p>Compress pixels into a learned latent so the denoiser spends most of its compute on structure, edges, and material cues.</p>
          </article>
          <article>
            <h3>2. Deep but narrow denoiser</h3>
            <p>Keep width modest, then buy realism with more residual depth, cross-scale skip paths, and stable normalization.</p>
          </article>
          <article>
            <h3>3. Image-only realism</h3>
            <p>Remove text conditioning entirely and spend the budget on reconstruction, anti-duplication filtering, and stronger decoder fidelity.</p>
          </article>
          <article>
            <h3>4. Realistic training loop</h3>
            <p>Train VAE first, then diffusion, then distill the sampler to fewer steps so a compact model can still feel practical.</p>
          </article>
        </div>
      </section>
    </main>
  </div>
`;

const specCard = document.querySelector('#specCard');
const paramBars = document.querySelector('#paramBars');
const objectiveText = document.querySelector('#objectiveText');
const datasetText = document.querySelector('#datasetText');
const canvasGrid = document.querySelector('#canvasGrid');

function mulberry32(seed) {
  return function random() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function softCircle(ctx, x, y, radius, hue, saturation, lightness, alpha = 1) {
  const gradient = ctx.createRadialGradient(x, y, radius * 0.1, x, y, radius);
  gradient.addColorStop(0, `hsla(${hue}, ${saturation}%, ${lightness}%, ${alpha})`);
  gradient.addColorStop(1, `hsla(${hue}, ${saturation}%, ${lightness}%, 0)`);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawSample(canvas, index) {
  const ctx = canvas.getContext('2d');
  const random = mulberry32(state.seed * 100 + index * 13);
  const size = 320;
  canvas.width = size;
  canvas.height = size;

  const hue = Math.floor(lerp(195, 320, random()));
  const sky = ctx.createLinearGradient(0, 0, size, size);
  sky.addColorStop(0, `hsl(${hue}, 57%, ${lerp(12, 24, random())}%)`);
  sky.addColorStop(1, `hsl(${(hue + 60) % 360}, 52%, ${lerp(42, 66, random())}%)`);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 18; i += 1) {
    const x = random() * size;
    const y = random() * size;
    const radius = lerp(20, 120, random()) * (0.4 + state.temperature);
    const alpha = lerp(0.1, 0.35, random()) * (0.8 + state.detail * 0.5);
    softCircle(ctx, x, y, radius, (hue + i * 7) % 360, 70, 70, alpha);
  }

  const horizon = lerp(size * 0.4, size * 0.74, random());
  for (let layer = 0; layer < 4; layer += 1) {
    ctx.beginPath();
    ctx.moveTo(0, size);
    ctx.lineTo(0, horizon);
    const peaks = 7 + layer * 3;
    for (let i = 0; i <= peaks; i += 1) {
      const x = (size / peaks) * i;
      const offset = Math.sin(i * 0.9 + random() * 3) * 20;
      const roughness = lerp(18, 64, state.detail) * (layer + 1) * 0.36;
      const y = horizon - layer * 16 - random() * roughness + offset;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(size, size);
    ctx.closePath();
    ctx.fillStyle = `hsla(${(hue + layer * 11) % 360}, ${20 + layer * 6}%, ${18 + layer * 10}%, ${0.92 - layer * 0.17})`;
    ctx.fill();
  }

  const subjectX = lerp(size * 0.24, size * 0.76, random());
  const subjectY = lerp(size * 0.38, size * 0.66, random());
  const glowRadius = lerp(28, 70, state.guidance / 8) * (1 + random() * 0.25);
  softCircle(ctx, subjectX, subjectY, glowRadius, (hue + 180) % 360, 95, 80, 0.55);

  ctx.save();
  ctx.translate(subjectX, subjectY);
  ctx.rotate(lerp(-0.4, 0.4, random()));
  const w = lerp(40, 110, random()) * (0.65 + state.detail * 0.6);
  const h = lerp(50, 140, random()) * (0.65 + state.detail * 0.55);
  const subjectGrad = ctx.createLinearGradient(-w, -h, w, h);
  subjectGrad.addColorStop(0, `hsla(${(hue + 160) % 360}, 80%, 80%, 0.95)`);
  subjectGrad.addColorStop(1, `hsla(${(hue + 230) % 360}, 56%, 32%, 0.9)`);
  ctx.fillStyle = subjectGrad;
  ctx.beginPath();
  ctx.roundRect(-w * 0.35, -h * 0.5, w * 0.7, h, 24);
  ctx.fill();
  ctx.restore();

  for (let i = 0; i < 1200; i += 1) {
    const x = random() * size;
    const y = random() * size;
    const alpha = (random() ** 3) * 0.16 * (0.6 + state.detail * 0.8);
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.fillRect(x, y, 1, 1);
  }

  ctx.globalCompositeOperation = 'soft-light';
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = `hsla(${(hue + i * 15) % 360}, 90%, 60%, 0.035)`;
    ctx.fillRect(0, (size / 12) * i, size, size / 18);
  }
  ctx.globalCompositeOperation = 'source-over';
}

function renderSpec() {
  const config = MODEL_CONFIGS[state.config];
  const total = config.params.reduce((sum, item) => sum + item.value, 0).toFixed(1);

  specCard.innerHTML = `
    <h3>${config.name}</h3>
    <p>${config.tagline}</p>
    <ul>
      <li><strong>Mission:</strong> ${config.target}</li>
      <li><strong>Total parameters:</strong> ${total}M</li>
      ${config.notes.map((note) => `<li>${note}</li>`).join('')}
    </ul>
  `;

  paramBars.innerHTML = config.params
    .map((item) => `
      <div class="bar-row">
        <div>
          <span>${item.label}</span>
          <strong>${item.value.toFixed(1)}M</strong>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${(item.value / Number(total)) * 100}%"></div>
        </div>
      </div>
    `)
    .join('');

  objectiveText.textContent = config.objective;
  datasetText.textContent = config.dataset;
}

function renderCanvases() {
  canvasGrid.innerHTML = '';
  for (let i = 0; i < state.sampleCount; i += 1) {
    const frame = document.createElement('figure');
    frame.className = 'sample-frame';
    const canvas = document.createElement('canvas');
    drawSample(canvas, i);
    const caption = document.createElement('figcaption');
    caption.textContent = `sample_${state.seed}_${i + 1}.png`;
    frame.append(canvas, caption);
    canvasGrid.append(frame);
  }
}

function bindRange(id, formatter = (value) => value) {
  const input = document.querySelector(`#${id}`);
  const output = document.querySelector(`#${id}Value`);
  input.addEventListener('input', () => {
    state[id] = Number(input.value);
    output.textContent = formatter(state[id]);
    renderCanvases();
  });
}

bindRange('seed');
bindRange('guidance', (value) => value.toFixed(1));
bindRange('detail', (value) => `${Math.round(value * 100)}%`);
bindRange('temperature', (value) => value.toFixed(2));

document.querySelector('#reroll').addEventListener('click', () => {
  state.seed = Math.min(999, state.seed + 37);
  document.querySelector('#seed').value = state.seed;
  document.querySelector('#seedValue').textContent = state.seed;
  renderCanvases();
});

document.querySelector('#reset').addEventListener('click', () => {
  Object.assign(state, initialState);
  ['seed', 'guidance', 'detail', 'temperature'].forEach((key) => {
    document.querySelector(`#${key}`).value = state[key];
  });
  document.querySelector('#seedValue').textContent = state.seed;
  document.querySelector('#guidanceValue').textContent = state.guidance.toFixed(1);
  document.querySelector('#detailValue').textContent = `${Math.round(state.detail * 100)}%`;
  document.querySelector('#temperatureValue').textContent = state.temperature.toFixed(2);
  renderSpec();
  renderCanvases();
});

renderSpec();
renderCanvases();
