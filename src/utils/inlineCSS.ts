import juice from "juice";

/**
 * Convertit les styles CSS en attributs style inline pour les emails
 * Utilise la bibliothèque juice qui préserve les media queries
 *
 * @param html - Le contenu HTML avec des balises style
 * @returns Le HTML avec les styles convertis en attributs inline
 */
export function inlineStyles(html: string): string {
  return juice(html, {
    // Préserve les media queries pour la responsivité
    preserveMediaQueries: true,
    // Préserve les @font-face
    preserveFontFaces: true,
    // Préserve les keyframes pour les animations
    preserveKeyFrames: true,
    // Préserve !important dans les valeurs
    preserveImportant: true,
  });
}
