// Pré-visualização 3D: tábuas a partir dos echos "TABUA" do modelo e
// conectores a partir do STL de part="conectores". Eixo z para cima, como no OpenSCAD.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";

const cor = (nome) => getComputedStyle(document.documentElement).getPropertyValue(nome).trim() || "#999";

export class Visualizador {
  constructor(contentor) {
    this.contentor = contentor;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    contentor.appendChild(this.renderer.domElement);

    this.cena = new THREE.Scene();
    this.camara = new THREE.PerspectiveCamera(35, 1, 10, 50000);
    this.camara.up.set(0, 0, 1);
    this.controlos = new OrbitControls(this.camara, this.renderer.domElement);
    this.controlos.enableDamping = true;

    this.cena.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.6));
    const sol = new THREE.DirectionalLight(0xffffff, 0.9);
    sol.position.set(-0.6, 1.4, 1.2);
    this.cena.add(sol);
    const contraluz = new THREE.DirectionalLight(0xffffff, 0.5);
    contraluz.position.set(1, -0.5, 0.3);
    this.cena.add(contraluz);

    this.grupoTabuas = new THREE.Group();
    this.grupoConectores = new THREE.Group();
    // De frente (y para a câmara) o x do modelo cresceria para a esquerda: espelha-se, para o
    // 3D ficar no mesmo sentido da vista de frente. A estante é igual nos dois sentidos.
    this.estante = new THREE.Group();
    this.estante.scale.x = -1;
    this.grupoRodape = new THREE.Group();
    // a segunda estante de um canto: outro par de grupos, rodado em torno da aresta da frente
    this.segunda = new THREE.Group();
    this.grupoTabuas2 = new THREE.Group();
    this.grupoConectores2 = new THREE.Group();
    this.grupoRodape2 = new THREE.Group();
    this.segunda.add(this.grupoTabuas2, this.grupoConectores2, this.grupoRodape2);
    this.estante.add(this.grupoTabuas, this.grupoConectores, this.grupoRodape, this.segunda);
    this.cena.add(this.estante);
    // sombra no chão
    this.renderer.shadowMap.enabled = true;
    this.sol = new THREE.DirectionalLight(0xffffff, 0.9);
    this.sol.castShadow = true;
    this.sol.shadow.mapSize.set(2048, 2048);
    this.sol.shadow.radius = 6;
    this.chao = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.16 }));
    this.chao.receiveShadow = true;
    this.cena.add(this.sol, this.sol.target, this.chao);
    this.plastico = new THREE.MeshStandardMaterial({ color: cor("--petg-3d"), roughness: 0.45, metalness: 0.05 });
    this.enquadrado = false;

    new ResizeObserver(() => this.redimensionar()).observe(contentor);
    this.redimensionar();
    const ciclo = () => { if (contentor.clientWidth) { this.controlos.update(); this.renderer.render(this.cena, this.camara); } requestAnimationFrame(ciclo); };
    ciclo();
  }

  redimensionar() {
    const { clientWidth: l, clientHeight: a } = this.contentor;
    if (!l || !a) return;
    this.renderer.setSize(l, a, false);
    this.camara.aspect = l / a;
    this.camara.updateProjectionMatrix();
  }

  static limpar(grupo) {
    for (const o of [...grupo.children]) { o.geometry?.dispose(); grupo.remove(o); }
  }

  // pes: altura dos pés, que descem abaixo de z=0
  mostrarTabuas(tabuas, cilindros = [], pes = 0, grupo = this.grupoTabuas) {
    this.pes = pes;
    Visualizador.limpar(grupo);
    const base = new THREE.Color(cor("--pinho"));
    const aresta = new THREE.LineBasicMaterial({ color: cor("--pinho-aresta") });
    tabuas.forEach(([o, s], i) => {
      const g = new THREE.BoxGeometry(s[0], s[1], s[2]);
      // ligeira variação de tom entre tábuas, como madeira verdadeira
      const tom = base.clone().offsetHSL(0, 0, ((i * 37) % 11 - 5) / 220);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: tom, roughness: 0.85 }));
      m.position.set(o[0] + s[0] / 2, o[1] + s[1] / 2, o[2] + s[2] / 2);
      const linhas = new THREE.LineSegments(new THREE.EdgesGeometry(g), aresta);
      m.add(linhas);
      m.castShadow = true;
      grupo.add(m);
    });
    cilindros.forEach(([o, d, h], i) => {
      const g = new THREE.CylinderGeometry(d / 2, d / 2, h, 32).rotateX(Math.PI / 2);   // eixo em z
      const tom = base.clone().offsetHSL(0, 0, ((i * 37) % 11 - 5) / 220);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: tom, roughness: 0.85 }));
      m.position.set(o[0], o[1], o[2] + h / 2);
      m.castShadow = true;
      grupo.add(m);
    });
    this.enquadrar();
  }

  // s: {tabuas, cilindros, lugar: {x, y, roda}} ou null, se não houver canto
  mostrarSegunda(s) {
    Visualizador.limpar(this.grupoConectores2);
    if (!s) { Visualizador.limpar(this.grupoTabuas2); this.enquadrar(); return; }
    this.segunda.position.set(s.lugar.x, s.lugar.y, 0);
    this.segunda.rotation.z = s.lugar.roda;
    this.mostrarTabuas(s.tabuas, s.cilindros, this.pes, this.grupoTabuas2);
  }

  mostrarConectores(stl, grupo = this.grupoConectores) {
    Visualizador.limpar(grupo);
    if (!stl) return;
    const g = new STLLoader().parse(stl.buffer.slice(stl.byteOffset, stl.byteOffset + stl.byteLength));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.plastico);
    grupo.add(m);
  }

  // Rodapé encostado à parede (y = 0), de x0 a x1 no referencial da estante; null tira-o
  mostrarRodape(r, grupo = this.grupoRodape) {
    Visualizador.limpar(grupo);
    if (!r) return;
    const m = new THREE.Mesh(new THREE.BoxGeometry(r.x1 - r.x0, r.espessura, r.altura), new THREE.MeshStandardMaterial({ color: 0xf4f3ef, roughness: 0.8 }));
    m.position.set((r.x0 + r.x1) / 2, r.y + r.espessura / 2, r.altura / 2 - r.pes);
    m.castShadow = true;
    grupo.add(m);
  }

  corConectores(c) { this.plastico.color.set(c); }

  // Aproxima a câmara de um ponto da frente da estante [x, z]; null volta à estante toda
  focar(ponto) {
    const mudou = String(ponto) !== String(this.foco || null);
    this.foco = ponto;
    if (ponto && mudou) this.enquadrar(true);
  }

  enquadrar(forcar = false) {
    this.estante.updateMatrixWorld(true);
    const caixa = new THREE.Box3().setFromObject(this.grupoTabuas).union(new THREE.Box3().setFromObject(this.grupoTabuas2));
    if (caixa.isEmpty()) return;
    const centro = caixa.getCenter(new THREE.Vector3());
    const tamanho = caixa.getSize(new THREE.Vector3()).length();
    if (!this.foco) this.controlos.target.copy(centro);
    this.sol.target.position.copy(centro);
    this.sol.position.set(centro.x + 0.5 * tamanho, centro.y + 0.7 * tamanho, centro.z + 1.3 * tamanho);
    Object.assign(this.sol.shadow.camera, { left: -tamanho, right: tamanho, top: tamanho, bottom: -tamanho, near: 1, far: 4 * tamanho });
    this.sol.shadow.camera.updateProjectionMatrix();
    this.chao.scale.set(8 * tamanho, 8 * tamanho, 1);
    this.chao.position.set(centro.x, centro.y, -this.pes - 1);
    // mantém o ângulo escolhido pelo utilizador, salvo se a estante mudou muito de tamanho
    const mudouMuito = this.tamanho && Math.abs(tamanho / this.tamanho - 1) > 0.15;
    this.tamanho = tamanho;
    if (this.enquadrado && !forcar && !mudouMuito) return;
    if (this.foco) {
      const [x, z] = this.foco, p = new THREE.Vector3(-x, caixa.max.y, z);
      this.controlos.target.copy(p);
      this.camara.position.set(p.x + 330, p.y + 720, p.z + 260);
      this.camara.lookAt(p);
      this.enquadrado = true;
      return;
    }
    const d = tamanho * Math.max(1, 1.3 / this.camara.aspect);   // num ecrã estreito, mais longe
    this.camara.position.set(centro.x + 0.5 * d, centro.y + 1.22 * d, centro.z + 0.27 * d);
    this.camara.lookAt(centro);
    this.enquadrado = true;
  }

  imagem() { return this.renderer.domElement.toDataURL("image/png"); }
}
