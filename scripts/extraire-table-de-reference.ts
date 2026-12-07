// Extraction de la Table de référence nutritionnelle (ticket 29) depuis la table FAO/INFOODS de l'Afrique de l'Ouest
// (WAFCT 2019, feuille « 03 NV_sum_39 (per 100g EP) »). Hors de l'app, lancé à la main :
//
//   node scripts/extraire-table-de-reference.ts [dossier du classeur dézippé]
//
// Le classeur (`WAFCT_2019.xlsx`) n'est pas versionné : il est dans `donnees-de-test/fao/`, et sa version dézippée
// dans `donnees-de-test/fao/x/` (dossier par défaut). Node n'a pas de lecteur xlsx : on lit directement le XML des
// feuilles (`xl/sharedStrings.xml`, `xl/worksheets/sheet3.xml`). Le script écrit `noyau/table-de-reference-donnees.ts`
// (versionné). Sources, licence et choix : `docs/table-de-reference.md`.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const RACINE = new URL("../", import.meta.url);
const DOSSIER = process.argv[2] ?? fileURLToPath(new URL("donnees-de-test/fao/x/", RACINE));
const SORTIE = new URL("noyau/table-de-reference-donnees.ts", RACINE);

type Etat = "cru" | "cuit" | "tel quel";

/**
 * Les aliments retenus : code FAO, état (cru, cuit, ou « tel quel » pour ce qui se mange sans cuisson propre :
 * huiles, laits, fruits, farines…), noms courants pour la recherche, et un nom corrigé quand celui de la table est
 * faux. On préfère les formes cuites quand la table les donne, et on garde aussi la forme crue des aliments qu'on pèse
 * crus pour une recette (riz, viandes, poissons…).
 */
const SELECTION: { code: string; etat: Etat; alias?: string[]; nom?: string }[] = [
  // Céréales et produits dérivés
  { code: "01_036", etat: "cru", alias: ["riz blanc", "riz"] },
  { code: "01_069", etat: "cuit", alias: ["riz blanc cuit", "riz cuit", "riz nature"] },
  { code: "01_034", etat: "cru", alias: ["riz complet"] },
  { code: "01_035", etat: "cuit", alias: ["riz complet cuit"] },
  { code: "01_079", etat: "tel quel", alias: ["farine de riz"] },
  { code: "01_050", etat: "cru", alias: ["fonio"] },
  { code: "01_051", etat: "cuit", alias: ["fonio cuit"] },
  { code: "01_004", etat: "cru", alias: ["maïs grain"] },
  { code: "01_080", etat: "tel quel", alias: ["farine de maïs"] },
  { code: "01_057", etat: "tel quel", alias: ["farine de maïs complète"] },
  { code: "01_145", etat: "cuit", alias: ["tô de maïs", "to de maïs", "pâte de maïs"] },
  { code: "01_098", etat: "cuit", alias: ["tô fermenté", "akassa"] },
  { code: "01_099", etat: "cuit", alias: ["kenkey"] },
  { code: "01_100", etat: "cuit", alias: ["ogi", "akamu", "bouillie de maïs"] },
  { code: "01_108", etat: "cuit", alias: ["bouillie de farine de maïs"] },
  { code: "01_063", etat: "tel quel", alias: ["farine de mil"] },
  { code: "01_017", etat: "cru", alias: ["mil", "petit mil"] },
  { code: "01_153", etat: "cuit", alias: ["tô de mil", "to de mil"] },
  { code: "01_097", etat: "cuit", alias: ["fura", "tchobal"] },
  // 01_102 (bouillie de mil fermentée, hausa koko) écarté : 69 kcal dans la table pour 49 kcal de macronutriments.
  { code: "01_072", etat: "tel quel", alias: ["farine de sorgho"] },
  { code: "01_039", etat: "cru", alias: ["sorgho"] },
  { code: "01_042", etat: "cuit", alias: ["sorgho cuit"] },
  { code: "01_043", etat: "tel quel", alias: ["farine de blé", "farine"] },
  { code: "01_046", etat: "cuit", alias: ["pain", "pain blanc", "baguette"] },
  { code: "01_048", etat: "cuit", alias: ["pain complet"] },
  { code: "01_052", etat: "cru", alias: ["pâtes", "macaroni", "spaghetti"] },
  { code: "01_053", etat: "cuit", alias: ["pâtes cuites", "spaghetti cuits"] },
  { code: "01_077", etat: "cru", alias: ["indomie", "nouilles instantanées"] },
  { code: "01_103", etat: "cuit", alias: ["indomie cuite", "nouilles cuites"] },
  { code: "01_101", etat: "cru", alias: ["flocons d'avoine", "avoine"] },
  { code: "01_133", etat: "cuit", alias: ["porridge", "bouillie d'avoine"] },
  { code: "01_188", etat: "tel quel", alias: ["biscuit", "biscuits"] },
  // Racines, tubercules et plantain
  { code: "02_001", etat: "cru", alias: ["manioc"] },
  { code: "02_003", etat: "cuit", alias: ["manioc bouilli", "manioc cuit"] },
  { code: "02_039", etat: "cuit", alias: ["gari", "garri"] },
  { code: "02_041", etat: "cuit", alias: ["foufou", "fufu", "foufou de manioc"] },
  { code: "02_040", etat: "tel quel", alias: ["foufou sec", "farine de foufou"] },
  { code: "02_038", etat: "tel quel", alias: ["lafun", "elubo", "alibo"] },
  { code: "02_004", etat: "tel quel", alias: ["farine de manioc"] },
  { code: "02_019", etat: "cru", alias: ["igname"] },
  { code: "02_020", etat: "cuit", alias: ["igname bouillie", "igname cuite"] },
  { code: "02_082", etat: "cuit", alias: ["igname frite"] },
  { code: "02_036", etat: "tel quel", alias: ["farine d'igname", "amala", "cossette d'igname"] },
  { code: "02_097", etat: "cuit", alias: ["foutou", "foutou d'igname", "igname pilée", "pounded yam"] },
  { code: "02_046", etat: "cru", alias: ["banane plantain verte", "plantain vert"] },
  { code: "02_064", etat: "cuit", alias: ["plantain vert bouilli", "banane plantain bouillie"] },
  { code: "02_042", etat: "cru", alias: ["banane plantain mûre", "plantain mûr"] },
  { code: "02_057", etat: "cuit", alias: ["plantain mûr bouilli"] },
  { code: "02_084", etat: "cuit", alias: ["alloco", "plantain frit", "dodo", "banane frite"] },
  { code: "02_022", etat: "cru", alias: ["patate douce"] },
  { code: "02_023", etat: "cuit", alias: ["patate douce bouillie", "patate douce cuite"] },
  { code: "02_049", etat: "cru", alias: ["patate douce orange"] },
  { code: "02_072", etat: "cuit", alias: ["patate douce orange bouillie"] },
  { code: "02_083", etat: "cuit", alias: ["patate douce frite"] },
  { code: "02_009", etat: "cru", alias: ["pomme de terre"] },
  { code: "02_010", etat: "cuit", alias: ["pomme de terre bouillie", "pomme de terre cuite"] },
  { code: "02_081", etat: "cuit", alias: ["frites"] },
  { code: "02_015", etat: "cru", alias: ["taro"] },
  { code: "02_016", etat: "cuit", alias: ["taro bouilli"] },
  { code: "02_005", etat: "cru", alias: ["macabo", "chou caraïbe"] },
  { code: "02_006", etat: "cuit", alias: ["macabo bouilli"] },
  // Légumineuses
  { code: "03_004", etat: "cru", alias: ["niébé", "haricot niébé", "haricots"] },
  { code: "03_007", etat: "cuit", alias: ["niébé cuit", "haricots cuits", "haricot niébé cuit"] },
  { code: "03_045", etat: "cru", alias: ["niébé décortiqué"] },
  { code: "03_154", etat: "cuit", alias: ["akara", "accra", "beignets de niébé", "kosai"] },
  { code: "03_001", etat: "cru", alias: ["pois bambara", "voandzou"] },
  { code: "03_012", etat: "cuit", alias: ["pois bambara cuit", "voandzou cuit"] },
  { code: "03_022", etat: "cru", alias: ["haricot blanc"] },
  { code: "03_023", etat: "cuit", alias: ["haricot blanc cuit"] },
  { code: "03_030", etat: "cru", alias: ["lentilles"] },
  { code: "03_031", etat: "cuit", alias: ["lentilles cuites"] },
  { code: "03_008", etat: "cru", alias: ["soja"] },
  { code: "03_034", etat: "cuit", alias: ["soja cuit"] },
  { code: "03_042", etat: "tel quel", alias: ["soumbala", "sumbala", "netetou", "nététou", "iru", "dawadawa", "néré fermenté"] },
  // Noix et graines
  { code: "06_010", etat: "cru", alias: ["arachide", "arachides", "cacahuète", "cacahuètes"] },
  { code: "06_026", etat: "tel quel", alias: ["pâte d'arachide", "beurre de cacahuète"] },
  { code: "06_027", etat: "tel quel", alias: ["farine d'arachide"] },
  { code: "06_013", etat: "cru", alias: ["égousi", "egusi", "pistache africaine"] },
  { code: "06_039", etat: "cru", alias: ["sésame"] },
  { code: "06_001", etat: "cru", alias: ["noix de cajou", "cajou"] },
  { code: "06_002", etat: "cru", alias: ["noix de coco", "coco"] },
  { code: "06_005", etat: "tel quel", alias: ["coco râpée", "noix de coco séchée"] },
  { code: "06_006", etat: "tel quel", alias: ["lait de coco"] },
  { code: "06_018", etat: "cru", alias: ["cola", "noix de cola", "kola"] },
  // Légumes et légumes feuilles
  { code: "04_008", etat: "cru", alias: ["feuilles de manioc", "pondu", "saka-saka", "gboma"] },
  { code: "04_028", etat: "cuit", alias: ["feuilles de manioc cuites", "feuilles de manioc pilées"] },
  { code: "04_001", etat: "cru", alias: ["feuilles de baobab"] },
  { code: "04_002", etat: "tel quel", alias: ["lalo", "feuilles de baobab séchées", "poudre de baobab"] },
  { code: "04_038", etat: "cru", alias: ["corète", "crincrin", "ademe", "ewedu"] },
  { code: "04_039", etat: "cuit", alias: ["corète cuite", "crincrin cuit"] },
  { code: "04_016", etat: "cru", alias: ["oseille", "feuilles d'oseille", "bissap feuilles", "follere"] },
  { code: "04_056", etat: "cuit", alias: ["oseille cuite", "feuilles d'oseille cuites"] },
  { code: "04_022", etat: "cru", alias: ["ndolé", "vernonie", "feuilles amères", "bitter leaf"] },
  { code: "04_070", etat: "cuit", alias: ["ndolé cuit", "feuilles amères cuites"] },
  { code: "04_023", etat: "cru", alias: ["amarante", "amaranthe"] },
  { code: "04_024", etat: "cuit", alias: ["amarante cuite"] },
  { code: "04_059", etat: "cru", alias: ["feuilles de patate douce", "patate feuilles"] },
  { code: "04_060", etat: "cuit", alias: ["feuilles de patate douce cuites"] },
  { code: "04_057", etat: "cru", alias: ["épinard", "épinards"] },
  { code: "04_058", etat: "cuit", alias: ["épinards cuits"] },
  { code: "04_011", etat: "cru", alias: ["moringa", "nébéday", "feuilles de moringa"] },
  { code: "04_131", etat: "cru", alias: ["légumes feuilles", "feuilles vertes"] },
  { code: "04_132", etat: "cuit", alias: ["légumes feuilles cuits", "feuilles vertes cuites"] },
  { code: "04_017", etat: "cru", alias: ["gombo", "gombos", "okra"] },
  { code: "04_042", etat: "cuit", alias: ["gombo cuit"] },
  { code: "04_077", etat: "tel quel", alias: ["gombo séché", "djoumblé", "gombo en poudre"] },
  { code: "04_012", etat: "cru", alias: ["aubergine"] },
  { code: "04_034", etat: "cuit", alias: ["aubergine cuite"] },
  { code: "04_074", etat: "cru", alias: ["aubergine africaine", "gnangan", "garden egg", "djakatou"] },
  { code: "04_021", etat: "cru", alias: ["tomate", "tomates"] },
  { code: "04_066", etat: "tel quel", alias: ["concentré de tomate", "tomate concentrée", "purée de tomate"] },
  { code: "04_065", etat: "tel quel", alias: ["tomate en conserve", "tomates pelées"] },
  { code: "04_018", etat: "cru", alias: ["oignon", "oignons"] },
  { code: "04_043", etat: "cuit", alias: ["oignon cuit"] },
  { code: "04_015", etat: "cru", alias: ["ail"] },
  { code: "04_082", etat: "cru", alias: ["gingembre"] },
  { code: "04_046", etat: "cru", alias: ["piment", "piment frais"] },
  { code: "04_049", etat: "cru", alias: ["poivron", "poivron vert"] },
  { code: "04_005", etat: "cru", alias: ["chou"] },
  { code: "04_089", etat: "cuit", alias: ["chou cuit"] },
  { code: "04_006", etat: "cru", alias: ["carotte", "carottes"] },
  { code: "04_007", etat: "cuit", alias: ["carotte cuite", "carottes cuites"] },
  { code: "04_003", etat: "cru", alias: ["haricots verts"] },
  { code: "04_026", etat: "cuit", alias: ["haricots verts cuits"] },
  { code: "04_032", etat: "cru", alias: ["concombre"] },
  { code: "04_040", etat: "cru", alias: ["laitue", "salade"] },
  { code: "04_051", etat: "cru", alias: ["courge", "citrouille", "potiron"] },
  { code: "04_052", etat: "cuit", alias: ["courge cuite"] },
  { code: "04_076", etat: "cru", alias: ["maïs frais", "épi de maïs"] },
  { code: "04_108", etat: "cuit", alias: ["maïs frais bouilli", "maïs bouilli"] },
  // Fruits
  { code: "05_016", etat: "tel quel", alias: ["orange"] },
  { code: "05_015", etat: "tel quel", alias: ["mangue"] },
  { code: "05_003", etat: "tel quel", alias: ["banane", "banane douce"] },
  { code: "05_017", etat: "tel quel", alias: ["papaye"] },
  { code: "05_018", etat: "tel quel", alias: ["ananas"] },
  { code: "05_002", etat: "tel quel", alias: ["avocat"] },
  { code: "05_010", etat: "tel quel", alias: ["goyave"] },
  { code: "05_022", etat: "tel quel", alias: ["pastèque"] },
  { code: "05_026", etat: "tel quel", alias: ["pomme"] },
  { code: "05_029", etat: "tel quel", alias: ["clémentine", "mandarine"] },
  { code: "05_014", etat: "tel quel", alias: ["citron"] },
  { code: "05_004", etat: "tel quel", alias: ["pain de singe", "fruit du baobab", "bouye", "poudre de baobab (fruit)"] },
  { code: "05_021", etat: "tel quel", alias: ["tamarin", "dakhar"] },
  { code: "05_031", etat: "tel quel", alias: ["dattes", "datte"] },
  { code: "05_054", etat: "tel quel", alias: ["corossol"] },
  { code: "05_040", etat: "cru", alias: ["noix de palme", "graine de palme", "graine"] },
  // Viandes, volailles, abats
  { code: "07_009", etat: "cru", alias: ["bœuf maigre", "boeuf maigre", "bœuf", "boeuf", "viande de bœuf"] },
  { code: "07_010", etat: "cuit", alias: ["bœuf bouilli", "boeuf bouilli", "bœuf cuit"] },
  { code: "07_002", etat: "cru", alias: ["bœuf mi-gras", "boeuf mi-gras"] },
  { code: "07_012", etat: "cuit", alias: ["bœuf mi-gras bouilli"] },
  { code: "07_023", etat: "cru", alias: ["viande hachée", "bœuf haché", "steak haché"] },
  { code: "07_024", etat: "cuit", alias: ["viande hachée grillée", "bœuf haché cuit"] },
  { code: "07_017", etat: "tel quel", alias: ["kilishi", "viande séchée", "bœuf séché"] },
  { code: "07_001", etat: "cru", alias: ["foie de bœuf", "foie"] },
  { code: "07_021", etat: "cru", alias: ["tripes", "gras-double"] },
  { code: "07_022", etat: "cuit", alias: ["tripes cuites"] },
  { code: "07_025", etat: "tel quel", alias: ["corned beef"] },
  { code: "07_030", etat: "cru", alias: ["poulet", "cuisse de poulet"] },
  { code: "07_031", etat: "cuit", alias: ["poulet bouilli", "cuisse de poulet bouillie"] },
  { code: "07_032", etat: "cuit", alias: ["poulet grillé", "poulet braisé", "cuisse de poulet grillée"] },
  { code: "07_033", etat: "cru", alias: ["blanc de poulet", "filet de poulet"] },
  { code: "07_035", etat: "cuit", alias: ["blanc de poulet grillé", "filet de poulet grillé"] },
  { code: "07_038", etat: "cuit", alias: ["blanc de poulet grillé avec peau"] },
  { code: "07_070", etat: "cru", alias: ["pintade"] },
  { code: "07_117", etat: "cuit", alias: ["pintade grillée", "pintade braisée"] },
  { code: "07_004", etat: "cru", alias: ["mouton", "agneau", "viande de mouton"] },
  { code: "07_049", etat: "cuit", alias: ["mouton bouilli", "agneau bouilli"] },
  { code: "07_050", etat: "cuit", alias: ["mouton grillé", "dibi", "agneau grillé", "méchoui"] },
  { code: "07_072", etat: "cru", alias: ["mouton maigre"] },
  { code: "07_046", etat: "cru", alias: ["chèvre", "cabri", "viande de chèvre"] },
  { code: "07_047", etat: "cuit", alias: ["chèvre bouillie", "cabri bouilli"] },
  // Œufs
  { code: "08_001", etat: "cru", alias: ["œuf", "oeuf", "œufs", "oeufs"] },
  { code: "08_002", etat: "cuit", alias: ["œuf dur", "oeuf dur", "œuf bouilli", "oeuf bouilli"] },
  { code: "08_003", etat: "cuit", alias: ["œuf frit", "oeuf frit", "œuf au plat", "oeuf au plat"] },
  { code: "08_004", etat: "cuit", alias: ["omelette"] },
  // Poissons et fruits de mer
  { code: "09_041", etat: "cru", alias: ["tilapia"] },
  { code: "09_043", etat: "cuit", alias: ["tilapia grillé", "tilapia braisé", "poisson braisé"] },
  { code: "09_089", etat: "cuit", alias: ["tilapia bouilli"] },
  { code: "09_003", etat: "cru", alias: ["maquereau"] },
  { code: "09_025", etat: "cuit", alias: ["maquereau grillé"] },
  { code: "09_004", etat: "cru", alias: ["sardine", "sardinelle", "yaboye", "yaaboy"] },
  { code: "09_036", etat: "cuit", alias: ["sardine grillée", "yaboye grillé"] },
  { code: "09_037", etat: "tel quel", alias: ["sardines à l'huile", "sardines en boîte"] },
  { code: "09_049", etat: "cru", alias: ["chinchard"] },
  { code: "09_071", etat: "cuit", alias: ["chinchard grillé"] },
  { code: "09_018", etat: "cru", alias: ["silure", "poisson-chat"] },
  { code: "09_020", etat: "cuit", alias: ["silure grillé", "poisson-chat grillé"] },
  { code: "09_038", etat: "cru", alias: ["capitaine", "capitaine de mer"] },
  { code: "09_040", etat: "cuit", alias: ["capitaine grillé"] },
  { code: "09_006", etat: "cru", alias: ["mérou", "thiof"] },
  { code: "09_047", etat: "cuit", alias: ["mérou grillé", "thiof grillé"] },
  { code: "09_002", etat: "cru", alias: ["barracuda", "brochet de mer"] },
  { code: "09_014", etat: "cuit", alias: ["barracuda grillé"] },
  { code: "09_052", etat: "cru", alias: ["mulet"] },
  { code: "09_005", etat: "cru", alias: ["thon"] },
  { code: "09_110", etat: "tel quel", alias: ["thon au naturel", "thon en boîte"] },
  { code: "09_111", etat: "tel quel", alias: ["thon à l'huile"] },
  { code: "09_053", etat: "tel quel", alias: ["poisson séché", "guedj", "poisson sec"] },
  { code: "09_057", etat: "tel quel", alias: ["crevettes séchées", "crayfish", "écrevisses séchées"] },
  { code: "09_059", etat: "cru", alias: ["crevettes", "crevette"] },
  { code: "09_107", etat: "cuit", alias: ["crevettes cuites"] },
  { code: "09_055", etat: "cru", alias: ["crabe"] },
  // Lait et produits laitiers
  { code: "10_001", etat: "tel quel", alias: ["lait", "lait entier", "lait de vache"] },
  { code: "10_013", etat: "tel quel", alias: ["lait demi-écrémé"] },
  { code: "10_014", etat: "tel quel", alias: ["lait écrémé"] },
  { code: "10_002", etat: "tel quel", alias: ["lait en poudre", "lait en poudre entier", "nido"] },
  { code: "10_017", etat: "tel quel", alias: ["lait en poudre écrémé"] },
  { code: "10_016", etat: "tel quel", alias: ["lait concentré non sucré", "lait évaporé", "peak"] },
  {
    code: "10_015",
    etat: "tel quel",
    alias: ["lait concentré sucré", "lait concentré"],
    // Dans la table, la colonne française de cette ligne contient par erreur une note éditoriale.
    nom: "Lait, de vache, en conserve, concentré, sucré",
  },
  { code: "10_022", etat: "tel quel", alias: ["lait caillé", "lait fermenté", "sow", "kossam", "fènè"] },
  { code: "10_005", etat: "tel quel", alias: ["yaourt", "yaourt nature"] },
  { code: "10_025", etat: "tel quel", alias: ["yaourt demi-écrémé"] },
  { code: "10_026", etat: "tel quel", alias: ["yaourt sucré", "yaourt aux fruits"] },
  { code: "10_006", etat: "tel quel", alias: ["fromage", "cheddar"] },
  { code: "10_027", etat: "tel quel", alias: ["vache qui rit", "fromage fondu", "fromage à tartiner"] },
  { code: "10_028", etat: "tel quel", alias: ["fromage blanc"] },
  // Graisses et huiles
  { code: "11_004", etat: "tel quel", alias: ["huile de palme", "huile rouge", "huile de palme rouge", "zomi"] },
  { code: "11_007", etat: "tel quel", alias: ["huile de palme raffinée", "oléine de palme"] },
  { code: "11_012", etat: "tel quel", alias: ["huile de palmiste", "huile de noix de palme"] },
  { code: "11_003", etat: "tel quel", alias: ["huile d'arachide"] },
  { code: "11_009", etat: "tel quel", alias: ["huile de soja"] },
  { code: "11_016", etat: "tel quel", alias: ["huile de tournesol"] },
  { code: "11_010", etat: "tel quel", alias: ["huile végétale", "huile", "huile de cuisine"] },
  { code: "11_013", etat: "tel quel", alias: ["huile de maïs"] },
  { code: "11_005", etat: "tel quel", alias: ["huile de coton"] },
  { code: "11_014", etat: "tel quel", alias: ["huile d'olive"] },
  { code: "11_002", etat: "tel quel", alias: ["huile de coco"] },
  { code: "11_008", etat: "tel quel", alias: ["beurre de karité", "karité"] },
  { code: "11_001", etat: "tel quel", alias: ["beurre", "beurre doux"] },
  { code: "11_011", etat: "tel quel", alias: ["beurre salé"] },
  { code: "11_006", etat: "tel quel", alias: ["margarine"] },
  { code: "11_015", etat: "tel quel", alias: ["ghee", "beurre clarifié"] },
  // Boissons
  { code: "12_024", etat: "tel quel", alias: ["soda", "coca", "boisson gazeuse", "sucrerie"] },
  { code: "12_011", etat: "tel quel", alias: ["jus d'orange"] },
  { code: "12_012", etat: "tel quel", alias: ["jus de fruit sucré", "jus en brique"] },
  { code: "12_014", etat: "tel quel", alias: ["nectar de mangue", "jus de mangue"] },
  { code: "12_023", etat: "tel quel", alias: ["eau de coco"] },
  { code: "12_025", etat: "tel quel", alias: ["lait de soja"] },
  // Condiments et divers
  { code: "13_008", etat: "tel quel", alias: ["bouillon cube", "cube", "maggi", "jumbo", "cube maggi", "bouillon"] },
  { code: "13_015", etat: "tel quel", alias: ["sel"] },
  { code: "13_002", etat: "tel quel", alias: ["sucre", "sucre blanc"] },
  { code: "13_001", etat: "tel quel", alias: ["miel"] },
  { code: "13_023", etat: "tel quel", alias: ["confiture"] },
  { code: "13_006", etat: "tel quel", alias: ["piment séché", "piment en poudre"] },
  { code: "13_013", etat: "tel quel", alias: ["moutarde"] },
  // Plats composés (recette type de la table, une seule quantité d'huile par plat)
  { code: "14_008", etat: "cuit", alias: ["sauce d'arachide", "mafé", "maafe", "sauce arachide"] },
  { code: "14_019", etat: "cuit", alias: ["sauce gombo", "soupe gombo", "sauce gombo frais"] },
  { code: "14_005", etat: "cuit", alias: ["sauce huile de palme", "sauce à l'huile de palme"] },
  { code: "14_023", etat: "cuit", alias: ["sauce graine", "sauce noix de palme", "banga"] },
  { code: "14_025", etat: "cuit", alias: ["sauce feuilles de manioc", "sauce feuille"] },
  { code: "14_022", etat: "cuit", alias: ["sauce feuilles de baobab", "sauce lalo"] },
  { code: "14_010", etat: "cuit", alias: ["yassa", "sauce yassa"] },
  { code: "07_135", etat: "cuit", alias: ["kédjénou", "kedjenou"] },
];

/** Colonnes de la feuille 03 (en-têtes vérifiés au lancement). */
const COLONNES = {
  code: "A",
  nomAnglais: "B",
  nom: "C",
  calories: "H", // Energy (kcal)
  proteines: "J", // Protein, total (g)
  lipides: "K", // Fat, total (g)
  glucides: "L", // Carbohydrate, available; calculated by difference (g)
  fibres: "M", // Fibre, total dietary (g)
  sodium: "T", // Sodium (mg)
  ags: "AN", // Fatty acids, total saturated (g)
} as const;

const ENTETES_ATTENDUS: Partial<Record<keyof typeof COLONNES, RegExp>> = {
  calories: /^Energy.*kcal/,
  proteines: /^Protein, total/,
  lipides: /^Fat, total/,
  glucides: /^Carbohydrate, available/,
  fibres: /^Fibre, total dietary/,
  sodium: /^Sodium.*mg/,
  ags: /^Fatty acids, total saturated/,
};

function decoder(texte: string): string {
  return texte
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");
}

/** Les lignes de la feuille, chacune en dictionnaire colonne → texte (espaces et retours à la ligne réduits). */
async function lireFeuille(dossier: string, feuille: string): Promise<Record<string, string>[]> {
  const partages = await readFile(`${dossier}/xl/sharedStrings.xml`, "utf8");
  const chaines = [...partages.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((si) =>
    decoder([...si[1]!.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join("")),
  );
  const xml = await readFile(`${dossier}/xl/worksheets/${feuille}`, "utf8");
  const lignes: Record<string, string>[] = [];
  for (const ligne of xml.matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)) {
    const cellules: Record<string, string> = {};
    for (const c of ligne[1]!.matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const type = /t="(\w+)"/.exec(c[2]!)?.[1];
      const valeur = /<v>([\s\S]*?)<\/v>/.exec(c[3] ?? "")?.[1];
      const texte = type === "s" ? chaines[Number(valeur)] : valeur === undefined ? "" : decoder(valeur);
      cellules[c[1]!] = (texte ?? "").replace(/\s+/g, " ").trim();
    }
    lignes.push(cellules);
  }
  return lignes;
}

/**
 * Une valeur de la table : nombre, nombre entre crochets (définition voisine du composant, par exemple fibres brutes,
 * voir le guide § 3), « tr » (trace, sous le seuil de détection : 0), vide (non fourni : null, jamais 0 inventé).
 */
function lireValeur(texte: string | undefined, code: string, colonne: string): number | null {
  const brut = (texte ?? "").trim();
  if (brut === "") return null;
  if (/^tr$/i.test(brut)) return 0;
  const nombre = Number(brut.replace(/^\[(.*)\]$/, "$1"));
  if (!Number.isFinite(nombre)) throw new Error(`${code}, colonne ${colonne} : valeur illisible « ${brut} »`);
  return nombre;
}

const arrondir = (n: number, decimales: number) => Math.round(n * 10 ** decimales) / 10 ** decimales;

const lignes = await lireFeuille(DOSSIER, "sheet3.xml");
const entetes = lignes[0]!;
for (const [champ, motif] of Object.entries(ENTETES_ATTENDUS)) {
  const colonne = COLONNES[champ as keyof typeof COLONNES];
  if (!motif.test(entetes[colonne] ?? "")) {
    throw new Error(`Colonne ${colonne} : en-tête inattendu « ${entetes[colonne]} » (attendu ${motif})`);
  }
}

const parCode = new Map<string, { ligne: Record<string, string>; groupe: string }>();
let groupe = "";
for (const ligne of lignes.slice(3)) {
  const code = ligne[COLONNES.code] ?? "";
  if (/^\d\d_\d\d\d$/.test(code)) parCode.set(code, { ligne, groupe });
  else if (code.includes("/")) groupe = code.split("/").pop()!.trim();
}

const vus = new Set<string>();
const aliments = SELECTION.map(({ code, etat, alias = [], nom }) => {
  if (vus.has(code)) throw new Error(`${code} sélectionné deux fois`);
  vus.add(code);
  const trouve = parCode.get(code);
  if (!trouve) throw new Error(`${code} absent de la feuille 03`);
  const { ligne } = trouve;
  const v = (champ: keyof typeof COLONNES) => lireValeur(ligne[COLONNES[champ]], code, COLONNES[champ]);
  const sodium = v("sodium");
  const calories = v("calories");
  return {
    code,
    nom: nom ?? ligne[COLONNES.nom]!.replace(/\*/g, "").replace(/\s+/g, " ").trim(),
    nomAnglais: ligne[COLONNES.nomAnglais]!.replace(/\*/g, "").trim(),
    groupe: trouve.groupe,
    etat,
    alias,
    pour100g: {
      calories: calories === null ? null : Math.round(calories),
      proteines: arr(v("proteines")),
      glucides: arr(v("glucides")),
      // La WAFCT 2019 ne donne pas les sucres (docs/table-de-reference.md) : jamais 0 inventé.
      sucres: null,
      sucres_libres: null,
      lipides: arr(v("lipides")),
      ags: arr(v("ags")),
      fibres: arr(v("fibres")),
      // Sel = sodium × 2,5 (sodium en mg pour 100 g, sel en g).
      sel: sodium === null ? null : arrondir((sodium / 1000) * 2.5, 2),
    },
  };
});

function arr(n: number | null): number | null {
  return n === null ? null : arrondir(n, 2);
}

const entete = `// FICHIER GÉNÉRÉ par scripts/extraire-table-de-reference.ts : ne pas modifier à la main.
//
// Source : FAO/INFOODS Food Composition Table for Western Africa (2019), feuille « 03 NV_sum_39 (per 100g EP) »,
// valeurs pour 100 g de partie comestible. Extrait de ${aliments.length} aliments, sel = sodium × 2,5, sucres non fournis.
// Vincent, A., Grande, F., Compaoré, E. et al. 2020. FAO/INFOODS Food Composition Table for Western Africa (2019)
// User Guide & Condensed Food Composition Table. Rome, FAO. © FAO, 2020. Licence CC BY-NC-SA 3.0 IGO : usage non
// commercial, citation de la FAO, partage dans les mêmes conditions ; cet extrait n'est ni créé ni approuvé par la FAO.
// Détails : docs/table-de-reference.md.
import type { AlimentDeReference } from "./table-de-reference.ts";

export const ALIMENTS_DE_REFERENCE: readonly AlimentDeReference[] = `;

// Une ligne par aliment : fichier compact, différences lisibles d'une extraction à l'autre.
const corps = aliments.map((a) => `  ${JSON.stringify(a)},`).join("\n");
await writeFile(SORTIE, `${entete}[\n${corps}\n];\n`, "utf8");
console.log(`${aliments.length} aliments écrits dans ${fileURLToPath(SORTIE)}`);
