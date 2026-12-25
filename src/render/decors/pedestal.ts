import { createContext } from 'react';
import * as THREE from 'three';

/** Matière du piédestal : la pierre grise d'origine, sauf si le décor donne la sienne. */
export const PedestalMaterialContext = createContext<THREE.Material>(
  new THREE.MeshStandardMaterial({ color: '#8d8a84', roughness: 0.92 }),
);
