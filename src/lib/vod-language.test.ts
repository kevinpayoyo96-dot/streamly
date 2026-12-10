import { describe, expect, it } from "vitest";
import {
  buildVodLanguageFeaturedOptions,
  collectVodLanguages,
  extractVodLanguageCode,
  normalizeVodLanguageCode,
  vodItemMatchesLanguage,
  vodLanguageLabel,
} from "@/lib/vod-language";
import { parseSlimCatalogResponse } from "@/lib/slim-vod-catalog";
import type { Category } from "@/lib/xtream-types";

describe("extractVodLanguageCode", () => {
  it("reads dash-separated title prefixes", () => {
    expect(extractVodLanguageCode("EN - Rick and Morty")).toBe("EN");
    expect(extractVodLanguageCode("FR - One Piece")).toBe("FR");
    expect(extractVodLanguageCode("NL - The Boys")).toBe("NL");
  });

  it("reads bracket prefixes", () => {
    expect(extractVodLanguageCode("[EN] Cobra Kai")).toBe("EN");
    expect(extractVodLanguageCode("[FR] Viral Hit")).toBe("FR");
  });

  it("reads language words in category names", () => {
    expect(extractVodLanguageCode("ENGLISH MOVIES 4K")).toBe("EN");
    expect(extractVodLanguageCode("French Series")).toBe("FR");
  });

  it("reads a language tag that is not the first token", () => {
    expect(extractVodLanguageCode("VOD - ACTION [EN]")).toBe("EN");
    expect(extractVodLanguageCode("VOD - NEW ADDED [EN]")).toBe("EN");
    expect(extractVodLanguageCode("SRS - HULU [EN]")).toBe("EN");
    expect(extractVodLanguageCode("Movie Name (2024) [EN]")).toBe("EN");
    expect(extractVodLanguageCode("VOD | EN | Action")).toBe("EN");
    expect(extractVodLanguageCode("Dune (2021) | EN")).toBe("EN");
  });

  it("treats English-speaking country tags as English", () => {
    expect(extractVodLanguageCode("US | Top Gun")).toBe("EN");
    expect(extractVodLanguageCode("[UK] Movies")).toBe("EN");
    expect(extractVodLanguageCode("USA MOVIES")).toBe("EN");
    expect(extractVodLanguageCode("VOD - UK MOVIES")).toBe("EN");
    expect(extractVodLanguageCode("🇬🇧 Sherlock")).toBe("EN");
    expect(extractVodLanguageCode("🇺🇸 The Matrix")).toBe("EN");
  });

  it("does not treat ordinary titles as a language tag", () => {
    expect(extractVodLanguageCode("Spider-Man - No Way Home")).toBeNull();
    expect(extractVodLanguageCode("IT (2017)")).toBeNull();
    expect(extractVodLanguageCode("Au-delà (2004)")).toBeNull();
    expect(extractVodLanguageCode("NF - TRON: Ares (Multi-Audio) (2025)")).toBeNull();
    expect(extractVodLanguageCode("L'homme en noir")).toBeNull();
    expect(extractVodLanguageCode("Amélie (2001) 4GB")).toBeNull();
    expect(extractVodLanguageCode("Dune (2021) 2.5GB")).toBeNull();
  });

  it("keeps the spoken language when [EN] only marks subtitles", () => {
    expect(extractVodLanguageCode("SRS - TURKISH SERIES SUB [EN]")).toBe("TR");
    expect(extractVodLanguageCode("VOD - FRENCH 4K")).toBe("FR");
  });

  it("reads Brazilian / Portuguese category wording", () => {
    expect(extractVodLanguageCode("BR | Filmes")).toBe("PT");
    expect(extractVodLanguageCode("Filmes em Português")).toBe("PT");
    expect(extractVodLanguageCode("Séries Brasileiras")).toBe("PT");
  });
});

describe("vodItemMatchesLanguage", () => {
  it("matches title prefix against selected language", () => {
    expect(vodItemMatchesLanguage("EN - Alpha", "EN")).toBe(true);
    expect(vodItemMatchesLanguage("FR - Alpha", "EN")).toBe(false);
  });

  it("falls back to category name when title has no prefix", () => {
    expect(
      vodItemMatchesLanguage("One Piece", "FR", "[FR] Anime")
    ).toBe(true);
  });

  it("uses a trailing [EN] on the category when the title is plain", () => {
    expect(
      vodItemMatchesLanguage("Inception (2010)", "EN", "VOD - ACTION [EN]")
    ).toBe(true);
    expect(
      vodItemMatchesLanguage("Amélie (2001)", "EN", "VOD - FRENCH 4K")
    ).toBe(false);
    expect(
      vodItemMatchesLanguage("FR - Amélie", "EN", "VOD - ACTION [EN]")
    ).toBe(false);
  });
});

describe("collectVodLanguages", () => {
  it("returns sorted unique language codes", () => {
    const categories: Category[] = [
      { category_id: "1", category_name: "Action", parent_id: 0 },
    ];
    const langs = collectVodLanguages(
      [
        { name: "EN - Alpha", category_id: "1" },
        { name: "FR - Beta", category_id: "1" },
        { name: "EN - Gamma", category_id: "1" },
      ],
      categories
    );
    expect(langs).toEqual(["EN", "FR"]);
  });
});

describe("normalizeVodLanguageCode", () => {
  it("maps ENG to EN", () => {
    expect(normalizeVodLanguageCode("ENG")).toBe("EN");
  });

  it("maps Brazilian country tags to Portuguese", () => {
    expect(normalizeVodLanguageCode("BR")).toBe("PT");
    expect(normalizeVodLanguageCode("BRA")).toBe("PT");
    expect(normalizeVodLanguageCode("BRASIL")).toBe("PT");
    expect(normalizeVodLanguageCode("PORTUGUES")).toBe("PT");
  });
});

describe("vodLanguageLabel", () => {
  it("returns friendly labels", () => {
    expect(vodLanguageLabel("EN")).toBe("English");
    expect(vodLanguageLabel("FR")).toBe("French");
    expect(vodLanguageLabel("PT")).toBe("Português");
  });
});

describe("buildVodLanguageFeaturedOptions", () => {
  it("puts detected languages first then popular shortcuts", () => {
    const featured = buildVodLanguageFeaturedOptions(["TR", "PL"]);
    expect(featured[0]).toBe("TR");
    expect(featured[1]).toBe("PL");
    expect(featured).toContain("EN");
    expect(featured).toContain("FR");
  });
});

describe("parseSlimCatalogResponse", () => {
  it("keeps server-computed languages when streams are omitted", () => {
    const slim = parseSlimCatalogResponse({
      categories: [{ category_id: "1", category_name: "Action", parent_id: 0 }],
      countByCategoryId: { "1": 10 },
      languages: ["EN", "FR", "NL"],
    });
    expect(slim.languages).toEqual(["EN", "FR", "NL"]);
  });
});
