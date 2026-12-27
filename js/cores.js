// Color grading: o acerto final de cor, como no cinema. Muda sozinho com a hora, o clima e a estação,
// e quem joga ainda escolhe um estilo no menu. É feito junto com a luz, sem pesar no quadro.

const COR_GLSL = `
uniform vec3 uCorSombra, uCorLuz; uniform vec4 uCorTom, uCorTela; // uCorTom: exposição, contraste, saturação, desbotado; uCorTela: 1/largura, 1/altura, vinheta, ligado
vec3 graduar(vec3 c) {
  if (uCorTela.w < .5) return c;
  c = max(c * uCorTom.x, 0.); float l = dot(c, vec3(.3, .59, .11)), s = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  c = mix(vec3(l), c, uCorTom.z > 1. ? 1. + (uCorTom.z - 1.) * (1. - smoothstep(.2, .9, s) * .7) : uCorTom.z); // o que já é vivo quase não muda
  vec3 t = clamp(c, 0., 1.); c = max(mix(c, t * t * (3. - 2. * t) + max(c - 1., 0.), uCorTom.y), 0.);
  l = clamp(dot(c, vec3(.3, .59, .11)), 0., 1.); c += uCorSombra * (1. - l) * (1. - l) * smoothstep(-.05, .25, l); c *= mix(vec3(1.), uCorLuz, smoothstep(.15, .85, l)); // sombras para um lado, luzes para o outro
  c = mix(c, c * .82 + .1, uCorTom.w); vec2 v = gl_FragCoord.xy * uCorTela.xy - .5; return max(c, 0.) * (1. - uCorTela.z * smoothstep(.12, .5, dot(v, v)));
}`;

// sombra (soma), luz (multiplica), tom [exposição, contraste, saturação, desbotado], vinheta
const COR = (sombra, luz, tom, vinheta = 0.12) => [...sombra, ...luz, ...tom, vinheta];
const CORES_HORA = {
  dia: COR([0, 0.004, 0.016], [1.015, 1.005, 0.985], [1, 0.13, 1.03, 0]),
  amanhecer: COR([0.012, 0.006, 0.03], [1.05, 0.985, 0.95], [1.02, 0.1, 1.08, 0.12], 0.14),
  entardecer: COR([0.012, -0.002, 0.035], [1.09, 0.985, 0.87], [1.02, 0.2, 1.16, 0], 0.18),
  noite: COR([-0.004, 0.004, 0.03], [1.06, 1.01, 0.93], [1.03, 0.2, 1.1, 0], 0.22),
};
const CORES_CLIMA = { chuva: COR([-0.004, 0.008, 0.016], [0.97, 1, 1.03], [1.02, 0.12, 0.88, 0.05], 0.2), tempestade: COR([-0.006, 0.012, 0.018], [0.94, 1, 1.03], [1.05, 0.2, 0.76, 0], 0.22) };
// Por cima da hora: quanto cada estação puxa a cor da luz e a saturação
const CORES_ESTACAO = [[[1.005, 1.005, 1], 1.03], [[1.02, 1.005, 0.975], 1.05], [[1.03, 0.995, 0.95], 1.04], [[0.975, 0.995, 1.03], 0.95]];
const ESTILOS_COR = {
  natural: { nome: 'Natural' },
  vivo: { nome: 'Vivo', luz: [1.01, 1.01, 1], tom: [1.02, 0.14, 1.32, 0] },
  cinema: { nome: 'Cinema', sombra: [-0.045, 0.02, 0.05], luz: [1.12, 0.99, 0.82], tom: [0.99, 0.34, 0.76, 0], vinheta: 0.2 },
  nostalgia: { nome: 'Nostalgia', sombra: [0.03, 0.012, -0.004], luz: [1.06, 1, 0.84], tom: [1.02, -0.05, 0.74, 0.6], vinheta: 0.14 },
  pb: { nome: 'P&B', tom: [1.03, 0.28, 0, 0], vinheta: 0.18 },
};
let estiloCor = 'natural'; try { const e = localStorage.getItem('jogo-de-cidade-cor'); if (ESTILOS_COR[e]) estiloCor = e; } catch { /* sem armazenamento */ }

function corDoMomento(h, c, n, chuva) {
  const m = (a, b, f) => a.map((v, k) => v + (b[k] - v) * f), po = crepusculo(h); let g = m(CORES_HORA.dia, h < 12 ? CORES_HORA.amanhecer : CORES_HORA.entardecer, po * (1 - n * 0.6)); g = m(g, CORES_HORA.noite, n * (1 - po * 0.4));
  // o clima entra e sai aos poucos, sem salto de cor
  const alvo = chuva ? emTempestade(c) ? CORES_CLIMA.tempestade : CORES_CLIMA.chuva : null, dt = limitar(V3.tempo - (V3.corEm ?? V3.tempo), 0, 0.2); V3.corEm = V3.tempo; if (V3.corDe !== c) { V3.corDe = c; V3.corClima = alvo ? 1 : 0; V3.climaCor = alvo; }
  if (alvo) V3.climaCor = V3.climaCor && V3.climaCor !== alvo ? m(V3.climaCor, alvo, Math.min(1, dt / 3)) : V3.climaCor || alvo; V3.corClima = limitar(V3.corClima + (alvo ? dt / 6 : -dt / 6), 0, 1); if (V3.climaCor) g = m(g, V3.climaCor, V3.corClima * 0.8);
  const [luz, sat] = CORES_ESTACAO[estacao], e = ESTILOS_COR[estiloCor]; for (let k = 0; k < 3; k++) { g[k] += e.sombra ? e.sombra[k] : 0; g[3 + k] *= luz[k] * (e.luz ? e.luz[k] : 1); }
  if (e.tom) { g[6] *= e.tom[0]; g[7] += e.tom[1]; g[9] += e.tom[3]; } g[8] *= sat * (e.tom ? e.tom[2] : 1); g[10] += e.vinheta || 0; if (estiloCor === 'pb') { g[0] = g[1] = g[2] = 0; g[3] = g[4] = g[5] = 1; } return g;
}
function aplicarCor(u, g) { const gl = V3.gl; if (!u.uCorTela) return; gl.uniform4f(u.uCorTela, 1 / V3.tela.width, 1 / V3.tela.height, g ? g[10] : 0, g ? 1 : 0); if (g) { gl.uniform3f(u.uCorSombra, g[0], g[1], g[2]); gl.uniform3f(u.uCorLuz, g[3], g[4], g[5]); gl.uniform4f(u.uCorTom, g[6], g[7], g[8], g[9]); } }

// Escolha no menu
function mostrarEstilosCor() {
  const q = document.getElementById('estilosCor'); q.innerHTML = Object.keys(ESTILOS_COR).map(k => `<button type="button" data-k="${k}" aria-pressed="${k === estiloCor}"${k === 'pb' ? ' aria-label="Preto e branco"' : ''}><i class="amostra ${k}"></i>${ESTILOS_COR[k].nome}</button>`).join('');
  q.querySelectorAll('button').forEach(b => b.onclick = () => { estiloCor = b.dataset.k; try { localStorage.setItem('jogo-de-cidade-cor', estiloCor); } catch { /* sem armazenamento */ } q.querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', o === b)); });
}
