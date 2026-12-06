// Détection de WebGL2 : un canevas jetable, sans effet de bord.
// À appeler au montage, jamais au chargement du module (les tests la simulent).
export function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (gl === null) return false;
    // Libère aussitôt le contexte de sonde : les navigateurs plafonnent le nombre de contextes actifs
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}
