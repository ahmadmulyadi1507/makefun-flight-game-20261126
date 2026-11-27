// Drawing only: the world's state and the current screen in, pixels out. A Three.js
// chase view over a procedural valley — the plane in frame, golden rings ahead, balloons
// and peaks to dodge — with a lit DOM instrument panel (altitude, speed, heading, score,
// lives, boost) over the top. The HUD is DOM, so it stays crisp in screenshots.

import * as THREE from '../vendor/three.module.min.js';
import { BALLOON, FONT, LIVES, PALETTE, POOL, RING, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function hash01(index, salt) {
  const s = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function cachedText(element) {
  let value = null;
  return function set(next) {
    if (next !== value) {
      value = next;
      element.textContent = next;
    }
  };
}

export function createRenderer(canvas, world) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe8ff, 150, 1500);

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 6000);
  camera.position.set(0, 16, 12);

  // Sky dome: a gradient sphere that follows the camera, so the horizon is always there.
  const skyGeo = new THREE.SphereGeometry(4200, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(PALETTE.skyTop) },
      horizon: { value: new THREE.Color(PALETTE.skyHorizon) },
    },
    vertexShader: 'varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vPos; uniform vec3 top; uniform vec3 horizon; void main() { float h = normalize(vPos).y * 0.5 + 0.5; gl_FragColor = vec4(mix(horizon, top, smoothstep(0.45, 0.9, h)), 1.0); }',
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.position.set(0, 0, -1800);
  scene.add(sky);

  // Sun: a bright disc high in the sky, plus the light that shapes the valley.
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(90, 32),
    new THREE.MeshBasicMaterial({ color: PALETTE.sun, fog: false }),
  );
  sun.position.set(-900, 700, -2600);
  sun.lookAt(0, 0, 0);
  scene.add(sun);
  const hemi = new THREE.HemisphereLight(0xbfdfff, 0x4c7a45, 0.9);
  scene.add(hemi);
  const dirLight = new THREE.DirectionalLight(0xfff2cc, 1.6);
  dirLight.position.set(-300, 500, 200);
  scene.add(dirLight);

  // The valley floor: one long mesh, displaced and coloured by the world's own height
  // function, so what the renderer shows is exactly what the rules fly over.
  const terrainGeo = new THREE.PlaneGeometry(WORLD.terrainWidth, WORLD.terrainLength, 96, 320);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const low = new THREE.Color(PALETTE.terrainLow);
  const high = new THREE.Color(PALETTE.terrainHigh);
  const rock = new THREE.Color(PALETTE.terrainRock);
  const sand = new THREE.Color(PALETTE.sand);
  const tmpColor = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i) - WORLD.terrainLength / 2 + 100;
    const h = world.terrainHeight(x, z);
    pos.setY(i, h);
    pos.setZ(i, z);
    tmpColor.copy(low).lerp(high, Math.min(1, Math.max(0, h / 18)));
    if (h > 24) tmpColor.lerp(rock, Math.min(1, (h - 24) / 18));
    const riverX = 90 * Math.sin(z * 0.0035 + 2.1);
    if (Math.abs(x - riverX) < 8 && h < 3) tmpColor.copy(sand);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  scene.add(terrain);

  // A flat green base far below, so the world never ends in a void past the strip.
  const base = new THREE.Mesh(
    new THREE.PlaneGeometry(12000, 12000),
    new THREE.MeshLambertMaterial({ color: 0x3e7d44 }),
  );
  base.rotation.x = -Math.PI / 2;
  base.position.set(0, -1.2, -2000);
  scene.add(base);

  // The river: a blue ribbon following its curve through the valley.
  const riverPoints = [];
  for (let z = 100; z >= -3900; z -= 100) {
    riverPoints.push(new THREE.Vector3(90 * Math.sin(z * 0.0035 + 2.1), 1.1, z));
  }
  const riverCurve = new THREE.CatmullRomCurve3(riverPoints);
  const riverGeo = new THREE.TubeGeometry(riverCurve, 80, 6, 6, false);
  riverGeo.scale(1, 0.12, 1);
  const river = new THREE.Mesh(
    riverGeo,
    new THREE.MeshLambertMaterial({ color: PALETTE.river, transparent: true, opacity: 0.9 }),
  );
  scene.add(river);

  // The runway: dark strip with white dashes and threshold bars, right where the plane starts.
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 300),
    new THREE.MeshLambertMaterial({ color: PALETTE.runway }),
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(0, 0.25, -100);
  scene.add(runway);
  const dashGeo = new THREE.BoxGeometry(1.2, 0.1, 12);
  const dashMat = new THREE.MeshBasicMaterial({ color: PALETTE.runwayMark });
  for (let i = 0; i < 9; i += 1) {
    const dash = new THREE.Mesh(dashGeo, dashMat);
    dash.position.set(0, 0.35, 30 - i * 32);
    scene.add(dash);
  }
  // A little hangar and a windsock beside the runway, so the start reads as an airfield.
  const hangar = new THREE.Mesh(
    new THREE.BoxGeometry(18, 8, 14),
    new THREE.MeshLambertMaterial({ color: 0xadb5bd }),
  );
  hangar.position.set(-58, 4, -90);
  scene.add(hangar);
  const hangarRoof = new THREE.Mesh(
    new THREE.CylinderGeometry(7, 7, 18, 12, 1, false, 0, Math.PI),
    new THREE.MeshLambertMaterial({ color: 0x6c757d }),
  );
  hangarRoof.rotation.z = Math.PI / 2;
  hangarRoof.position.set(-58, 8, -90);
  scene.add(hangarRoof);

  // Trees: two instanced meshes (trunks, canopies), scattered off the runway and river.
  const treeCount = 220;
  const trunkGeo = new THREE.CylinderGeometry(0.5, 0.8, 4, 6);
  const topGeo = new THREE.ConeGeometry(3.2, 9, 7);
  const trunkMat = new THREE.MeshLambertMaterial({ color: PALETTE.treeTrunk });
  const topMat = new THREE.MeshLambertMaterial({ color: PALETTE.treeTop });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const tops = new THREE.InstancedMesh(topGeo, topMat, treeCount);
  const dummy = new THREE.Object3D();
  let placed = 0;
  let guard = 0;
  while (placed < treeCount && guard < 4000) {
    guard += 1;
    const x = -240 + hash01(guard, 1) * 480;
    const z = 80 - hash01(guard, 2) * 3900;
    if (Math.abs(x) < 18 && z > -280) continue;
    const riverX = 90 * Math.sin(z * 0.0035 + 2.1);
    if (Math.abs(x - riverX) < 10) continue;
    const h = world.terrainHeight(x, z);
    if (h > 14) continue;
    const s = 0.8 + hash01(guard, 3) * 0.9;
    dummy.position.set(x, h + 2 * s, z);
    dummy.scale.setScalar(s);
    dummy.rotation.y = hash01(guard, 4) * Math.PI * 2;
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    dummy.position.y = h + (2 + 4.5) * s;
    dummy.updateMatrix();
    tops.setMatrixAt(placed, dummy.matrix);
    placed += 1;
  }
  trunks.count = placed;
  tops.count = placed;
  scene.add(trunks);
  scene.add(tops);

  // Clouds: soft white puffs drifting slowly across the sky.
  const clouds = [];
  const cloudMat = new THREE.MeshLambertMaterial({ color: PALETTE.cloud, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 16; i += 1) {
    const group = new THREE.Group();
    const puffs = 3 + Math.floor(hash01(i, 9) * 3);
    for (let j = 0; j < puffs; j += 1) {
      const r = 6 + hash01(i * 10 + j, 13) * 9;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
      puff.position.set((j - puffs / 2) * 9, hash01(i * 10 + j, 17) * 3, hash01(i * 10 + j, 19) * 4);
      puff.scale.y = 0.55;
      group.add(puff);
    }
    group.position.set(-220 + hash01(i, 21) * 440, 62 + hash01(i, 23) * 34, 60 - hash01(i, 25) * 3800);
    scene.add(group);
    clouds.push(group);
  }

  // The plane: a little red-and-white low-wing monoplane, built from primitives.
  const plane = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: PALETTE.planeBody });
  const wingMat = new THREE.MeshLambertMaterial({ color: PALETTE.planeWing });
  const glassMat = new THREE.MeshLambertMaterial({ color: PALETTE.planeGlass, emissive: 0x0e4d64 });
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.55, 4.6, 12), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  plane.add(fuselage);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.4, 12), bodyMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -3;
  plane.add(nose);
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 8), glassMat);
  cockpit.scale.set(1, 0.75, 1.5);
  cockpit.position.set(0, 0.75, -0.9);
  plane.add(cockpit);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.16, 2.1), wingMat);
  wing.position.set(0, -0.15, -0.2);
  plane.add(wing);
  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 1.1), wingMat);
  tailWing.position.set(0, 0.25, 2.1);
  plane.add(tailWing);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 1.3), bodyMat);
  fin.position.set(0, 0.85, 2.1);
  plane.add(fin);
  const prop = new THREE.Group();
  const bladeGeo = new THREE.BoxGeometry(0.28, 3.4, 0.1);
  const bladeMat = new THREE.MeshLambertMaterial({ color: 0x212529 });
  const blade1 = new THREE.Mesh(bladeGeo, bladeMat);
  const blade2 = new THREE.Mesh(bladeGeo, bladeMat);
  blade2.rotation.z = Math.PI / 2;
  prop.add(blade1);
  prop.add(blade2);
  prop.position.z = -3.8;
  plane.add(prop);
  const tipMatL = new THREE.MeshBasicMaterial({ color: 0xff0000 });
  const tipMatR = new THREE.MeshBasicMaterial({ color: 0x00ff66 });
  const tipL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), tipMatL);
  tipL.position.set(-4.6, -0.15, -0.2);
  const tipR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), tipMatR);
  tipR.position.set(4.6, -0.15, -0.2);
  plane.add(tipL);
  plane.add(tipR);
  scene.add(plane);

  // Rings: a pool of glowing golden tori, recycled as the plane flies on.
  const ringMeshes = [];
  const ringGeo = new THREE.TorusGeometry(RING.radius, 0.38, 12, 42);
  for (let i = 0; i < POOL.rings; i += 1) {
    const mesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: PALETTE.ring, transparent: true, opacity: 0.95 }),
    );
    mesh.visible = false;
    scene.add(mesh);
    ringMeshes.push(mesh);
  }

  // Balloons: a pool of striped envelopes with baskets, bobbing gently.
  const balloonMeshes = [];
  const balloonPalette = [0xef476f, 0xffd166, 0x06d6a0, 0x118ab2, 0x9b5de5];
  for (let i = 0; i < POOL.balloons; i += 1) {
    const group = new THREE.Group();
    const envelope = new THREE.Mesh(
      new THREE.SphereGeometry(BALLOON.radius, 14, 12),
      new THREE.MeshLambertMaterial({ color: balloonPalette[i % balloonPalette.length] }),
    );
    envelope.scale.y = 1.15;
    group.add(envelope);
    const basket = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.4, 1.6),
      new THREE.MeshLambertMaterial({ color: 0x7f4f24 }),
    );
    basket.position.y = -BALLOON.radius * 1.15 - 1.6;
    group.add(basket);
    group.visible = false;
    scene.add(group);
    balloonMeshes.push(group);
  }

  // HUD: the DOM elements the page provides, updated only when a value changes.
  const el = (id) => document.getElementById(id);
  const setAlt = cachedText(el('hud-alt'));
  const setSpd = cachedText(el('hud-spd'));
  const setHdg = cachedText(el('hud-hdg'));
  const setScore = cachedText(el('hud-score'));
  const setRings = cachedText(el('hud-rings'));
  const setLives = cachedText(el('hud-lives'));
  const setLevel = cachedText(el('hud-level'));
  const setCombo = cachedText(el('hud-combo'));
  const setBestTitle = cachedText(el('title-best'));
  const setFinalScore = cachedText(el('over-score'));
  const setFinalBest = cachedText(el('over-best'));
  const boostBar = el('hud-boost-fill');
  const hud = el('hud');
  const panelTitle = el('panel-title');
  const panelPaused = el('panel-paused');
  const panelOver = el('panel-over');
  const hint = el('hint');
  let lastBoost = -1;

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', resize);

  /** Put the chase camera exactly behind the plane at once (screenshot staging paints
   * only twice, so the usual ease would leave the camera far behind the plane). */
  function snap(state) {
    const p = state.plane;
    camera.position.set(p.x + p.bank * -3.2, p.y + 4.4, p.z + 11);
    camera.fov = 62;
    camera.updateProjectionMatrix();
  }

  /** Paint one frame: the valley, the plane, the rings, then the instruments. */
  function draw(state, screen, best) {
    const p = state.plane;
    const elapsed = state.elapsed;

    plane.position.set(p.x, p.y, p.z);
    plane.rotation.set(p.pitchVisual, 0, p.bank, 'YXZ');
    plane.visible = !(p.invulnerable > 0 && Math.floor(p.invulnerable * 10) % 2 === 0);
    prop.rotation.z = elapsed * 40;

    // Chase camera: behind and above the plane, looking ahead toward the next ring.
    const boosting = p.speed > 34;
    const targetFov = boosting ? 70 : 62;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * 0.08;
      camera.updateProjectionMatrix();
    }
    const camX = p.x + p.bank * -3.2;
    const camY = p.y + 4.4;
    const camZ = p.z + 11;
    camera.position.x += (camX - camera.position.x) * 0.12;
    camera.position.y += (camY - camera.position.y) * 0.12;
    camera.position.z += (camZ - camera.position.z) * 0.25;
    const look = new THREE.Vector3(p.x + p.vx * 0.35, p.y + 0.6, p.z - 26);
    if (state.nextRing) {
      look.x += (state.nextRing.x - look.x) * 0.35;
      look.y += (state.nextRing.y - look.y) * 0.35;
    }
    camera.lookAt(look);
    sky.position.set(camera.position.x, 0, camera.position.z - 1800);

    // Rings and balloons follow the world state.
    for (let i = 0; i < ringMeshes.length; i += 1) {
      const slot = state.rings[i];
      const mesh = ringMeshes[i];
      if (!slot || !slot.active) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      mesh.position.set(slot.x, slot.y, slot.z);
      mesh.material.color.set(slot.passed ? PALETTE.ringPassed : PALETTE.ring);
      mesh.material.opacity = slot.passed ? 0.45 : 0.95;
    }
    for (let i = 0; i < balloonMeshes.length; i += 1) {
      const slot = state.balloons[i];
      const group = balloonMeshes[i];
      if (!slot || !slot.active) {
        group.visible = false;
        continue;
      }
      group.visible = true;
      group.position.set(slot.x, slot.y + Math.sin(slot.bob * 0.8) * 1.5, slot.z);
    }

    // Clouds drift slowly across the valley.
    for (let i = 0; i < clouds.length; i += 1) {
      const cloud = clouds[i];
      cloud.position.x += Math.sin(elapsed * 0.05 + i) * 0.01;
      if (cloud.position.x > 260) cloud.position.x = -260;
    }

    // Instruments.
    const kmh = Math.round(p.speed * 3.6);
    setAlt(`${Math.round(p.y * 3.28)} ft`);
    setSpd(`${kmh} km/h`);
    setHdg(`${String(Math.round(state.heading)).padStart(3, '0')}°`);
    setScore(`${state.score}`);
    setRings(`◉ ${state.ringsPassed}`);
    setLives('✈'.repeat(Math.max(0, state.lives)) || '—');
    setLevel(`LV ${state.level}`);
    setCombo(state.streak > 1 ? `COMBO ×${state.streak}` : '');
    const boostPct = Math.round(p.boost);
    if (boostPct !== lastBoost) {
      lastBoost = boostPct;
      boostBar.style.width = `${boostPct}%`;
    }

    // Panels per screen.
    const playing = screen === SCREEN_PLAY;
    hud.style.display = playing || screen === SCREEN_PAUSED ? 'flex' : 'none';
    hint.style.display = playing ? 'block' : 'none';
    panelTitle.style.display = screen === SCREEN_TITLE ? 'block' : 'none';
    panelPaused.style.display = screen === SCREEN_PAUSED ? 'block' : 'none';
    panelOver.style.display = screen === SCREEN_OVER ? 'block' : 'none';
    if (screen === SCREEN_TITLE) setBestTitle(`Best ${best}`);
    if (screen === SCREEN_OVER) {
      setFinalScore(`Score ${state.score}`);
      setFinalBest(`Best ${best}`);
    }

    renderer.render(scene, camera);
  }

  return { draw, snap };
}
