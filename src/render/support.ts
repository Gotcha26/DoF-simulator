// Détection de WebGL2 : un canevas jetable, sans effet de bord.
// À appeler au montage, jamais au chargement du module (les tests la simulent).
export function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return canvas.getContext('webgl2') !== null;
  } catch {
    return false;
  }
}
