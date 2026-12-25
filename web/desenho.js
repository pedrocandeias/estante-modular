// Desenho a traço para o guia de montagem: vista isométrica, contornos pretos e cor lisa.
// Cada objeto é pintado com a sua normal, profundidade e número; um segundo passo compara os
// pontos vizinhos e traça uma linha onde mudam. Assim os cilindros também têm contorno.
import * as THREE from "three";

const ESCALA = 2;          // desenha ao dobro e reduz, para as linhas ficarem lisas
export const MADEIRA = 0, PLASTICO = 1, METAL = 2, APAGADO = 3;

const vert = `varying vec3 vN; varying float vZ;
void main() { vec4 q = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vZ = q.z; gl_Position = projectionMatrix * q; }`;
const fragDados = `varying vec3 vN; varying float vZ; uniform float id;
void main() { vec3 n = normalize(vN); if (n.z < 0.0) n = -n; gl_FragColor = vec4(n.xy, vZ, id); }`;
const fragLinhas = `uniform sampler2D dados; uniform vec3 cores[4]; uniform float limite; varying vec2 vUv;
vec4 em(vec2 d) { return texelFetch(dados, clamp(ivec2(gl_FragCoord.xy + d), ivec2(0), textureSize(dados, 0) - 1), 0); }
vec3 normal(vec4 a) { return vec3(a.xy, sqrt(max(0.0, 1.0 - dot(a.xy, a.xy)))); }
void main() {
  vec4 c = em(vec2(0.0));
  float traco = 0.0;
  for (int k = 0; k < 4; k++) {
    vec2 d = k == 0 ? vec2(1, 0) : k == 1 ? vec2(0, 1) : k == 2 ? vec2(0.7, 0.7) : vec2(0.7, -0.7);
    vec4 a = em(d * 1.6), b = em(-d * 1.6), A = em(d * 3.2), B = em(-d * 3.2);
    if (a.w != b.w) traco = 1.0;
    else if (c.w > 0.0 && (dot(normal(a), normal(b)) < 0.93 || abs(a.z + b.z - 2.0 * c.z) > limite)) traco = 1.0;
    if ((A.w == 0.0) != (B.w == 0.0)) traco = 1.0;      // o contorno de fora é mais grosso
  }
  if (c.w == 0.0 && traco == 0.0) { gl_FragColor = vec4(0.0); return; }
  float luz = c.w == 0.0 ? 1.0 : 0.86 + 0.14 * clamp(dot(normal(c), normalize(vec3(-0.35, 0.8, 0.5))), 0.0, 1.0);
  vec3 cor = c.w == 0.0 ? vec3(1.0) : cores[int(mod(c.w, 4.0))] * luz;
  gl_FragColor = vec4(mix(cor, vec3(0.07), traco), 1.0);
}`;

export class Desenhador {
  constructor(corPlastico) {
    this.r = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false });
    if (!this.r.extensions.has("EXT_color_buffer_float")) throw new Error("EXT_color_buffer_float");
    this.r.setClearColor(0, 0);
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace;      // as cores passam tal e qual
    const c = (x) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16) / 255));
    // um pouco de branco, para as linhas se verem mesmo em conectores escuros
    const plastico = c(corPlastico).lerp(new THREE.Vector3(1, 1, 1), 0.3);
    this.linhas = new THREE.ShaderMaterial({
      uniforms: { dados: { value: null }, limite: { value: 1 }, cores: { value: [c("#ffffff"), plastico, c("#c3c9c7"), c("#f1f3f2")] } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: fragLinhas, blending: THREE.NoBlending, depthTest: false,
    });
    this.quadro = new THREE.Scene();
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.linhas);
    q.frustumCulled = false;
    this.quadro.add(q);
    this.plana = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  // objetos: [{geo, tipo, m?: Matrix4}]; de: direção de onde se olha; razao: largura / altura;
  // pixeis: largura da imagem (menos píxeis = traço mais grosso, para figuras pequenas);
  // pontos: mais sítios que têm de caber (setas, letras). Devolve {canvas, em(x, y, z), largura, altura}.
  desenhar({ objetos, de = [0.62, 1, 0.62], razao = 1.4, pontos = [], margem = 0.05, espelho = false, pixeis = 1500 }) {
    const cena = new THREE.Scene(), raiz = new THREE.Group();
    if (espelho) raiz.scale.x = -1;
    cena.add(raiz);
    objetos.forEach(({ geo, tipo, m }, i) => {
      const o = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: fragDados, side: THREE.DoubleSide, blending: THREE.NoBlending, uniforms: { id: { value: 4 * (i + 1) + tipo } } }));
      if (m) { o.matrixAutoUpdate = false; o.matrix.copy(m); }
      raiz.add(o);
    });
    cena.updateMatrixWorld(true);
    const cam = new THREE.OrthographicCamera();
    cam.up.set(0, 0, 1);
    cam.position.set(...de);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld(true);
    const vista = cam.matrixWorldInverse, cx = new THREE.Box3(), v = new THREE.Vector3();
    for (const o of raiz.children) {
      const p = o.geometry.attributes.position, m = new THREE.Matrix4().multiplyMatrices(vista, o.matrixWorld);
      for (let i = 0; i < p.count; i++) cx.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m));
    }
    for (const q of pontos) cx.expandByPoint(v.set(espelho ? -q[0] : q[0], q[1], q[2]).applyMatrix4(vista));
    const meio = cx.getCenter(new THREE.Vector3()), tam = cx.getSize(new THREE.Vector3());
    const larg = Math.max(tam.x, tam.y * razao) * (1 + 2 * margem), alt = larg / razao;
    Object.assign(cam, { left: meio.x - larg / 2, right: meio.x + larg / 2, top: meio.y + alt / 2, bottom: meio.y - alt / 2, near: -cx.max.z - 10, far: -cx.min.z + 10 });
    cam.updateProjectionMatrix();

    const L = pixeis, A = Math.round(pixeis / razao);
    const alvo = new THREE.WebGLRenderTarget(L * ESCALA, A * ESCALA, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.r.setSize(L * ESCALA, A * ESCALA, false);
    this.r.setRenderTarget(alvo);
    this.r.clear();
    this.r.render(cena, cam);
    this.r.setRenderTarget(null);
    this.linhas.uniforms.dados.value = alvo.texture;
    this.linhas.uniforms.limite.value = Math.max(0.9, (larg / (L * ESCALA)) * 2.5);
    this.r.render(this.quadro, this.plana);
    const canvas = document.createElement("canvas");
    canvas.width = L; canvas.height = A;
    const g = canvas.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(this.r.domElement, 0, 0, L, A);
    alvo.dispose();
    for (const o of raiz.children) o.material.dispose();
    const em = (x, y, z) => {
      v.set(espelho ? -x : x, y, z).applyMatrix4(vista);
      return [((v.x - cam.left) / larg) * 1000, ((cam.top - v.y) / alt) * (1000 / razao)];
    };
    return { canvas, em, largura: 1000, altura: 1000 / razao };
  }
}

// ---- Geometria ------------------------------------------------
export function caixa([o, s]) {
  return new THREE.BoxGeometry(...s).translate(o[0] + s[0] / 2, o[1] + s[1] / 2, o[2] + s[2] / 2);
}
export function cilindro([o, d, h]) {
  return new THREE.CylinderGeometry(d / 2, d / 2, h, 48).rotateX(Math.PI / 2).translate(o[0], o[1], o[2] + h / 2);
}
// Parafuso de cabeça de embeber com a cabeça em 0 e a ponta em -z
export function parafuso(comp, d = 3.5, cabeca = 7) {
  const p = [[0, 0], [cabeca / 2, 0], [d / 2, -(cabeca - d) / 2]];
  const roscas = Math.max(3, Math.round((comp * 0.6) / 1.9)), z0 = -comp * 0.3, passo = (comp * 0.6) / roscas;
  p.push([d / 2, z0]);
  for (let i = 0; i < roscas; i++) p.push([d * 0.34, z0 - passo * (i + 0.5)], [d / 2, z0 - passo * (i + 1)]);
  p.push([0, -comp]);
  return new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(r, z)), 24).rotateX(Math.PI / 2);
}
// Parafuso no ponto q, a entrar na direção dir
export function porParafuso(q, dir) {
  const giro = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), new THREE.Vector3(...dir));
  return new THREE.Matrix4().compose(new THREE.Vector3(...q), giro, new THREE.Vector3(1, 1, 1));
}
export const mover = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

// STL binário -> posições (9 por triângulo)
export function lerStl(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), n = dv.getUint32(80, true);
  const pos = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) pos[i * 9 + k] = dv.getFloat32(84 + i * 50 + 12 + k * 4, true);
  return pos;
}
export function geometria(pos) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
// Separa as peças soltas de um STL: triângulos que partilham vértices são da mesma peça
export function separar(pos) {
  const n = pos.length / 3, dono = new Int32Array(n).map((_, i) => i), vistos = new Map();
  const raiz = (i) => { while (dono[i] !== i) i = dono[i] = dono[dono[i]]; return i; };
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos[3 * i] * 500)},${Math.round(pos[3 * i + 1] * 500)},${Math.round(pos[3 * i + 2] * 500)}`;
    const j = vistos.get(k);
    if (j === undefined) vistos.set(k, i); else dono[raiz(i)] = raiz(j);
  }
  for (let i = 0; i < n; i += 3) { dono[raiz(i + 1)] = raiz(i); dono[raiz(i + 2)] = raiz(i); }
  const grupos = new Map();
  for (let i = 0; i < n; i += 3) { const r = raiz(i); (grupos.get(r) || grupos.set(r, []).get(r)).push(i); }
  return [...grupos.values()].map((ts) => {
    const q = new Float32Array(ts.length * 9), min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    ts.forEach((t, k) => {
      for (let j = 0; j < 9; j++) { const x = pos[3 * t + j]; q[9 * k + j] = x; min[j % 3] = Math.min(min[j % 3], x); max[j % 3] = Math.max(max[j % 3], x); }
    });
    return { geo: geometria(q), min, max, meio: min.map((a, k) => (a + max[k]) / 2) };
  });
}
