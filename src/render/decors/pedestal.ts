import { createContext } from 'react';
import * as THREE from 'three';

/** Matière du piédestal : chaque décor donne la sienne ; pierre grise à défaut. */
export const PedestalMaterialContext = createContext<THREE.Material>(
  new THREE.MeshStandardMaterial({ color: '#8d8a84', roughness: 0.92 }),
);
