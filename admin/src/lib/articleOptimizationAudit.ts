import {
  buildPublicContentJsonb,
  normalizeArticleRecord,
  type NormalizedAdminArticle,
} from "@/schemas/articleOptimization";
import type {
  AdminArticle,
  AdminAuthor,
  ArticleAuditReport,
  AuditCheckItem,
  CheckStatus,
  DisciplineScorecard,
  EditorStageKey,
  OptimizationDiscipline,
  StageStatusSummary,
} from "@/types/admin";

const DISCIPLINE_NAMES: Record<OptimizationDiscipline, string> = {
  SEO: "Search Engine Optimization",
  AEO: "Answer Engine Optimization",
  GEO: "Generative Engine Optimization",
  AIO: "AI Optimization",
  LLMO: "Large Language Model Optimization",
  SXO: "Search Experience Optimization",
  CRO: "Conversion Rate Optimization",
  SEM: "Search Engine Marketing",
};

function isValidUrlOrPath(val: string): boolean {
  const s = val.trim();
  if (!s) return false;
  return s.startsWith("/") || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(s);
}

function isValidExternalHttpUrl(val: string): boolean {
  const s = val.trim();
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(s);
}

function computeContentMetrics(article: NormalizedAdminArticle) {
  const paragraphs: string[] = [];
  let h2Count = 0;
  let h3Count = 0;
  let questionHeadingCount = 0;
  let hasLists = false;
  let hasOrderedSteps = false;
  let hasTable = false;
  let inlineImages = 0;
  let inlineImagesWithAlt = 0;
  const wordChunks: string[] = [
    article.title,
    article.subtitle,
    article.excerpt,
    article.directAnswerSummary,
    ...article.keyTakeaways,
  ];

  for (const blk of article.blocks) {
    if (blk.type === "paragraph") {
      if (blk.text.trim()) paragraphs.push(blk.text.trim());
      wordChunks.push(blk.text);
    } else if (blk.type === "h2") {
      h2Count++;
      if (blk.text.trim().endsWith("?")) questionHeadingCount++;
      wordChunks.push(blk.text);
    } else if (blk.type === "h3") {
      h3Count++;
      if (blk.text.trim().endsWith("?")) questionHeadingCount++;
      wordChunks.push(blk.text);
    } else if (blk.type === "blockquote") {
      wordChunks.push(blk.quote, blk.attribution ?? "");
    } else if (blk.type === "unorderedList") {
      hasLists = true;
      wordChunks.push(...blk.items);
    } else if (blk.type === "orderedList") {
      hasLists = true;
      hasOrderedSteps = blk.items.some((x) => x.trim().length > 0);
      wordChunks.push(...blk.items);
    } else if (blk.type === "image") {
      inlineImages++;
      if (blk.alt.trim()) inlineImagesWithAlt++;
      wordChunks.push(blk.alt, blk.caption ?? "");
    } else if (blk.type === "table") {
      hasTable = true;
      wordChunks.push(...blk.headers, ...blk.rows.flat());
    } else if (blk.type === "callout") {
      wordChunks.push(blk.title, blk.body);
    } else if (blk.type === "expertCommentary") {
      wordChunks.push(blk.quote, blk.expertName, blk.affiliation);
    } else if (blk.type === "caseStudy") {
      wordChunks.push(blk.title, blk.context, blk.outcome, blk.metrics ?? "");
    } else if (blk.type === "alsoRead") {
      // Cross-link divider bar is navigation metadata rather than body word count
    }
  }

  for (const f of article.faqs) {
    wordChunks.push(f.question, f.answer);
  }

  const wordCount = wordChunks.join(" ").trim().split(/\s+/).filter(Boolean).length;
  const readingMinutes = Math.max(1, Math.round(wordCount / 215));
  const totalParagraphWords = paragraphs.reduce(
    (sum, p) => sum + p.split(/\s+/).filter(Boolean).length,
    0
  );
  const avgParagraphWords =
    paragraphs.length > 0 ? Math.round(totalParagraphWords / paragraphs.length) : 0;

  const hasFeaturedImg = Boolean(article.featuredImage.trim());
  const imageCount = inlineImages + (hasFeaturedImg ? 1 : 0);
  const imagesWithAltCount =
    inlineImagesWithAlt + (hasFeaturedImg && article.featuredImageAlt.trim() ? 1 : 0);

  const filledTakeaways = article.keyTakeaways.filter((k) => k.trim()).length;
  const filledSources = article.sources.filter((s) => s.title.trim() && s.url.trim()).length;
  const verifiedClaims = article.optimization.geo.verifiableClaims.filter(
    (c) => c.verificationStatus === "verified"
  ).length;

  const structuralParts = [
    Boolean(article.title.trim()),
    Boolean(article.subtitle.trim()),
    paragraphs.length >= 2,
    h2Count >= 1,
    Boolean(article.directAnswerSummary.trim()),
    filledTakeaways >= 2,
    hasFeaturedImg,
  ];
  const contentCompletenessPct = Math.round(
    (structuralParts.filter(Boolean).length / structuralParts.length) * 100
  );

  return {
    wordCount,
    readingMinutes,
    paragraphCount: paragraphs.length,
    avgParagraphWords,
    h2Count,
    h3Count,
    questionHeadingCount,
    hasLists,
    hasOrderedSteps,
    hasTable,
    imageCount,
    imagesWithAltCount,
    internalLinkCount: article.seo.internalLinks.filter((l) => l.targetSlug.trim()).length,
    externalLinkCount:
      article.seo.externalLinks.filter((l) => l.url.trim()).length + filledSources,
    faqCount: article.faqs.filter((f) => f.question.trim() && f.answer.trim()).length,
    sourceCount: filledSources,
    verifiedClaimCount: verifiedClaims,
    totalClaimCount: article.optimization.geo.verifiableClaims.length,
    contentCompletenessPct,
  };
}

/**
 * Evaluates an article strictly from observable fields and structural content checks.
 * Separates technical validation, editorial review, and optional recommendations,
 * and never treats field presence as a ranking or AI-citation guarantee.
 */
export function evaluateArticleOptimization(
  rawArticle: AdminArticle,
  author: AdminAuthor | undefined,
  allArticles: AdminArticle[]
): ArticleAuditReport {
  const article = normalizeArticleRecord(rawArticle);
  const m = computeContentMetrics(article);
  const { editorialBrief: brief, optimization: opt, seo } = article;
  const items: AuditCheckItem[] = [];

  const titleLen = seo.seoTitle.trim().length;
  const descLen = seo.metaDescription.trim().length;
  const slugValid = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug.trim());
  const canonicalValid = isValidUrlOrPath(seo.canonicalUrl);
  const duplicateSlug = allArticles.some(
    (other) => other.id !== article.id && other.slug === article.slug.trim()
  );
  const publicJson = buildPublicContentJsonb(article);
  const publicJsonValid =
    publicJson.schemaVersion === 1 &&
    Array.isArray(publicJson.sections) &&
    publicJson.sources.every((s) => isValidExternalHttpUrl(s.url));

  const isGuideOrHowTo =
    brief.articleType === "tutorial" ||
    brief.articleType === "how_to" ||
    brief.articleType === "comparison";

  // ------------------------------------------------------------------
  // 1. SEO CHECKS
  // ------------------------------------------------------------------
  items.push({
    id: "seo-slug",
    discipline: "SEO",
    category: "technical",
    status: slugValid && !duplicateSlug ? "complete" : "needs_attention",
    label: "Valid unique URL slug",
    whyItMatters: "Prevents duplicate URL collisions and broken route resolution.",
    evidence: !article.slug.trim()
      ? "Slug is empty"
      : duplicateSlug
        ? `Duplicate slug detected (${article.slug})`
        : `/articles/${article.slug}`,
    actionLabel: "Fix slug",
    targetStage: "search_ai",
    targetSubTab: "seo",
    requiredForPublish: true,
  });

  items.push({
    id: "seo-title",
    discipline: "SEO",
    category: "technical",
    status: titleLen >= 25 && titleLen <= 68 ? "complete" : "needs_attention",
    label: "SEO title configured (25–68 char guidance)",
    whyItMatters: "Helps search snippets stay concise without truncation (guidance only, not a ranking factor).",
    evidence: `${titleLen} characters`,
    actionLabel: "Edit SEO title",
    targetStage: "search_ai",
    targetSubTab: "seo",
    requiredForPublish: true,
  });

  items.push({
    id: "seo-meta-desc",
    discipline: "SEO",
    category: "technical",
    status: descLen >= 70 && descLen <= 165 ? "complete" : "needs_attention",
    label: "Meta description configured (70–165 char guidance)",
    whyItMatters: "Summarizes the reader benefit in search snippets cleanly.",
    evidence: `${descLen} characters`,
    actionLabel: "Edit description",
    targetStage: "search_ai",
    targetSubTab: "seo",
    requiredForPublish: true,
  });

  items.push({
    id: "seo-canonical",
    discipline: "SEO",
    category: "technical",
    status: canonicalValid ? "complete" : "needs_attention",
    label: "Canonical URL syntax valid",
    whyItMatters: "Consolidates syndication and parameter signals to one preferred URL.",
    evidence: seo.canonicalUrl.trim() || "Missing canonical URL",
    actionLabel: "Set canonical URL",
    targetStage: "search_ai",
    targetSubTab: "seo",
    requiredForPublish: true,
  });

  items.push({
    id: "seo-og-image",
    discipline: "SEO",
    category: "technical",
    status:
      isValidUrlOrPath(article.featuredImage) &&
      article.featuredImageAlt.trim().length >= 8 &&
      isValidUrlOrPath(seo.ogImage)
        ? "complete"
        : "needs_attention",
    label: "Featured image, alt text & Open Graph image",
    whyItMatters: "Ensures accessible media rendering and rich social card previews.",
    evidence: !article.featuredImage.trim()
      ? "Missing featured image"
      : !article.featuredImageAlt.trim()
        ? "Missing featured alt text"
        : "Image, alt & OG ready",
    actionLabel: "Inspect media & OG",
    targetStage: "search_ai",
    targetSubTab: "seo",
    requiredForPublish: true,
  });

  items.push({
    id: "seo-links-internal",
    discipline: "SEO",
    category: "optional",
    status: m.internalLinkCount >= 1 ? "complete" : "recommended",
    label: "Contextual internal links to Klientyora coverage",
    whyItMatters: "Connects related reporting for readers and clarifies site topology.",
    evidence: `${m.internalLinkCount} internal link${m.internalLinkCount === 1 ? "" : "s"} linked`,
    actionLabel: "Add internal links",
    targetStage: "search_ai",
    targetSubTab: "seo",
    requiredForPublish: false,
  });

  // ------------------------------------------------------------------
  // 2. AEO CHECKS
  // ------------------------------------------------------------------
  items.push({
    id: "aeo-direct-answer",
    discipline: "AEO",
    category: "editorial",
    status:
      opt.aeo.primaryQuestion.trim().length >= 10 &&
      article.directAnswerSummary.trim().length >= 40
        ? "complete"
        : "needs_attention",
    label: "Primary target question & direct standalone answer",
    whyItMatters: "Gives readers and answer engines a clear, self-contained synthesis upfront.",
    evidence:
      article.directAnswerSummary.trim().length > 0
        ? `Answer: ${article.directAnswerSummary.trim().length} chars`
        : "Direct answer missing",
    actionLabel: "Write direct answer",
    targetStage: "content",
    requiredForPublish: true,
  });

  items.push({
    id: "aeo-question-headings-faqs",
    discipline: "AEO",
    category: "optional",
    status:
      m.questionHeadingCount >= 1 || m.faqCount >= 1 ? "complete" : "recommended",
    label: "Question-based headings or concise FAQs",
    whyItMatters: "Directly addresses follow-up reader questions without keyword-stuffed boilerplate.",
    evidence: `${m.questionHeadingCount} question headings · ${m.faqCount} FAQs`,
    actionLabel: "Configure AEO / FAQs",
    targetStage: "search_ai",
    targetSubTab: "aeo",
    requiredForPublish: false,
  });

  items.push({
    id: "aeo-steps-table",
    discipline: "AEO",
    category: isGuideOrHowTo ? "editorial" : "optional",
    status: isGuideOrHowTo
      ? m.hasOrderedSteps || m.hasTable || m.hasLists
        ? "complete"
        : "needs_attention"
      : m.hasTable || m.hasOrderedSteps || opt.aeo.featuredSnippetFormat === "none"
        ? "complete"
        : "recommended",
    label: isGuideOrHowTo
      ? "Ordered steps or comparison table included for guide"
      : "Structured lists or comparison table when helpful",
    whyItMatters: "Structured formats match procedural or comparative reader expectations.",
    evidence: m.hasTable
      ? "Table present"
      : m.hasOrderedSteps
        ? "Ordered steps present"
        : m.hasLists
          ? "Bullet list present"
          : "Prose only",
    actionLabel: "Add structured block",
    targetStage: "content",
    requiredForPublish: isGuideOrHowTo,
  });

  // ------------------------------------------------------------------
  // 3. GEO CHECKS
  // ------------------------------------------------------------------
  items.push({
    id: "geo-uvp-insight",
    discipline: "GEO",
    category: "editorial",
    status:
      brief.uniqueValueProposition.trim().length >= 25 &&
      opt.geo.originalInsight.trim().length >= 20
        ? "complete"
        : "needs_attention",
    label: "Original editorial angle & verifiable insight",
    whyItMatters: "Clarifies what new synthesis or primary evidence this story adds beyond generic summaries.",
    evidence: brief.uniqueValueProposition.trim()
      ? "Unique value proposition documented"
      : "Unique value proposition missing",
    actionLabel: "Document editorial angle",
    targetStage: "strategy",
    requiredForPublish: true,
  });

  items.push({
    id: "geo-sources-claims",
    discipline: "GEO",
    category: "editorial",
    status:
      m.sourceCount >= 1 &&
      article.sources.every((s) => !s.url.trim() || isValidExternalHttpUrl(s.url)) &&
      opt.geo.sourceReviewConfirmed
        ? "complete"
        : "needs_attention",
    label: "Cited sources & source verification checklist confirmed",
    whyItMatters: "Distinguishes primary sources and verified claims from unverified commentary (does not guarantee AI inclusion).",
    evidence: `${m.sourceCount} valid sources · ${m.verifiedClaimCount}/${m.totalClaimCount} claims verified · review ${opt.geo.sourceReviewConfirmed ? "confirmed" : "pending"}`,
    actionLabel: "Verify sources & claims",
    targetStage: "search_ai",
    targetSubTab: "geo",
    requiredForPublish: true,
  });

  items.push({
    id: "geo-author-dates",
    discipline: "GEO",
    category: "technical",
    status:
      Boolean(author?.name && author?.role) &&
      Boolean(article.publishedAt.trim()) &&
      Boolean(article.lastUpdatedAt.trim())
        ? "complete"
        : "needs_attention",
    label: "Author credentials & publish/updated dates present",
    whyItMatters: "Establishes editorial accountability and temporal freshness across pages.",
    evidence: author ? `${author.name} · Updated ${article.lastUpdatedAt}` : "No author assigned",
    actionLabel: "Review attribution",
    targetStage: "search_ai",
    targetSubTab: "geo",
    requiredForPublish: true,
  });

  // ------------------------------------------------------------------
  // 4. AIO CHECKS
  // ------------------------------------------------------------------
  items.push({
    id: "aio-json-schema",
    discipline: "AIO",
    category: "technical",
    status: publicJsonValid && m.h2Count >= 1 ? "complete" : "needs_attention",
    label: "Structured content schema & clearly labeled H2 sections",
    whyItMatters: "Verifies the JSON payload serializes cleanly for the public frontend without malformed URLs or headings.",
    evidence: `${m.h2Count} H2 sections · JSONB v1 ${publicJsonValid ? "valid" : "check source URLs"}`,
    actionLabel: "Inspect content structure",
    targetStage: "content",
    requiredForPublish: true,
  });

  items.push({
    id: "aio-entities-consistency",
    discipline: "AIO",
    category: "editorial",
    status:
      opt.aio.mainTopic.trim().length > 0 &&
      opt.aio.machineReadableValidated &&
      opt.aio.duplicateCheckReviewed
        ? "complete"
        : "needs_attention",
    label: "Topic classification & consistent terminology review",
    whyItMatters: "Prevents contradictory dates, metric labels, or duplicated entity definitions.",
    evidence:
      opt.aeo.entityDefinitions.length > 0
        ? `${opt.aeo.entityDefinitions.length} entities defined · reviewed`
        : "Main topic set; entity definitions optional",
    actionLabel: "Review AIO classification",
    targetStage: "search_ai",
    targetSubTab: "aio",
    requiredForPublish: true,
  });

  // ------------------------------------------------------------------
  // 5. LLMO CHECKS
  // ------------------------------------------------------------------
  items.push({
    id: "llmo-standalone-context",
    discipline: "LLMO",
    category: "editorial",
    status:
      opt.llmo.conciseSummary.trim().length >= 30 &&
      opt.llmo.versionContext.trim().length >= 8
        ? "complete"
        : "needs_attention",
    label: "Concise standalone summary & explicit version/date context",
    whyItMatters: "Ensures claims, versions, and summaries remain accurate even when read without surrounding pages.",
    evidence: opt.llmo.versionContext.trim() || "Version context empty",
    actionLabel: "Update LLMO context",
    targetStage: "search_ai",
    targetSubTab: "llmo",
    requiredForPublish: true,
  });

  items.push({
    id: "llmo-entity-relations",
    discipline: "LLMO",
    category: "optional",
    status:
      opt.llmo.entityRelationships.trim().length >= 15 &&
      opt.aeo.entityDefinitions.length >= 1
        ? "complete"
        : "recommended",
    label: "Named entity definitions & relationship map",
    whyItMatters: "Clarifies how protocols, benchmarks, and vendors relate accurately without repetition.",
    evidence: `${opt.aeo.entityDefinitions.length} definitions · ${opt.llmo.entityRelationships.trim() ? "relationships documented" : "relationships empty"}`,
    actionLabel: "Add entity context",
    targetStage: "search_ai",
    targetSubTab: "llmo",
    requiredForPublish: false,
  });

  // ------------------------------------------------------------------
  // 6. SXO CHECKS (Real automated content checks + editorial review)
  // ------------------------------------------------------------------
  items.push({
    id: "sxo-readability-scan",
    discipline: "SXO",
    category: "technical",
    status:
      m.paragraphCount >= 2 &&
      (m.avgParagraphWords <= 125 || m.paragraphCount === 0) &&
      m.h2Count >= 1
        ? "complete"
        : "needs_attention",
    label: "Measured paragraph readability & section scannability",
    whyItMatters: "Derived live from block content: shorter paragraphs and H2 breaks reduce mobile reading fatigue.",
    evidence: `${m.paragraphCount} paragraphs (avg ${m.avgParagraphWords} words) · ${m.h2Count} H2s`,
    actionLabel: "Refine pacing in canvas",
    targetStage: "content",
    requiredForPublish: true,
  });

  items.push({
    id: "sxo-media-a11y",
    discipline: "SXO",
    category: "technical",
    status:
      m.imageCount > 0 && m.imagesWithAltCount === m.imageCount
        ? "complete"
        : "needs_attention",
    label: "All article images have descriptive alt attributes",
    whyItMatters: "Checked directly against every image block plus featured image for screen reader accessibility.",
    evidence: `${m.imagesWithAltCount}/${m.imageCount} images have alt text`,
    actionLabel: "Fix missing alt text",
    targetStage: "content",
    requiredForPublish: true,
  });

  items.push({
    id: "sxo-ux-review",
    discipline: "SXO",
    category: "editorial",
    status:
      opt.sxo.intentAlignmentReviewed && opt.sxo.mobileChecked
        ? "complete"
        : "needs_attention",
    label: "Search intent alignment & mobile preview verified",
    whyItMatters: "Confirms lead framing, tables, and code blocks remain legible on 390px viewports.",
    evidence: `Intent ${opt.sxo.intentAlignmentReviewed ? "verified" : "pending"} · Mobile preview ${opt.sxo.mobileChecked ? "checked" : "unchecked"}`,
    actionLabel: "Review SXO experience",
    targetStage: "experience_conversion",
    requiredForPublish: true,
  });

  // ------------------------------------------------------------------
  // 7. CRO CHECKS (Respects "none" when editorial trust warrants no CTA)
  // ------------------------------------------------------------------
  if (opt.cro.mode === "none") {
    items.push({
      id: "cro-none-confirmed",
      discipline: "CRO",
      category: "optional",
      status: "not_applicable",
      label: "No commercial or promotional CTA selected",
      whyItMatters: "Editorial trust takes priority; articles without a clear conversion goal remain clean.",
      evidence: "Mode: No CTA (Pure Editorial)",
      actionLabel: "Configure CTA if needed",
      targetStage: "experience_conversion",
      requiredForPublish: false,
    });
  } else {
    const ctaComplete =
      opt.cro.primaryCtaLabel.trim().length >= 3 &&
      isValidUrlOrPath(opt.cro.primaryCtaUrl);
    items.push({
      id: "cro-cta-valid",
      discipline: "CRO",
      category: "technical",
      status: ctaComplete ? "complete" : "needs_attention",
      label: "Primary CTA label & destination URL valid",
      whyItMatters: "Broken or empty CTA links harm reader trust.",
      evidence: ctaComplete
        ? `${opt.cro.primaryCtaLabel} -> ${opt.cro.primaryCtaUrl}`
        : "Incomplete CTA label or destination URL",
      actionLabel: "Configure CTA",
      targetStage: "experience_conversion",
      requiredForPublish: false,
    });
  }

  // ------------------------------------------------------------------
  // 8. SEM CHECKS (Strictly optional; Not Applicable when unplanned)
  // ------------------------------------------------------------------
  if (!opt.sem.planned) {
    items.push({
      id: "sem-not-planned",
      discipline: "SEM",
      category: "optional",
      status: "not_applicable",
      label: "Paid search not planned for this story",
      whyItMatters: "Most organic editorial pieces require zero paid search configuration.",
      evidence: "Status: Not Applicable",
      actionLabel: "Enable if planning paid distribution",
      targetStage: "distribution_sem",
      requiredForPublish: false,
    });
  } else {
    const hasKeywords = opt.sem.targetKeywordGroups.length > 0;
    const hasAdCopy =
      opt.sem.adHeadlines.some((h) => h.trim().length >= 5) &&
      opt.sem.adDescriptions.some((d) => d.trim().length >= 15);
    const hasUtm = opt.sem.utmCampaign.trim().length > 0;
    items.push({
      id: "sem-campaign-setup",
      discipline: "SEM",
      category: "editorial",
      status: hasKeywords && hasAdCopy && hasUtm ? "complete" : "needs_attention",
      label: "Paid search keywords, ad copy & UTM tags configured",
      whyItMatters: "Paid search clicks require message-matched headlines and clean UTM attribution.",
      evidence: `${opt.sem.targetKeywordGroups.length} keyword groups · ${opt.sem.adHeadlines.filter(Boolean).length} headlines · UTM ${hasUtm ? opt.sem.utmCampaign : "missing"}`,
      actionLabel: "Complete SEM brief",
      targetStage: "distribution_sem",
      requiredForPublish: false,
    });
  }

  // ------------------------------------------------------------------
  // Aggregate Scorecards (Strictly non-arbitrary criteria)
  // ------------------------------------------------------------------
  const disciplines = {} as Record<OptimizationDiscipline, DisciplineScorecard>;
  const disciplineList: OptimizationDiscipline[] = [
    "SEO",
    "AEO",
    "GEO",
    "AIO",
    "LLMO",
    "SXO",
    "CRO",
    "SEM",
  ];

  for (const disc of disciplineList) {
    const dItems = items.filter((it) => it.discipline === disc);
    const activeItems = dItems.filter((it) => it.status !== "not_applicable");
    const requiredItems = dItems.filter((it) => it.requiredForPublish);
    const completeCount = dItems.filter((it) => it.status === "complete").length;
    const attentionCount = dItems.filter((it) => it.status === "needs_attention").length;
    const recommendedCount = dItems.filter((it) => it.status === "recommended").length;
    const notApplicableCount = dItems.filter((it) => it.status === "not_applicable").length;
    const requiredComplete = requiredItems.filter((it) => it.status === "complete").length;

    let status: CheckStatus = "complete";
    if (activeItems.length === 0 && notApplicableCount > 0) {
      status = "not_applicable";
    } else if (attentionCount > 0) {
      status = "needs_attention";
    } else if (recommendedCount > 0 && completeCount === 0) {
      status = "recommended";
    } else if (recommendedCount > 0) {
      status = "recommended";
    }

    const readinessPct =
      activeItems.length === 0
        ? null
        : requiredItems.length > 0
          ? Math.round((requiredComplete / requiredItems.length) * 100)
          : Math.round((completeCount / activeItems.length) * 100);

    disciplines[disc] = {
      discipline: disc,
      fullName: DISCIPLINE_NAMES[disc],
      applicable: activeItems.length > 0,
      completeCount,
      attentionCount,
      recommendedCount,
      notApplicableCount,
      requiredTotal: requiredItems.length,
      requiredComplete,
      readinessPct,
      status,
      items: dItems,
    };
  }

  const requiredItems = items.filter((it) => it.requiredForPublish);
  const technicalChecks = items.filter((it) => it.category === "technical");
  const editorialChecks = items.filter((it) => it.category === "editorial");
  const optionalChecks = items.filter((it) => it.category === "optional");

  const requiredReadyPct =
    requiredItems.length > 0
      ? Math.round(
          (requiredItems.filter((it) => it.status === "complete").length /
            requiredItems.length) *
            100
        )
      : 100;

  const techRequired = technicalChecks.filter((c) => c.status !== "not_applicable");
  const technicalReadyPct =
    techRequired.length > 0
      ? Math.round(
          (techRequired.filter((c) => c.status === "complete").length /
            techRequired.length) *
            100
        )
      : 100;

  const edActive = editorialChecks.filter((c) => c.status !== "not_applicable");
  const editorialReviewedPct =
    edActive.length > 0
      ? Math.round(
          (edActive.filter((c) => c.status === "complete").length / edActive.length) *
            100
        )
      : 100;

  // Stage summaries across the 6 workflow steps
  const stageCheckSets: Record<EditorStageKey, boolean[]> = {
    strategy: [
      Boolean((brief.workingHeadline || article.title).trim()),
      Boolean(brief.primaryTopic.trim()),
      Boolean(brief.primaryKeyword.trim()),
      brief.uniqueValueProposition.trim().length >= 25,
    ],
    content: [
      Boolean(article.title.trim()),
      m.paragraphCount >= 2,
      Boolean(article.directAnswerSummary.trim()),
      m.h2Count >= 1,
      article.keyTakeaways.some((k) => k.trim().length > 0),
    ],
    search_ai: [
      disciplines.SEO.status === "complete",
      disciplines.AEO.attentionCount === 0,
      disciplines.GEO.status === "complete",
      disciplines.AIO.status === "complete",
      disciplines.LLMO.attentionCount === 0,
    ],
    experience_conversion: [
      disciplines.SXO.status === "complete",
      disciplines.CRO.status !== "needs_attention",
    ],
    distribution_sem: [
      opt.sem.planned ? disciplines.SEM.status === "complete" : true,
    ],
    review_publish: [
      requiredReadyPct >= 75,
      Boolean(article.authorId),
      Boolean(article.categorySlug),
    ],
  };

  const stageSummaries = {} as Record<EditorStageKey, StageStatusSummary>;
  (Object.keys(stageCheckSets) as EditorStageKey[]).forEach((stage) => {
    const arr = stageCheckSets[stage];
    const completeCount = arr.filter(Boolean).length;
    stageSummaries[stage] = {
      stage,
      completeCount,
      totalCount: arr.length,
      hasAttention: completeCount < arr.length,
    };
  });

  const blockingErrors: string[] = [];
  if (!article.title.trim()) blockingErrors.push("Article H1 headline is required.");
  if (!slugValid) blockingErrors.push("Valid URL slug (lowercase letters, numbers, hyphens) is required.");
  if (duplicateSlug) blockingErrors.push(`Slug "${article.slug}" is already used by another article.`);

  const publishWarnings = items
    .filter((it) => it.requiredForPublish && it.status === "needs_attention")
    .map((it) => ({
      id: it.id,
      label: `${it.discipline}: ${it.label} (${it.evidence})`,
      targetStage: it.targetStage,
      targetSubTab: it.targetSubTab,
    }));

  return {
    liveMetrics: m,
    technicalChecks,
    editorialChecks,
    optionalChecks,
    allItems: items,
    disciplines,
    stageSummaries,
    requiredReadyPct,
    technicalReadyPct,
    editorialReviewedPct,
    blockingErrors,
    publishWarnings,
  };
}
