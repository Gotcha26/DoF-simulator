import { Uniform, Vector3 } from 'three';
import { Effect, EffectAttribute } from 'postprocessing';

// Flou de profondeur de champ « physique » : le rayon de flou de chaque pixel vient de la
// formule du cercle de confusion, pas d'un réglage artistique.
// Accumulation en spirale (d'après l'algorithme de Dennis Gustafsson) : un voisin ne déborde
// sur le pixel courant que si sa propre tache de flou est assez grande pour l'atteindre.
const fragment = /* glsl */ `
uniform float invFocus;      // 1/m ; 0 = mise au point à l'infini
uniform float blurK;         // rayon de flou = blurK * |1/s - 1/d|, en fraction de la hauteur d'image
uniform float searchRadius;  // rayon maximal exploré, en fraction de la hauteur d'image
uniform float exposure;
uniform vec3 tint;           // gain par canal (dominante de la lumière), 1 = neutre

const float GOLDEN_ANGLE = 2.39996323;

float blurRadiusPx(const in float dist) {
  float r = abs(invFocus - 1.0 / dist) * blurK;
  return min(r, searchRadius) * resolution.y;
}

// textureLod (niveau explicite) et non texture2D : sous Windows, une lecture avec dérivées
// dans une boucle oblige le compilateur à la dérouler, ce qui prend des dizaines de secondes.
float sceneDistance(const in vec2 uv) {
  return -getViewZ(textureLod(depthBuffer, uv, 0.0).r);
}

float noise(const in vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  float centerDist = -getViewZ(depth);
  float centerSize = blurRadiusPx(centerDist);
  float maxR = searchRadius * resolution.y;

  vec3 color = inputColor.rgb;
  float total = 1.0;

  if (maxR > 0.5) {
    float rot = noise(uv * resolution) * 6.2831853;
    for (int i = 1; i <= SAMPLES; i++) {
      float fi = float(i);
      float r = sqrt(fi / float(SAMPLES)) * maxR;
      float a = fi * GOLDEN_ANGLE + rot;
      vec2 tc = uv + vec2(cos(a), sin(a)) * texelSize * r;
      vec3 sampleColor = textureLod(inputBuffer, tc, 0.0).rgb;
      float sampleDist = sceneDistance(tc);
      float sampleSize = blurRadiusPx(sampleDist);
      // un arrière-plan flou ne doit pas baver sur un premier plan net
      if (sampleDist > centerDist) sampleSize = clamp(sampleSize, 0.0, centerSize * 2.0);
      float m = smoothstep(r - 0.5, r + 0.5, sampleSize);
      color += mix(color / total, sampleColor, m);
      total += 1.0;
    }
  }
  outputColor = vec4(color / total * exposure * tint, inputColor.a);
}
`;

export interface DofParams {
  invFocus: number; // 1/m ; 0 = infini
  blurK: number;
  searchRadius: number;
  exposure: number;
  tint: [number, number, number];
}

export class PhysicalDofEffect extends Effect {
  constructor(samples = 192) {
    super('PhysicalDofEffect', fragment, {
      attributes: EffectAttribute.CONVOLUTION | EffectAttribute.DEPTH,
      defines: new Map([['SAMPLES', String(samples)]]),
      uniforms: new Map<string, Uniform>([
        ['invFocus', new Uniform(0.5)],
        ['blurK', new Uniform(0)],
        ['searchRadius', new Uniform(0)],
        ['exposure', new Uniform(1)],
        ['tint', new Uniform(new Vector3(1, 1, 1))],
      ]),
    });
  }

  setParams(p: DofParams) {
    this.uniforms.get('exposure')!.value = p.exposure;
    (this.uniforms.get('tint')!.value as Vector3).set(...p.tint);
    this.uniforms.get('invFocus')!.value = p.invFocus;
    this.uniforms.get('blurK')!.value = p.blurK;
    this.uniforms.get('searchRadius')!.value = p.searchRadius;
  }
}

// Seconde passe : le flou ci-dessus tire ses échantillons avec une rotation aléatoire par pixel,
// ce qui laisse un grain pointillé. Une moyenne 3 × 3, appliquée uniquement là où l'image est
// floue (ou recouverte par un premier plan flou), le fait disparaître sans toucher au sujet net.
const smoothFragment = /* glsl */ `
uniform float invFocus;
uniform float blurK;
uniform float searchRadius;

float blurAt(const in float dist) {
  return min(abs(invFocus - 1.0 / dist) * blurK, searchRadius) * resolution.y;
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  float dist = -getViewZ(depth);
  float blur = blurAt(dist);
  float maxR = searchRadius * resolution.y;
  // un premier plan flou voisin déborde sur ce pixel : il faut le lisser aussi
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.39996323;
    float r = maxR * (i < 6 ? 0.2 : 0.55);
    vec2 tc = uv + vec2(cos(a), sin(a)) * texelSize * r;
    float d = -getViewZ(textureLod(depthBuffer, tc, 0.0).r);
    float b = blurAt(d);
    if (d < dist && b > r) blur = max(blur, b);
  }
  float w = smoothstep(0.8, 2.5, blur);
  vec3 sum = vec3(0.0);
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      sum += textureLod(inputBuffer, uv + vec2(float(x), float(y)) * texelSize, 0.0).rgb;
    }
  }
  outputColor = vec4(mix(inputColor.rgb, sum / 9.0, w), inputColor.a);
}
`;

export class DofSmoothEffect extends Effect {
  constructor() {
    super('DofSmoothEffect', smoothFragment, {
      attributes: EffectAttribute.CONVOLUTION | EffectAttribute.DEPTH,
      uniforms: new Map<string, Uniform>([
        ['invFocus', new Uniform(0.5)],
        ['blurK', new Uniform(0)],
        ['searchRadius', new Uniform(0)],
      ]),
    });
  }

  setParams(p: DofParams) {
    this.uniforms.get('invFocus')!.value = p.invFocus;
    this.uniforms.get('blurK')!.value = p.blurK;
    this.uniforms.get('searchRadius')!.value = p.searchRadius;
  }
}
