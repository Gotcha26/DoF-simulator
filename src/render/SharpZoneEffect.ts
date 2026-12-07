import { Uniform } from 'three';
import { Effect, EffectAttribute } from 'postprocessing';
import { zoneUniforms, type ZoneLimits } from './zone';

// Marquage de la zone nette, appliqué après la tonalité AgX (il ne touche ni au flou ni à
// l'exposition) : teinte vert fluo légère sur ce qui est dans la zone, liseré vert fluo plein là
// où l'appartenance à la zone change entre le pixel et l'un de ses huit voisins à 1,5 px.
// La distance est mesurée le long de l'axe de visée, comme le flou.
const fragment = /* glsl */ `
uniform float zNear;  // m
uniform float zFar;   // m ; 1e9 = infini

const vec3 FLUO = vec3(0.22, 1.0, 0.08);
const float TEINTE = 0.25;   // part du vert dans le mélange, à l'intérieur de la zone
const float LISERE = 1.5;    // distance des voisins comparés, en pixels

// textureLod (niveau explicite) : lecture dans une boucle, voir DofEffect.ts
float inside(const in vec2 uv) {
  float d = -getViewZ(textureLod(depthBuffer, uv, 0.0).r);
  return (d >= zNear && d <= zFar) ? 1.0 : 0.0;
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  float here = inside(uv);
  vec3 c = inputColor.rgb;
  if (here > 0.5) c = mix(c, FLUO, TEINTE);
  float edge = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7853982;
    vec2 o = vec2(cos(a), sin(a)) * texelSize * LISERE;
    edge = max(edge, abs(inside(uv + o) - here));
  }
  if (edge > 0.5) c = FLUO;
  outputColor = vec4(c, inputColor.a);
}
`;

export class SharpZoneEffect extends Effect {
  constructor() {
    super('SharpZoneEffect', fragment, {
      attributes: EffectAttribute.CONVOLUTION | EffectAttribute.DEPTH,
      uniforms: new Map<string, Uniform>([
        ['zNear', new Uniform(0)],
        ['zFar', new Uniform(0)],
      ]),
    });
  }

  setZone(z: ZoneLimits) {
    const u = zoneUniforms(z);
    this.uniforms.get('zNear')!.value = u.zNear;
    this.uniforms.get('zFar')!.value = u.zFar;
  }
}
