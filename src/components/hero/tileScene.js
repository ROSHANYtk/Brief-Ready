import * as THREE from "three";

/**
 * 3D perspective grid floor.
 * - Each tile is a BoxGeometry viewed at a low camera angle.
 * - Mouse hover detects which tile the cursor is over via raycasting against
 *   invisible hit-planes, then that tile smoothly rises up and glows orange.
 * - When the cursor moves to another tile the previous one springs back down.
 * - Idle animation: a slow wave rolls across the grid when no tile is hovered.
 */
export function createTileScene(canvas) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ── Renderer ───────────────────────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);

  // ── Scene / Camera ─────────────────────────────────────────────────────────
  const scene = new THREE.Scene();
  // Low-angle camera looking across the floor from just above it
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  camera.position.set(0, 5.5, 14);
  camera.lookAt(0, 0, -4);

  // ── Lighting ───────────────────────────────────────────────────────────────
  scene.add(new THREE.AmbientLight(0x0d0d0d, 1));

  // Dim overhead fill so tiles are barely visible at rest
  const fill = new THREE.DirectionalLight(0x222222, 0.6);
  fill.position.set(0, 20, 10);
  scene.add(fill);

  // The hover point-light — moves to the active tile and glows orange
  const hoverLight = new THREE.PointLight(0xff780a, 0, 14, 1.8);
  hoverLight.position.set(0, 2, 0);
  scene.add(hoverLight);

  // ── Grid dimensions ────────────────────────────────────────────────────────
  const COLS = 20;
  const ROWS = 14;
  const TILE_W = 0.92;
  const TILE_D = 0.92;
  const TILE_H_BASE = 0.08;   // resting height
  const TILE_H_RISE = 1.4;    // extra height when hovered
  const GAP = 0.08;
  const STEP_X = TILE_W + GAP;
  const STEP_Z = TILE_D + GAP;
  const COUNT = COLS * ROWS;

  // ── Tile geometry/material ─────────────────────────────────────────────────
  // Using DynamicDrawUsage because we update instanceMatrix every frame
  const tileGeo = new THREE.BoxGeometry(TILE_W, 1, TILE_D); // height=1 so we scale Y
  const tileMat = new THREE.MeshStandardMaterial({
    color: 0x1c1c1c,
    metalness: 0.25,
    roughness: 0.85,
  });

  const mesh = new THREE.InstancedMesh(tileGeo, tileMat, COUNT);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);

  // Per-tile state
  const baseX = new Float32Array(COUNT);
  const baseZ = new Float32Array(COUNT);
  const currentY = new Float32Array(COUNT);  // current animated Y scale (height)
  const targetY  = new Float32Array(COUNT);  // target Y scale

  const offX = -((COLS - 1) / 2) * STEP_X;
  const offZ = -((ROWS - 1) / 2) * STEP_Z;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      baseX[i] = offX + c * STEP_X;
      baseZ[i] = offZ + r * STEP_Z;
      currentY[i] = TILE_H_BASE;
      targetY[i]  = TILE_H_BASE;
    }
  }

  // ── Invisible flat hit-surface for raycasting ──────────────────────────────
  // One large plane at y=0 — we calc nearest tile from intersection point.
  const hitGeo  = new THREE.PlaneGeometry(COLS * STEP_X + 4, ROWS * STEP_Z + 4);
  const hitMat  = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.rotation.x = -Math.PI / 2;
  hitMesh.position.set(0, 0, offZ + ((ROWS - 1) / 2) * STEP_Z);
  scene.add(hitMesh);

  // ── Raycaster & pointer ────────────────────────────────────────────────────
  const raycaster = new THREE.Raycaster();
  const pointer   = new THREE.Vector2(-999, -999);
  let activeIdx   = -1;

  function pointerToNDC(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1;
    pointer.y = -((e.clientY - rect.top)  / rect.height) * 2 + 1;
  }

  function nearestTile(wx, wz) {
    let best = -1, bestD = Infinity;
    for (let i = 0; i < COUNT; i++) {
      const dx = baseX[i] - wx, dz = baseZ[i] - wz;
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; best = i; }
    }
    // Only snap if within half a tile step
    return bestD < (STEP_X * 0.7) ** 2 ? best : -1;
  }

  function onMouseMove(e) {
    pointerToNDC(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(hitMesh);
    if (hits.length > 0) {
      const pt = hits[0].point;
      const idx = nearestTile(pt.x, pt.z);
      if (idx !== -1 && idx !== activeIdx) {
        // Spring previous back down
        if (activeIdx !== -1) targetY[activeIdx] = TILE_H_BASE;
        activeIdx = idx;
        targetY[activeIdx] = TILE_H_BASE + TILE_H_RISE;
      }
    }
  }

  function onMouseLeave() {
    if (activeIdx !== -1) {
      targetY[activeIdx] = TILE_H_BASE;
      activeIdx = -1;
    }
    pointer.set(-999, -999);
  }

  canvas.addEventListener("mousemove", onMouseMove, { passive: true });
  canvas.addEventListener("mouseleave", onMouseLeave, { passive: true });

  // ── Resize ─────────────────────────────────────────────────────────────────
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== w || canvas.height !== h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }

  // ── Shared dummy object for instanceMatrix writes ──────────────────────────
  const dummy = new THREE.Object3D();

  // ── Animation loop ─────────────────────────────────────────────────────────
  let raf = null;

  function animate(time) {
    raf = requestAnimationFrame(animate);
    resize();

    // Idle wave: gentle sine across the grid when no tile is active
    const idleAmp   = activeIdx === -1 ? 0.06 : 0.02;
    const waveSpeed = 0.00045;

    for (let i = 0; i < COUNT; i++) {
      const r = Math.floor(i / COLS);
      const c = i % COLS;

      // Idle wave contributes only to resting tiles
      const idleY = reduced ? 0 :
        Math.sin(time * waveSpeed + r * 0.9 + c * 0.6) * idleAmp;

      const restTarget = TILE_H_BASE + (i === activeIdx ? 0 : idleY);
      const target = i === activeIdx ? targetY[i] : restTarget;

      // Smooth spring toward target — faster rise, slower fall
      const lerpSpeed = currentY[i] < target ? 0.14 : 0.08;
      currentY[i] += (target - currentY[i]) * lerpSpeed;

      // Position tile so its bottom face stays at y=0
      dummy.position.set(baseX[i], currentY[i] / 2, baseZ[i]);
      dummy.scale.set(1, currentY[i], 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;

    // Move point light to the active tile
    if (activeIdx !== -1) {
      const tx = baseX[activeIdx];
      const tz = baseZ[activeIdx];
      const ty = currentY[activeIdx] + 0.6;
      hoverLight.position.lerp(new THREE.Vector3(tx, ty, tz), 0.18);
      hoverLight.intensity += (5 - hoverLight.intensity) * 0.12;
    } else {
      hoverLight.intensity += (0 - hoverLight.intensity) * 0.08;
    }

    renderer.render(scene, camera);
  }

  resize();
  raf = requestAnimationFrame(animate);

  return {
    dispose() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("mouseleave", onMouseLeave);
      tileGeo.dispose(); tileMat.dispose();
      hitGeo.dispose();  hitMat.dispose();
      renderer.dispose();
    },
  };
}
