// A cidade em 3D, desenhada pela placa de vídeo (WebGL 2). Balões, placas e avisos continuam na tela
// da frente, a mesma que recebe o mouse e o toque. Sem WebGL 2, o jogo volta ao desenho plano.

// ---------- Câmera que gira ----------
const girar = (x, y) => { const m = TAM / 2, u = x - m, v = y - m; return [m + u * cosG - v * senG, m + u * senG + v * cosG]; };
const desgirar = (x, y) => { const m = TAM / 2, u = x - m, v = y - m; return [m + u * cosG + v * senG, m - u * senG + v * cosG]; };
const projetar = (x, y, z = 0) => { const [a, b] = girar(x, y); return [(a - b) * 32, (a + b) * 16 - z]; };
const noChao = (wx, wy) => desgirar(wx / 64 + wy / 32, wy / 32 - wx / 64); // do ponto da cena ao quadro (com fração)
let giroAlvo = 0;
function mudarGiro(novo) { const [x, y] = noChao(camera.x, camera.y); giro = novo; cosG = Math.cos(giro); senG = Math.sin(giro); [camera.x, camera.y] = projetar(x, y); }

// ---------- Programas da placa de vídeo ----------
const LUZ_GLSL = `
precision highp float; precision highp sampler2DShadow;
uniform vec3 uSol, uSolCor, uCeu, uSolo; uniform float uNoite, uTempo, uNublado; uniform mat4 uParaSol; uniform sampler2D uLamp, uRuido; uniform sampler2DShadow uSombra; uniform float uTexel;
float sombra(vec3 W, vec3 n) {
  vec4 q = uParaSol * vec4(W + n * 1.6 + uSol * 1.2, 1.); vec3 p = q.xyz * .5 + .5; if (p.x < .002 || p.y < .002 || p.x > .998 || p.y > .998 || p.z > 1.) return 1.;
  float s = 0.; for (int k = 0; k < 4; k++) s += texture(uSombra, vec3(p.xy + (vec2(k & 1, k >> 1) - .5) * uTexel * 1.3, p.z)); return s * .25;
}
${PBR_GLSL}
${COR_GLSL}`;
const VS_MALHA = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aCor; layout(location=2) in vec4 aLuz; layout(location=3) in vec4 aN; layout(location=4) in vec4 aI; layout(location=5) in vec4 aJ;
uniform mat4 uVP; out vec3 vW, vN; out vec3 vCor; out vec4 vLuz; out float vClaro; flat out float vMat;
void main() {
  vMat = aCor.a * 255.; float c = cos(aI.w), s = sin(aI.w); vec3 p = vec3(aPos.xy * aJ.x, aPos.z * aJ.x * aJ.y); p.xy = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  vW = (p + aI.xyz) * vec3(${MX}, ${MX}, ${MZ}); vN = vec3(aN.x * c - aN.y * s, aN.x * s + aN.y * c, aN.z); vCor = aCor.rgb; vLuz = vec4(aLuz.rgb, aLuz.a * (1. - aJ.z)); vClaro = aJ.w; gl_Position = uVP * vec4(vW, 1.);
}`;
const FS_MALHA = `#version 300 es
${LUZ_GLSL}
in vec3 vW, vN; in vec3 vCor; in vec4 vLuz; in float vClaro; flat in float vMat; uniform float uAlfa; uniform vec3 uTinta; out vec4 cor;
void main() {
  vec3 n = normalize(vN); vec3 c = material(vCor * mix(.74, 1., smoothstep(-2., 16., vW.z)), n, vW, vMat);
  c = mix(c, vLuz.rgb * 1.12, vLuz.a * smoothstep(.15, .7, uNoite)); c = mix(c, vec3(.94, .95, .96), vClaro); cor = uAlfa < 1. ? vec4(graduar(mix(c, uTinta, .3)), uAlfa) : vec4(graduar(c), vLuz.a * smoothstep(.15, .7, uNoite) * (1. - vClaro) * (vMat > 2.5 && vMat < 3.5 ? .26 : vMat > 12.5 && vMat < 13.5 ? 1. : .55)); // alfa = luz própria, para o brilho; janela brilha menos que lâmpada
}`;
const FS_REFLEXO = `#version 300 es
precision highp float; in vec3 vW, vN, vCor; in vec4 vLuz; uniform vec3 uSol, uSolCor, uCeu, uSolo; uniform float uNoite; out vec4 cor;
void main() { // versão simples da cena, só para o espelho d'água
  if (vW.z < .4) discard; vec3 n = normalize(vN), c = vCor * mix(.74, 1., smoothstep(-2., 16., vW.z)) * (mix(uSolo, uCeu, n.z * .5 + .5) + uSolCor * max(dot(n, uSol), 0.)) * 1.08;
  cor = vec4(mix(c, vLuz.rgb * 1.2, vLuz.a * smoothstep(.15, .7, uNoite)), 1.);
}`;
const VS_SOMBRA = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=4) in vec4 aI; layout(location=5) in vec4 aJ; uniform mat4 uVP;
void main() { float c = cos(aI.w), s = sin(aI.w); vec3 p = vec3(aPos.xy * aJ.x, aPos.z * aJ.x * aJ.y); p.xy = vec2(p.x * c - p.y * s, p.x * s + p.y * c); gl_Position = uVP * vec4((p + aI.xyz) * vec3(${MX}, ${MX}, ${MZ}), 1.); }`;
const FS_SOMBRA = `#version 300 es
precision mediump float; void main() {}`;
const VS_PISO = `#version 300 es
layout(location=0) in vec2 aQ; layout(location=4) in vec4 aI; layout(location=5) in vec4 aJ; uniform mat4 uVP; out vec3 vW; out vec2 vUV; flat out float vCamada; out vec4 vJ;
void main() { vUV = aQ; vCamada = aI.w; vJ = aJ; vW = vec3((aI.xy + aQ) * ${MX}, aI.z * ${MZ}); gl_Position = uVP * vec4(vW, 1.); }`;
const FS_PISO = `#version 300 es
${LUZ_GLSL}
in vec3 vW; in vec2 vUV; flat in float vCamada; in vec4 vJ; uniform sampler2DArray uPisos; out vec4 cor;
void main() {
  if (vCamada >= 0.) { vec4 t = texture(uPisos, vec3(vUV, vCamada)); if (t.a < .4) discard; vec3 c = t.rgb / t.a; // asfalto, grama ou calçada, conforme a cor pintada
    if (uRico > .5) { float l = dot(c, vec3(.3, .59, .11)), s = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)); float m = c.g > c.r + .06 ? 9. : l < .4 && s < .12 ? 11. : 2.; vec4 q = texture(uMat, vec3(vW.xy / 28., m)); vec3 n = normalize(vec3((q.rg * 2. - 1.) * .8, 1.)); cor = vec4(graduar(pbr(c * mix(1., q.b * 2., .6), n, vec3(0., 0., 1.), vW, l > .75 ? .55 : q.a, 0., .04, 1.)), 0.); }
    else cor = vec4(graduar(iluminar(c, vec3(0., 0., 1.), vW)), 0.); }
  else if (vCamada < -1.5) { float o = texture(uRuido, vW.xy * .012 + uTempo * .05).r + texture(uRuido, vW.xy * .019 - uTempo * .04).r; cor = vec4(graduar(iluminar(mix(vJ.rgb, vec3(.92, .97, 1.), smoothstep(1.12, 1.3, o) * .6), vec3(0., 0., 1.), vW)), vJ.a); }
  else cor = vJ;
}`;
// ---------- Brilho (bloom) ----------
const VS_TELA = `#version 300 es
layout(location=0) in vec2 aQ; out vec2 vUV; void main() { vUV = aQ; gl_Position = vec4(aQ * 2. - 1., 0., 1.); }`;
const FS_REDUZ = `#version 300 es
precision highp float; in vec2 vUV; uniform sampler2D uDe; uniform vec2 uPasso; uniform float uPrimeiro; out vec4 cor;
vec3 l(vec2 o) { vec4 t = textureLod(uDe, vUV + o * uPasso, 0.); return uPrimeiro > .5 ? t.rgb * t.rgb * t.a : t.rgb; } // só o que tem luz própria
void main() { cor = vec4((l(vec2(-1.)) + l(vec2(1., -1.)) + l(vec2(-1., 1.)) + l(vec2(1.))) * .2 + l(vec2(0.)) * .2, 1.); }`;
const FS_ABRE = `#version 300 es
precision highp float; in vec2 vUV; uniform sampler2D uDe; uniform vec2 uPasso; uniform float uPeso; out vec4 cor;
vec3 l(float x, float y) { return textureLod(uDe, vUV + vec2(x, y) * uPasso, 0.).rgb; }
void main() { cor = vec4((l(-1., -1.) + l(1., -1.) + l(-1., 1.) + l(1., 1.) + (l(0., -1.) + l(0., 1.) + l(-1., 0.) + l(1., 0.)) * 2. + l(0., 0.) * 4.) / 16. * uPeso, 1.); }`;
const FS_JUNTA = `#version 300 es
precision highp float; in vec2 vUV; uniform sampler2D uDe, uCena, uVol; uniform float uPeso, uAr; uniform vec2 uPasso; out vec4 cor;
vec3 v(float x, float y) { return textureLod(uVol, vUV + vec2(x, y) * uPasso, 0.).rgb; }
void main() {
  vec3 c = textureLod(uCena, vUV, 0.).rgb, b = uPeso > 0. ? textureLod(uDe, vUV, 0.).rgb * uPeso : vec3(0.); b = 1. - exp(-b);
  if (uAr > .5) { vec3 a = (v(-1., -1.) + v(1., -1.) + v(-1., 1.) + v(1., 1.) + (v(0., -1.) + v(0., 1.) + v(-1., 0.) + v(1., 0.)) * 2. + v(0., 0.) * 4.) / 16.; b = 1. - (1. - b) * (1. - a / (1. + a * 1.15)); }
  b += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5) - .5) / 255.; cor = vec4(1. - (1. - c) * (1. - max(b, 0.)), 1.); }`;
const VS_CHAO = `#version 300 es
layout(location=0) in vec2 aQ; uniform mat4 uVP; out vec3 vW; void main() { vW = vec3((aQ * 400. - 160.) * ${MX}, -.6); gl_Position = uVP * vec4(vW, 1.); }`;
const FS_CHAO = `#version 300 es
${LUZ_GLSL}
in vec3 vW; uniform sampler2D uMapa; uniform vec3 uGrama[3]; uniform float uNeve, uFlores, uSujeira, uOnda, uChuva; uniform vec3 uNevoa; out vec4 cor;
float r(vec2 p) { return texture(uRuido, p).r; }
void main() {
  vec2 T = vW.xy / ${MX}; float n1 = r(T * .0013), n2 = r(T * .006 + .3), n3 = r(T * .035), n4 = r(T * .23);
  vec2 torto = (vec2(r(T * .0045 + .17), r(T * .0045 + .61)) - .5) * 2.1 + (vec2(r(T * .013), r(T * .013 + .4)) - .5) * .5;
  vec4 q = texture(uMapa, (T + torto) / ${TAM}.); float m = q.r, mar = q.g, fundo = q.b * 8.;
  bool fora = T.x < 0. || T.y < 0. || T.x > ${TAM}. || T.y > ${TAM}.;
  // terra
  vec3 g = mix(uGrama[0], uGrama[1], smoothstep(.3, .7, n1 * .5 + n2 * .5)); g = mix(g, uGrama[2], smoothstep(.55, .8, n2) * .5); g *= .93 + .1 * n3 + .1 * (n4 - .5);
  if (uFlores > .5 && n4 > .83 && n3 > .6) g = mix(g, fract(n1 * 37.) > .5 ? vec3(1., .93, .5) : vec3(1., .78, .9), .75);
  if (fora) { vec2 c = floor(T / 9.), f = fract(T / 9.); float h = fract(sin(dot(c, vec2(12.99, 78.23))) * 43758.5); if (h > .35 && f.x > .04 && f.y > .04 && f.x < .96 && f.y < .96) { vec3 p = h > .85 ? vec3(.95, .8, .33) : h > .7 ? vec3(.45, .72, .25) : h > .52 ? vec3(.78, .85, .36) : vec3(.62, .46, .3); p *= .92 + .12 * step(.5, fract((h > .6 ? T.x : T.y) * 2.2)); g = mix(g, mix(p, vec3(.93, .96, .98), uNeve), .8); } }
  float faixa = mix(.3, .1, mar); vec3 areia = mix(vec3(.86, .74, .5), vec3(1., .89, .64), mar) * (.94 + .12 * n3); areia = mix(areia, vec3(.93, .95, .97), uNeve * .75);
  vec3 c = mix(g, areia, smoothstep(faixa - .05, faixa + .04, m)); vec3 molhada = areia * vec3(.78, .74, .7); c = mix(c, molhada, smoothstep(.4, .5, m));
  vec3 luz; float acesa = 0.;
  if (m > .5) { // água: rasa e clara na beira, funda e azul longe dela
    float t = uTempo, o1 = r(T * vec2(.011, .02) + t * vec2(.0021, .0012)), o2 = r(T * vec2(.021, .013) - t * vec2(.0016, .0024)), o3 = r(T * vec2(.05, .085) + t * vec2(.004, -.003)), onda = o1 + o2 - 1.;
    vec3 nn = normalize(vec3(onda * .5, (o2 - o1) * .5, 1.));
    vec3 raso = mix(vec3(.42, .82, .78), vec3(.36, .92, .87), mar), medio = mix(vec3(.2, .62, .72), vec3(.07, .68, .82), mar), fim = mix(vec3(.13, .48, .64), vec3(.03, .36, .68), mar);
    float d = smoothstep(.5, .96, m); vec3 a = mix(raso, medio, smoothstep(0., .8, d)); a = mix(a, fim, smoothstep(1.2, 6., fundo + n2 * 1.5 - .75) * mix(.6, 1., mar)); a *= 1. + onda * .2 + (o3 - .5) * .1; a = mix(a, mix(vec3(.42, .33, .16), vec3(.36, .37, .15), smoothstep(.4, .6, n2)) * (.95 + onda * .3), min(1., uSujeira * 1.15) * mix(.92, .92 * smoothstep(7., .5, fundo), mar)); // esgoto: marrom no rio e perto da praia
    a = mix(a, vec3(.75, .87, .92), uNeve * .28);
    a = mix(molhada, a, smoothstep(.5, .57, m) * .9 + .1); c = a; luz = uRico > .5 ? pbr(c, normalize(nn + vec3((o3 - .5) * .12, (o1 - .5) * .12, 0.)), vec3(0., 0., 1.), vW, .14, 0., .05, 1.) : iluminar(c, nn, vW);
    { vec2 o = vec2(onda * 7. + (o3 - .5) * 9., (o3 - .5) * 12. + (o2 - o1) * 5.); vec4 e = espelho(o * uOnda, .8 + uChuva * 1.2); float k = mix(.6, .52, mar) * smoothstep(.5, .56, m) * (1. - uSujeira * .5); luz = luz * (1. - k * e.a) + e.rgb * k; acesa = k * uNoite * smoothstep(.55, .95, max(e.r, e.g)) * .8; }
    float vai = sin(t * .9 + n2 * 14. + n1 * 9.) * .5 + .5; float beira = 1. - smoothstep(.0, .05, abs(m - .53 - vai * .05 - (o3 - .5) * .03)); // espuma que vai e volta na areia
    float crista = sin(fundo * 4.6 + t * .8 + n2 * 9. + onda * 4.); float linhas = smoothstep(.9, .99, crista) * smoothstep(2.6, .4, fundo) * smoothstep(.4, .62, o1) * mar;
    float luzDia = mix(1., .32, uNoite); luz = mix(luz, vec3(.98, 1., 1.) * luzDia, clamp(beira * (.35 + .5 * mar) + linhas * .7, 0., .92));
    luz += vec3(1., .97, .85) * smoothstep(1.34, 1.5, o3 + o1) * .4 * luzDia * smoothstep(.6, .8, m) * (1. - uNublado * .4) * (1. - uSujeira * .8); // brilho do sol
  } else if (uRico > .5) { // relevo da grama e da areia
    vec4 q = texture(uMat, vec3(vW.xy / 34., 9.)), p = texture(uMat, vec3(vW.xy / 36., 10.)); float a = smoothstep(faixa - .05, faixa + .04, m); q = mix(q, p, a); float neve = uNeve * .7; vec3 n = normalize(vec3((q.rg * 2. - 1.) * (1. - neve), 1.)); c *= 1. - uNeve * (1. - a) * vec3(.27, .22, .15) * (.55 + .75 * texture(uRuido, vW.xy * .0009).r); luz = pbr(c * mix(1., q.b * 2., .5 * (1. - neve)), n, vec3(0., 0., 1.), vW, mix(q.a, .6, neve), 0., .03, 1.);
  } else luz = iluminar(c, vec3(0., 0., 1.), vW);
  float longe = max(max(-T.x, T.x - ${TAM}.), max(-T.y, T.y - ${TAM}.)); cor = vec4(graduar(mix(luz, uNevoa, smoothstep(12., 85., longe))), acesa);
}`;

const V3 = { ok: false, malhas: new Map(), peso: 0 };
function iniciar3D() {
  const tela = document.createElement('canvas'); tela.id = 'mundo'; tela.setAttribute('aria-hidden', 'true');
  const gl = tela.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false;
  const programa = (vs, fs) => {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let k = 0; k < n; k++) { const i = gl.getActiveUniform(p, k); u[i.name.replace('[0]', '')] = gl.getUniformLocation(p, i.name); }
    gl.useProgram(p); for (const [k, v] of [['uSombra', 0], ['uLamp', 1], ['uRuido', 2], ['uMapa', 3], ['uPisos', 4], ['uMat', 5], ['uEspelho', 6], ['uCena', 7], ['uDe', 8], ['uVol', 9], ['uFundo', 10]]) if (u[k]) gl.uniform1i(u[k], v); return { p, u };
  };
  const textura = (unid, alvo, ...filtros) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unid); gl.bindTexture(alvo, t); filtros.forEach((v, k) => gl.texParameteri(alvo, [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER, gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T][k], v)); return t; };
  try {
    Object.assign(V3, { gl, tela, malhas: new Map(), pisos: new Map(), naPlaca: 0, pMalha: programa(VS_MALHA, FS_MALHA), pSombra: programa(VS_SOMBRA, FS_SOMBRA), pPiso: programa(VS_PISO, FS_PISO), pChao: programa(VS_CHAO, FS_CHAO), pVerde: programa(VS_NATUREZA, FS_MALHA), pVerdeSombra: programa(VS_NATUREZA, FS_SOMBRA), pReflexo: programa(VS_MALHA, FS_REFLEXO), pVerdeReflexo: programa(VS_NATUREZA, FS_REFLEXO), pReduz: programa(VS_TELA, FS_REDUZ), pAbre: programa(VS_TELA, FS_ABRE), pJunta: programa(VS_TELA, FS_JUNTA), pVolume: programa(VS_TELA, FS_VOLUME), pFeixe: programa(VS_FEIXE, FS_FEIXE), brilho: null, espL: 0, espA: 0, espDe: '', fboEsp: null, verde: null, estacao: -1, mapaDe: '', lampDe: '', sombraEm: -1, solDe: '' });
  } catch (e) { console.warn('3D indisponível:', e.message); return false; }
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  // sombra do sol
  V3.lado = toque ? 1536 : 2048; V3.tSombra = textura(0, gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, V3.lado, V3.lado); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  V3.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, V3.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, V3.tSombra, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  V3.tLamp = textura(1, gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1));
  // ruído suave que se repete: base da grama, das ondas e das nuvens
  { const n = 128, r = semente(3.3), d = new Uint8Array(n * n), a = new Float32Array(n * n); for (let k = 0; k < n * n; k++) a[k] = r(); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += a[(y + j + n) % n * n + (x + i + n) % n] * (i || j ? 1 : 2); d[y * n + x] = limitar((s / 10 - 0.5) * 2.1 + 0.5, 0, 1) * 255; }
    textura(2, gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT, gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); }
  V3.tMapa = textura(3, gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
  V3.tPisos = textura(4, gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 8, gl.RGBA8, 128, 128, 200);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  { const n = toque ? 128 : 256; textura(5, gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT, gl.REPEAT); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, n, n, MATERIAIS.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, V3.materiais ||= gerarTexturas(n)); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, toque ? 2 : 4); }
  V3.tEsp = textura(6, gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  V3.bInst = gl.createBuffer(); V3.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, V3.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  V3.vQuad = gl.createVertexArray(); gl.bindVertexArray(V3.vQuad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); for (const k of [4, 5]) { gl.enableVertexAttribArray(k); gl.vertexAttribDivisor(k, 1); } gl.bindVertexArray(null);
  V3.vChao = gl.createVertexArray(); gl.bindVertexArray(V3.vChao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  prepararFeixes();
  // O celular pode tomar a placa de vídeo de volta: aí a cena é refeita do zero
  tela.addEventListener('webglcontextlost', e => { e.preventDefault(); V3.ok = false; }); tela.addEventListener('webglcontextrestored', () => { tela.remove(); V3.ok = iniciar3D(); });
  document.getElementById('mapa').before(tela); return V3.ok = true;
}

// ---------- Modelos na memória da placa ----------
let prazo = 0; // até quando este quadro pode criar modelos novos, para a tela não travar
function malha(chave, pintar, lados) {
  let m = V3.malhas.get(chave); if (m && m.estacao === estacao) { m.uso = V3.quadro; return m; }
  if (performance.now() > prazo) { if (m) m.uso = V3.quadro; return m || null; } // usa a da estação passada até dar tempo
  const gl = V3.gl, r = gravar(pintar, lados, materialDoModelo(chave)); if (m) descartar(chave, m);
  m = { estacao, uso: V3.quadro, total: r.total, grandes: r.grandes, vao: gl.createVertexArray(), vbo: gl.createBuffer(), n: 0, em: 0, fila: [], fantasmas: [] };
  gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo); gl.bufferData(gl.ARRAY_BUFFER, r.dados, gl.STATIC_DRAW); V3.peso += r.dados.byteLength;
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 24, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.BYTE, true, 24, 20);
  for (const k of [4, 5]) { gl.enableVertexAttribArray(k); gl.vertexAttribDivisor(k, 1); } gl.bindVertexArray(null); V3.malhas.set(chave, m); return m;
}
function descartar(chave, m) { V3.gl.deleteVertexArray(m.vao); if (m.verde) V3.gl.deleteVertexArray(m.verde); V3.gl.deleteBuffer(m.vbo); V3.peso -= m.total * 24; V3.malhas.delete(chave); }
// Coloca um modelo na cena deste quadro. x e y são o centro, em quadros
function por3D(m, x, y, z = 0, ang = 0, escala = 1, alto = 1, apagado = 0, claro = 0) { if (m) { if (!m.fila.length) V3.usadas.push(m); m.fila.push(x, y, z, ang, escala, alto, apagado, claro); } }
const chavePredio = (t, n, v) => t + n + '.' + variante(t, n, v);
function malhaPredio(t, n, v) { const z = TIPOS[t].zona; if (z && !n) n = 1; const w = variante(t, n, v); return malha(t + n + '.' + w, g => { PINTURA[t](g, n, w); if (!z && n) enfeitar(g, t, n); }); }

// Ruas e trilhos: cada tipo de quadro é pintado uma vez, visto de cima
function piso(chave, pintar) {
  let k = V3.pisos.get(chave); if (k !== undefined) return k; if (V3.pisos.size >= 200) return 0;
  const n = 128, t = V3.rasc ||= document.createElement('canvas'); t.width = t.height = n; const g = t.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, n, n); g.setTransform(n / 64, -n / 64, n / 32, n / 32, n / 2, n / 2); pintar(g); g.setTransform(1, 0, 0, 1, 0, 0);
  const gl = V3.gl; k = V3.pisos.size; V3.pisos.set(chave, k); gl.activeTexture(gl.TEXTURE4); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, n, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, g.getImageData(0, 0, n, n)); V3.pisosNovos = true; return k;
}

// ---------- Terreno: litoral curvo e luz dos postes ----------
function mapearAgua(c) {
  const E = 4, N = TAM * E, T = TAM * TAM, perto = i => ehAgua(c.terreno[i]) || VIZINHOS[i].some(j => ehAgua(c.terreno[j]));
  let h = 7; for (let i = 0; i < T; i++) h = Math.imul(h ^ (c.terreno[i] + (c.cel[i] && perto(i) ? 5 : 0)), 16777619) + i | 0; if (V3.mapaDe === c.nome + h) return; V3.mapaDe = c.nome + h;
  let a = new Float32Array(N * N), b = new Float32Array(N * N), s = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const t = c.terreno[(y >> 2) * TAM + (x >> 2)]; a[y * N + x] = ehAgua(t) ? 1 : 0; s[y * N + x] = t === MAR ? 1 : 0; }
  const agua = a.slice(), borrar = (de, r) => { for (const [p, q] of [[1, N], [N, 1]]) { for (let l = 0; l < N; l++) { const o = l * q; let v = 0; for (let k = -r; k <= r; k++) v += de[o + limitar(k, 0, N - 1) * p]; for (let k = 0; k < N; k++) { b[o + k * p] = v / (2 * r + 1); v += de[o + Math.min(N - 1, k + r + 1) * p] - de[o + Math.max(0, k - r) * p]; } } de.set(b); } };
  borrar(a, 3); borrar(a, 2); borrar(s, 6); borrar(s, 5); const w = agua.slice(); borrar(w, 6); borrar(w, 5);
  // distância até a margem, em quadros
  const d = agua.map(v => v ? 99 : 0), p = (i, j, e) => { if (d[j] + e < d[i]) d[i] = d[j] + e; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (!d[i]) continue; if (x) p(i, i - 1, 1); if (y) { p(i, i - N, 1); if (x) p(i, i - N - 1, 1.41); if (x < N - 1) p(i, i - N + 1, 1.41); } }
  for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) { const i = y * N + x; if (!d[i]) continue; if (x < N - 1) p(i, i + 1, 1); if (y < N - 1) { p(i, i + N, 1); if (x < N - 1) p(i, i + N + 1, 1.41); if (x) p(i, i + N - 1, 1.41); } }
  borrar(d, 2); borrar(d, 2);
  const px = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const q = c.cel[(Math.floor(i / N) >> 2) * TAM + (i % N >> 2)]; let m = a[i]; if (q && !agua[i]) m = Math.min(m, 0.26); px[i * 4] = m * 255; px[i * 4 + 1] = limitar(s[i] / Math.max(0.02, w[i]) * 1.4 - 0.2, 0, 1) * 255; px[i * 4 + 2] = limitar(d[i] / E / 8, 0, 1) * 255; px[i * 4 + 3] = 255; }
  const gl = V3.gl; gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
}
const posteAqui = (c, i, x, y) => { if ((x + y) % 2 || !ehVia(c.cel[i]) || c.cel[i].tr) return 0; const m = mascaraVia(c, i); return m === 5 || m === 1 || m === 4 ? 1 : m === 10 || m === 2 || m === 8 ? 2 : 0; };
function mapearLuz(c, a) {
  const fontes = []; let h = 1; for (let i = 0; i < c.cel.length; i++) { const p = c.cel[i]; if (!p || a.escuro[i]) continue; const x = i % TAM, y = (i - x) / TAM, k = posteAqui(c, i, x, y), f = k ? 1 : ehVia(p) ? 0 : p.n && TIPOS[p.t].zona && a.energia[i] ? 0.4 : 0; if (f) { fontes.push([x + (k === 2 ? 0.25 : 0.5), y + (k === 1 ? 0.25 : 0.5), f]); h = Math.imul(h ^ (i * 4 + k + (f < 1 ? 3 : 0)), 16777619); } }
  if (V3.lampDe === c.nome + h) return; V3.lampDe = c.nome + h; const N = TAM * 2, l = new Float32Array(N * N), d = new Uint8Array(N * N);
  for (const [x, y, f] of fontes) for (let v = Math.max(0, Math.floor(y * 2) - 4); v <= Math.min(N - 1, Math.floor(y * 2) + 4); v++) for (let u = Math.max(0, Math.floor(x * 2) - 4); u <= Math.min(N - 1, Math.floor(x * 2) + 4); u++) { const q = Math.hypot((u + 0.5) / 2 - x, (v + 0.5) / 2 - y); l[v * N + u] += f * Math.max(0, 1 - q / 1.9) ** 1.6; }
  for (let k = 0; k < N * N; k++) d[k] = (1 - Math.exp(-l[k] * 0.95)) * 255; const gl = V3.gl; gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, d);
}

// Lugar e direção de quem anda na rua, em quadros
function lugarNaVia(k, lado) {
  const f = t => { const [ex, ey] = LADOS[k.ent], [sx, sy] = LADOS[k.sai], u = 1 - t, ax = 0.5 - ex * 0.5 - ey * lado, ay = 0.5 - ey * 0.5 + ex * lado, bx = 0.5 + sx * 0.5 - sy * lado, by = 0.5 + sy * 0.5 + sx * lado, r = k.ent === k.sai, mx = r ? (ax + bx) / 2 : 0.5 - ey * lado - sy * lado, my = r ? (ay + by) / 2 : 0.5 + ex * lado + sx * lado; return [u * u * ax + 2 * u * t * mx + t * t * bx, u * u * ay + 2 * u * t * my + t * t * by]; };
  const [x, y] = f(k.t), [a, b] = f(Math.max(0, k.t - 0.04)), [c, d] = f(Math.min(1, k.t + 0.04)), i = k.i % TAM; return [i + x, (k.i - i) / TAM + y, Math.hypot(c - a, d - b) > 1e-4 ? Math.atan2(d - b, c - a) : Math.atan2(LADOS[k.sai][1], LADOS[k.sai][0])];
}

// ---------- Brilho (bloom) ----------
// A cena vai para uma imagem à parte; a luz própria é reduzida em degraus, borrada e somada de volta
function prepararBrilho(L, A) {
  const gl = V3.gl; let b = V3.brilho; if (b && b.L === L && b.A === A) return b;
  if (!b) { b = V3.brilho = { fbo: gl.createFramebuffer(), cor: gl.createRenderbuffer(), z: gl.createRenderbuffer(), copia: gl.createFramebuffer(), cena: gl.createTexture(), fundo: gl.createTexture(), vol: { t: gl.createTexture(), f: gl.createFramebuffer() }, niveis: [], am: Math.min(toque ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES)) }; }
  b.L = L; b.A = A; const imagem = (unid, t, l, a) => { gl.activeTexture(gl.TEXTURE0 + unid); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, l, a, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); };
  gl.bindFramebuffer(gl.FRAMEBUFFER, b.fbo); for (const [r, f, onde] of [[b.cor, gl.RGBA8, gl.COLOR_ATTACHMENT0], [b.z, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, b.am, f, L, A); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, onde, gl.RENDERBUFFER, r); }
  imagem(7, b.cena, L, A); gl.bindFramebuffer(gl.FRAMEBUFFER, b.copia); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, b.cena, 0);
  gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, b.fundo); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, L, A, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, b.fundo, 0);
  { const v = b.vol, e = toque ? 6 : 3; v.l = Math.ceil(L / e); v.a = Math.ceil(A / e); imagem(9, v.t, v.l, v.a); gl.bindFramebuffer(gl.FRAMEBUFFER, v.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, v.t, 0); }
  for (const n of b.niveis) { gl.deleteTexture(n.t); gl.deleteFramebuffer(n.f); } b.niveis = [];
  for (let k = 0, l = L >> 1, a = A >> 1; k < 6 && l > 8 && a > 8; k++, l >>= 1, a >>= 1) { const n = { t: gl.createTexture(), f: gl.createFramebuffer(), l, a }; imagem(8, n.t, l, a); gl.bindFramebuffer(gl.FRAMEBUFFER, n.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, n.t, 0); b.niveis.push(n); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); return b;
}
function somarBrilho(forca, abertura, ar) { // ar: prepara a conta da luz no ar, ou nada
  const gl = V3.gl, b = V3.brilho, N = b.niveis; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, b.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b.copia); gl.blitFramebuffer(0, 0, b.L, b.A, 0, 0, b.L, b.A, gl.COLOR_BUFFER_BIT | (ar ? gl.DEPTH_BUFFER_BIT : 0), gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(V3.vChao); gl.activeTexture(gl.TEXTURE8);
  const passar = (pr, de, l, a, para, f) => { gl.useProgram(pr.p); gl.bindTexture(gl.TEXTURE_2D, de); gl.uniform2f(pr.u.uPasso, 1 / l, 1 / a); f(pr.u); gl.bindFramebuffer(gl.FRAMEBUFFER, para.f); gl.viewport(0, 0, para.l, para.a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  if (ar) { ar(); gl.bindFramebuffer(gl.FRAMEBUFFER, b.vol.f); gl.viewport(0, 0, b.vol.l, b.vol.a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.activeTexture(gl.TEXTURE8); }
  if (forca) N.forEach((n, k) => { const de = k ? N[k - 1] : { t: b.cena, l: b.L, a: b.A }; passar(V3.pReduz, de.t, de.l, de.a, n, u => gl.uniform1f(u.uPrimeiro, k ? 0 : 1)); });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); if (forca) for (let k = N.length - 1; k > 0; k--) passar(V3.pAbre, N[k].t, N[k].l, N[k].a, N[k - 1], u => gl.uniform1f(u.uPeso, abertura));
  gl.disable(gl.BLEND); passar(V3.pJunta, N[0].t, b.vol.l, b.vol.a, { f: null, l: b.L, a: b.A }, u => { gl.uniform1f(u.uPeso, forca); gl.uniform1f(u.uAr, ar ? 1 : 0); }); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindVertexArray(null);
}

// ---------- Reflexo planar ----------
// Mar, rios, lagos e poças ficam todos no mesmo plano: uma só imagem espelhada serve para todos
function prepararEspelho(l, a) {
  const gl = V3.gl; l = Math.max(2, Math.round(l)); a = Math.max(2, Math.round(a)); if (V3.fboEsp && V3.espL === l && V3.espA === a) return; V3.espL = l; V3.espA = a; V3.espDe = '';
  gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, V3.tEsp); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, l, a, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  if (!V3.fboEsp) { V3.fboEsp = gl.createFramebuffer(); V3.zEsp = gl.createRenderbuffer(); }
  gl.bindRenderbuffer(gl.RENDERBUFFER, V3.zEsp); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, l, a);
  gl.bindFramebuffer(gl.FRAMEBUFFER, V3.fboEsp); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, V3.tEsp, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, V3.zEsp); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
const espelharMatriz = m => { const r = m.slice(); for (let k = 0; k < 4; k++) { r[8 + k] = -m[8 + k]; r[12 + k] -= m[8 + k] * 1.2; } return r; }; // vira a altura no nível da água

// ---------- Sol ----------
const mistura3 = (a, b, f) => a.map((v, k) => v + (b[k] - v) * f);
function luzDoDia(h, c, camada) {
  const n = camada ? 0 : escuridao(h), po = camada ? 0 : crepusculo(h), chove = !camada && c.chuva > c.dia ? c.tempestade > c.dia ? 0.75 : 0.45 : 0, a = limitar((h - 12.3) / 6.5, -1, 1) * 0.95, x = -0.42, y = 0.9, alto = camada ? 1.1 : 1.02 - 0.42 * Math.abs(a);
  let dir = n > 0.5 ? [-0.5, 0.65, 0.9] : [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), alto]; const t = Math.hypot(...dir); dir = dir.map(v => v / t);
  let sol = mistura3([0.74, 0.69, 0.58], [0.95, 0.52, 0.24], po * 0.75), ceu = mistura3([0.66, 0.7, 0.76], [0.66, 0.56, 0.6], po * 0.6), solo = mistura3([0.42, 0.42, 0.4], [0.42, 0.34, 0.34], po * 0.6);
  sol = sol.map(v => v * (1 - chove) * Math.abs(1 - 2 * n) * (n > 0.5 ? 0.26 : 1)); if (n > 0.5) sol = [sol[0] * 0.55, sol[1] * 0.7, sol[2] * 1.25]; ceu = mistura3(ceu, [0.2, 0.24, 0.42], n).map(v => v * (1 - chove * 0.22)); solo = mistura3(solo, [0.13, 0.15, 0.28], n).map(v => v * (1 - chove * 0.15));
  if (raio && !calmo) { const q = V3.tempo - raio.tempo; if (q >= 0 && q < 0.5) ceu = ceu.map(v => v + (0.5 - q) * raio.forca); } return { n, dir, sol, ceu, solo };
}
function matrizDoSol(dir, cx, cy, raioVisto) {
  const z = dir, h = Math.hypot(z[0], z[1]), r = [-z[1] / h, z[0] / h, 0], u = [z[1] * r[2] - z[2] * r[1], z[2] * r[0] - z[0] * r[2], z[0] * r[1] - z[1] * r[0]], q = 2 * raioVisto / V3.lado, W = [cx * MX, cy * MX, 0], o = v => v[0] * W[0] + v[1] * W[1] + v[2] * W[2], a = Math.round(o(r) / q) * q, b = Math.round(o(u) / q) * q, f = raioVisto + 700, e = 1 / raioVisto;
  return new Float32Array([r[0] * e, u[0] * e, -z[0] / f, 0, r[1] * e, u[1] * e, -z[1] / f, 0, r[2] * e, u[2] * e, -z[2] / f, 0, -a * e, -b * e, o(z) / f, 1]);
}
function matrizDaCamera(L, A) {
  const z = camera.zoom, m = TAM / 2, ex = 2 * z / L, ey = 2 * z / A, D = 27.713, R = A / z / 32 * D + 900, k = [m - m * cosG + m * senG, m - m * senG - m * cosG];
  // quadro girado: a = cx - sy + k0, b = sx + cy + k1; tela: ((a-b)*32, (a+b)*16 - z)
  const ax = (cosG - senG) / MX, ay = (-senG - cosG) / MX, bx = (cosG + senG) / MX, by = (cosG - senG) / MX, d0 = k[0] - k[1], s0 = k[0] + k[1], p0 = camera.y / 16 * D;
  return new Float32Array([ax * 32 * ex, -bx * 16 * ey, -bx * D / R, 0, ay * 32 * ex, -by * 16 * ey, -by * D / R, 0, 0, ey / MZ, -0.5 / R, 0, (d0 * 32 - camera.x) * ex, -(s0 * 16 - camera.y) * ey, -(s0 * D - p0) / R, 1]);
}
const CORES_GRAMA = [[[0.36, 0.6, 0.23], [0.44, 0.69, 0.27], [0.58, 0.74, 0.33]], [[0.29, 0.54, 0.2], [0.37, 0.62, 0.23], [0.52, 0.68, 0.28]], [[0.72, 0.62, 0.24], [0.86, 0.7, 0.3], [0.88, 0.55, 0.24]], [[0.86, 0.91, 0.95], [0.94, 0.97, 1], [0.8, 0.88, 0.94]]];
const NEVOA_3D = [[0.72, 0.86, 0.92], [0.68, 0.86, 0.95], [0.9, 0.82, 0.68], [0.88, 0.92, 0.95]];

// ---------- Cena ----------
let conferido3D = -9;
function desenharCena3D(canvas, c, a, tempo, extra) {
  const gl = V3.gl, L = canvas.clientWidth, A = canvas.clientHeight, g = canvas.getContext('2d'), dpr = canvas.width / L, z = camera.zoom, camada = CAMADAS[extra.camada], fr = extra.fracao || 0, T = TAM;
  if (V3.tela.width !== canvas.width || V3.tela.height !== canvas.height) { V3.tela.width = canvas.width; V3.tela.height = canvas.height; }
  V3.quadro = (V3.quadro || 0) + 1; V3.tempo = tempo; V3.usadas = []; const primeira = V3.dono !== c; V3.dono = c; prazo = performance.now() + (primeira ? 1500 : toque ? 9 : 14); if (primeira) conferido3D = -9;
  if (V3.estacao !== estacao) { V3.estacao = estacao; V3.pisos.clear(); V3.mapaDe = ''; chaoMudou = true; }
  if (chaoMudou || tempo - conferido3D > 0.5 || tempo < conferido3D) { conferido3D = tempo; vias = []; for (let i = 0; i < c.cel.length; i++) if (ehVia(c.cel[i])) vias.push(i); mapearLuz(c, a); mapearAgua(c); chaoMudou = false; }
  const { n, dir, sol, ceu, solo } = luzDoDia(extra.hora, c, camada), t = calmo ? 40 : tempo;
  // quadros à vista, com folga para torres e sombras que entram na tela
  const vx0 = camera.x - L / 2 / z - 90, vx1 = camera.x + L / 2 / z + 90, vy0 = camera.y - A / 2 / z - (V3.refletia ? 190 : 70), vy1 = camera.y + A / 2 / z + 230, q4 = [[vx0, vy0], [vx1, vy0], [vx0, vy1], [vx1, vy1]].map(([x, y]) => noChao(x, y)), X0 = Math.max(0, Math.floor(Math.min(...q4.map(p => p[0])))), X1 = Math.min(T - 1, Math.ceil(Math.max(...q4.map(p => p[0])))), Y0 = Math.max(0, Math.floor(Math.min(...q4.map(p => p[1])))), Y1 = Math.min(T - 1, Math.ceil(Math.max(...q4.map(p => p[1]))));
  const vistos = [], pisos = [], vidros = []; for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const [px, py] = projetar(x + 0.5, y + 0.5); if (px > vx0 && px < vx1 && py > vy0 && py < vy1) vistos.push([idx(x, y), px, py, x, y]); }
  { const xs = q4.map(p => p[0]), ys = q4.map(p => p[1]); semearNatureza(c, vistos, Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys), vx0, vx1, vy0, vy1); }
  const cinza = camada ? 0.55 : 0, baixo = camada ? 0.16 : 1, noFrente = [];
  const pisoDe = (p, i) => { const mk = ehVia(p) ? mascaraVia(c, i) : 0, tr = ehTrilho(p), mt = tr ? mascaraTrilho(c, i) : 0, rua = ehVia(p); return piso((rua ? p.t + mk : '') + (tr ? 't' + mt : ''), w => { if (rua) pintarRua(w, mk, false, p.t); if (tr) pintarTrilho(w, mt, false, rua); }); };
  const corLosango = (x, y, cor, alfa, h = 0.9) => { const [r, s, u] = canais(cor); vidros.push(x, y, h, -1, r / 255, s / 255, u / 255, alfa); };

  const feixes = [], comFeixe = !camada && n > 0.12 && z > 0.35 && !(toque && qualidade <= 1), deFrente = (k, forte) => { if (!comFeixe || !c.cel[k.i]) return; const [x, y, an] = lugarNaVia(k, k.lado); feixes.push(x + Math.cos(an) * 0.13, y + Math.sin(an) * 0.13, 4, an, -0.05, 52, 11, forte); };
  for (const [i, px, py, x, y] of vistos) {
    const p = c.cel[i], cx = x + 0.5, cy = y + 0.5, agua = ehAgua(c.terreno[i]);
    if (camada) { const v = camada.f(c, a, i); if ((!agua || p) && v !== null) corLosango(x, y, corCamada(camada.cores, v), 0.82); }
    if (!p) continue; // a vegetação dos quadros livres nasce na placa de vídeo (natureza.js)
    if (ehChao(p)) {
      pisos.push(x, y, 0, pisoDe(p, i), 1, 1, 1, 1); const mk = ehVia(p) ? mascaraVia(c, i) : mascaraTrilho(c, i);
      if (agua) por3D(malha('ponte' + mk, (w, G) => ponte3D(G, mk)), cx, cy); if (camada) continue;
      const po = posteAqui(c, i, x, y); if (po && z > 0.3) enfeitarCena(c, i, p, cx, cy, po); if (po) por3D(malha('poste' + po, (w, G) => poste3D(G, po === 1)), cx, cy, 0, 0, 1, 1, a.escuro[i]);
      if (po && comFeixe && !a.escuro[i]) feixes.push(x + (po === 1 ? 0.5 : 0.21), y + (po === 1 ? 0.21 : 0.5), 25.4, 0, -1.5707, 29, 17, 0.85);
      if (p.t === 'avenida' && (x + y) % 2 && [5, 1, 4, 10, 2, 8].includes(mk)) por3D(malha('canteiro3', w => arvore(w, 0.5, 0.5, 0.6, '#4f9f50')), cx, cy);
      if (p.t === 'expressa' && [5, 1, 4, 10, 2, 8].includes(mk)) por3D(malha('mureta', (w, G) => G.caixa(0, 0.485, 1, 0.515, 0, 3.4, '#e0ddd2')), cx, cy, 0, [5, 1, 4].includes(mk) ? 0 : 1.5708);
      if (p.tr) { const e = !!(mascaraTrilho(c, i) & 5), f = trancados.has(i); por3D(malha('cancela' + e + f, w => pintarCancela(w, e, f)), cx, cy); }
      const s = z > 0.45 && naVista.get(i); if (s && s.sinal && ehVia(p)) { const v = verdeEmX(i); por3D(malha('sinal' + v, w => pintarSemaforo(w, v)), cx, cy); }
      if (a.alagado[i]) vidros.push(x, y, 1.4, -2, 0.42, 0.56, 0.6, 0.78 * a.alagado[i]);
      continue;
    }
    if (p.obra) { if (camada) por3D(malhaPredio(p.t, p.n, p.v), cx, cy, 0, 0, 1, baixo, 0, cinza); else obra3D(c, p, i, cx, cy, t, fr, a); noFrente.push([i, px, py, p]); continue; }
    por3D(malhaPredio(p.t, p.n, p.v), cx, cy, 0, 0, 1, baixo, a.escuro[i] || (TIPOS[p.t].zona && !p.n) ? 1 : 0, cinza); if (camada) continue;
    if (p.lx > 1 && p.n) { const s = p.lx > 3.5 ? 3 : p.lx > 2 ? 2 : 1; por3D(malha('sacos' + s, (w, G) => sacos3D(G, s)), cx, cy); } if (!TIPOS[p.t].zona) enfeitarCena(c, i, p, cx, cy, 0, z < 0.3);
    if (TIPOS[p.t].zona && !p.n) por3D(malha('aVenda' + p.t, (w, G) => placaVenda3D(G, COR_ZONA[p.t])), cx, cy);
    if (p.t === 'eolica' || p.t === 'eolicaMar') { const k = Math.floor(((t * 1.6 + i) % 2.0944) / 2.0944 * 16); por3D(malha('helice' + k, (w, G) => helice3D(G, k / 16 * 2.0944)), cx, cy); }
    if (p.t === 'farol' && !a.escuro[i] && n > 0.3 && !(toque && qualidade <= 1)) for (const s of [0, Math.PI]) feixes.push(x + 0.56, y + 0.5, 73, (calmo ? 0.6 : tempo * 0.7) + s, -0.07, 430, 46, 0.42);
    if (p.t === 'roda') { const k = a.energia[i] ? Math.floor(((t * 0.12) % 0.628) / 0.628 * 12) : 0; por3D(malha('rodaG' + k, w => rodaGigante(w, k / 12 * 0.628, 1)), cx, cy); }
    noFrente.push([i, px, py, p]);
  }
  // Quem se move
  moverCargas(c, a, c.dia + fr);
  if (!camada) {
    const naRua = (k, m, lado, d = 0) => { if (!c.cel[k.i] || !m) return; const [x, y, an] = lugarNaVia(k, lado); por3D(m, x, y, 0.4, an + d); }, visto = new Set(vistos.map(q => q[0]));
    if (z > 0.28) {
      for (const k of carros) if (visto.has(k.i)) { deFrente(k, 0.75); if (k.onibus && enfeiteDe(c) === 'carnaval') { const l = calmo ? 0 : Math.floor(tempo * 3) % 3; naRua(k, malha('trio' + l, (w, G) => trio3D(G, l)), k.lado); continue; } const m = k.onibus ? 3 : k.modelo, cor = k.onibus ? '#ffb61f' : m === 2 ? '#ffffff' : k.cor; naRua(k, malha('carro' + m + cor, (w, G) => carro3D(G, m, cor)), k.lado); }
      for (const k of carga) if (visto.has(k.i)) { deFrente(k, 0.85); if (k.gari) { naRua(k, malha('gari', (w, G) => gari3D(G)), k.lado); continue; } const luz = !calmo && Math.floor(tempo * 2.5) % 2; naRua(k, k.socorro ? malha('socorro' + k.socorro + luz, w => pintarSocorro(w, 0, k.socorro, luz), true) : malha('caminhao' + k.item, w => pintarCaminhao(w, 0, k.item), true), k.lado); }
    }
    for (const k of trens) if (visto.has(k.i)) naRua(k, malha('vagao' + k.tipo + k.item, w => pintarVagao(w, 0, k.tipo, k.item), true), 0, k.d === (k.t < 0.5 ? k.ent : k.sai) ? 0 : Math.PI);
    if (z > 0.7) for (const k of gente) if (visto.has(k.i)) { const via = c.cel[k.i], f = via && via.t === 'avenida' ? 0.445 : via && via.t === 'expressa' ? 0.475 : 0.42, passo = calmo ? 1 : Math.floor(tempo * 7 + k.fase) % 4, ch = !!extra.chuva && estacao !== 3; naRua(k, malha('gente' + k.tipo + passo + ch, (w, G) => pessoa3D(G, k.tipo, passo, ch)), k.lado * f); }
    for (const b of barcos) { const [dx, dy] = LADOS[b.d], x = b.i % T, y = (b.i - x) / T, cor = ['#e8483a', '#ffffff', '#2f7bd8', '#2fa866'][b.tipo]; por3D(malha('barco3' + b.tipo, (w, G) => barco3D(G, cor, b.tipo > 0)), x + 0.5 + dx * b.t, y + 0.5 + dy * b.t, calmo ? 0 : Math.sin(tempo * 1.7 + b.i) * 0.7, Math.atan2(dy, dx)); }
    for (const [k, vel] of [[0, 0.5], [1, 0.36]]) por3D(malha('navio3', (w, G) => navio3D(G)), T + 5 + k * 6, 110 - ((t * vel + k * 60) % 130), 0, -1.5708, 2.2);
    if (a.conta.aeroporto && !calmo) { const f = tempo % 40; if (f < 16) por3D(malha('aviao3', (w, G) => aviao3D(G)), -10 + f * 6.4, 34 + f * 1.5, 230, 0.23, 3.2); }
  }
  // O que está prestes a ser construído aparece no lugar, já com o desenho certo
  const fantasmas = [], contornos = [];
  if (extra.previa) { const { tipo, demolir, lista, predio, ok } = extra.previa; let modelos = 0; for (const i of lista) {
    const x = i % T, y = (i - x) / T, bom = ok(i), tt = TIPOS[tipo]; contornos.push([i, bom ? '#ffffff' : '#ff6a5a']); corLosango(x, y, demolir ? (bom ? '#ff4a38' : '#ffffff') : bom ? '#ffffff' : '#ff4a38', demolir && !bom ? 0.15 : 0.45, 1.6);
    if (bom && tt && !tt.via && !tt.trilho && !tt.aterra && modelos++ < 60) { const m = predio ? malhaPredio(predio.t, predio.n, predio.v) : malhaPredio(tipo, 0, modeloNovo(i)); if (m) fantasmas.push([m, x + 0.5, y + 0.5]); }
  } }
  if (V3.pisosNovos) { V3.pisosNovos = false; gl.activeTexture(gl.TEXTURE4); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }

  // Uma remessa só para a placa com a posição de tudo
  let total = (pisos.length + vidros.length + feixes.length) / 8 + fantasmas.length; for (const m of V3.usadas) total += m.fila.length / 8; if (!V3.inst || V3.inst.length < total * 8) V3.inst = new Float32Array(Math.ceil(total * 1.4 + 200) * 8); let em = 0;
  const guardar = l => { V3.inst.set(l, em); const o = em * 4; em += l.length; return o; };
  for (const m of V3.usadas) { m.n = m.fila.length / 8; m.em = guardar(m.fila); } const oPisos = guardar(pisos), oVidros = guardar(vidros), oFeixes = guardar(feixes); for (const f of fantasmas) f[3] = guardar([f[1], f[2], 0.6, 0, 1, 1, 0, 0]);
  gl.bindBuffer(gl.ARRAY_BUFFER, V3.bInst); gl.bufferData(gl.ARRAY_BUFFER, V3.inst.subarray(0, em), gl.DYNAMIC_DRAW);
  const ligar = o => { gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 32, o); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 32, o + 16); }, pecas = so => { for (const m of V3.usadas) { gl.bindVertexArray(m.vao); ligar(m.em); gl.drawArraysInstanced(gl.TRIANGLES, 0, so || z < 0.42 ? m.grandes || m.total : m.total, m.n); } };

  gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
  // 1. Sombras: refeitas quando a vista muda ou algumas vezes por segundo
  const [mx, my] = noChao(camera.x, camera.y + 20 / z), rv = limitar(Math.hypot(L / 2 / z, A / z) * 1.02 + 60, 200, 3600), alvoSol = [mx, my, rv].map(v => Math.round(v * 2)).join() + dir.map(v => v.toFixed(2)).join();
  if (alvoSol !== V3.solDe || V3.quadro % (qualidade > 1 ? 2 : 4) === 0) {
    V3.solDe = alvoSol; V3.paraSol = matrizDoSol(dir, mx, my, rv); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, V3.fbo); gl.viewport(0, 0, V3.lado, V3.lado); gl.clear(gl.DEPTH_BUFFER_BIT);
    if (sol[0] + sol[1] > 0.1 && !camada) { gl.useProgram(V3.pSombra.p); gl.uniformMatrix4fv(V3.pSombra.u.uVP, false, V3.paraSol); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); pecas(true); gl.useProgram(V3.pVerdeSombra.p); gl.uniformMatrix4fv(V3.pVerdeSombra.u.uVP, false, V3.paraSol); desenharNatureza(V3.pVerdeSombra.u, c, t, z, camada, true); gl.disable(gl.POLYGON_OFFSET_FILL); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, V3.tSombra);
  }
  // 2. Cena
  // Chão molhado: encharca em meio minuto de chuva e seca devagar
  { const q = !camada && c.chuva > c.dia && estacao !== 3 ? 1 : 0, dt = limitar(tempo - (V3.molhouEm ?? tempo), 0, 0.2); V3.molhouEm = tempo; V3.molhado = primeira ? q : limitar((V3.molhado || 0) + (q ? dt / 25 : -dt / 45), 0, 1); }
  const cores = camada ? null : corDoMomento(extra.hora, c, n, c.chuva > c.dia && estacao !== 3);
  const olho = [(cosG + senG) * 0.612, (cosG - senG) * 0.612, 0.5], rico = camada || (toque && qualidade <= 1) ? 0 : 1; // para onde fica quem olha
  const vp = matrizDaCamera(L, A), nevoa = mistura3(NEVOA_3D[estacao], [0.09, 0.12, 0.24], n * 0.92);
  const refletir = V3.refletia = !!rico && (V3.molhado > 0.02 || vistos.some(v => ehAgua(c.terreno[v[0]]))); // só quando há onde refletir
  const usar = ({ p, u }) => { gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uParaSol, false, V3.paraSol); gl.uniform3fv(u.uSol, dir); gl.uniform3fv(u.uSolCor, sol); gl.uniform3fv(u.uCeu, ceu); gl.uniform3fv(u.uSolo, solo); gl.uniform1f(u.uNoite, n); gl.uniform1f(u.uTempo, t % 3000); gl.uniform1f(u.uNublado, camada || calmo ? 0 : 0.3); gl.uniform1f(u.uTexel, 1 / V3.lado); gl.uniform3fv(u.uOlho, olho); gl.uniform1f(u.uMolhado, V3.molhado * 0.9); gl.uniform1f(u.uRico, rico); aplicarCor(u, cores); if (u.uPB) gl.uniform1f(u.uPB, estiloCor === 'pb' ? 1 : 0); if (u.uEsp) gl.uniform3f(u.uEsp, 1 / V3.tela.width, 1 / V3.tela.height, refletir ? 1 : 0); return u; };
  if (refletir) {
    const e = toque ? 0.4 : qualidade > 1 ? 0.5 : 0.35; prepararEspelho(V3.tela.width * e, V3.tela.height * e); const vista = vp.join();
    if (vista !== V3.espDe || V3.quadro % 2 === 0) { // vista parada: basta refazer um quadro sim, um não
      V3.espDe = vista; const ev = espelharMatriz(vp); gl.bindFramebuffer(gl.FRAMEBUFFER, V3.fboEsp); gl.viewport(0, 0, V3.espL, V3.espA); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      let q = usar(V3.pReflexo); gl.uniformMatrix4fv(q.uVP, false, ev); pecas(z < 0.8); q = usar(V3.pVerdeReflexo); gl.uniformMatrix4fv(q.uVP, false, ev); desenharNatureza(q, c, t, z, camada, true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE6); gl.generateMipmap(gl.TEXTURE_2D);
    }
  }
  const ar = !!rico && qualidade > 1 ? forcaDoAr(extra.hora, c) : 0, brilha = !!rico && n > 0.12, neblina = c.chuva > c.dia && estacao !== 3; V3.brilhou = brilha; V3.arejou = ar; const aParte = brilha || ar > 0.03; // sem nenhum dos dois, desenha direto na tela
  if (aParte) prepararBrilho(V3.tela.width, V3.tela.height); gl.bindFramebuffer(gl.FRAMEBUFFER, aParte ? V3.brilho.fbo : null); gl.viewport(0, 0, V3.tela.width, V3.tela.height); gl.clearColor(...nevoa, aParte ? 0 : 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  let u = usar(V3.pChao); gl.uniform3fv(u.uGrama, CORES_GRAMA[estacao].flat()); gl.uniform1f(u.uNeve, estacao === 3 ? 1 : 0); gl.uniform1f(u.uFlores, estacao === 0 ? 1 : 0); gl.uniform1f(u.uSujeira, c.sujeira || 0); gl.uniform3fv(u.uNevoa, nevoa); gl.uniform1f(u.uOnda, limitar(z * dpr, 0.3, 2) * (emTempestade(c) ? 1.7 : 1)); gl.uniform1f(u.uChuva, c.chuva > c.dia && estacao !== 3 ? 1 : 0); gl.bindVertexArray(V3.vChao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  usar(V3.pPiso); gl.bindVertexArray(V3.vQuad); if (pisos.length) { ligar(oPisos); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pisos.length / 8); }
  u = usar(V3.pMalha); gl.uniform1f(u.uAlfa, 1); gl.uniform3f(u.uTinta, 1, 1, 1); pecas(false);
  u = usar(V3.pVerde); gl.uniform1f(u.uAlfa, 1); gl.uniform3f(u.uTinta, 1, 1, 1); desenharNatureza(u, c, t, z, camada, false);
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  if (vidros.length) { usar(V3.pPiso); gl.bindVertexArray(V3.vQuad); ligar(oVidros); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, vidros.length / 8); }
  if (fantasmas.length) { u = usar(V3.pMalha); gl.uniform1f(u.uAlfa, 0.86); gl.uniform3f(u.uTinta, 1, 1, 1); gl.depthMask(true); for (const [m, , , o] of fantasmas) { gl.bindVertexArray(m.vao); ligar(o); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.total, 1); } }
  gl.depthMask(true); gl.disable(gl.BLEND); 
  if (feixes.length) { u = usar(V3.pFeixe); gl.uniform1f(u.uForca, suave(n, 0.12, 0.7) * (neblina ? 1.5 : 1.1)); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); gl.bindVertexArray(V3.vFeixe); ligar(oFeixes); gl.drawArraysInstanced(gl.TRIANGLES, 0, V3.nFeixe, feixes.length / 8); gl.depthMask(true); gl.disable(gl.BLEND); }
  if (aParte) somarBrilho(brilha ? neblina ? 1.75 : 1.6 : 0, neblina ? 0.74 : 0.6, ar > 0.03 && (() => { const q = usar(V3.pVolume); gl.uniformMatrix4fv(q.uDesfaz, false, desfazerCamera(vp)); gl.uniform1f(q.uForca, ar); gl.uniform1f(q.uPosteForca, neblina ? 0.4 : 0.26); gl.uniform1i(q.uPassos, toque ? 7 : 14); })); gl.bindVertexArray(null); for (const m of V3.usadas) m.fila.length = 0;
  if (V3.quadro % 300 === 0 && V3.peso > (toque ? 40e6 : 110e6)) for (const [k, m] of V3.malhas) if (V3.quadro - m.uso > 400) descartar(k, m);

  // 3. Por cima: placas, balões, fumaça, chuva
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.translate(L / 2, A / 2); g.scale(z, z); g.translate(-camera.x, -camera.y);
  if (!camada) pintarVenda(g, c, extra.regiao);
  if (extra.raio) { const { x, y, r } = extra.raio, [px, py] = centroTela(x, y); g.beginPath(); g.ellipse(px, py, (r + 0.5) * 45.25, (r + 0.5) * 22.6, 0, 0, 7); g.fillStyle = 'rgba(30,120,255,.16)'; g.fill(); g.setLineDash([7, 5]); g.strokeStyle = n > 0.5 ? '#9cc0ff' : '#1c55d0'; g.lineWidth = 2; g.stroke(); g.setLineDash([]); }
  const contorno = (i, cor, w) => { const x = i % T, y = (i - x) / T; g.beginPath(); [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([p, q], k) => g[k ? 'lineTo' : 'moveTo'](...projetar(x + p, y + q))); g.closePath(); g.strokeStyle = cor; g.lineWidth = w; g.lineJoin = 'round'; g.stroke(); };
  for (const [i, cor] of contornos) contorno(i, cor, 1.6); if (extra.selecao != null) contorno(extra.selecao, '#ffd02e', 4);
  if (!camada) {
    const pedidos = new Map(); for (const q of c.chamados) if (!q.feito) pedidos.set(q.i, q.tipo); girarP = true; noFrente.sort((p, q) => p[2] - q[2]);
    for (const [i, px, py, p] of noFrente) {
      if (p.obra) { if (z > 0.45 && esperando(c, p)) esperaDeCarga(g, px, py - 30 + (calmo ? 0 : Math.sin(tempo * 3 + i) * 1.5), p.obra.trem); else if (z > 0.55) { const f = andamento(c, p, fr); g.fillStyle = 'rgba(20,24,28,.75)'; g.fillRect(px - 16, py + 19, 32, 4); g.fillStyle = '#ffc02e'; g.fillRect(px - 15, py + 20, 30 * f, 2); } continue; }
      const pedido = pedidos.get(i), tp = TIPOS[p.t], alt = alturaDe(p); g.save(); g.translate(px, py); if (pedido) balaoDeSocorro(g, alt, pedido, tempo);
      for (const [x, y, h] of FUMACAS[p.t] || []) fumaca(g, P(x, y, h), tempo, i + x * 9); if (p.t === 'carvao') { fumaca(g, P(0.2, 0.22, 82), tempo, i); fumaca(g, P(0.5, 0.16, 82), tempo, i + 3); } if (p.t === 'ind' && p.n > 4) fumaca(g, P(0.42, 0.16, 58), tempo, i);
      if (p.t === 'farol' && n > 0.3 && toque && qualidade <= 1) { const f = tempo * 0.7, [q, w] = P(0.56, 0.5, 72); g.globalCompositeOperation = 'lighter'; for (const s of [0, Math.PI]) { const e = Math.cos(f + s), v = Math.sin(f + s) * 0.5, l = g.createLinearGradient(q, w, q + e * 190, w + v * 190); l.addColorStop(0, `rgba(255,240,190,${0.5 * n})`); l.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(q, w); g.lineTo(q + e * 190 - v * 34, w + v * 190 + e * 17); g.lineTo(q + e * 190 + v * 34, w + v * 190 - e * 17); g.closePath(); g.fill(); } g.globalCompositeOperation = 'source-over'; }
      if (p.fogo) fogo(g, tempo, i); else if (!pedido && !(tp.zona && !p.n && a.rede[i] >= 0) && !(tp.semRede && !tp.transporte)) { const faz = tp.energia || tp.agua || p.t === 'ponto'; if (a.rede[i] < 0) aviso(g, alt, 'rua', tempo); else if (!faz && !a.energia[i]) aviso(g, alt, 'luz', tempo); else if (!faz && !a.agua[i]) aviso(g, alt, 'agua', tempo); else if (p.lx > 2) aviso(g, alt, 'lixo', tempo); }
      if (i === extra.selecao) { const y0 = -alt - 20 + (calmo ? 0 : Math.sin(tempo * 4) * 3); g.fillStyle = '#ffd02e'; g.beginPath(); g.moveTo(-8, y0 - 10); g.lineTo(8, y0 - 10); g.lineTo(0, y0); g.fill(); } g.restore();
    }
    girarP = false; placasVenda(g, c, z);
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); if (!camada) efeitosDaTela(g, c, L, A, tempo, extra, n);
}
function obra3D(c, p, i, x, y, t, fr, a) {
  if (p.obra.ini > c.dia + fr && !p.obra.para) return por3D(malha('obra0', w => pintarObra(w, 0, 0)), x, y);
  const f = andamento(c, p, fr), alvo = { ...p, n: p.obra.para || p.n }, alt = Math.max(16, alturaDe(alvo)), H = Math.ceil(alt / 12) * 12, zona = TIPOS[p.t].zona, tela = h => { const q = Math.max(8, Math.round(h / 8) * 8); por3D(malha('andaime' + q, w => pintarAndaime(w, q)), x, y); por3D(malha('andaime' + q, w => pintarAndaime(w, q)), x, y, 0, Math.PI); };
  if (f > 0.3 && f < 0.97 && H > 40) { const [gx, gy] = [x - 0.45, y - 0.45], passo = (calmo ? 0.5 : Math.sin(t * 0.35 + i) * 1.5 + 0.6); por3D(malha('mastro' + H, w => mastroGrua(w, 0, 0, H + 26)), gx, gy); por3D(malha('lanca3', w => lancaGrua(w, 0, 0, 0)), gx, gy, H + 26, passo); }
  if (zona && !p.n) { por3D(malhaPredio(p.t, 1, p.v), x, y, 0, 0, 1, 1, 1); if (f < 0.9) tela(alt * (1 - f * 0.8)); } // a casa já está lá: falta só o acabamento
  else if (f >= 0.72) { por3D(malhaPredio(p.t, alvo.n, p.v), x, y); if (f < 0.97) tela(alt * (1 - suave(f, 0.84, 0.97)) + 6); }
  else if (p.n || (p.obra.para && !zona)) { por3D(malhaPredio(p.t, p.n, p.v), x, y, 0, 0, 1, 1, a.escuro[i]); tela((alturaDe(p) + 6) * suave(f, 0, 0.6)); }
  else { const parte = f < 0.18 ? 0 : f < 0.36 ? 1 : f < 0.48 ? 2 : f < 0.6 ? 3 : 4; por3D(malha('obra' + parte + (parte > 1 ? H : ''), w => pintarObra(w, parte, H)), x, y); }
}

// Liga o 3D no lugar do desenho plano
if (iniciar3D()) {
  document.getElementById('cores').hidden = false; mostrarEstilosCor();
  const plana = desenharCena; desenharCena = (...q) => V3.ok ? desenharCena3D(...q) : plana(...q);
  acertar = (c, px, py, cv) => { const [wx, wy] = telaParaMundo(px, py, cv); for (let z = 320; z > 3; z -= 4) { const [x, y] = noChao(wx, wy + z), u = Math.floor(x), v = Math.floor(y); if (!dentro(u, v)) continue; const p = c.cel[idx(u, v)], fx = x - u, fy = y - v; if (p && !ehChao(p) && alturaDe(p) >= z && fx > 0.1 && fx < 0.9 && fy > 0.1 && fy < 0.9) return [u, v]; } return telaParaMapa(px, py, cv); };
}
