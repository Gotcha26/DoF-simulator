import { Uniform } from 'three';
import { Effect, EffectAttribute } from 'postprocessing';
import type { LensZoom } from './lens';
import { zoneUniforms, type ZoneLimits } from './zone';

// Accentuation propre à la loupe, pour que la différence entre net et flou saute aux yeux : ce qui est
// dans la zone nette est raffermi (masque flou), ce qui en sort reçoit un flou supplémentaire. Le
// passage est progressif, d'après l'écart à la mise au point rapporté à celui des limites de la zone
// (q = 1 sur une limite). C'est une exagération assumée : l'image principale, elle, reste exacte.
const SOFTEN_PX = 7; // flou ajouté au maximum, px CSS du médaillon
// Rayon du raffermissement (px CSS) : l'image agrandie est d'autant plus douce que la loupe grossit
const SHARPEN_PX: Record<LensZoom, number> = { 3: 1.2, 5: 1.8, 10: 3 };
// Force du raffermissement : moindre aux forts grossissements, où il réveillerait le grain du flou
const SHARPEN: Record<LensZoom, number> = { 3: 1.4, 5: 1.1, 10: 0.8 };

export interface AccentSettings {
  sharpen: number;
  soften: number;
  strength: number;
}

/** Rayons (et force) de l'accentuation en pixels de rendu ; `density` = pixels de rendu par px CSS du médaillon. */
export function accentSettings(zoom: LensZoom, density: number): AccentSettings {
  return { sharpen: SHARPEN_PX[zoom] * density, soften: SOFTEN_PX * density, strength: SHARPEN[zoom] };
}

const fragment = /* glsl */ `
uniform float invFocus;   // 1/m ; 0 = infini
uniform float invNear;    // 1/m, limite proche de la zone nette
uniform float invFar;     // 1/m, limite lointaine (≈ 0 si infinie)
uniform float sharpenPx;
uniform float softenPx;
uniform float strength;

const float GOLDEN_ANGLE = 2.39996323;

// textureLod (niveau explicite) : lecture dans une boucle, voir DofEffect.ts
float ratio(const in vec2 uv) {
  float u = 1.0 / -getViewZ(textureLod(depthBuffer, uv, 0.0).r);
  float demi = u > invFocus ? invNear - invFocus : invFocus - invFar;
  return abs(u - invFocus) / max(demi, 1e-5);
}

float softness(const in float q) {
  return smoothstep(1.0, 2.0, q);
}

// Le calcul se fait en valeurs perceptuelles (racine) : liserés équilibrés dans les ombres
vec3 lire(const in vec2 uv) {
  return sqrt(max(textureLod(inputBuffer, uv, 0.0).rgb, 0.0));
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  float q = ratio(uv);
  vec3 c = sqrt(max(inputColor.rgb, 0.0));
  float sharp = 1.0 - smoothstep(0.8, 1.2, q);
  float soft = softness(q);

  if (sharp > 0.0) {
    vec3 around = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982;
      around += lire(uv + vec2(cos(a), sin(a)) * texelSize * sharpenPx);
    }
    // sur la seule luminosité (pas de liseré coloré), écart borné (pas de halo sur les silhouettes)
    float delta = dot(c - around / 8.0, vec3(0.2126, 0.7152, 0.0722));
    c += clamp(delta * strength, -0.12, 0.12) * sharp;
  }

  if (soft > 0.0) {
    vec3 sum = c;
    float total = 1.0;
    for (int i = 1; i <= 32; i++) {
      float r = sqrt(float(i) / 32.0) * softenPx * soft;
      float a = float(i) * GOLDEN_ANGLE;
      vec2 tc = uv + vec2(cos(a), sin(a)) * texelSize * r;
      // un voisin net ne bave pas sur la zone floue
      float w = softness(ratio(tc));
      sum += lire(tc) * w;
      total += w;
    }
    c = sum / total;
  }

  c = clamp(c, 0.0, 1.0);
  outputColor = vec4(c * c, inputColor.a);
}
`;

export class LensAccentEffect extends Effect {
  constructor() {
    super('LensAccentEffect', fragment, {
      attributes: EffectAttribute.CONVOLUTION | EffectAttribute.DEPTH,
      uniforms: new Map<string, Uniform>([
        ['invFocus', new Uniform(0.5)],
        ['invNear', new Uniform(1)],
        ['invFar', new Uniform(0)],
        ['sharpenPx', new Uniform(1)],
        ['softenPx', new Uniform(0)],
        ['strength', new Uniform(0)],
      ]),
    });
  }

  setParams(invFocus: number, limits: ZoneLimits, accent: AccentSettings) {
    const z = zoneUniforms(limits);
    this.uniforms.get('invFocus')!.value = invFocus;
    this.uniforms.get('invNear')!.value = 1 / z.zNear;
    this.uniforms.get('invFar')!.value = 1 / z.zFar;
    this.uniforms.get('sharpenPx')!.value = accent.sharpen;
    this.uniforms.get('softenPx')!.value = accent.soften;
    this.uniforms.get('strength')!.value = accent.strength;
  }
}
