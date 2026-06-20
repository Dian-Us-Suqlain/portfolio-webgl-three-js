import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/* =========================================================================
   The dusk world — a realistic, PBR-lit torii at dusk with GPU sakura.
   Shared by the portfolio (main.js) and the text-free immersive view.

   createScene(canvas, {
     cinematic,           // true → camera auto-tours every angle, ignores setShot
     onProgress(pct),     // boot progress 0..100
     onReady(),           // fired once the first frame is on screen
     onFps(fps),          // ~2x/sec fps readout
   }) → { setShot(i), setAutoCam(bool), shots }
   ========================================================================= */
export function createScene(canvas, opts = {}) {
  const { cinematic = false, onProgress, onReady, onFps } = opts;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1f1138, 0.016);

  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 400);
  camera.position.set(0, 4.2, 18);

  /* ---- Materials: physically-based painted surfaces lit by the sky ---- */
  function pbr(color, { roughness = 0.62, metalness = 0.0, env = 1.0 } = {}) {
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness,
      metalness,
      envMapIntensity: env,
    });
  }
  const woodMat = (color) => pbr(color, { roughness: 0.66, metalness: 0.04 });
  function shadowed(mesh) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /* ---- Dusk sky: gradient + sun disk + twinkling stars ---- */
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(180, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x241047) },
        uMid: { value: new THREE.Color(0xc14a8f) },
        uHorizon: { value: new THREE.Color(0xffcf7a) },
        uSunDir: { value: new THREE.Vector3(0.35, 0.12, -1).normalize() },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        uniform vec3 uTop, uMid, uHorizon, uSunDir;
        uniform float uTime;

        float hash(vec3 p){ p = fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }

        void main() {
          vec3 dir = normalize(vDir);
          float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.40, h));
          col = mix(col, uTop, smoothstep(0.38, 0.92, h));
          col += vec3(1.0, 0.55, 0.32) * pow(1.0 - abs(dir.y), 6.0) * 0.28;

          float s = max(dot(dir, normalize(uSunDir)), 0.0);
          col += vec3(1.0, 0.84, 0.58) * pow(s, 9.0) * 1.0;
          col += vec3(1.0, 0.78, 0.55) * pow(s, 60.0) * 1.6;
          col += vec3(1.0, 0.92, 0.8) * smoothstep(0.9975, 0.9990, s) * 3.0;

          float starField = step(0.9965, hash(floor(dir * 320.0)));
          float tw = 0.6 + 0.4 * sin(uTime * 3.0 + hash(floor(dir*180.0)) * 30.0);
          col += vec3(0.9, 0.92, 1.0) * starField * tw * smoothstep(0.45, 0.9, h);

          float band = sin(dir.y * 26.0 + sin(dir.x * 3.0 + uTime * 0.04) * 2.0);
          col += vec3(0.06, 0.04, 0.07) * smoothstep(0.75, 1.0, band) * (1.0 - h);

          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  );
  scene.add(sky);

  /* ---- Image-based lighting baked from the sky ---- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const skyForEnv = new THREE.Mesh(sky.geometry, sky.material.clone());
  skyForEnv.material.uniforms = sky.material.uniforms;
  envScene.add(skyForEnv);
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();

  /* ---- Lighting: warm sun key (soft shadows) + cool fill ---- */
  const key = new THREE.DirectionalLight(0xffe0b0, 3.0);
  key.position.set(7, 11, -9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 60;
  key.shadow.camera.left = -16;
  key.shadow.camera.right = 16;
  key.shadow.camera.top = 18;
  key.shadow.camera.bottom = -6;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0xffc1dd, 0x1a1030, 0.55));
  scene.add(new THREE.AmbientLight(0x5a3f7a, 0.25));

  /* ---- The torii gate ---- */
  const torii = new THREE.Group();
  const RED = 0xe24a4a;
  const DARK = 0x3a1530;

  function pillar(x) {
    const m = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 9, 18), woodMat(RED)));
    m.position.set(x, 4.5, 0);
    return m;
  }
  torii.add(pillar(-4), pillar(4));

  const lacquer = pbr(DARK, { roughness: 0.32, metalness: 0.1, env: 1.3 });
  const kasagi = shadowed(new THREE.Mesh(new THREE.BoxGeometry(12, 0.9, 1.4), lacquer));
  kasagi.position.set(0, 9.4, 0);
  torii.add(kasagi);

  const shimaki = shadowed(new THREE.Mesh(new THREE.BoxGeometry(11, 0.55, 1.0), woodMat(RED)));
  shimaki.position.set(0, 8.7, 0);
  torii.add(shimaki);

  const nuki = shadowed(new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.7, 0.9), woodMat(RED)));
  nuki.position.set(0, 6.8, 0);
  torii.add(nuki);

  const plaque = shadowed(
    new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.3, 0.4), pbr(0xf2e4c4, { roughness: 0.5 }))
  );
  plaque.position.set(0, 8.0, 0.1);
  torii.add(plaque);

  torii.position.y = -4;
  scene.add(torii);

  /* ---- Wet, glossy ground that mirrors the sky & catches shadows ---- */
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(160, 96),
    new THREE.MeshStandardMaterial({
      color: 0x161029,
      roughness: 0.2,
      metalness: 0.78,
      envMapIntensity: 1.1,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -4.05;
  ground.receiveShadow = true;
  scene.add(ground);

  for (let i = 0; i < 9; i++) {
    const stone = shadowed(
      new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.25, 16), pbr(0x4a3a6e, { roughness: 0.78 }))
    );
    stone.position.set((Math.random() - 0.5) * 0.6, -3.95, 6 + i * 2.2);
    stone.scale.set(1, 1, 1.3);
    scene.add(stone);
  }

  /* ---- Distant layered hills ---- */
  function hill(z, height, width, color) {
    const shape = new THREE.Shape();
    shape.moveTo(-width, 0);
    const segs = 14;
    for (let i = 0; i <= segs; i++) {
      const x = -width + (i / segs) * width * 2;
      const n = Math.sin(i * 1.3 + z) * 0.5 + Math.sin(i * 0.6) * 0.5;
      shape.lineTo(x, height * (0.55 + 0.45 * n));
    }
    shape.lineTo(width, 0);
    const mesh = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshBasicMaterial({ color, fog: true })
    );
    mesh.position.set(0, -4.05, z);
    return mesh;
  }
  scene.add(hill(-55, 18, 90, 0x3a2150));
  scene.add(hill(-42, 13, 80, 0x2c1840));
  scene.add(hill(-30, 9, 70, 0x20102f));

  /* ---- GPU-animated sakura ---- */
  const PETALS = 900;
  const petalGeo = new THREE.PlaneGeometry(0.32, 0.22);
  const aOffset = new Float32Array(PETALS * 3);
  const aPhase = new Float32Array(PETALS);
  const aSpeed = new Float32Array(PETALS);
  const aScale = new Float32Array(PETALS);
  for (let i = 0; i < PETALS; i++) {
    aOffset[i * 3 + 0] = (Math.random() - 0.5) * 60;
    aOffset[i * 3 + 1] = Math.random() * 40;
    aOffset[i * 3 + 2] = (Math.random() - 0.5) * 60;
    aPhase[i] = Math.random() * Math.PI * 2;
    aSpeed[i] = 0.6 + Math.random() * 0.9;
    aScale[i] = 0.6 + Math.random() * 0.9;
  }
  const petalInst = new THREE.InstancedBufferGeometry().copy(petalGeo);
  petalInst.instanceCount = PETALS;
  petalInst.setAttribute("aOffset", new THREE.InstancedBufferAttribute(aOffset, 3));
  petalInst.setAttribute("aPhase", new THREE.InstancedBufferAttribute(aPhase, 1));
  petalInst.setAttribute("aSpeed", new THREE.InstancedBufferAttribute(aSpeed, 1));
  petalInst.setAttribute("aScale", new THREE.InstancedBufferAttribute(aScale, 1));

  const petalMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(0xffd9ec) },
      uColorB: { value: new THREE.Color(0xff8ec0) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aScale;
      uniform float uTime;
      varying vec2 vUv;
      varying float vShade;

      mat3 rot(vec3 a, float c){
        float s = sin(c), k = cos(c);
        float t = 1.0 - k;
        return mat3(
          t*a.x*a.x+k,      t*a.x*a.y-s*a.z,  t*a.x*a.z+s*a.y,
          t*a.x*a.y+s*a.z,  t*a.y*a.y+k,      t*a.y*a.z-s*a.x,
          t*a.x*a.z-s*a.y,  t*a.y*a.z+s*a.x,  t*a.z*a.z+k
        );
      }
      void main(){
        vUv = uv;
        float t = uTime * aSpeed;
        float y = mod(aOffset.y - t * 1.6, 40.0) - 8.0;
        float sway = sin(t * 1.2 + aPhase) * 1.6;
        float drift = cos(t * 0.6 + aPhase) * 1.2;
        vec3 center = vec3(aOffset.x + sway, y, aOffset.z + drift);

        mat3 spin = rot(normalize(vec3(0.6, 1.0, 0.3)), t * 2.0 + aPhase);
        vec3 local = spin * (position * aScale);
        vShade = clamp(local.y * 0.6 + 0.6, 0.35, 1.0);

        vec4 mv = modelViewMatrix * vec4(center + local, 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vShade;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      void main(){
        vec2 p = vUv - 0.5;
        float notch = smoothstep(0.0, 0.18, abs(p.x) - (0.36 - p.y * 0.3));
        float d = length(p * vec2(1.7, 2.2));
        float a = smoothstep(0.5, 0.32, d) * (1.0 - notch * 0.6);
        if (a < 0.05) discard;
        vec3 col = mix(uColorB, uColorA, vUv.y) * vShade;
        gl_FragColor = vec4(col, a);
      }`,
  });
  const sakura = new THREE.Mesh(petalInst, petalMat);
  sakura.frustumCulled = false;
  scene.add(sakura);

  /* ---- Spirit motes ---- */
  const MOTES = 220;
  const motePos = new Float32Array(MOTES * 3);
  const moteSeed = new Float32Array(MOTES);
  for (let i = 0; i < MOTES; i++) {
    motePos[i * 3 + 0] = (Math.random() - 0.5) * 50;
    motePos[i * 3 + 1] = Math.random() * 20 - 2;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 50;
    moteSeed[i] = Math.random() * 100;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute("aSeed", new THREE.BufferAttribute(moteSeed, 1));
  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uSize: { value: innerHeight * 0.06 } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uSize;
      varying float vTw;
      void main(){
        vec3 p = position;
        p.y += sin(uTime * 0.4 + aSeed) * 1.4;
        p.x += cos(uTime * 0.3 + aSeed * 1.3) * 1.0;
        vTw = 0.5 + 0.5 * sin(uTime * 2.0 + aSeed * 5.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (1.0 / -mv.z) * (0.6 + vTw * 0.6);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vTw;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vec3(1.0, 0.85, 0.95) * (0.4 + vTw), a * vTw);
      }`,
  });
  scene.add(new THREE.Points(moteGeo, moteMat));

  /* ---- Post-processing ---- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.5, 0.88);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  /* ---- Camera shots ---- */
  const SHOTS = [
    { pos: new THREE.Vector3(0, 4.2, 18), look: new THREE.Vector3(0, 2.5, 0) },
    { pos: new THREE.Vector3(-8.5, 3.0, 11), look: new THREE.Vector3(0, 3.6, 0) },
    { pos: new THREE.Vector3(7.5, 6.5, 13), look: new THREE.Vector3(0, 2.2, 0) },
    { pos: new THREE.Vector3(-5.5, 1.4, 12), look: new THREE.Vector3(0, 4.2, 0) },
    { pos: new THREE.Vector3(0, 7.5, 21), look: new THREE.Vector3(0, 1.2, 0) },
  ];
  let shot = 0;
  let autoCam = true;
  const pointer = new THREE.Vector2(0, 0);
  const camPos = camera.position.clone();
  const camLook = SHOTS[0].look.clone();

  addEventListener("pointermove", (e) => {
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
  });

  /* ---- Render loop ---- */
  const clock = new THREE.Clock();
  let progress = 0;
  let ready = false;
  let frames = 0;
  let fpsTimer = 0;
  // cinematic tour pacing
  const HOLD = 7; // seconds per angle

  function tick() {
    const dt = clock.getDelta();
    const t = clock.elapsedTime;

    if (progress < 100) {
      progress = Math.min(100, progress + dt * 90);
      onProgress && onProgress(progress);
    }

    sky.material.uniforms.uTime.value = t;
    petalMat.uniforms.uTime.value = t;
    moteMat.uniforms.uTime.value = t;
    torii.rotation.y = Math.sin(t * 0.06) * 0.04;

    // In cinematic mode the camera tours every angle by itself.
    if (cinematic) shot = Math.floor(t / HOLD) % SHOTS.length;

    const shotDef = SHOTS[shot];
    const orbit = autoCam ? Math.sin(t * 0.08) * (cinematic ? 3.0 : 2.2) : 0;
    const target = shotDef.pos.clone();
    target.x += orbit + pointer.x * (cinematic ? 0.8 : 1.6);
    target.y += -pointer.y * (cinematic ? 0.5 : 1.0);
    camPos.lerp(target, 1 - Math.pow(cinematic ? 0.02 : 0.001, dt));
    camLook.lerp(shotDef.look, 1 - Math.pow(0.002, dt));
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    composer.render();

    if (!ready) {
      ready = true;
      onReady && onReady();
    }

    frames++;
    fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      onFps && onFps(Math.round(frames / fpsTimer));
      frames = 0;
      fpsTimer = 0;
    }
    requestAnimationFrame(tick);
  }
  tick();

  addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    composer.setSize(innerWidth, innerHeight);
    moteMat.uniforms.uSize.value = innerHeight * 0.06;
  });

  return {
    setShot(i) {
      if (!cinematic) shot = Math.max(0, Math.min(SHOTS.length - 1, i));
    },
    setAutoCam(v) {
      autoCam = !!v;
    },
    shots: SHOTS.length,
  };
}
