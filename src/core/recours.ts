import { z } from "zod";
import taxonomieJson from "../data/taxonomie_recours_qc.json" with { type: "json" };
import { type Garde, GardeSchema, makeGarde, ProvenanceSchema } from "./gardes.js";
import { foldAsciiAlnum } from "./normalize.js";

export const CATEGORY_CODES = [
  "REC",
  "CON",
  "RCV",
  "RES",
  "GAG",
  "IMM",
  "CST",
  "COR",
  "HYP",
  "FAI",
  "FAM",
  "SUC",
  "DEC",
  "CJP",
  "INJ",
  "EXE",
  "TRN",
  "ADM",
  "TRV",
  "APP",
] as const;

export const CategoryCodeSchema = z.enum(CATEGORY_CODES);
export type CategoryCode = z.infer<typeof CategoryCodeSchema>;

export const LoiDomainSchema = z.enum([
  "core",
  "cours-federales",
  "financier",
  "construction-immobilier",
  "municipal-environnement",
  "travail",
  "penal",
  "propriete-intellectuelle",
]);

export const DelaiTypeItemSchema = z.enum([
  "prescription",
  "decheance",
  "decheance_relevable_ou_qualif_debattue",
  "avis_prealable",
  "imprescriptible",
  "variable_ou_accessoire",
]);
export type DelaiTypeItem = z.infer<typeof DelaiTypeItemSchema>;

export const DelaiTypeFilterSchema = z.enum([
  "tous",
  "prescription",
  "decheance",
  "avis_prealable",
  "imprescriptible",
]);
export type DelaiTypeFilter = z.infer<typeof DelaiTypeFilterSchema>;

export const CalendarRegimeHintSchema = z.enum(["qc_prescription", "qc_cpc", "qc_li", "ca_li"]);

export const PisteLoiSchema = z.object({
  law: z.string(),
  domain: LoiDomainSchema,
  articles: z.array(z.string()),
  role: z.enum(["fondement", "delai", "les_deux"]),
});

export const ArretCleSchema = z.object({
  citation: z.string(),
  intitule: z.string(),
  sujet_fr: z.string(),
  note_fr: z.string().optional(),
});

export const RecoursEntrySchema = z.object({
  code: z.string(),
  categorie: CategoryCodeSchema,
  intitule_fr: z.string(),
  mots_cles: z.array(z.string()),
  nature: z.enum(["personnelle", "reelle", "mixte", "etat_ou_statutaire", "variable"]),
  fondement_regime: z.enum([
    "contractuel",
    "extracontractuel",
    "legal_statutaire",
    "quasi_contractuel",
    "mixte_ou_variable",
  ]),
  resultat: z.enum([
    "condamnation",
    "declaratoire",
    "constitutif_extinctif",
    "conservatoire_ou_execution",
    "variable",
  ]),
  ref_fondement_fr: z.string(),
  delai_resume_fr: z.string(),
  delai_types: z.array(DelaiTypeItemSchema),
  point_depart_et_pieges_fr: z.string(),
  ref_delai_fr: z.string(),
  regimes_calendrier_suggere: z.array(CalendarRegimeHintSchema),
  pistes_lois: z.array(PisteLoiSchema),
  hors_corpus_lois: z.array(z.string()),
  hors_perimetre_litige_civil: z.boolean(),
  arrets_cles: z.array(ArretCleSchema),
});
export type RecoursEntry = z.infer<typeof RecoursEntrySchema>;

export const CategoryMetaSchema = z.object({
  code: CategoryCodeSchema,
  titre_fr: z.string(),
  fondement_transversal_fr: z.string(),
  note_fr: z.string(),
});

export const RegleTransversaleSchema = z.object({
  code: z.string(),
  titre_fr: z.string(),
  resume_fr: z.string(),
  reference_fr: z.string(),
  delai: z.string(),
  pistes_lois: z.array(PisteLoiSchema),
});

export const EtiquetteTransversaleSchema = z.object({
  code: z.string(),
  titre_fr: z.string(),
  note_fr: z.string(),
  pistes_lois: z.array(PisteLoiSchema),
});

export const TaxonomieDatasetSchema = z.object({
  metadata: z.object({
    source: z.string(),
    verified_at: z.string(),
    table_version: z.string(),
  }),
  regles_transversales_instance: z.array(RegleTransversaleSchema),
  etiquettes_transversales: z.array(EtiquetteTransversaleSchema),
  categories: z.array(CategoryMetaSchema),
  recours: z.array(RecoursEntrySchema),
});
export type TaxonomieDataset = z.infer<typeof TaxonomieDatasetSchema>;

export const PrescriptionRecoursInputSchema = z.strictObject({
  code: z
    .string()
    .trim()
    .min(2)
    .max(16)
    .optional()
    .describe(
      "Code exact d'une sous-catégorie (p. ex. 'CON-07', 'COR-06', 'TRN-01') ou préfixe de catégorie à 3 lettres (p. ex. 'CON', 'RCV', 'TRV'). Insensible à la casse.",
    ),
  query: z
    .string()
    .trim()
    .min(2)
    .max(200)
    .optional()
    .describe(
      "Recherche par mots-clés juridiques abstraits en français ou en anglais (p. ex. 'vice caché', 'latent defect', 'paulienne', 'administrateur salaires', '1739', 'congédiement'). Ne jamais inclure de noms de clients ni de faits confidentiels.",
    ),
  category: CategoryCodeSchema.optional().describe(
    "Filtrer sur l'une des 20 catégories de recours (REC, CON, RCV, RES, GAG, IMM, CST, COR, HYP, FAI, FAM, SUC, DEC, CJP, INJ, EXE, TRN, ADM, TRV, APP).",
  ),
  delai_type: DelaiTypeFilterSchema.optional().describe(
    "Filtrer selon la nature du délai ('tous' par défaut ; 'decheance' regroupe les déchéances strictes et les délais de rigueur relevables ou à qualification débattue).",
  ),
  include_hors_litige_civil: z
    .boolean()
    .optional()
    .describe(
      "Inclure les entrées de droit familial (FAM-01..07, APP-06) et pénal (APP-07) marquées hors_perimetre_litige_civil=true (défaut true ; passer false pour restreindre au litige civil, commercial, administratif et du travail).",
    ),
  include_transversales: z
    .boolean()
    .optional()
    .describe(
      "Inclure dans la réponse les 3 règles procédurales transversales (art. 2892 C.c.Q., art. 107 al. 3 et 173 C.p.c.) et les 10 étiquettes transversales (535.1 C.p.c., partie municipale, action collective, etc.). Toujours inclus en mode aperçu sans filtre.",
    ),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .describe(
      "Nombre maximal de fiches de recours retournées lors d'une recherche (1 à 50, défaut 15).",
    ),
});
export type PrescriptionRecoursInput = z.infer<typeof PrescriptionRecoursInputSchema>;

const CategorySummaryOutputSchema = CategoryMetaSchema.extend({
  count: z.number().int(),
  hors_perimetre_litige_civil_count: z.number().int(),
});

export const PrescriptionRecoursOutputSchema = z.object({
  mode: z.enum(["apercu", "fiche", "recherche"]),
  filters: z.object({
    code: z.string().nullable(),
    query: z.string().nullable(),
    category: CategoryCodeSchema.nullable(),
    delai_type: DelaiTypeFilterSchema,
    include_hors_litige_civil: z.boolean(),
    include_transversales: z.boolean(),
    limit: z.number().int(),
  }),
  total_matching: z.number().int(),
  returned_count: z.number().int(),
  categories_summary: z.array(CategorySummaryOutputSchema),
  results: z.array(RecoursEntrySchema),
  regles_transversales_instance: z.array(RegleTransversaleSchema),
  etiquettes_transversales: z.array(EtiquetteTransversaleSchema),
  provenance: ProvenanceSchema,
  gardes: z.array(GardeSchema),
});
export type PrescriptionRecoursOutput = z.infer<typeof PrescriptionRecoursOutputSchema>;

const DATASET: TaxonomieDataset = taxonomieJson as TaxonomieDataset;
const CATEGORY_SET = new Set<string>(CATEGORY_CODES);

interface IndexedEntry {
  readonly entry: RecoursEntry;
  readonly foldedCode: string;
  readonly foldedTitle: string;
  readonly foldedKeywords: string[];
  readonly foldedDetails: string;
  readonly tokenSet: Set<string>;
}

let cachedIndex: IndexedEntry[] | null = null;

function getIndexedEntries(): readonly IndexedEntry[] {
  if (cachedIndex === null) {
    cachedIndex = DATASET.recours.map((entry) => {
      const foldedCode = foldAsciiAlnum(entry.code);
      const foldedTitle = foldAsciiAlnum(entry.intitule_fr);
      const foldedKeywords = entry.mots_cles.map((k) => foldAsciiAlnum(k)).filter(Boolean);
      const foldedDetails = foldAsciiAlnum(
        [
          entry.ref_fondement_fr,
          entry.delai_resume_fr,
          entry.point_depart_et_pieges_fr,
          entry.ref_delai_fr,
          ...entry.hors_corpus_lois,
          ...entry.pistes_lois.flatMap((p) => [p.law, ...p.articles]),
        ].join(" "),
      );
      const allTokens = [
        ...foldedCode.split(" "),
        ...foldedTitle.split(" "),
        ...foldedKeywords.flatMap((k) => k.split(" ")),
        ...foldedDetails.split(" "),
      ].filter(Boolean);
      return {
        entry,
        foldedCode,
        foldedTitle,
        foldedKeywords,
        foldedDetails,
        tokenSet: new Set(allTokens),
      };
    });
  }
  return cachedIndex;
}

function matchesDelaiFilter(entry: RecoursEntry, filter: DelaiTypeFilter): boolean {
  if (filter === "tous") return true;
  if (filter === "decheance") {
    return (
      entry.delai_types.includes("decheance") ||
      entry.delai_types.includes("decheance_relevable_ou_qualif_debattue")
    );
  }
  return entry.delai_types.includes(filter);
}

function scoreEntry(indexed: IndexedEntry, foldedQuery: string, queryTokens: string[]): number {
  if (queryTokens.length === 0) return 0;

  let matchedTokens = 0;
  let score = 0;

  for (const tok of queryTokens) {
    const stem = tok.length >= 4 && /[sx]$/.test(tok) ? tok.slice(0, -1) : null;
    const matchesText = (text: string) =>
      text.includes(tok) || (stem !== null && text.includes(stem));
    const inExactCode = indexed.foldedCode === tok || indexed.entry.code.toLowerCase() === tok;
    const inArticleOrTokenSet =
      indexed.tokenSet.has(tok) || (stem !== null && indexed.tokenSet.has(stem));
    const inTitleOrKw =
      matchesText(indexed.foldedTitle) || indexed.foldedKeywords.some(matchesText);
    const inDetails = matchesText(indexed.foldedDetails);

    if (inExactCode || inArticleOrTokenSet || inTitleOrKw || inDetails) {
      matchedTokens += 1;
      if (inExactCode) score += 40;
      else if (inTitleOrKw) score += 15;
      else if (inArticleOrTokenSet) score += 10;
      else score += 6;
    }
  }

  const minRequired = queryTokens.length >= 2 ? Math.ceil(queryTokens.length * 0.6) : 1;
  if (matchedTokens < minRequired) {
    return 0;
  }

  if (matchedTokens === queryTokens.length && queryTokens.length >= 2) {
    score += 20;
  }
  if (indexed.foldedTitle.includes(foldedQuery)) {
    score += 30;
  } else if (indexed.foldedKeywords.some((k) => k.includes(foldedQuery))) {
    score += 25;
  }

  return score;
}

function formatPistesLois(pistes: RecoursEntry["pistes_lois"]): string {
  if (pistes.length === 0) {
    return "aucune (voir hors corpus MCP-Legislation)";
  }
  return pistes
    .map((p) => {
      const domainNote = p.domain === "core" ? "" : ` [domaine: '${p.domain}']`;
      const arts = p.articles.length > 0 ? ` art. ${p.articles.join(", ")}` : "";
      return `${p.law}${domainNote}${arts} (${p.role})`;
    })
    .join(" ; ");
}

export function formatRecoursEntryLines(entry: RecoursEntry): string[] {
  const lines = [
    `- ${entry.code} — ${entry.intitule_fr}${entry.hors_perimetre_litige_civil ? " [Hors périmètre litige civil — triage/renvoi]" : ""}`,
    `  Qualification : ${entry.nature} · ${entry.fondement_regime} · ${entry.resultat}`,
    `  Fondement : ${entry.ref_fondement_fr}`,
    `  Délai indicatif : ${entry.delai_resume_fr} (Réf. délai : ${entry.ref_delai_fr})`,
    `  Point de départ / pièges : ${entry.point_depart_et_pieges_fr}`,
    `  Pistes MCP-Legislation (lois) : ${formatPistesLois(entry.pistes_lois)}`,
  ];
  if (entry.hors_corpus_lois.length > 0) {
    lines.push(`  Hors corpus MCP-Legislation : ${entry.hors_corpus_lois.join(" ; ")}`);
  }
  lines.push(
    `  Régimes calendrier_deadlines suggérés : ${entry.regimes_calendrier_suggere.join(", ")}`,
  );
  if (entry.arrets_cles.length > 0) {
    const arretsStr = entry.arrets_cles
      .map(
        (a) => `${a.intitule}, ${a.citation} (${a.sujet_fr}${a.note_fr ? ` — ${a.note_fr}` : ""})`,
      )
      .join(" ; ");
    lines.push(`  Arrêts clés : ${arretsStr}`);
  }
  return lines;
}

export function formatRecoursText(out: PrescriptionRecoursOutput): string {
  const lines: string[] = [];

  if (out.mode === "apercu") {
    lines.push(
      `Taxonomie des actions en justice et délais du Québec — ${out.categories_summary.length} catégories (${out.total_matching} recours répertoriés)`,
    );
    lines.push("");
    lines.push("Catégories disponibles :");
    for (const c of out.categories_summary) {
      const horsNote =
        c.hors_perimetre_litige_civil_count > 0
          ? ` (dont ${c.hors_perimetre_litige_civil_count} hors litige civil)`
          : "";
      lines.push(
        `- ${c.code} — ${c.titre_fr} (${c.count} recours${horsNote}) : ${c.fondement_transversal_fr}`,
      );
    }
  } else if (out.mode === "fiche" && out.results.length === 1) {
    const entry = out.results[0]!;
    lines.push(`Fiche de recours ${entry.code} — ${entry.intitule_fr}`);
    lines.push("");
    lines.push(...formatRecoursEntryLines(entry));
  } else {
    lines.push(
      `Résultats de recherche (${out.returned_count} affiché(s) sur ${out.total_matching} correspondant(s))`,
    );
    if (out.results.length === 0) {
      lines.push("Aucun recours ne correspond exactement aux critères fournis.");
    } else {
      lines.push("");
      for (const entry of out.results) {
        lines.push(...formatRecoursEntryLines(entry));
      }
    }
  }

  if (out.regles_transversales_instance.length > 0) {
    lines.push("");
    lines.push("Règles procédurales transversales d'instance :");
    for (const r of out.regles_transversales_instance) {
      lines.push(`- ${r.titre_fr} (${r.reference_fr}) — ${r.delai} : ${r.resume_fr}`);
    }
  }

  if (out.etiquettes_transversales.length > 0) {
    lines.push("");
    lines.push("Étiquettes transversales :");
    for (const t of out.etiquettes_transversales) {
      lines.push(`- ${t.titre_fr} : ${t.note_fr}`);
    }
  }

  if (out.gardes.length > 0) {
    lines.push("");
    lines.push("Gardes :");
    for (const g of out.gardes) {
      lines.push(`- [${g.code}] ${g.message}`);
    }
  }

  lines.push("");
  lines.push(
    `Source : ${out.provenance.source} (table ${out.provenance.table_version ?? "n/a"}, vérifiée le ${out.provenance.verified_at})`,
  );

  return lines.join("\n");
}

function buildGardes(
  entries: readonly RecoursEntry[],
  mode: PrescriptionRecoursOutput["mode"],
  includeHorsLitigeCivil: boolean,
): Garde[] {
  const gardes: Garde[] = [makeGarde("RECOURS_INDICATIF_VERIFIER_LOIS")];

  const hasDecheanceOrNotice = entries.some(
    (e) =>
      e.delai_types.includes("decheance") ||
      e.delai_types.includes("decheance_relevable_ou_qualif_debattue") ||
      e.delai_types.includes("avis_prealable"),
  );
  if (hasDecheanceOrNotice || mode === "apercu") {
    gardes.push(makeGarde("RECOURS_DECHEANCE_OU_AVIS_PREALABLE"));
  }

  if (entries.some((e) => e.hors_corpus_lois.length > 0)) {
    gardes.push(makeGarde("RECOURS_LOI_HORS_CORPUS_MCP_LOIS"));
  }

  const hasHorsLitigeCivil =
    entries.some((e) => e.hors_perimetre_litige_civil) ||
    (mode === "apercu" && includeHorsLitigeCivil);
  if (hasHorsLitigeCivil) {
    gardes.push(makeGarde("RECOURS_HORS_PERIMETRE_LITIGE_CIVIL"));
  }

  return gardes;
}

function summarizeCategories(
  includeHorsLitigeCivil: boolean,
  activeCategory: CategoryCode | null,
): Array<z.infer<typeof CategorySummaryOutputSchema>> {
  const summary: Array<z.infer<typeof CategorySummaryOutputSchema>> = [];
  for (const cat of DATASET.categories) {
    if (activeCategory !== null && cat.code !== activeCategory) continue;
    const items = DATASET.recours.filter(
      (r) => r.categorie === cat.code && (includeHorsLitigeCivil || !r.hors_perimetre_litige_civil),
    );
    if (items.length === 0) continue;
    summary.push({
      ...cat,
      count: items.length,
      hors_perimetre_litige_civil_count: items.filter((r) => r.hors_perimetre_litige_civil).length,
    });
  }
  return summary;
}

export function prescriptionRecours(
  input: PrescriptionRecoursInput,
): { ok: true; structured: PrescriptionRecoursOutput; text: string } | { ok: false; text: string } {
  const rawCode = input.code?.trim().toUpperCase() ?? null;
  const rawQuery = input.query?.trim() ?? null;
  const delaiFilter = input.delai_type ?? "tous";
  const includeHorsLitigeCivil = input.include_hors_litige_civil ?? true;
  const includeTransversales = input.include_transversales ?? false;
  const limit = input.limit ?? 15;

  let effectiveCategory: CategoryCode | null = input.category ?? null;
  let exactCode: string | null = null;

  if (rawCode !== null) {
    if (CATEGORY_SET.has(rawCode)) {
      const prefixCategory = rawCode as CategoryCode;
      if (effectiveCategory !== null && effectiveCategory !== prefixCategory) {
        return {
          ok: false,
          text: `Paramètres contradictoires : le préfixe « ${rawCode} » ne correspond pas à la catégorie « ${effectiveCategory} ».`,
        };
      }
      effectiveCategory = prefixCategory;
    } else {
      const entryByCode = DATASET.recours.find((r) => r.code === rawCode);
      if (!entryByCode) {
        return {
          ok: false,
          text: `Code de recours introuvable : « ${rawCode} ». Catégories valides : ${CATEGORY_CODES.join(", ")}.`,
        };
      }
      if (effectiveCategory !== null && effectiveCategory !== entryByCode.categorie) {
        return {
          ok: false,
          text: `Paramètres contradictoires : le code « ${entryByCode.code} » appartient à la catégorie « ${entryByCode.categorie} » et non à « ${effectiveCategory} ».`,
        };
      }
      if (!includeHorsLitigeCivil && entryByCode.hors_perimetre_litige_civil) {
        return {
          ok: false,
          text: `Le recours « ${entryByCode.code} » (${entryByCode.intitule_fr}) est marqué hors_perimetre_litige_civil=true et a été exclu par include_hors_litige_civil=false.`,
        };
      }
      if (!matchesDelaiFilter(entryByCode, delaiFilter)) {
        return {
          ok: false,
          text: `Le recours « ${entryByCode.code} » ne correspond pas au filtre delai_type='${delaiFilter}'.`,
        };
      }
      if (rawQuery !== null) {
        const foldedQuery = foldAsciiAlnum(rawQuery);
        const queryTokens = foldedQuery.split(" ").filter(Boolean);
        if (queryTokens.length === 0) {
          return {
            ok: false,
            text: "Le paramètre « query » doit contenir au moins un mot-clé alphanumérique.",
          };
        }
        const indexedEntry = getIndexedEntries().find(
          (item) => item.entry.code === entryByCode.code,
        );
        if (!indexedEntry || scoreEntry(indexedEntry, foldedQuery, queryTokens) === 0) {
          return {
            ok: false,
            text: `Le recours « ${entryByCode.code} » ne correspond pas au filtre query='${rawQuery}'.`,
          };
        }
      }
      exactCode = entryByCode.code;
      const showTransversales = includeTransversales;
      const structured: PrescriptionRecoursOutput = {
        mode: "fiche",
        filters: {
          code: exactCode,
          query: rawQuery,
          category: effectiveCategory,
          delai_type: delaiFilter,
          include_hors_litige_civil: includeHorsLitigeCivil,
          include_transversales: showTransversales,
          limit,
        },
        total_matching: 1,
        returned_count: 1,
        categories_summary: summarizeCategories(includeHorsLitigeCivil, entryByCode.categorie),
        results: [entryByCode],
        regles_transversales_instance: showTransversales
          ? DATASET.regles_transversales_instance
          : [],
        etiquettes_transversales: showTransversales ? DATASET.etiquettes_transversales : [],
        provenance: { ...DATASET.metadata },
        gardes: buildGardes([entryByCode], "fiche", includeHorsLitigeCivil),
      };
      return { ok: true, structured, text: formatRecoursText(structured) };
    }
  }

  const isOverview =
    rawCode === null && rawQuery === null && effectiveCategory === null && delaiFilter === "tous";

  if (isOverview) {
    const visibleItems = DATASET.recours.filter(
      (r) => includeHorsLitigeCivil || !r.hors_perimetre_litige_civil,
    );
    const structured: PrescriptionRecoursOutput = {
      mode: "apercu",
      filters: {
        code: null,
        query: null,
        category: null,
        delai_type: "tous",
        include_hors_litige_civil: includeHorsLitigeCivil,
        include_transversales: true,
        limit,
      },
      total_matching: visibleItems.length,
      returned_count: 0,
      categories_summary: summarizeCategories(includeHorsLitigeCivil, null),
      results: [],
      regles_transversales_instance: DATASET.regles_transversales_instance,
      etiquettes_transversales: DATASET.etiquettes_transversales,
      provenance: { ...DATASET.metadata },
      gardes: buildGardes(visibleItems, "apercu", includeHorsLitigeCivil),
    };
    return { ok: true, structured, text: formatRecoursText(structured) };
  }

  const candidates = getIndexedEntries().filter(({ entry }) => {
    if (!includeHorsLitigeCivil && entry.hors_perimetre_litige_civil) return false;
    if (effectiveCategory !== null && entry.categorie !== effectiveCategory) return false;
    return matchesDelaiFilter(entry, delaiFilter);
  });

  let matchedEntries: RecoursEntry[];
  if (rawQuery !== null) {
    const foldedQuery = foldAsciiAlnum(rawQuery);
    const queryTokens = foldedQuery.split(" ").filter(Boolean);
    if (queryTokens.length === 0) {
      return {
        ok: false,
        text: "Le paramètre « query » doit contenir au moins un mot-clé alphanumérique.",
      };
    }
    const scored = candidates
      .map((item) => ({
        entry: item.entry,
        score: scoreEntry(item, foldedQuery, queryTokens),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.entry.code.localeCompare(b.entry.code));
    matchedEntries = scored.map((s) => s.entry);
  } else {
    matchedEntries = candidates.map((c) => c.entry);
  }

  const results = matchedEntries.slice(0, limit);
  const structured: PrescriptionRecoursOutput = {
    mode: "recherche",
    filters: {
      code: rawCode,
      query: rawQuery,
      category: effectiveCategory,
      delai_type: delaiFilter,
      include_hors_litige_civil: includeHorsLitigeCivil,
      include_transversales: includeTransversales,
      limit,
    },
    total_matching: matchedEntries.length,
    returned_count: results.length,
    categories_summary: summarizeCategories(includeHorsLitigeCivil, effectiveCategory),
    results,
    regles_transversales_instance: includeTransversales
      ? DATASET.regles_transversales_instance
      : [],
    etiquettes_transversales: includeTransversales ? DATASET.etiquettes_transversales : [],
    provenance: { ...DATASET.metadata },
    gardes: buildGardes(results, "recherche", includeHorsLitigeCivil),
  };

  return { ok: true, structured, text: formatRecoursText(structured) };
}

export function getTaxonomieDatasetForTests(): TaxonomieDataset {
  return DATASET;
}
