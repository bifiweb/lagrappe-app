export interface CepageInfo {
  robe: string
  nez: string
  bouche: string
}

export const CEPAGE_INFO: Record<string, CepageInfo> = {
  'Pinot Noir': {
    robe: 'Rouge pâle à grenat, peu coloré',
    nez: 'Fraise, framboise, cerise, sous-bois, chocolat, vanille',
    bouche: 'Léger à souple selon élevage, tanins fins',
  },
  'Gamay': {
    robe: 'Rouge vif, violacé',
    nez: 'Fruits rouges frais, fraise, framboise, épices fines',
    bouche: 'Fruité, léger, tanins souples, vivacité',
  },
  'Merlot': {
    robe: 'Rouge profond, pourpre',
    nez: 'Prune, cerise noire, cacao, café, vanille',
    bouche: 'Rond, charnu, tanins veloutés, généreux',
  },
  'Syrah': {
    robe: 'Rouge dense, violacé',
    nez: 'Olive noire, poivre, fruits noirs, violette, notes fumées',
    bouche: 'Puissant, tanins fermes, épicé, longue finale',
  },
  'Cabernet Franc': {
    robe: 'Rouge rubis à grenat',
    nez: 'Poivron vert, framboise, cassis, violette, notes herbacées',
    bouche: 'Tanins fins mais présents, fraîcheur, finale épicée',
  },
  'Diolinoir': {
    robe: 'Rouge intense, presque opaque',
    nez: 'Fruits noirs intenses, épices fines',
    bouche: 'Corsé, puissant dans sa jeunesse',
  },
  'Garanoir': {
    robe: 'Rouge moyen',
    nez: 'Fruits rouges, légères notes épicées',
    bouche: 'Fruité, souple, tanins moyens, facile à boire',
  },
  'Cornalin': {
    robe: 'Rouge profond, brillant',
    nez: 'Cerise noire, épices, notes florales et animales',
    bouche: 'Fruité intense avec une belle structure',
  },
  'Humagne Rouge': {
    robe: 'Rouge rubis, généralement pâle',
    nez: 'Fruits des bois, épices, avec un côté gibier',
    bouche: 'Tanins fins, avec parfois un côté rustique',
  },
  'Gamaret': {
    robe: 'Rouge sombre, reflets violacés',
    nez: 'Fruits noirs, mûre, cerise noire, poivre, épices',
    bouche: 'Charnu, tanins présents, belle structure',
  },
  'Carminoir': {
    robe: 'Rouge très profond, presque noir',
    nez: 'Cassis, fruits noirs, notes végétales et épicées (héritage Cabernet)',
    bouche: 'Corsé, tanins fermes, bon potentiel de garde',
  },
  'Divico': {
    robe: 'Rouge très foncé, violacé',
    nez: 'Myrtille, mûre, cassis, notes épicées',
    bouche: 'Structuré, tanins denses — cépage suisse résistant (PIWI)',
  },
  'Chasselas': {
    robe: 'Jaune pâle, reflets verts',
    nez: 'Discret, floral, minéral, citron',
    bouche: 'Léger, vif, acidité fraîche, finale minérale',
  },
  'Chardonnay': {
    robe: 'Jaune or, doré',
    nez: 'Pomme, pêche, vanille, beurre (si élevage bois), miel',
    bouche: 'Ample, gras, acidité modérée, bonne longueur',
  },
  'Pinot Gris': {
    robe: 'Or pâle',
    nez: 'Pêche, abricot, miel, épices douces, légèrement fumé',
    bouche: 'Gras, onctueux, finale épicée et longue',
  },
  'Riesling': {
    robe: 'Jaune pâle à or',
    nez: 'Citron, pamplemousse, pêche, floral, notes pétrolées / hydrocarbure',
    bouche: 'Vif, acidité tranchante, minéral, très long',
  },
  'Sauvignon': {
    robe: 'Jaune pâle à reflets verts',
    nez: 'Buis, herbe coupée, pamplemousse, groseille à maquereau',
    bouche: 'Vif, frais, très aromatique, finale fraîche',
  },
  'Gewurztraminer': {
    robe: 'Or, légèrement ambrée',
    nez: 'Rose, litchi, mangue, épices, fleurs exotiques',
    bouche: 'Riche, très aromatique, peu acide, opulent',
  },
  'Viognier': {
    robe: 'Or lumineux',
    nez: 'Abricot, pêche blanche, fleurs blanches, miel',
    bouche: 'Gras, volumineux, très aromatique, peu acide',
  },
  'Petite Arvine': {
    robe: 'Or pâle à doré',
    nez: 'Pamplemousse, agrumes confits, parfois fruits exotiques',
    bouche: 'Vif, minéral, très longue finale avec de la salinité',
  },
  'Heida': {
    robe: 'Or pâle',
    nez: 'Floral, fruits exotiques, épicé',
    bouche: 'Ample, aromatique, bonne fraîcheur',
  },
  'Müller Thurgau': {
    robe: 'Jaune pâle',
    nez: 'Léger muscat, floral, fruits blancs',
    bouche: 'Léger, fruité, peu acide, facile et agréable',
  },
  'Johannisberg': {
    robe: 'Or pâle',
    nez: 'Fruits du verger (pomme, poire, pêche), amande',
    bouche: 'Souple, parfois gras, amertume finale',
  },
  'Muscat': {
    robe: 'Jaune pâle à doré',
    nez: 'Rose, raisin frais, fleurs blanches, arômes muscatés',
    bouche: 'Très aromatique, frais, doux à sec, finale florale',
  },
  'Amigne': {
    robe: 'Jaune doré',
    nez: 'Mandarine, agrumes confits, miel, abricot',
    bouche: 'Ample, souvent avec du sucre résiduel (1 à 3 abeilles), légère amertume',
  },
  'Humagne Blanche': {
    robe: 'Jaune pâle, reflets verts',
    nez: 'Notes résineuses, tilleul, fleurs blanches, minéral',
    bouche: 'Sec, tendu, légère amertume en finale',
  },
  'Ermitage': {
    robe: 'Jaune doré',
    nez: 'Coing, miel, abricot, amande',
    bouche: 'Gras, ample, puissant, acidité discrète',
  },
  'Completer': {
    robe: 'Jaune or',
    nez: 'Coing, agrumes, herbes, miel',
    bouche: 'Acidité vive, structuré, grand potentiel de garde',
  },
  'Merlot blanc': {
    robe: 'Jaune pâle, translucide',
    nez: 'Poire, pomme, citron, notes beurrées',
    bouche: 'Gras, séveux, belle fraîcheur',
  },
  'Rèze': {
    robe: 'Jaune pâle, reflets verts à dorés',
    nez: 'Agrumes, pomme verte, notes résineuses et florales',
    bouche: 'Vive, tendue, finale saline',
  },
}

// ---- Profils pour classer les cépages dans la devinette ----
// Robes et arômes repris des listes du jeu (WINE_CONTENT), arômes du plus au moins typique
// (les 2 premiers = signature du cépage), bouche = plage d'index
// sur l'échelle à 5 crans (rouge : structure, blanc : acidité → gras)
export interface CepageProfil {
  robes: string[]
  aromes: string[]
  bouche: [number, number]
}

export const CEPAGE_PROFILS: Record<string, CepageProfil> = {
  // Rouges
  'Pinot Noir':      { robes: ['Rouge pâle', 'Tuilée'], aromes: ['Cerise', 'Sous-bois', 'Framboise', 'Fraise', 'Groseille', 'Champignons', 'Vanille'], bouche: [0, 2] },
  'Gamay':           { robes: ['Rouge pâle'], aromes: ['Fraise', 'Framboise', 'Groseille', 'Cerise', 'Violette', 'Poivre'], bouche: [0, 2] },
  'Merlot':          { robes: ['Rouge dense', 'Tuilée'], aromes: ['Prune', 'Cerise', 'Chocolat', 'Mûre', 'Figue', 'Vanille', 'Réglisse', 'Tabac'], bouche: [2, 4] },
  'Syrah':           { robes: ['Rouge dense'], aromes: ['Poivre', 'Violette', 'Mûre', 'Myrtille', 'Réglisse', 'Notes sauvages'], bouche: [3, 4] },
  'Cabernet Franc':  { robes: ['Rouge dense'], aromes: ['Poivron vert', 'Framboise', 'Cassis', 'Violette', 'Herbes aromatiques', 'Poivre'], bouche: [2, 3] },
  'Diolinoir':       { robes: ['Rouge dense'], aromes: ['Mûre', 'Myrtille', 'Cassis', 'Clou de girofle', 'Poivre'], bouche: [3, 4] },
  'Garanoir':        { robes: ['Rouge pâle', 'Rouge dense'], aromes: ['Cerise', 'Framboise', 'Mûre', 'Poivre'], bouche: [1, 2] },
  'Cornalin':        { robes: ['Rouge dense'], aromes: ['Cerise', 'Notes sauvages', 'Mûre', 'Cuir', 'Violette', 'Poivre', 'Myrtille'], bouche: [2, 4] },
  'Humagne Rouge':   { robes: ['Rouge pâle', 'Rouge dense'], aromes: ['Notes sauvages', 'Sous-bois', 'Cuir', 'Myrtille', 'Mûre', 'Violette', 'Poivre'], bouche: [2, 3] },
  'Gamaret':         { robes: ['Rouge dense'], aromes: ['Mûre', 'Poivre', 'Prune', 'Cerise', 'Cassis', 'Clou de girofle', 'Violette'], bouche: [3, 4] },
  'Carminoir':       { robes: ['Rouge dense'], aromes: ['Cassis', 'Poivron vert', 'Mûre', 'Poivre', 'Réglisse'], bouche: [3, 4] },
  'Divico':          { robes: ['Rouge dense'], aromes: ['Myrtille', 'Mûre', 'Prune', 'Cassis', 'Cerise', 'Poivre', 'Chocolat'], bouche: [3, 4] },
  // Blancs
  'Chasselas':       { robes: ['Jaune pâle'], aromes: ['Tilleul', 'Fleurs blanches', 'Minéralité', 'Citron', 'Pomme', 'Poire', 'Amande'], bouche: [1, 2] },
  'Chardonnay':      { robes: ['Jaune pâle', 'Or / Paille'], aromes: ['Beurre', 'Vanille', 'Pomme', 'Pêche', 'Ananas', 'Miel'], bouche: [2, 4] },
  'Pinot Gris':      { robes: ['Or / Paille'], aromes: ['Poire', 'Coing', 'Pêche', 'Abricot', 'Miel', 'Épices'], bouche: [3, 4] },
  'Riesling':        { robes: ['Jaune pâle'], aromes: ['Citron', 'Minéralité', 'Pamplemousse', 'Pomme', 'Pêche', 'Fleurs blanches', 'Hydrocarbure'], bouche: [0, 1] },
  'Sauvignon':       { robes: ['Jaune pâle'], aromes: ['Pamplemousse', 'Herbe coupée', 'Fruit de la passion', 'Herbes aromatiques', 'Citron', 'Rhubarbe', 'Minéralité'], bouche: [0, 1] },
  'Gewurztraminer':  { robes: ['Jaune pâle', 'Or / Paille'], aromes: ['Litchi', 'Rose', 'Épices', 'Fruit de la passion', 'Miel'], bouche: [3, 4] },
  'Viognier':        { robes: ['Or / Paille'], aromes: ['Abricot', 'Pêche', 'Fleurs blanches', 'Miel', 'Épices'], bouche: [3, 4] },
  'Petite Arvine':   { robes: ['Jaune pâle'], aromes: ['Rhubarbe', 'Pamplemousse', 'Fruit de la passion', 'Citron', 'Mangue', 'Minéralité', 'Salin'], bouche: [0, 2] },
  'Heida':           { robes: ['Jaune pâle', 'Or / Paille'], aromes: ['Pomme', 'Herbes aromatiques', 'Coing', 'Pamplemousse', 'Épices', 'Minéralité'], bouche: [1, 3] },
  'Müller Thurgau':  { robes: ['Jaune pâle'], aromes: ['Fleurs blanches', 'Pêche', 'Pomme', 'Citron', 'Herbes aromatiques'], bouche: [1, 2] },
  'Johannisberg':    { robes: ['Jaune pâle', 'Or / Paille'], aromes: ['Amande', 'Pomme', 'Poire', 'Herbes aromatiques', 'Fleurs blanches', 'Pêche', 'Miel'], bouche: [2, 3] },
  'Muscat':          { robes: ['Jaune pâle'], aromes: ['Raisin frais', 'Rose', 'Fleurs blanches', 'Pêche', 'Litchi', 'Abricot', 'Citron'], bouche: [1, 2] },
  'Amigne':          { robes: ['Or / Paille'], aromes: ['Mandarine', 'Miel', 'Abricot', 'Coing', 'Épices'], bouche: [3, 4] },
  'Humagne Blanche': { robes: ['Jaune pâle'], aromes: ['Herbes aromatiques', 'Tilleul', 'Fleurs blanches', 'Minéralité', 'Citron', 'Épices'], bouche: [1, 3] },
  'Ermitage':        { robes: ['Or / Paille'], aromes: ['Coing', 'Amande', 'Miel', 'Abricot', 'Pêche', 'Épices'], bouche: [3, 4] },
  'Completer':       { robes: ['Jaune pâle', 'Or / Paille'], aromes: ['Coing', 'Mandarine', 'Citron', 'Herbes aromatiques', 'Pomme', 'Miel', 'Épices'], bouche: [0, 2] },
  'Merlot blanc':    { robes: ['Jaune pâle'], aromes: ['Poire', 'Pomme', 'Citron', 'Beurre', 'Pêche'], bouche: [2, 3] },
  'Rèze':            { robes: ['Jaune pâle'], aromes: ['Sève', 'Citron', 'Salin', 'Pomme', 'Herbes aromatiques', 'Fleurs blanches'], bouche: [0, 2] },
}

// Classe les cépages du plus proche au plus éloigné de ce que le joueur a noté.
// Robe et bouche ne comptent que pour rouge/blanc (les échelles rosé/pétillant sont différentes).
export function rankCepages(
  cepages: string[],
  { type, robe, aromes, boucheIndex }: { type: string, robe: string | null, aromes: string[], boucheIndex: number }
): string[] {
  const echelle5 = type === 'rouge' || type === 'blanc'
  const score = (c: string) => {
    const p = CEPAGE_PROFILS[c]
    if (!p) return 0
    // Les arômes comptent le plus, mais une bouche à l'opposé du cépage le fait reculer nettement
    let s = 0
    for (const a of aromes) {
      const i = p.aromes.indexOf(a)
      if (i >= 0) s += i < 2 ? 3 : 1.5
    }
    if (echelle5) {
      if (robe && p.robes.includes(robe)) s += 1
      const [min, max] = p.bouche
      const ecart = boucheIndex < min ? min - boucheIndex : boucheIndex > max ? boucheIndex - max : 0
      // La structure discrimine fort : un vin vif ne peut pas être un cépage gras, et inversement
      s += ecart === 0 ? 2 : ecart === 1 ? 0.5 : -1.5 * (ecart - 1)
    }
    return s
  }
  // Tri stable : à score égal, on garde l'ordre d'origine
  return cepages
    .map((c, i) => ({ c, i, s: score(c) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map(x => x.c)
}
