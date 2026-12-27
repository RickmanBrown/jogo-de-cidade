// Materiais físicos (PBR). Cada um tem relevo, brilho e aspereza próprios, gerados aqui mesmo, sem
// baixar imagem nenhuma. Cada ponto da textura guarda: inclinação em x e y, tom e aspereza.

const LISO = 8, SEM_TEXTURA = 15, LAMPADA = 13; // pintura lisa dos veículos; gente e capim
const MATERIAIS = ['reboco', 'tijolo', 'concreto', 'vidro', 'metal', 'madeira', 'telha', 'folhagem', 'pintura', 'grama', 'areia', 'asfalto'];
// Tamanho da repetição no mundo, força do relevo, contraste do tom e reflexo de frente
const FICHA_PBR = [[30, 0.5, 0.5, 0.04], [15, 1, 0.85, 0.04], [42, 0.7, 0.42, 0.04], [60, 0.5, 0, 0.28], [18, 0.45, 0.5, 0.4], [17, 0.9, 0.9, 0.04], [14, 1, 0.8, 0.05], [15, 1, 0.75, 0.04], [30, 0, 0, 0.09], [34, 0.9, 0.5, 0.03], [36, 0.8, 0.45, 0.03], [26, 0.9, 0.6, 0.04]];
const lista4 = l => l.map(q => `vec4(${q.map(v => v.toFixed(3)).join(',')})`).join(',');

const PBR_GLSL = `
precision highp sampler2DArray; uniform sampler2DArray uMat; uniform vec3 uOlho; uniform float uMolhado, uRico; uniform sampler2D uEspelho; uniform vec3 uEsp;
const vec4 FICHA[12] = vec4[12](${lista4(FICHA_PBR)});
vec3 ambiente(vec3 R, float rug) { // o céu que as superfícies refletem; nas paredes, o espelho olha para baixo e vale o céu do outro lado
  float a = abs(R.z); vec3 c = mix(uCeu * vec3(1.12, 1.08, 1.02), uCeu * vec3(.62, .88, 1.28), smoothstep(0., .8, a));
  float nv = texture(uRuido, R.xy * .16 + uTempo * .0015).r; return mix(c + uCeu * .55 * smoothstep(.52, .72, nv), c, smoothstep(.1, .5, rug));
}
// Reflexo planar: a cidade de cabeça para baixo, vista no mesmo ponto da tela. torto = ondas; borra = nível de desfoque
vec4 espelho(vec2 torto, float borra) { return uEsp.z < .5 ? vec4(0.) : textureLod(uEspelho, (gl_FragCoord.xy + torto) * uEsp.xy, borra); }
// Luz física: o que espalha, o brilho do sol (GGX) e o reflexo do céu. n = com relevo, ng = da peça
vec3 pbr(vec3 cor, vec3 n, vec3 ng, vec3 W, float rug, float metal, float f0, float ao) {
  float poca = uMolhado * smoothstep(.55, .95, ng.z), chapa = poca * smoothstep(.42, .78, texture(uRuido, W.xy * .0011).r * .75 + texture(uRuido, W.xy * .0031 + .4).r * .25); // poças largas, de beira macia
  cor *= 1. - .34 * poca * (1. - metal); rug = mix(rug, .3, poca * .75); rug = mix(rug, .07, chapa * .85); n = normalize(mix(n, ng, chapa * .85)); f0 = max(f0, .05 * poca);
  float nuvem = 1. - uNublado * smoothstep(.5, .75, texture(uRuido, W.xy * .00012 + uTempo * vec2(.0016, .0007)).r);
  float nl = max(dot(n, uSol), 0.), s = dot(ng, uSol) > 0. && nl > 0. ? sombra(W, ng) * nuvem : 0.; vec3 F0 = mix(vec3(f0), cor, metal);
  float lamp = texture(uLamp, W.xy / ${(MX * TAM).toFixed(2)}).r * exp(-max(W.z, 0.) / 22.) * uNoite * 1.25;
  vec3 l = mix(uSolo, uCeu, n.z * .5 + .5) * ao + uSolCor * nl * s + vec3(1., .68, .32) * lamp, c = cor * l * (1. - metal * .65);
  if (uRico > .5) {
    vec3 H = normalize(uSol + uOlho); float nv = max(dot(n, uOlho), .06), nh = max(dot(n, H), 0.), vh = max(dot(uOlho, H), 0.), a = max(rug * rug, .006), a2 = a * a, d = nh * nh * (a2 - 1.) + 1., k = (rug + 1.) * (rug + 1.) * .125;
    float D = a2 / (d * d), V = .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k)); vec3 F = F0 + (1. - F0) * pow(1. - vh, 5.);
    c += min(D * V * F * nl, vec3(2.5)) * uSolCor * s;
    vec4 q = rug * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float g = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y; vec2 ab = vec2(-1.04, 1.04) * g + q.zw;
    c += ambiente(reflect(-uOlho, n), rug) * (F0 * ab.x + ab.y) * ao + vec3(1., .68, .32) * lamp * chapa * .16;
    if (poca > .01 && ng.z > .95 && W.z < 3.) { vec4 e = espelho(n.xy * 14., mix(3., .6, chapa)); float k = poca * mix(.14, .7, chapa) * (1. - .85 * smoothstep(.02, .09, cor.g - cor.r)); // a grama bebe a água, não espelha
      c = c * (1. - k * e.a) + e.rgb * k; }
  }
  return mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.1);
}
vec3 iluminar(vec3 cor, vec3 n, vec3 W) { return pbr(cor, n, n, W, .9, 0., .03, 1.); }
// Projeta a textura pela face mais virada para cada lado, sem precisar de coordenadas no modelo
vec3 material(vec3 cor, vec3 ng, vec3 W, float qual) {
  int m = int(qual + .5); if (m > 11 || uRico < .5) return iluminar(cor, ng, W);
  vec4 f = FICHA[m]; vec3 t = vec3(1., 0., 0.), b = vec3(0., 1., 0.); vec2 uv;
  if (ng.z > .9) uv = W.xy; else { float h = max(length(ng.xy), .3); if (abs(ng.x) > abs(ng.y)) { t = vec3(0., 1., 0.); uv = vec2(W.y, W.z / h); } else uv = vec2(W.x, W.z / h); b = normalize(vec3(-ng.xy * ng.z, h * h)); }
  vec4 q = texture(uMat, vec3(uv / f.x, float(m))); vec2 r = (q.rg * 2. - 1.) * f.y; vec3 n = normalize(ng + t * r.x + b * r.y);
  float metal = 0., tom = mix(1., q.b * 2., f.z); cor *= tom;
  if (m == 1) cor = mix(cor, vec3(.74, .69, .61), smoothstep(.72, .9, q.b) * .7); // massa entre os tijolos
  else if (m == 3) cor *= .72; else if (m == 4) metal = .45;
  return pbr(cor, n, ng, W, q.a, metal, f.w, mix(1., min(1., q.b * 1.3 + .3), f.z));
}`;

// ---------- Geração ----------
function gerarTexturas(n) {
  const r = semente(5.7), trama = c => { const v = new Float32Array(c * c); for (let k = 0; k < c * c; k++) v[k] = r(); return (x, y) => { x = (x % 1 + 1) % 1 * c; y = (y % 1 + 1) % 1 * c; const a = Math.floor(x) % c, b = Math.floor(y) % c, e = (a + 1) % c, f = (b + 1) % c; let u = x - Math.floor(x), w = y - Math.floor(y); u *= u * (3 - 2 * u); w *= w * (3 - 2 * w); return (v[b * c + a] * (1 - u) + v[b * c + e] * u) * (1 - w) + (v[f * c + a] * (1 - u) + v[f * c + e] * u) * w; }; };
  const g4 = trama(4), g9 = trama(9), g24 = trama(24), g60 = trama(60), g120 = trama(120), sorte = trama(64), por = (a, b) => sorte((a * 7 + 0.5) / 64, (b * 13 + 0.5) / 64), beira = (v, l) => limitar(Math.min(v, 1 - v) / l, 0, 1);
  // Folhas: a mais próxima de cada ponto, com um lado mais alto
  const F = 9, fx = [], folhas = (x, y) => { let d = 9, id = 0; const a = Math.floor(x * F), b = Math.floor(y * F); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = (b + j + F) % F * F + (a + i + F) % F, [p, q, s] = fx[k], u = x * F - a - i - p, w = y * F - b - j - q, e = Math.hypot(u * s + w * (1 - s), (w * s - u * (1 - s)) * 1.7); if (e < d) { d = e; id = k; } } return [d, id]; }; for (let k = 0; k < F * F; k++) fx.push([r(), r(), r()]);
  // Cada receita devolve [altura, tom (0,5 = neutro), aspereza]
  const RECEITAS_PBR = {
    reboco: (x, y) => { const a = g60(x, y), b = g120(x, y), m = g4(x, y); return [a * 0.5 + b * 0.5, 0.44 + m * 0.08 + b * 0.05, 0.82 + a * 0.12]; },
    tijolo(x, y) { const l = Math.floor(y * 10), u = x * 5 + (l % 2) * 0.5, k = Math.floor(u) % 5, e = Math.min(beira(u - Math.floor(u), 0.07), beira(y * 10 - l, 0.16)), s = por(k, l), a = g60(x, y); return [e * 0.9 + a * 0.25 * e, e < 0.45 ? 0.95 : 0.36 + s * 0.22 + a * 0.06, e < 0.45 ? 0.95 : 0.7 + a * 0.2]; },
    concreto(x, y) { const m = g9(x, y), b = g120(x, y), furo = g60(x, y) > 0.9 ? 1 : 0, j = Math.min(beira(x * 2 % 1, 0.012), beira(y * 2 % 1, 0.012)); return [b * 0.35 + m * 0.3 - furo * 0.6 + j * 0.9, (0.4 + m * 0.16 + b * 0.05 - furo * 0.1) * (0.8 + 0.2 * j), 0.74 + m * 0.18]; },
    vidro: (x, y) => [g4(x, y) * 1.4, 0.5, 0.08 + g9(x, y) * 0.05],
    metal(x, y) { const o = Math.sin(x * 6.2832 * 9), a = g120(x * 0.5, y * 0.05), m = g9(x, y); return [o * 0.5 + a * 0.08, 0.46 + o * 0.03 + a * 0.05 + m * 0.03, 0.3 + m * 0.2 + a * 0.06]; },
    madeira(x, y) { const t = Math.floor(y * 6), f = y * 6 - t, e = beira(f, 0.07), s = por(t, 3), v = g60(x * 0.25 + s, y * 3 + g9(x, y) * 0.12), a = g120(x * 0.12, y); return [e * 0.8 + v * 0.25, (0.38 + s * 0.14 + v * 0.13 - a * 0.05) * (0.6 + 0.4 * e), 0.62 + v * 0.22]; },
    telha(x, y) { const l = Math.floor(y * 4), f = y * 4 - l, k = Math.floor(x * 5), u = (x * 5 - k) * 2 - 1, s = por(k, l), c = Math.sqrt(Math.max(0, 1 - u * u)); return [c * 1.5 + (1 - f) * 0.9, (0.36 + s * 0.17 + g60(x, y) * 0.06) * (0.62 + 0.38 * Math.min(1, c * 1.6)) * (f > 0.93 ? 0.75 : 1), 0.62 + s * 0.15]; },
    folhagem(x, y) { const [d, k] = folhas(x, y), s = fx[k][0]; return [Math.max(0, 1 - d) * 2.2 + s, 0.3 + Math.max(0, 0.8 - d) * 0.24 + s * 0.16, 0.6 + s * 0.2]; },
    pintura: () => [0, 0.5, 0.26],
    grama(x, y) { const a = g120(x, y * 0.4), b = g60(x + y, y), m = g9(x, y); return [a * 1.1 + b * 0.7, 0.36 + a * 0.13 + b * 0.09 + m * 0.06, 0.86 + a * 0.1]; },
    areia(x, y) { const o = Math.sin((y * 7 + g4(x, y) * 1.4 + g9(x, y) * 0.3) * 6.2832), a = g120(x, y); return [o * 0.45 + a * 0.35, 0.47 + o * 0.025 + a * 0.05, 0.84 + a * 0.12]; },
    asfalto(x, y) { const a = g120(x, y), b = g60(x, y), m = g9(x, y); return [a * 0.9 + b * 0.4, 0.38 + a * 0.16 + m * 0.08, 0.74 + b * 0.2]; },
  };
  const px = new Uint8Array(n * n * 4 * MATERIAIS.length), h = new Float32Array(n * n); let o = 0;
  for (const nome of MATERIAIS) {
    const f = RECEITAS_PBR[nome], ini = o; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) { const [a, t, s] = f(x / n, y / n); h[y * n + x] = a; px[o + 2] = limitar(t, 0, 1) * 255; px[o + 3] = limitar(s, 0, 1) * 255; }
    const k = 0.55 * n / 256; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = ini + (y * n + x) * 4, dx = h[y * n + (x + n - 1) % n] - h[y * n + (x + 1) % n], dy = h[(y + n - 1) % n * n + x] - h[(y + 1) % n * n + x]; px[q] = limitar(0.5 + dx * k, 0, 1) * 255; px[q + 1] = limitar(0.5 + dy * k, 0, 1) * 255; }
  }
  return px;
}

// ---------- Qual material tem cada peça ----------
function materialDaCor(c) {
  const mx = Math.max(...c), mn = Math.min(...c), s = mx ? (mx - mn) / mx : 0, l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; if (s < 0.14) return l < 222 ? 2 : 0;
  const d = mx - mn, t = mx === c[0] ? ((c[1] - c[2]) / d + 6) % 6 * 60 : mx === c[1] ? (c[2] - c[0]) / d * 60 + 120 : (c[0] - c[1]) / d * 60 + 240;
  if (s > 0.3 && l > 45 && l < 150) { if (t > 6 && t < 18 && c[0] < 205) return 1; if (t >= 18 && t < 42) return 5; } return 0;
}
{
  const p = Gravador.prototype, cor = p.cor, por = p.por;
  p.cor = function (c) { const r = cor.call(this, c); if (r && typeof c === 'string') { const m = VIDROS.has(c) ? 3 : TIJOLOS.has(c) ? 1 : GRAMADOS.has(c) && estacao !== 3 ? 9 : -1; if (m >= 0) r.m = m; } return r; };
  p.por = function (q, c, l, n, miudo, detalhe) {
    const antes = this.faces.length; por.call(this, q, c, l, n, miudo, detalhe); if (this.faces.length === antes) return; const alto = !Array.isArray(n[0]) && n[2] > 0.9; let m = this.mat;
    if (m === 'fachada') m = alto ? 2 : 3; if (m === undefined) m = c.m ?? materialDaCor(c); else if (m === LISO && (c.m === 3 || (c[2] > c[0] + 35 && c[2] < 125 && c[2] > 80))) m = 3; if (alto && (m === 1 || (m === 5 && q[0][2] > 19))) m = 2; this.faces[antes].mat = m; // laje não é de tijolo
  };
  const vestir = (nome, qual) => { const f = p[nome]; p[nome] = function (...a) { const antes = this.mat, m = qual.call(this, a, antes); if (m !== undefined && antes !== LISO && antes !== SEM_TEXTURA) this.mat = m; try { return f.apply(this, a); } finally { this.mat = antes; } }; };
  const cinzento = c => { const v = Array.isArray(c) ? c : canais(c), mx = Math.max(...v); return (mx - Math.min(...v)) / (mx || 1) < 0.16; }, verde = c => c[1] > c[0] && c[1] > c[2] * 1.1;
  vestir('janelas', () => 3); vestir('vidro', () => 'fachada'); vestir('aguaTelhado', () => estacao === 3 ? 0 : 6);
  for (const k of ['copa', 'arvore', 'coqueiro']) vestir(k, () => 7);
  vestir('bola', (a, antes) => antes === undefined && verde(a[3]) ? 7 : undefined); vestir('cone', (a, antes) => antes === undefined ? verde(a[5]) ? 7 : 6 : undefined);
  vestir('cilindro', ([, , z0, z1, r, c], antes) => antes === 7 ? 5 : antes === undefined && (typeof c === 'string' ? c[0] === '#' : true) && cinzento(c) && (r > 3.5 || r < 1.6) ? 4 : undefined);
  vestir('linhas', ([, c], antes) => antes === undefined && typeof c === 'string' && c[0] === '#' && cinzento(c) ? 4 : undefined);
}
// Veículos têm pintura lisa e brilhante; gente e enfeites, cor simples
const materialDoModelo = chave => /^(carro|trio|socorro|caminhao|gari|vagao|navio|barco|aviao)/.test(chave) ? LISO : /^(gente|helice|cordao|centro|sacos)/.test(chave) ? SEM_TEXTURA : undefined;
