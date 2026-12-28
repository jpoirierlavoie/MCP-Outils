import { describe, expect, it } from "vitest";
import {
  CATEGORY_CODES,
  formatRecoursText,
  getTaxonomieDatasetForTests,
  PrescriptionRecoursInputSchema,
  PrescriptionRecoursOutputSchema,
  prescriptionRecours,
  TaxonomieDatasetSchema,
} from "../src/core/recours.js";

const VALID_LOI_SLUGS = new Set([
  "ccq",
  "cpc",
  "c-12",
  "ca-const-1982",
  "p-40.1",
  "ca-b-4",
  "s-31.1",
  "ca-c-44",
  "ca-b-3",
  "ca-crc-368",
  "ca-c-36",
  "ca-d-3.4",
  "j-3",
  "a-2.1",
  "p-39.1",
  "a-25",
  "t-15.01",
  "ca-s-26",
  "c-19",
  "c-27.1",
  "f-2.1",
  "e-25",
  "n-1.1",
  "c-27",
  "t-15.1",
  "a-3.001",
  "ca-l-2",
  "ca-f-7",
  "ca-t-13",
  "c-25.1",
]);

describe("Taxonomie des recours et délais de prescription (prescription_recours)", () => {
  it("valide l'intégralité du jeu de données embarqué : 20 catégories, 142 recours, zéro artéfact", () => {
    const rawDataset = getTaxonomieDatasetForTests();
    const parsed = TaxonomieDatasetSchema.parse(rawDataset);

    expect(parsed.categories).toHaveLength(20);
    expect(parsed.categories.map((c) => c.code)).toEqual([...CATEGORY_CODES]);
    expect(parsed.recours).toHaveLength(142);
    expect(parsed.regles_transversales_instance).toHaveLength(3);
    expect(parsed.etiquettes_transversales).toHaveLength(10);

    const codes = parsed.recours.map((r) => r.code);
    expect(new Set(codes).size).toBe(142);

    const serialized = JSON.stringify(parsed);
    expect(serialized).not.toContain("*");
    expect(serialized).not.toMatch(/farbq/i);
    expect(serialized).not.toContain("Autre (préciser)");
    expect(serialized).not.toContain("Statute");

    const expectedHorsLitigeCivil = new Set([
      "FAM-01",
      "FAM-02",
      "FAM-03",
      "FAM-04",
      "FAM-05",
      "FAM-06",
      "FAM-07",
      "APP-06",
      "APP-07",
    ]);

    for (const r of parsed.recours) {
      expect(r.code.startsWith(`${r.categorie}-`), r.code).toBe(true);
      expect(r.code.endsWith("-99"), r.code).toBe(false);
      expect(r.delai_types.length, `${r.code} delai_types`).toBeGreaterThanOrEqual(1);
      expect(r.regimes_calendrier_suggere.length, `${r.code} regimes`).toBeGreaterThanOrEqual(1);
      expect(r.mots_cles.length, `${r.code} mots_cles`).toBeGreaterThanOrEqual(3);
      expect(r.arrets_cles).toEqual([]);
      expect(r.hors_perimetre_litige_civil).toBe(expectedHorsLitigeCivil.has(r.code));
      expect(
        r.pistes_lois.length + r.hors_corpus_lois.length,
        `${r.code} doit pointer vers lois ou hors_corpus_lois`,
      ).toBeGreaterThanOrEqual(1);

      for (const piste of r.pistes_lois) {
        expect(VALID_LOI_SLUGS.has(piste.law), `${r.code} slug invalide: ${piste.law}`).toBe(true);
        expect(
          piste.articles.length,
          `${r.code} ${piste.law} sans articles`,
        ).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("retourne le mode aperçu complet sur {} avec les 20 catégories, règles et étiquettes transversales", () => {
    const res = prescriptionRecours({});
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const out = PrescriptionRecoursOutputSchema.parse(res.structured);
    expect(out.mode).toBe("apercu");
    expect(out.total_matching).toBe(142);
    expect(out.returned_count).toBe(0);
    expect(out.categories_summary).toHaveLength(20);
    expect(out.regles_transversales_instance).toHaveLength(3);
    expect(out.etiquettes_transversales).toHaveLength(10);
    expect(out.gardes.map((g) => g.code)).toEqual([
      "RECOURS_INDICATIF_VERIFIER_LOIS",
      "RECOURS_DECHEANCE_OU_AVIS_PREALABLE",
      "RECOURS_LOI_HORS_CORPUS_MCP_LOIS",
      "RECOURS_HORS_PERIMETRE_LITIGE_CIVIL",
    ]);
    expect(res.text).toContain("20 catégories");
    expect(res.text).toContain("art. 2892 C.c.Q.");
    expect(res.text).not.toContain("Arrêts clés :");
  });

  it("retourne une fiche exacte (insensible à la casse) et vérifie les citations consolidées corrigées", () => {
    const res = prescriptionRecours({ code: "cor-06" });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const out = PrescriptionRecoursOutputSchema.parse(res.structured);
    expect(out.mode).toBe("fiche");
    expect(out.results).toHaveLength(1);
    expect(out.results[0]?.code).toBe("COR-06");
    expect(out.gardes.map((g) => g.code)).toContain("RECOURS_DECHEANCE_OU_AVIS_PREALABLE");
    expect(res.text).toContain("154 LSAQ");
    expect(res.text).toContain("119(2)-(3) LCSA");

    for (const [code, fragment] of [
      ["CON-07", "1739"],
      ["COR-04", "456-457 LSAQ"],
      ["FAM-06", "521.27"],
      ["SUC-06", "791-792 C.c.Q."],
      ["APP-07", "266-271 C.p.p."],
    ] as const) {
      const check = prescriptionRecours({ code });
      expect(check.ok, code).toBe(true);
      if (check.ok) {
        expect(check.text, code).toContain(fragment);
      }
    }
  });

  it("gère les préfixes à 3 lettres, les recherches FR/EN, les filtres de déchéance et hors périmètre", () => {
    const trnRes = prescriptionRecours({ code: "TRN" });
    expect(trnRes.ok).toBe(true);
    if (trnRes.ok) {
      expect(trnRes.structured.mode).toBe("recherche");
      expect(trnRes.structured.total_matching).toBe(7);
      expect(trnRes.structured.gardes.map((g) => g.code)).toContain(
        "RECOURS_LOI_HORS_CORPUS_MCP_LOIS",
      );
      expect(trnRes.text).toContain("Hors corpus MCP-Legislation");
      expect(trnRes.text).toContain("[domaine: 'cours-federales']");
    }

    const frSearch = prescriptionRecours({ query: "vice caché" });
    expect(frSearch.ok).toBe(true);
    if (frSearch.ok) {
      expect(frSearch.structured.results[0]?.code).toBe("CON-07");
    }

    const enSearch = prescriptionRecours({ query: "latent defect" });
    expect(enSearch.ok).toBe(true);
    if (enSearch.ok) {
      expect(enSearch.structured.results[0]?.code).toBe("CON-07");
    }

    const paulienneSearch = prescriptionRecours({ query: "paulienne" });
    expect(paulienneSearch.ok).toBe(true);
    if (paulienneSearch.ok) {
      expect(paulienneSearch.structured.results[0]?.code).toBe("GAG-02");
      expect(paulienneSearch.structured.gardes.map((g) => g.code)).toContain(
        "RECOURS_DECHEANCE_OU_AVIS_PREALABLE",
      );
    }

    const trvSearch = prescriptionRecours({ query: "congédiement" });
    expect(trvSearch.ok).toBe(true);
    if (trvSearch.ok) {
      const codes = trvSearch.structured.results.map((r) => r.code);
      expect(codes).toContain("TRV-01");
      expect(trvSearch.text).toContain("[domaine: 'travail']");
    }

    const pluralSearch = prescriptionRecours({ query: "testaments" });
    expect(pluralSearch.ok).toBe(true);
    if (pluralSearch.ok) {
      const codes = pluralSearch.structured.results.map((r) => r.code);
      expect(codes).toContain("SUC-01");
      expect(codes).toContain("SUC-02");
    }

    const decheances = prescriptionRecours({ delai_type: "decheance", limit: 50 });
    expect(decheances.ok).toBe(true);
    if (decheances.ok) {
      const codes = new Set(decheances.structured.results.map((r) => r.code));
      expect(codes.has("GAG-02")).toBe(true);
      expect(codes.has("IMM-07")).toBe(true);
      expect(codes.has("CST-04")).toBe(true);
      expect(codes.has("EXE-04")).toBe(true);
      expect(codes.has("APP-01")).toBe(true);
    }

    const civilOnly = prescriptionRecours({ include_hors_litige_civil: false });
    expect(civilOnly.ok).toBe(true);
    if (civilOnly.ok) {
      expect(civilOnly.structured.mode).toBe("apercu");
      expect(civilOnly.structured.total_matching).toBe(133);
      expect(
        civilOnly.structured.gardes
          .map((g) => g.code)
          .includes("RECOURS_HORS_PERIMETRE_LITIGE_CIVIL"),
      ).toBe(false);
    }

    const fam08Only = prescriptionRecours({ category: "FAM", include_hors_litige_civil: false });
    expect(fam08Only.ok).toBe(true);
    if (fam08Only.ok) {
      expect(fam08Only.structured.results.map((r) => r.code)).toEqual(["FAM-08"]);
    }
  });

  it("rejette proprement les codes inconnus, conflits et exclusions, et supporte arrets_cles", () => {
    expect(prescriptionRecours({ code: "CON-99" }).ok).toBe(false);
    expect(prescriptionRecours({ code: "CON-07", category: "RCV" }).ok).toBe(false);
    expect(prescriptionRecours({ code: "CON", category: "RCV" }).ok).toBe(false);
    expect(prescriptionRecours({ code: "FAM-01", include_hors_litige_civil: false }).ok).toBe(
      false,
    );
    expect(PrescriptionRecoursInputSchema.safeParse({ unknown_key: 1 }).success).toBe(false);

    const base = prescriptionRecours({ code: "CON-07" });
    expect(base.ok).toBe(true);
    if (!base.ok) return;

    const withCaselaw = {
      ...base.structured,
      results: [
        {
          ...base.structured.results[0]!,
          arrets_cles: [
            {
              citation: "2010 CSC 12",
              intitule: "ABB Inc. c. Domtar Inc.",
              sujet_fr: "Garantie de qualité et vendeur spécialisé",
              note_fr: "Présomption de connaissance du vendeur fabricant",
            },
          ],
        },
      ],
    };
    const validated = PrescriptionRecoursOutputSchema.parse(withCaselaw);
    const rendered = formatRecoursText(validated);
    expect(rendered).toContain("Arrêts clés : ABB Inc. c. Domtar Inc., 2010 CSC 12");
  });

  it("valide les corrections de taxonomie et le filtrage query combiné au code exact", () => {
    const dataset = getTaxonomieDatasetForTests();

    const punitifs = dataset.etiquettes_transversales.find(
      (t) => t.code === "TAG_DOMMAGES_PUNITIFS",
    );
    expect(punitifs?.note_fr).not.toContain("976");

    const suc07 = prescriptionRecours({ code: "SUC-07" });
    expect(suc07.ok).toBe(true);
    if (suc07.ok) {
      const entry = suc07.structured.results[0]!;
      expect(entry.delai_resume_fr).toContain("décès du débiteur");
      expect(entry.delai_resume_fr).toContain("684 C.c.Q.");
      expect(entry.point_depart_et_pieges_fr).toContain("débiteur alimentaire");
      expect(entry.point_depart_et_pieges_fr).not.toContain("décès du créancier");
    }

    const cjp06 = prescriptionRecours({ code: "CJP-06" });
    expect(cjp06.ok).toBe(true);
    if (cjp06.ok) {
      expect(cjp06.structured.results[0]?.delai_resume_fr).toContain("au moins 30 jours avant");
      expect(cjp06.structured.results[0]?.delai_resume_fr).not.toContain("<= 30");
    }

    const trnAvis = prescriptionRecours({ category: "TRN", delai_type: "avis_prealable" });
    expect(trnAvis.ok).toBe(true);
    if (trnAvis.ok) {
      expect(trnAvis.structured.results.map((r) => r.code)).toContain("TRN-05");
    }
    expect(prescriptionRecours({ code: "TRN-05", delai_type: "avis_prealable" }).ok).toBe(true);

    expect(prescriptionRecours({ code: "CON-07", query: "congédiement" }).ok).toBe(false);
    expect(prescriptionRecours({ code: "CON-07", query: "!!!" }).ok).toBe(false);
    const con07Match = prescriptionRecours({ code: "CON-07", query: "vice caché" });
    expect(con07Match.ok).toBe(true);
    if (con07Match.ok) {
      expect(con07Match.structured.mode).toBe("fiche");
      expect(con07Match.structured.results[0]?.code).toBe("CON-07");
    }
  });
});
