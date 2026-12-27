// Luz volumétrica: o ar da cidade também recebe luz. Os raios de sol passam entre prédios e nuvens,
// e postes, faróis dos carros e o farol do porto abrem feixes no escuro.

// Percorre o ar entre o chão e quem olha, medindo em cada passo quanto sol (ou luz de poste) chega ali
const FS_VOLUME = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec2 vUV; uniform highp sampler2D uFundo; uniform sampler2D uRuido, uLamp; uniform sampler2DShadow uSombra;
uniform mat4 uDesfaz, uParaSol; uniform vec3 uOlho, uSol, uSolCor; uniform float uTempo, uNublado, uNoite, uForca, uPosteForca, uPB; uniform int uPassos; out vec4 cor;
void main() {
  float z = textureLod(uFundo, vUV, 0.).r; vec3 A = (uDesfaz * vec4(vec3(vUV, z) * 2. - 1., 1.)).xyz; const float TETO = 150.;
  float alto = max(TETO - max(A.z, 0.), 0.), passo = alto / uOlho.z / float(uPassos), d = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), sol = 0., poste = 0.;
  // Frestas entre as nuvens: lâminas de luz paralelas ao sol e viradas para quem olha, por isso aparecem nítidas
  vec3 lado = normalize(cross(uSol, uOlho)); float f = dot(A, lado), r1 = textureLod(uRuido, vec2(f * .00021 + uTempo * .0005, .31), 0.).r, r2 = textureLod(uRuido, vec2(f * .00063 - uTempo * .0007, .77), 0.).r, fresta = smoothstep(.42, .78, r1 * .6 + r2 * .4);
  for (int k = 0; k < uPassos; k++) {
    vec3 p = A + uOlho * (float(k) + d) * passo; float h = max(p.z, 0.), ar = exp(-h / 60.) * (.65 + .7 * textureLod(uRuido, p.xy * .0016 + vec2(h * .002) + uTempo * vec2(.004, .0025), 0.).r);
    vec3 q = (uParaSol * vec4(p, 1.)).xyz * .5 + .5; float luz = q.x < .002 || q.y < .002 || q.x > .998 || q.y > .998 || q.z > 1. ? 1. : textureLod(uSombra, q, 0.);
    float ceu = textureLod(uRuido, (p - uSol * (p.z / max(uSol.z, .2))).xy * .00009 + uTempo * vec2(.0016, .0007), 0.).r; luz *= .3 + 2.7 * fresta * smoothstep(.36, .6, ceu); // os raios vêm em grupos, onde o céu abre
    sol += luz * ar; poste += textureLod(uLamp, p.xy / ${(MX * TAM).toFixed(2)}, 0.).r * exp(-h / 20.) * ar;
  }
  cor = vec4(uSolCor * sol * passo / 90. * uForca + vec3(1., .66, .3) * poste * passo / 40. * uPosteForca * uNoite, 1.); cor.rgb = mix(cor.rgb, vec3(dot(cor.rgb, vec3(.3, .59, .11))), uPB);
}`;

// Feixes: cones de luz que somem com a distância e nas bordas
const VS_FEIXE = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=4) in vec4 aI; layout(location=5) in vec4 aJ; uniform mat4 uVP; uniform vec3 uOlho; out float vT, vBorda, vTom;
void main() { // aI: x, y, altura, giro; aJ: inclinação, comprimento, abertura, tom
  float c = cos(aJ.x), s = sin(aJ.x); vec3 d = vec3(cos(aI.w) * c, sin(aI.w) * c, s), u = vec3(-sin(aI.w), cos(aI.w), 0.), v = cross(d, u), r = u * aPos.y + v * aPos.z;
  vec3 e = uOlho - d * dot(uOlho, d); vBorda = dot(r, e / max(length(e), .001)); vT = aPos.x; vTom = aJ.w;
  gl_Position = uVP * vec4(aI.xyz * vec3(${MX}, ${MX}, ${MZ}) + d * aPos.x * aJ.y + r * mix(.06, 1., aPos.x) * aJ.z, 1.);
}`;
const FS_FEIXE = `#version 300 es
precision highp float; in float vT, vBorda, vTom; uniform float uForca, uPB; out vec4 cor;
void main() { float a = vBorda * vBorda * (1. - vT) * mix(1., .45, vT) * uForca * vTom; cor = vec4(mix(vec3(1., .86, .58), vec3(.87), uPB) * a, 0.); }`;

function prepararFeixes() {
  const gl = V3.gl, p = [], N = 14; for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, b = (k + 1) / N * Math.PI * 2, f = (t, q) => p.push(t, Math.cos(q), Math.sin(q)); f(0, a); f(1, a); f(1, b); f(0, a); f(1, b); f(0, b); }
  V3.vFeixe = gl.createVertexArray(); V3.nFeixe = p.length / 3; const b = gl.createBuffer(); gl.bindVertexArray(V3.vFeixe); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); for (const k of [4, 5]) { gl.enableVertexAttribArray(k); gl.vertexAttribDivisor(k, 1); } gl.bindVertexArray(null);
}
// Da tela de volta para a cidade: a câmera não tem perspectiva, então basta inverter uma conta 3 por 3
function desfazerCamera(m) {
  const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, t = 1 / (a * A + b * B + c * C), r = [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v * t);
  return new Float32Array([r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, -(r[0] * x + r[3] * y + r[6] * z), -(r[1] * x + r[4] * y + r[7] * z), -(r[2] * x + r[5] * y + r[8] * z), 1]);
}
// Quanto o ar aparece: nada no meio do dia (e a placa descansa), muito no nascer e no pôr do sol, e na manhã com neblina
const forcaDoAr = (h, c) => 0.2 * (1 - suave(h, 9.5, 11) * (1 - suave(h, 15, 16.5))) + 0.55 * crepusculo(h) + 0.4 * suave(h, 5, 6.5) * (1 - suave(h, 8, 10.5)) + (c.chuva > c.dia ? 0.12 : 0);
