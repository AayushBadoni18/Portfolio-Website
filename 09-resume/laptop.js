/* ═════════════════════════════════════════════════════════════
   09 · The floating laptop: pmndrs' "floating-laptop" example ported 1:1 from React Three Fiber to plain Three.js.
   Same model (mac-draco.glb), same node layout, camera, light, city environment, contact shadow,
   the same spring on the lid (react-spring's default: tension 170, friction 26) and the same float lerps.
   Added for this site: a pose (where on the stage it floats), a live canvas on its screen, a happy hop.
     const L = makeLaptop(canvas, { screen: canvasElement })
     L.ready            resolves once the model and environment are in
     L.setOpen(bool)    lid opens and it floats / lid shuts and it sinks
     L.pose({ x, ry })  x in stage units (+ right), ry an extra turn; eased toward
     L.zoom(z)          frames it bigger on narrow stages
     L.screenDirty()    the screen canvas changed, upload it
     L.hop()            one bounce
     L.onPick(fn)       fn('screen' | 'body') on a click/tap on the laptop
     L.onFrame(fn)      fn(t) every frame (for the screen's own animation)
     L.start() / L.stop() / L.resize()
   ═════════════════════════════════════════════════════════════ */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { HorizontalBlurShader } from 'three/examples/jsm/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/examples/jsm/shaders/VerticalBlurShader.js';
import { schedule, beat } from '../shared/frame.js';
import { pixelRatio, onQuality } from '../shared/quality.js';

const MODEL = new URL('./model/mac-draco.glb', import.meta.url).href;
// drei's Environment preset="city", halved to 512×256 (397 KB vs 1.5 MB; only used blurred, as reflections). Source: potsdamer_platz_1k.hdr
const CITY = new URL('./model/potsdamer_platz_512.hdr', import.meta.url).href;
const SHUT = '#f0f0f0', OPEN = '#d25578';

// react-spring's default spring, stepped in 1ms slices like react-spring does
function spring(x) {
  return { x, v: 0, to: x, step(dt) {
    for (let n = Math.min(64, Math.round(dt * 1000)); n > 0; n--) { const a = -170 * (this.x - this.to) - 26 * this.v; this.v += a * .001; this.x += this.v * .001; }
  } };
}

// drei's <ContactShadows>, line for line: a depth pass from below into a render target, blurred twice, on a plane
function contactShadows(renderer, scene, { opacity = .4, scale = 20, blur = 1.75, far = 4.5, res = 512 } = {}) {
  const group = new THREE.Group(); group.rotation.x = Math.PI / 2;
  const rt = new THREE.WebGLRenderTarget(res, res), rtB = new THREE.WebGLRenderTarget(res, res);
  rt.texture.generateMipmaps = rtB.texture.generateMipmaps = false;
  const geo = new THREE.PlaneGeometry(scale, scale).rotateX(Math.PI / 2);
  const plane = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: rt.texture, transparent: true, opacity, depthWrite: false }));
  plane.scale.set(1, -1, 1); plane.rotation.set(-Math.PI / 2, 0, 0);
  const cam = new THREE.OrthographicCamera(-scale / 2, scale / 2, scale / 2, -scale / 2, 0, far);
  group.add(plane, cam);
  const depth = new THREE.MeshDepthMaterial(); depth.depthTest = depth.depthWrite = false;
  depth.onBeforeCompile = sh => {
    sh.uniforms.ucolor = { value: new THREE.Color('#000000') };
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 ucolor;\nvoid main() {')
      .replace('vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'vec4( ucolor * fragCoordZ * 2.0, ( 1.0 - fragCoordZ ) * 1.0 );');
  };
  const hB = new THREE.ShaderMaterial(HorizontalBlurShader), vB = new THREE.ShaderMaterial(VerticalBlurShader);
  hB.depthTest = vB.depthTest = false;
  const blurPlane = new THREE.Mesh(geo);
  const blurOnce = b => {
    blurPlane.position.set(group.position.x, group.position.y + far / 2, group.position.z);   // in front of the shadow camera, wherever it is
    blurPlane.updateMatrixWorld();
    blurPlane.material = hB; hB.uniforms.tDiffuse.value = rt.texture; hB.uniforms.h.value = b / 256;
    renderer.setRenderTarget(rtB); renderer.render(blurPlane, cam);
    blurPlane.material = vB; vB.uniforms.tDiffuse.value = rtB.texture; vB.uniforms.v.value = b / 256;
    renderer.setRenderTarget(rt); renderer.render(blurPlane, cam);
  };
  return { group, warm() {   // its shaders, compiled in the background as the render-target pass will use them
    const s = new THREE.Scene(); s.add(new THREE.Mesh(geo, depth), new THREE.Mesh(geo, hB), new THREE.Mesh(geo, vB));
    renderer.setRenderTarget(rt); const done = renderer.compileAsync(s, cam); renderer.setRenderTarget(null);
    return done;
  }, update() {
    const bg = scene.background, om = scene.overrideMaterial;
    group.visible = false; scene.background = null; scene.overrideMaterial = depth;
    renderer.setRenderTarget(rt); renderer.render(scene, cam);
    blurOnce(blur); blurOnce(blur * .4);
    renderer.setRenderTarget(null);
    group.visible = true; scene.overrideMaterial = om; scene.background = bg;
  } };
}

export function makeLaptop(canvas, { screen } = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = import.meta.env.DEV;   // production: no blocking compile-log query on a shader's first use
  renderer.setPixelRatio(pixelRatio());
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 1000); camera.position.set(0, 0, -30); camera.lookAt(0, 0, 0);
  const light = new THREE.PointLight(SHUT, 1.5); light.position.set(10, 10, 10); scene.add(light);
  const cA = new THREE.Color(SHUT), cB = new THREE.Color(OPEN);   // the light's colour springs with the lid (interpolated in sRGB like react-spring)
  const sA = cA.clone().convertLinearToSRGB(), sB = cB.clone().convertLinearToSRGB(), tmp = new THREE.Color();

  // rig: where it floats on the stage (ours) → flip: the original's outer group, turned to face the camera → model: the float
  const rig = new THREE.Group(), flip = new THREE.Group(), model = new THREE.Group();
  flip.rotation.y = Math.PI; flip.add(model); rig.add(flip); scene.add(rig);
  const shadow = contactShadows(renderer, scene); shadow.group.position.set(0, -4.5, 0); scene.add(shadow.group);

  const lid = spring(0), hop = spring(0);
  let hinge = null, screenMesh = null, tex = null, power = 0;
  const pose = { x: 0, ry: 0 }, want = { x: 0, ry: 0 }, pick = [], frames = [];
  let open = false;

  // the screen's own picture: a canvas texture (flipY off, like the model's own screen image)
  if (screen) {
    // no colorSpace on purpose: an sRGB texture is stored as SRGB8_ALPHA8, and re-uploading the canvas into that format
    // 15 times a second took the slow path (~25 fps lost on a phone). Stored as plain RGBA8 and decoded from sRGB in the
    // shader instead (three's own video-texture route, DECODE_VIDEO_TEXTURE_EMISSIVE below): the same colours
    tex = new THREE.CanvasTexture(screen); tex.flipY = false;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  }

  // one decoder worker, not the default pool of four (each its own WebAssembly heap): two laptops load as the About cards
  // come near, and on an iPhone that peak is memory the page can't spare
  const draco = new DRACOLoader().setDecoderPath(`${import.meta.env.BASE_URL}draco/`).setWorkerLimit(1);
  const ready = Promise.all([
    new GLTFLoader().setDRACOLoader(draco).loadAsync(MODEL),
    new HDRLoader().loadAsync(CITY),
  ]).then(([gltf, hdr]) => {
    const pm = new THREE.PMREMGenerator(renderer); hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = pm.fromEquirectangular(hdr).texture; hdr.dispose(); pm.dispose(); draco.dispose();
    const N = {}; gltf.scene.traverse(o => { if (o.isMesh) N[o.name] = o; });
    const mesh = (n, p) => { const m = new THREE.Mesh(N[n].geometry, N[n].material); if (p) m.position.set(...p); return m; };
    // exactly the gltfjsx view from the original
    hinge = new THREE.Group(); hinge.position.set(0, -.04, .41);
    const lidIn = new THREE.Group(); lidIn.position.set(0, 2.96, -.13); lidIn.rotation.set(Math.PI / 2, 0, 0);
    screenMesh = mesh('Cube008_2');
    lidIn.add(mesh('Cube008'), mesh('Cube008_1'), screenMesh); hinge.add(lidIn);
    const base = new THREE.Group(); base.position.set(0, -.1, 3.39); base.add(mesh('Cube002'), mesh('Cube002_1'));
    model.add(hinge, mesh('keyboard', [1.79, 0, 3.45]), base, mesh('touchbar', [0, -.03, 1.2]));
    if (tex) {   // black glass when off; the picture glows in as it wakes (emissive, so the light doesn't grey it)
      const m = N.Cube008_2.material.clone();
      m.map = null; m.color.set(0x000000); m.emissive.set(0xffffff); m.emissiveMap = tex; m.emissiveIntensity = 0; m.toneMapped = false;
      m.defines = { ...m.defines, DECODE_VIDEO_TEXTURE_EMISSIVE: '' };   // the sRGB decode (see tex above)
      screenMesh.material = m;
    }
    hinge.rotation.x = 1.575; model.position.y = -4.3;
    if (reduced && open) { lid.x = 1; model.position.y = -2 / 3; }
    // built as it comes near, mid-scroll: its first draw used to compile every shader there and then (~130 ms of
    // hitches). Compiled in the background first (KHR_parallel_shader_compile); ready, and the first draw, wait for it
    return Promise.all([renderer.compileAsync(scene, camera), shadow.warm()]).catch(() => {})
      .then(() => { warming = false; resize(); renderOnce(); });
  });

  // the frame: the original's lerps (made frame-rate independent at its 60fps feel) + ours
  const clock = new THREE.Clock(); let running = false;
  const job = { write: () => { if (running) tick(); } };   // drawn in the shared frame's write pass
  let draw = true;   // false: the lid and float step on as usual, the GL work is skipped (see setOpen)
  let warming = true;   // until its shaders are compiled: no GL work (it would compile them on the spot)
  // at rest (lid, hop and pose settled, the screen fully lit or dark) all that moves is the slow float and the screen's
  // typing: drawn once a beat of the page's 30 Hz grid (frame.js) instead of every frame. A scroll, a pose or a hop wakes
  // it for the next frame; a forced draw (renderOnce) always draws
  let drawnAt = -1e9, settled = false, kicked = true;
  addEventListener('scroll', () => { kicked = true; }, { passive: true });
  function tick(force = false) {
    if (running) schedule(job);
    const now = performance.now();
    if (!force && settled && !kicked && beat(now) === beat(drawnAt)) return;   // (the clock keeps the time, so dt spans it)
    kicked = false; drawnAt = now;
    // t on the page's clock, so every laptop on the page sways in step (the card's one hands over to Resume's mid-float)
    const dt = Math.min(.05, clock.getDelta()), t = performance.now() / 1000, k = 1 - Math.pow(.9, dt * 60);
    for (const f of frames) f(t);
    if (!hinge) return;
    if (reduced) { lid.x = lid.to; } else { lid.step(dt); hop.step(dt); }
    const o = lid.x;
    hinge.rotation.x = 1.575 + (-0.425 - 1.575) * o;
    tmp.setRGB(sA.r + (sB.r - sA.r) * o, sA.g + (sB.g - sA.g) * o, sA.b + (sB.b - sA.b) * o, THREE.SRGBColorSpace); light.color.copy(tmp);
    const f = reduced ? 1 : k;
    model.rotation.x += ((open ? Math.cos(t / 10) / 10 + .25 : 0) - model.rotation.x) * f;
    model.rotation.y += ((open && !reduced ? Math.sin(t / 10) / 4 : 0) - model.rotation.y) * f;
    model.rotation.z += ((open && !reduced ? Math.sin(t / 10) / 10 : 0) - model.rotation.z) * f;
    const toY = open ? (-2 + (reduced ? 0 : Math.sin(t))) / 3 : -4.3, lagY = Math.abs(toY - model.position.y);
    model.position.y += (toY - model.position.y) * f;
    model.position.y += hop.x;
    pose.x += (want.x - pose.x) * (reduced ? 1 : k * .8); pose.ry += (want.ry - pose.ry) * (reduced ? 1 : k * .8);
    rig.position.x = -pose.x; rig.rotation.y = pose.ry;   // the camera looks down +z, so stage-right is world −x
    shadow.group.position.x = -pose.x;
    if (screenMesh && tex) { power += ((o > .55 ? 1 : 0) - power) * (reduced ? 1 : 1 - Math.pow(.82, dt * 60)); screenMesh.material.emissiveIntensity = power; }
    if (draw && !warming) { shadow.update(); renderer.render(scene, camera); }
    settled = Math.abs(lid.x - lid.to) + Math.abs(lid.v) + Math.abs(hop.x - hop.to) + Math.abs(hop.v) < 1e-3 && lagY < .1
      && Math.abs(want.x - pose.x) + Math.abs(want.ry - pose.ry) < 1e-3 && (!screenMesh || !tex || Math.abs((o > .55 ? 1 : 0) - power) < 1e-3);
    model.position.y -= hop.x;   // the hop rides on top of the float, never feeds back into it
  }
  const renderOnce = () => { if (!running) { running = true; tick(true); running = false; } };   // the frame it queued sees !running and skips

  let sized = '';
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = pixelRatio(), key = `${w}x${h}@${dpr}`;
    if (!w || !h || sized === key) return;   // setSize reallocates the buffer even when unchanged
    sized = key; renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(() => { resize(); if (!running) renderOnce(); }).observe(canvas);
  // a new resolution while it's parked (off screen): applied when it starts again (all 3D canvases at once was a hitch)
  let staleQ = false;
  onQuality(() => { if (running) resize(); else staleQ = true; });

  // clicks and hover: a ray into the model
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), box = new THREE.Box3(), v = new THREE.Vector3();
  const hit = e => {
    if (!hinge) return null;
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); const h = ray.intersectObject(model, true)[0];
    return h ? (h.object === screenMesh ? 'screen' : 'body') : null;
  };
  canvas.addEventListener('pointermove', e => { canvas.style.cursor = hit(e) ? 'pointer' : ''; });
  canvas.addEventListener('click', e => { const h = hit(e); if (h) pick.forEach(fn => fn(h)); });

  return {
    ready, canvas,
    setOpen(v, rect) {   // rect: the canvas's, if the caller already measured it this frame
      open = !!v; lid.to = open ? 1 : 0; if (reduced) lid.x = lid.to;
      if (running) return;
      // called on every scroll, site-wide: more than a screen away, step the state but don't draw what nobody can see
      // (scrolling back draws again from a screen out, so it's fresh before it shows)
      const r = rect || canvas.getBoundingClientRect();
      draw = r.bottom > -innerHeight && r.top < innerHeight * 2;
      renderOnce(); draw = true;
    },
    get open() { return open; },
    get built() { return !!hinge; },   // the model is in (rect() would be non-null), without measuring anything
    pose(p) { if (p.x !== want.x || p.ry !== want.ry) kicked = true; Object.assign(want, p); },
    zoom(z) { if (z !== camera.zoom) kicked = true; camera.zoom = z; camera.updateProjectionMatrix(); },
    get zoomLevel() { return camera.zoom; },
    get posed() { return { x: pose.x, ry: pose.ry }; },   // where it is now (pose() eases toward the ask)
    screenDirty() { if (tex) tex.needsUpdate = true; },
    hop() { hop.v = reduced ? 0 : 5.5; kicked = true; },
    onPick(fn) { pick.push(fn); },
    onFrame(fn) { frames.push(fn); },
    frame: renderOnce,   // draw one frame now (also steps the springs and lerps once)
    // where the laptop is on the page: its projected bounds' centre and width, in CSS px (null until the model is in)
    rect(cr) {   // cr: the canvas's rect, if the caller already measured it this frame
      if (!hinge) return null;
      box.setFromObject(model); const r = cr || canvas.getBoundingClientRect();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      return { x: r.left + (x0 + x1) / 4 * r.width + r.width / 2, y: r.top + r.height / 2 - (y0 + y1) / 4 * r.height, w: (x1 - x0) / 2 * r.width };
    },
    start() { if (running) return; running = true; if (staleQ) { staleQ = false; resize(); } clock.getDelta(); schedule(job); },
    stop() { running = false; },
    resize,
  };
}
