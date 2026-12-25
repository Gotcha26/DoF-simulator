import type * as THREE from 'three';

/** Morceaux de GLSL évalués au point `p`, en mètres dans le monde. */
export interface PlaceShading {
  /** Expression : part de la lumière d'ambiance reçue, de 0 à 1. */
  ambient: string;
  /** Instructions modifiant `diffuseColor`. */
  color?: string;
  /** Textures lues par `color`, par nom d'uniforme. */
  textures?: Record<string, THREE.Texture>;
  /** Instructions diminuant `direct`, part de la lumière du soleil reçue (1 au départ). */
  direct?: string;
}

/**
 * Éclairage selon l'endroit. La lumière d'ambiance n'a pas d'ombre : une galerie ouverte d'un seul côté ou
 * le pied d'un piédestal seraient sinon aussi clairs que le parvis.
 */
export function shadeByPlace(material: THREE.MeshStandardMaterial, { ambient, color = '', direct = '', textures = {} }: PlaceShading): THREE.MeshStandardMaterial {
  const declared = Object.keys(textures).map((name) => `uniform sampler2D ${name};\n`).join('');
  material.onBeforeCompile = (s) => {
    for (const [name, value] of Object.entries(textures)) s.uniforms[name] = { value };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
        vec4 place = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          place = instanceMatrix * place;
        #endif
        vPlace = (modelMatrix * place).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPlace;\n${declared}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n{ vec3 p = vPlace; ${color} }`)
      .replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
        {
          vec3 p = vPlace;
          float open = clamp(${ambient}, 0.0, 1.0);
          float direct = 1.0;
          ${direct}
          reflectedLight.directDiffuse *= direct;
          reflectedLight.directSpecular *= direct;
          reflectedLight.indirectDiffuse *= open;
          reflectedLight.indirectSpecular *= open;
        }`);
  };
  material.customProgramCacheKey = () => ambient + color + direct;
  return material;
}

/** Ambiance au sol autour du piédestal : sombre à son pied, inchangée au-delà d'un demi-mètre. */
export const PEDESTAL_CONTACT = '(0.35 + 0.65 * smoothstep(0.12, 0.6, length(p.xz - vec2(0.0, -1.08))))';
