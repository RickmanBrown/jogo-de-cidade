// Vegetação procedural: a placa de vídeo sorteia sozinha o lugar, o tamanho, o giro e a cor de cada
// planta. O jogo só manda a lista dos quadros livres; cada quadro vira várias plantas de uma vez.

const ORLA_VERDE = 33; // até onde a mata continua fora do mapa, em quadros
const VS_NATUREZA = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aCor; layout(location=3) in vec4 aN; layout(location=4) in vec4 aT; // aT: x, y, tipo do quadro, lado
uniform mat4 uVP; uniform sampler2D uMapa, uRuido; uniform vec3 uGrama[3], uTons[4]; uniform ivec4 uVaga; uniform vec4 uTam; uniform int uTipo, uPorQuadro; uniform float uChance, uCresce, uAlto, uCinza, uTempo, uVento, uNeve;
out vec3 vW, vN; out vec3 vCor; out vec4 vLuz; out float vClaro; flat out float vMat;
float r(vec2 p) { return textureLod(uRuido, p, 0.).r; }
uvec3 sorteio(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
void main() {
  vMat = uTipo == 0 || uTipo == 1 || uTipo == 4 ? aCor.a * 255. : 15.;
  // Quem é esta planta: o quadro e a vaga dentro dele. O sorteio dá sempre o mesmo resultado no mesmo lugar
  int vaga = (gl_InstanceID % uPorQuadro) * uVaga.z + uVaga.w; uvec3 s = sorteio(uvec3(ivec3(ivec2(aT.xy) + 512, vaga * 8 + uTipo)));
  vec3 a = vec3(s & 65535u) / 65535., b = vec3(s >> 16u) / 65535.;
  vec2 casa = vec2(float(vaga % uVaga.x), float((vaga / uVaga.x) % uVaga.y)), T = aT.xy + (casa + .12 + a.xy * .76) / vec2(uVaga.xy) * aT.w;
  bool mata = aT.z > .5 && aT.z < 1.5, fora = aT.z > 1.5; float chance = uChance;
  float n1 = r(T * .0013), n2 = r(T * .006 + .3), n3 = r(T * .035), moita = r(T * .021 + .37);
  if (fora) { // em volta da cidade: mata fechada, campos e fileiras de árvores entre as plantações
    vec2 c = floor(T / 9.), f = fract(T / 9.); float h = fract(sin(dot(c, vec2(12.99, 78.23))) * 43758.5);
    if (h > .35) { bool cerca = uTipo == 0 && f.x < .3333; chance = cerca ? .34 : 0.; if (cerca) T.x = (c.x + (a.x - .5) * .05) * 9.; } else chance *= uTipo == 0 ? mix(.45, 1., smoothstep(.35, .6, moita)) : 1.;
    if (T.x > -.4 && T.y > -.4 && T.x < ${TAM}.4 && T.y < ${TAM}.4) chance = 0.;
  }
  // A mesma margem curva do chão: nada nasce na areia nem dentro d'água, menos o que é de lá
  vec2 torto = (vec2(r(T * .0045 + .17), r(T * .0045 + .61)) - .5) * 2.1 + (vec2(r(T * .013), r(T * .013 + .4)) - .5) * .5;
  vec4 q = textureLod(uMapa, (T + torto) / ${TAM}., 0.); float m = q.r, mar = q.g, seco = 1. - smoothstep(.03, mix(.24, .07, mar), m);
  if (uTipo == 0) chance *= step(.4, seco);
  else if (uTipo == 1) chance *= seco * (mata ? 1. : mix(.12, 1., smoothstep(.42, .68, moita))); // arbustos em moitas
  else if (uTipo == 2) chance *= seco * mix(.35, 1., smoothstep(.25, .6, n3 * .5 + moita * .5)); // capim
  else if (uTipo == 3) chance *= seco * smoothstep(.52, .66, moita); // flores em canteiros naturais
  else if (uTipo == 4) chance *= m > .3 ? step(m, .47) * 2.2 : seco * (mata ? 1. : .5); // pedras no campo e na beira
  else chance *= step(.4, m) * step(m, .6) * (1. - smoothstep(.1, .35, mar)) * smoothstep(.36, .56, moita); // juncos do rio
  if (b.x >= chance) { gl_Position = vec4(0., 0., -9., 1.); vW = vN = vCor = vec3(0.); vLuz = vec4(0.); vClaro = 0.; return; }
  float tam = mix(uTam.x, uTam.y, b.y * b.y * .6 + b.y * .4) * uCresce, ang = b.z * 6.2832, c = cos(ang), d = sin(ang);
  vec3 p = vec3(aPos.xy, aPos.z * uAlto * mix(.86, 1.16, a.z)) * tam; p.xy = vec2(p.x * c - p.y * d, p.x * d + p.y * c);
  float sobe = clamp(aPos.z / uTam.z, 0., 1.2), onda = r(T * .03 + uTempo * vec2(.021, .013)) - .5 + .35 * sin(uTempo * 2.1 + T.x * 1.7 + T.y * 2.3); p.xy += vec2(.8, .6) * onda * uVento * uTam.w * sobe * sobe; // o vento passa em ondas
  vW = (p + vec3(T, 0.)) * vec3(${MX}, ${MX}, ${MZ}); vN = vec3(aN.x * c - aN.y * d, aN.x * d + aN.y * c, aN.z);
  vec3 cor = aCor.rgb;
  if (uTipo == 2 || (uTipo == 3 && aCor.r < .02)) { vec3 g = mix(uGrama[0], uGrama[1], smoothstep(.3, .7, n1 * .5 + n2 * .5)); g = mix(g, uGrama[2], smoothstep(.55, .8, n2) * .5); cor = g * mix(1.02, 1.55, sobe) * mix(.9, 1.12, a.z) * mix(vec3(1.), vec3(1.12, 1.06, .8), step(.8, b.y)); }
  else if (uTipo == 3) cor = uTons[int(moita * 37. + floor(a.z * 1.5)) % 4] * (aCor.r > .9 ? 1. : .8);
  else cor *= mix(vec3(.84, .88, .8), vec3(1.16, 1.1, 1.02), a.z);
  vCor = cor; vLuz = vec4(0.); vClaro = uCinza; gl_Position = uVP * vec4(vW, 1.);
}`;

// ---------- Modelos: um de cada, a placa faz as cópias ----------
const lamina = (G, x, y, ang, h, larg, tomba, cor) => { const c = Math.cos(ang), s = Math.sin(ang), b = larg / MX, t = tomba / MX; G.plano([[x - s * b, y + c * b, 0], [x + s * b, y - c * b, 0], [x + c * t, y + s * t, h]], cor, null, [0, 0, 1]); };
const PLANTAS = {
  copada: g => arvore(g, 0.5, 0.5, 1.1, '#5aa653'), pinheiro: g => arvore(g, 0.5, 0.5, 1.2, '#37844a'),
  alta(g, G) { const c = G.cor(folha('#4c9a4e')), claro = c.map(v => Math.min(255, v * 1.14)); G.cilindro(0.5, 0.5, 0, 9, 1, '#75604c'); G.bola([0.5, 0.5, 14], 5, 6.4, c, null, 7, 4); G.bola([0.515, 0.485, 21], 3.9, 5, claro, null, 6, 4); },
  arbusto(g, G) { const c = G.cor(folha('#3f8f49')), d = G.cor(folha('#4c9a4e')); G.bola([0.5, 0.5, 2.4], 3.4, 3, c, null, 6, 3); G.bola([0.55, 0.47, 2], 2.4, 2.3, d, null, 5, 3); G.bola([0.46, 0.55, 1.7], 2.1, 1.9, d.map(v => v * 0.9), null, 5, 3); },
  capim(g, G) { for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 0.4, q = k ? 1.5 / MX : 0; lamina(G, 0.5 + Math.cos(a) * q, 0.5 + Math.sin(a) * q, a, 4.4 - k % 3 * 0.9, 0.62, 1.2 + k % 2, [90, 150, 60]); } },
  flor(g, G) { for (const [x, y, h] of [[0.5, 0.5, 4.2], [0.56, 0.47, 3.3], [0.47, 0.57, 3.6]]) { lamina(G, x, y, 0.8, h, 0.35, 0, [0, 90, 40]); lamina(G, x, y, 2.4, h * 0.6, 0.5, 1.2, [0, 90, 40]); const e = 1.15 / MX, z = h + 0.2; G.plano([[x - e, y - e, z], [x + e, y - e, z], [x + e, y + e, z], [x - e, y + e, z]], [255, 255, 255], null, [0, 0, 1]); G.plano([[x, y - e * 1.4, z + 0.1], [x + e * 1.4, y, z + 0.1], [x, y + e * 1.4, z + 0.1], [x - e * 1.4, y, z + 0.1]], [200, 200, 200], null, [0, 0, 1]); } },
  pedra(g, G) { G.bola([0.5, 0.5, 0.7], 2.6, 1.9, [158, 156, 150], null, 5, 3); G.bola([0.555, 0.52, 0.4], 1.5, 1.2, [136, 134, 130], null, 5, 3); },
  junco(g, G) { for (let k = 0; k < 6; k++) { const a = k * 1.05, q = 1.9 / MX; lamina(G, 0.5 + Math.cos(a) * q, 0.5 + Math.sin(a) * q, a, 9 - k % 3 * 1.7, 0.55, 1.6, k % 2 ? [118, 160, 70] : [92, 138, 62]); } for (const [x, y] of [[0.5, 0.5], [0.54, 0.53]]) { lamina(G, x, y, 0.5, 9, 0.3, 0, [120, 130, 70]); G.caixa(x - 0.012, y - 0.012, x + 0.012, y + 0.012, 7.6, 10.4, [112, 72, 40]); } },
};
// Vagas [colunas, linhas, passo, começo]; tamanho [menor, maior, altura do modelo, quanto o vento dobra]
const ESPECIES = [
  { nome: 'copada', tipo: 0, vaga: [3, 2, 3, 0], por: 2, chance: 0.86, tam: [0.72, 1.3, 26, 0.02], onde: ['mata', 'fora'], sombra: true },
  { nome: 'alta', tipo: 0, vaga: [3, 2, 3, 1], por: 2, chance: 0.8, tam: [0.7, 1.25, 28, 0.025], onde: ['mata', 'fora'], sombra: true },
  { nome: 'pinheiro', tipo: 0, vaga: [3, 2, 3, 2], por: 2, chance: 0.84, tam: [0.7, 1.35, 28, 0.02], onde: ['mata', 'fora'], sombra: true },
  { nome: 'arbusto', tipo: 1, vaga: [2, 1, 1, 0], por: 2, chance: 0.3, tam: [0.5, 1.15, 6, 0.012], onde: ['mata', 'campo'], sombra: true, zoom: [0.3, 0.55] },
  { nome: 'pedra', tipo: 4, vaga: [2, 1, 1, 0], por: 2, chance: 0.13, tam: [0.35, 1.2, 9, 0], onde: ['mata', 'campo', 'margem'], sombra: true, zoom: [0.4, 0.65] },
  { nome: 'capim', tipo: 2, vaga: [4, 4, 1, 0], por: 16, chance: 0.8, tam: [0.6, 1.3, 4.5, 0.05], onde: ['campo', 'mata', 'margem'], zoom: [0.6, 0.95] },
  { nome: 'flor', tipo: 3, vaga: [3, 3, 1, 0], por: 9, chance: 0.75, tam: [0.7, 1.15, 4.5, 0.035], onde: ['campo', 'mata'], zoom: [0.5, 0.8] },
  { nome: 'junco', tipo: 5, vaga: [4, 4, 1, 0], por: 16, chance: 0.9, tam: [0.6, 1.2, 10, 0.05], onde: ['margem'], zoom: [0.4, 0.65] },
];
const CORES_FLOR = [[[1, 0.82, 0.2], [1, 0.52, 0.72], [1, 1, 1], [0.72, 0.5, 0.95]], [[1, 0.78, 0.16], [0.98, 0.36, 0.3], [1, 1, 1], [1, 0.6, 0.2]], [[0.92, 0.5, 0.2], [0.85, 0.3, 0.24], [0.95, 0.8, 0.4], [0.75, 0.4, 0.5]], [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]]];
const VICO = { capim: [1, 1, 0.85, 0.3], flor: [1, 0.55, 0.2, 0], junco: [1, 1, 0.9, 0.55] }; // quanto nasce em cada estação

// ---------- Lista de quadros ----------
// Só os livres e à vista, em quatro faixas seguidas na memória da placa
function semearNatureza(c, vistos, x0, x1, y0, y1, vx0, vx1, vy0, vy1) {
  const mata = [], campo = [], margem = [], fora = [];
  for (const [i, , , x, y] of vistos) {
    const t = c.terreno[i], agua = ehAgua(t); if (c.cel[i]) continue; const beira = VIZINHOS[i].some(j => ehAgua(c.terreno[j]) !== agua);
    if (beira) margem.push(x, y, 0, 1); if (!agua && !beira) (t === ARVORE ? mata : campo).push(x, y, t === ARVORE ? 1 : 0, 1); else if (t === ARVORE) mata.push(x, y, 1, 1);
  }
  // Fora do mapa, em blocos de 3 por 3 quadros, os mesmos das plantações
  const de = v => Math.max(-ORLA_VERDE, Math.floor(v / 3) * 3), ate = v => Math.min(TAM + ORLA_VERDE - 3, v);
  for (let y = de(y0); y <= ate(y1); y += 3) for (let x = de(x0); x <= ate(x1); x += 3) { if (x >= 0 && y >= 0 && x + 3 <= TAM && y + 3 <= TAM) continue; const [px, py] = projetar(x + 1.5, y + 1.5); if (px > vx0 - 100 && px < vx1 + 100 && py > vy0 - 50 && py < vy1 + 50) fora.push(x, y, 2, 3); }
  const N = V3.verde ||= { dados: new Float32Array(4096), buf: V3.gl.createBuffer() }, total = mata.length + campo.length + margem.length + fora.length; if (N.dados.length < total) N.dados = new Float32Array(Math.ceil(total * 1.5));
  let em = 0; N.faixa = {}; for (const [k, l] of [['mata', mata], ['campo', campo], ['margem', margem], ['fora', fora]]) { N.dados.set(l, em); N.faixa[k] = [em * 4, l.length / 4]; em += l.length; }
  const gl = V3.gl; gl.bindBuffer(gl.ARRAY_BUFFER, N.buf); gl.bufferData(gl.ARRAY_BUFFER, N.dados.subarray(0, em), gl.DYNAMIC_DRAW);
}
// Uma chamada por espécie e faixa, na sombra e na cena. so = só a sombra
function desenharNatureza(u, c, t, z, camada, so) {
  const gl = V3.gl, N = V3.verde, leve = toque || qualidade < 2; if (!N) return 0; let copias = 0;
  gl.uniform3fv(u.uGrama, CORES_GRAMA[estacao].flat()); gl.uniform3fv(u.uTons, CORES_FLOR[estacao].flat()); gl.uniform1f(u.uAlto, camada ? 0.16 : 1); gl.uniform1f(u.uCinza, camada ? 0.55 : 0); gl.uniform1f(u.uTempo, t % 3000); gl.uniform1f(u.uVento, calmo ? 0 : emTempestade(c) ? 3.2 : c.chuva > c.dia ? 1.9 : 1);
  for (const e of ESPECIES) {
    if (so && !e.sombra) continue; const cresce = e.zoom ? suave(z, ...e.zoom) : 1, vico = VICO[e.nome] ? VICO[e.nome][estacao] : 1; if (cresce < 0.02 || !vico || (camada && e.tipo)) continue;
    const m = malha('verde' + e.nome, PLANTAS[e.nome]); if (!m) continue;
    if (!m.verde) { m.verde = gl.createVertexArray(); gl.bindVertexArray(m.verde); gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 24, 12); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.BYTE, true, 24, 20); gl.enableVertexAttribArray(4); }
    const por = leve && e.por > 2 ? Math.ceil(e.por / 2) : e.por; gl.bindVertexArray(m.verde); gl.bindBuffer(gl.ARRAY_BUFFER, N.buf); gl.vertexAttribDivisor(4, por);
    // Com menos vagas por quadro, elas pulam de duas em duas, para não sobrar metade do quadro careca
    gl.uniform1i(u.uPorQuadro, por); gl.uniform4i(u.uVaga, e.vaga[0], e.vaga[1], por < e.por ? (e.vaga[0] % 2 ? 2 : 5) : e.vaga[2], e.vaga[3]); gl.uniform1i(u.uTipo, e.tipo); gl.uniform1f(u.uChance, e.chance * vico); gl.uniform4f(u.uTam, ...e.tam); gl.uniform1f(u.uCresce, cresce);
    for (const k of e.onde) { const [em, n] = N.faixa[k]; if (!n || (camada && k === 'fora')) continue; gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 16, em); gl.drawArraysInstanced(gl.TRIANGLES, 0, so || z < 0.42 ? m.grandes || m.total : m.total, n * por); copias += n * por; }
  }
  gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, V3.bInst); if (!so) N.copias = copias; return copias;
}
