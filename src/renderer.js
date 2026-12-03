import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BLACK, EMPTY } from './go-engine.js';
import { getBoardTheme, getStoneStyle } from './themes.js';

function makeGobanTexture(size, deckHex, lineHex) {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = deckHex;
  ctx.fillRect(0, 0, S, S);

  const pad = S * 0.08;
  const span = S - pad * 2;
  const step = span / (size - 1);

  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 3;
  for (let i = 0; i < size; i++) {
    const p = pad + i * step;
    ctx.beginPath(); ctx.moveTo(pad, p); ctx.lineTo(S - pad, p); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p, pad); ctx.lineTo(p, S - pad); ctx.stroke();
  }

  // Hoshi star points
  const stars = size === 9 ? [2, 4, 6] : [3, 6, 9];
  ctx.fillStyle = lineHex;
  for (const r of stars) {
    for (const col of stars) {
      ctx.beginPath();
      ctx.arc(pad + col * step, pad + r * step, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class GoRenderer {
  constructor(canvas, size, prefs, onIntersectionClick) {
    this.canvas = canvas;
    this.size = size;
    this.boardTheme = getBoardTheme(prefs.boardId);
    this.stoneStyle = getStoneStyle(prefs.stoneId);
    this.onIntersectionClick = onIntersectionClick;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.camera.position.set(0, 10.5, 8.2);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 18;
    this.controls.maxPolarAngle = Math.PI / 2.2;

    this.scene.add(new THREE.HemisphereLight(0xfef3c7, 0x0f172a, 0.9));
    const key = new THREE.DirectionalLight(0xfffbeb, 1.5);
    key.position.set(5, 12, 7);
    key.castShadow = true;
    this.scene.add(key);

    this.stoneGroup = new THREE.Group();
    this.scene.add(this.stoneGroup);

    this._buildBoard();
    this._setupClick();
    this.resize();
  }

  _buildBoard() {
    if (this.boardGroup) this.scene.remove(this.boardGroup);
    this.boardGroup = new THREE.Group();
    this.boardSpan = 8.4;

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(this.boardSpan + 0.6, 0.5, this.boardSpan + 0.6),
      new THREE.MeshStandardMaterial({ color: this.boardTheme.frame, roughness: 0.5 })
    );
    frame.position.y = -0.26;
    frame.receiveShadow = true;
    this.boardGroup.add(frame);

    const deckHex = '#' + this.boardTheme.deck.toString(16).padStart(6, '0');
    const lineHex = '#' + this.boardTheme.line.toString(16).padStart(6, '0');
    this.surface = new THREE.Mesh(
      new THREE.PlaneGeometry(this.boardSpan, this.boardSpan),
      new THREE.MeshStandardMaterial({ map: makeGobanTexture(this.size, deckHex, lineHex), roughness: 0.6 })
    );
    this.surface.rotation.x = -Math.PI / 2;
    this.surface.position.y = 0.005;
    this.surface.receiveShadow = true;
    this.boardGroup.add(this.surface);

    this.lastRing = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.2, 24),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
    );
    this.lastRing.rotation.x = -Math.PI / 2;
    this.lastRing.visible = false;
    this.boardGroup.add(this.lastRing);

    this.scene.add(this.boardGroup);
  }

  _setupClick() {
    const ray = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let down = null;
    this.canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!down) return;
      const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (dist > 6) return;
      const rect = this.canvas.getBoundingClientRect();
      ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      ray.setFromCamera(ptr, this.camera);
      const hits = ray.intersectObject(this.surface);
      if (hits.length > 0 && hits[0].uv) {
        const u = hits[0].uv.x;
        const v = 1 - hits[0].uv.y;
        const c = Math.round(((u - 0.08) / 0.84) * (this.size - 1));
        const r = Math.round(((v - 0.08) / 0.84) * (this.size - 1));
        if (r >= 0 && r < this.size && c >= 0 && c < this.size) {
          this.onIntersectionClick(r, c);
        }
      }
    });
  }

  syncBoard(board, lastMove) {
    while (this.stoneGroup.children.length > 0) this.stoneGroup.remove(this.stoneGroup.children[0]);
    const span = this.boardSpan * 0.84;
    const step = span / (this.size - 1);
    const radius = step * 0.44;
    const geo = new THREE.SphereGeometry(radius, 20, 14);
    geo.scale(1, 0.46, 1);

    const blackMat = new THREE.MeshStandardMaterial({ color: this.stoneStyle.black, roughness: this.stoneStyle.roughness });
    const whiteMat = new THREE.MeshStandardMaterial({ color: this.stoneStyle.white, roughness: this.stoneStyle.roughness });

    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        const val = board[r][c];
        if (val === EMPTY) continue;
        const x = -span / 2 + c * step;
        const z = -span / 2 + r * step;
        const stone = new THREE.Mesh(geo, val === BLACK ? blackMat : whiteMat);
        stone.position.set(x, radius * 0.45, z);
        stone.castShadow = true;
        this.stoneGroup.add(stone);
      }
    }

    if (lastMove) {
      const [lr, lc] = lastMove;
      this.lastRing.position.set(-span / 2 + lc * step, radius * 0.94, -span / 2 + lr * step);
      this.lastRing.visible = true;
    } else {
      this.lastRing.visible = false;
    }
  }

  // Online guests play White, so their camera looks from the White side of the board.
  setPerspective(fromWhite) {
    this.camera.position.set(0, 10.5, fromWhite ? -8.2 : 8.2);
    this.controls.update();
  }

  setSize(size) {
    this.size = size;
    this._buildBoard();
  }

  setTheme(boardId, stoneId) {
    this.boardTheme = getBoardTheme(boardId);
    this.stoneStyle = getStoneStyle(stoneId);
    this._buildBoard();
  }

  resize() {
    const p = this.canvas.parentElement;
    if (!p || !p.clientWidth || !p.clientHeight) return;
    this.camera.aspect = p.clientWidth / p.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(p.clientWidth, p.clientHeight, false);
  }

  renderLoop() {
    const tick = () => {
      requestAnimationFrame(tick);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    requestAnimationFrame(tick);
  }
}
