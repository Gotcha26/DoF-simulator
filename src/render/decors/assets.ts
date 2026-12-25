/* =====================================================================
   Ressources des décors 3D (Poly Haven, CC0), préparées par
   scripts/fetch-assets.mjs. Chemins relatifs à public/.
   ===================================================================== */
const D = 'assets/decors/';
const M = 'assets/models/';

/** Cartes d'une matière : couleur, relief et, s'il y en a une, occlusion + rugosité + métal. */
export interface SurfaceMaps {
  map: string;
  normalMap: string;
  armMap?: string;
}

const surface = (path: string, arm: boolean): SurfaceMaps => ({
  map: `${D}${path}_diffuse.webp`,
  normalMap: `${D}${path}_nor_gl.webp`,
  ...(arm ? { armMap: `${D}${path}_arm.webp` } : {}),
});

export const SURFACES = {
  pierre: surface('galerie/marble_01', true),
  dalles: surface('galerie/concrete_pavement_02', true),
  enduit: surface('galerie/white_plaster_02', false),
  gravier: surface('parc/gravel_floor_02', true),
  feuilles: surface('parc/forest_leaves_02', false),
  ecorce: surface('parc/bark_brown_02', false),
};

export const SKIES = { galerie: `${D}galerie/ciel.hdr`, parc: `${D}parc/ciel.hdr` };
export const TWIG = `${D}parc/feuilles.webp`;
export const BENCH = `${M}painted_wooden_bench/painted_wooden_bench.gltf`;
export const FAR_TREES = [1, 2, 3].map((n) => `assets/vitesse/arbre-${n}.webp`);

export const LAMP = `${M}street_lamp_01/street_lamp_01.gltf`;

/** Adresses d'une matière, dans l'ordre où useSurface les charge. */
export const surfaceUrls = (s: SurfaceMaps): string[] => Object.values(s) as string[];

/** Fichiers à demander d'un coup à l'ouverture de chaque décor (requestAll). */
export const REQUESTS = {
  galerie: { textures: [...[SURFACES.pierre, SURFACES.enduit, SURFACES.dalles].map(surfaceUrls), FAR_TREES], hdr: SKIES.galerie },
  parc: {
    gltf: [LAMP, BENCH],
    textures: [...[SURFACES.ecorce, SURFACES.gravier, SURFACES.enduit, SURFACES.feuilles].map(surfaceUrls), [TWIG], FAR_TREES],
    hdr: SKIES.parc,
  },
};

const files = (...s: SurfaceMaps[]): string[] => s.flatMap(surfaceUrls);
const gltf = (id: string): string[] => [
  `${M}${id}/${id}.gltf`,
  `${M}${id}/${id}.bin`,
  ...['diff', 'nor_gl', 'arm'].map((t) => `${M}${id}/textures/${id}_${t}_1k.jpg`),
];

/** Tout ce que télécharge chaque décor, ressources partagées comprises. */
export const DECOR_FILES: Record<'galerie' | 'parc', string[]> = {
  galerie: [SKIES.galerie, ...FAR_TREES, ...files(SURFACES.pierre, SURFACES.dalles, SURFACES.enduit)],
  parc: [
    SKIES.parc, TWIG, ...FAR_TREES, ...gltf('painted_wooden_bench'), ...gltf('street_lamp_01'),
    ...files(SURFACES.gravier, SURFACES.feuilles, SURFACES.ecorce, SURFACES.enduit),
  ],
};
