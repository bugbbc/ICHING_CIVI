(function () {
  const body = document.body;
  const html = document.documentElement;
  const langSwitch = document.getElementById("lang-switch");
  const titleText = {
    zh: body.dataset.titleZh || document.title,
    en: body.dataset.titleEn || document.title,
  };
  const articleGrid = document.querySelector(".js-article-grid");
  const articleStatus = document.querySelector("[data-article-status]");
  const articleMessages = {
    error: {
      zh: "最新文章暂时无法显示，请稍后再试。",
      en: "Latest articles are temporarily unavailable. Please try again later.",
    },
  };
  function appendLangSpans(parent, zh, en) {
    const zhSpan = document.createElement("span");
    zhSpan.className = "lang-zh";
    zhSpan.textContent = zh;

    const enSpan = document.createElement("span");
    enSpan.className = "lang-en";
    enSpan.textContent = en;

    parent.append(zhSpan, enSpan);
  }

  function setStatusMessage(node, message, isError) {
    if (!node) {
      return;
    }

    node.classList.toggle("is-error", Boolean(isError));
    node.replaceChildren();
    appendLangSpans(node, message.zh, message.en);
  }

  function setArticleStatusMessage(message, isError) {
    setStatusMessage(articleStatus, message, isError);
  }

  function normalizeLang(value) {
    return value === "zh" ? "zh" : "en";
  }

  function getInitialLanguage() {
    const params = new URLSearchParams(window.location.search);
    return normalizeLang(params.get("lang"));
  }

  function isJournalPageLink(link) {
    const href = link.getAttribute("href");

    if (!href || href.startsWith("#") || href.startsWith("mailto:")) {
      return false;
    }

    const url = new URL(href, window.location.href);
    const isSameOrigin = url.origin === window.location.origin;
    const isHtmlPage =
      url.pathname.endsWith(".html") ||
      url.pathname === "/" ||
      url.pathname === "";

    return isSameOrigin && isHtmlPage;
  }

  function updateInternalLinks(lang) {
    document.querySelectorAll("a[href]").forEach((link) => {
      if (!isJournalPageLink(link)) {
        return;
      }

      const url = new URL(link.getAttribute("href"), window.location.href);

      if (lang === "zh") {
        url.searchParams.set("lang", "zh");
      } else {
        url.searchParams.delete("lang");
      }

      link.setAttribute("href", `${url.pathname}${url.search}${url.hash}`);
    });
  }

  function updateCurrentUrl(lang) {
    const url = new URL(window.location.href);

    if (lang === "zh") {
      url.searchParams.set("lang", "zh");
    } else {
      url.searchParams.delete("lang");
    }

    window.history.replaceState(
      {},
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }

  function createPillLink(labelZh, labelEn, href) {
    const element = href
      ? document.createElement("a")
      : document.createElement("span");
    element.className = "pill-link";

    if (href) {
      const parsed = new URL(href, location.origin);
      if (
        parsed.username ||
        parsed.password ||
        !["https:", location.protocol].includes(parsed.protocol) ||
        (parsed.protocol !== "https:" && parsed.origin !== location.origin)
      )
        throw new Error("Invalid published link");
      element.href = href.startsWith("/papers/")
        ? new URL("." + href, import.meta.url).href
        : href;
      element.target = "_blank";
      element.rel = "noreferrer";
    } else {
      element.classList.add("is-disabled");
    }

    appendLangSpans(element, labelZh, labelEn);
    return element;
  }

  function renderContents(issueId, articles) {
    const contents = node("div", "issue-contents");
    let group, section;
    for (const item of articles) {
      const entry = item.print;
      if (item.issueId !== issueId || !entry?.firstPage) continue;
      // Use the printed index's own headings, titles and credits.
      if (!section || section.zh !== entry.section.zh || section.en !== entry.section.en) {
        section = entry.section;
        group = node("section", "contents-group");
        group.append(localized("h4", section));
        contents.append(group);
      }
      const row = node("a", "contents-row");
      row.href = "#article-" + item.slug;
      const label = localized("span", entry.tocTitle, "contents-title");
      if (entry.tocAuthor.zh || entry.tocAuthor.en)
        label.append(localized("small", entry.tocAuthor));
      const page = node("span", "contents-page");
      page.textContent = entry.firstPage;
      row.append(label, page);
      group.append(row);
    }
    return contents;
  }

  function renderFrontMatter(card, article, articles) {
    const { print, issueId, titleZh, titleEn } = article;
    card.classList.add("front-matter", print.kind);
    if (print.kind === "contents") {
      card.append(localized("h3", { zh: titleZh, en: titleEn }), renderContents(issueId, articles));
      return;
    }

    // The supplied English edition belongs only to its matching published foreword.
    const english = document.getElementById("foreword-" + article.slug + "-en");
    const title = node("h3");
    if (english) appendLangSpans(title, titleZh, english.dataset.title);
    else title.textContent = titleZh;
    const text = node("div", "foreword-text");
    text.lang = "zh-Hant";
    for (const part of print.text.split(/\n\n+/)) {
      const paragraph = node("p");
      paragraph.textContent = part;
      text.append(paragraph);
    }
    card.append(title, text);
    if (english) {
      text.classList.add("lang-zh");
      const translation = node("div", "foreword-text lang-en");
      translation.lang = "en";
      translation.append(english.content.cloneNode(true));
      card.append(translation);
    }
  }

  // Editorial notes are separate from the authors' abstracts. Only a published
  // card with the matching slug and no abstract can display a note.
  const readingNotes = new Map([
    ["leibniz-bouvet-introduction", {
      zh: "萊布尼茨追求一套通用的符號，白晉則從《易經》卦象探究數的規律。這篇導讀串起兩人往來的三封信，並交代本刊沿用 H、I、J 編號的緣由和校訂所據的英、法文本。",
      en: "Leibniz sought a universal system of symbols. Bouvet looked for patterns in the hexagrams of the Yijing. This introduction connects the three letters, explains their labels H, I and J, and identifies the English and French texts used to prepare this edition.",
    }],
    ["leibniz-to-bouvet-1701", {
      zh: "只用 0 和 1，如何寫出所有的自然數？萊布尼茨以「1 加 1 寫作 10」為例，向白晉演示二進制的進位規則。他還談到微積分的新進展，並請白晉代尋漢字字典和中文讀本的語法分析。",
      en: "How can two digits, 0 and 1, express every natural number? Leibniz shows Bouvet how carrying works in binary addition by writing 1 + 1 as 10. He also reports advances in calculus and asks for a Chinese dictionary and a grammatical analysis of a short Chinese text.",
    }],
    ["bouvet-to-leibniz-1701", {
      zh: "白晉在北京收到萊布尼茨的數表，提議把它延伸至 63，連同 0 恰好有六十四個數。他以陰爻、陽爻的逐層組合，說明從八卦到六十四卦的排列如何與數表相應。",
      en: "Writing from Beijing, Bouvet proposes extending Leibniz’s table to 63. Counting zero gives exactly sixty-four numbers. He shows how successive combinations of broken and unbroken lines lead from the eight trigrams to the sixty-four hexagrams and compares their order with the table.",
    }],
    ["leibniz-to-bouvet-1703", {
      zh: "面對白晉寄來的伏羲卦圖，萊布尼茨逐一辨認圓圖與方圖中的卦序，解釋從哪一爻讀起，才能看出二進制數的排列。他也建議分門別類地記錄中國工匠的技藝與各行業的專門用語。",
      en: "Reading the diagram of Fuxi that Bouvet sent him, Leibniz compares the circular and square arrangements of the hexagrams. He explains which line to read first to see the binary sequence. He also urges his correspondents to record the techniques and vocabulary of Chinese trades.",
    }],
    ["higher-law-introduction", {
      zh: "法律可以約束人民，誰來約束立法者？導讀從安提戈涅違抗王命的故事談起，循著《大憲章》、科克的普通法論述與洛克的自然權利學說，梳理科溫筆下「高級法」觀念的演變。",
      en: "If laws bind citizens, what binds lawmakers? Beginning with Antigone’s defiance of a royal decree, this guide follows Corwin’s account of higher law through Magna Carta, Edward Coke’s writings on the common law and John Locke’s theory of natural rights.",
    }],
    ["higher-law-background", {
      zh: "美國革命之後，一部成文憲法何以取代國王，成為最高權威？科溫追溯自然法與普通法的歷史，分析人民制定的憲法如何限制日常立法，以及個人如何藉由司法審查援引「高級法」來維護權利。",
      en: "How did a written constitution take the place of a king after the American Revolution? Corwin traces the history of natural law and common law to explain how a constitution enacted by the people limits legislatures and how judicial review lets individuals invoke higher law to defend their rights.",
    }],
  ]);

  function renderArticleCard(article, articles) {
    const card = document.createElement("article");
    card.className = "article-card";
    card.id = "article-" + article.slug;
    card.tabIndex = -1;

    const print = article.print;
    if (print?.kind === "foreword" || print?.kind === "contents") {
      renderFrontMatter(card, article, articles);
      return card;
    }

    const categoryZh = article.categoryZh || article.categoryEn || "研究论文";
    const categoryEn = article.categoryEn || article.categoryZh || "Article";
    const titleZh = article.titleZh || article.titleEn || "未命名文章";
    const titleEn = article.titleEn || article.titleZh || "Untitled Article";
    const abstractZh = article.abstractZh || article.abstractEn || "";
    const abstractEn = article.abstractEn || article.abstractZh || "";
    const authorZh = article.authorZh || article.authorEn || "";
    const authorEn = article.authorEn || article.authorZh || "";

    const meta = localized("div", { zh: categoryZh, en: categoryEn }, "article-meta");

    const title = document.createElement("h3");
    appendLangSpans(title, titleZh, titleEn);

    const actions = document.createElement("div");
    actions.className = "article-actions";
    actions.append(
      createPillLink(
        article.pdfUrl ? "查看 PDF" : "PDF 未提供",
        article.pdfUrl ? "View PDF" : "PDF Unavailable",
        article.pdfUrl || "",
      ),
    );

    if (article.doiUrl) {
      actions.append(createPillLink("DOI 链接", "DOI Link", article.doiUrl));
    }

    card.append(meta, title);
    if (authorZh || authorEn) {
      card.append(localized("p", { zh: authorZh, en: authorEn }, "article-byline"));
    }
    if (abstractZh || abstractEn) {
      const abstract = localized("p", { zh: abstractZh, en: abstractEn }, "article-abstract");
      abstract.id = card.id + "-abstract";
      const toggle = node("button", "abstract-toggle");
      toggle.type = "button";
      toggle.setAttribute("aria-controls", abstract.id);
      function setExpanded(expanded) {
        toggle.setAttribute("aria-expanded", String(expanded));
        abstract.classList.toggle("is-collapsed", !expanded);
        toggle.replaceChildren();
        appendLangSpans(toggle, expanded ? "收起摘要" : "展开摘要",
          expanded ? "Hide abstract" : "Show abstract");
      }
      setExpanded(false);
      toggle.addEventListener("click", () => {
        const expand = toggle.getAttribute("aria-expanded") === "false";
        setExpanded(expand);
        if (!expand && card.getBoundingClientRect().top < 0)
          card.scrollIntoView({ block: "start" });
      });
      actions.append(toggle);
      card.append(abstract);
    } else if (readingNotes.has(article.slug)) {
      const note = node("p", "article-note");
      note.append(
        localized("strong", { zh: "内容简介", en: "Overview" }),
        " ",
        localized("span", readingNotes.get(article.slug)),
      );
      card.append(note);
    }
    card.append(actions);
    return card;
  }

  function node(tag, className) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    return element;
  }
  function localized(tag, value, className) {
    const element = node(tag, className);
    appendLangSpans(element, value?.zh || "", value?.en || "");
    return element;
  }

  // Older Workers and static hosts may not have the printed issue yet.
  async function readIssue(path) {
    const response = await fetch(new URL(path, import.meta.url), {
      headers: { Accept: "application/json" },
      cache: "no-cache",
    });
    if (!response.ok) throw new Error("Journal issue unavailable");
    const { articles } = await response.json();
    if (!Array.isArray(articles) || !articles[0]?.issueId ||
        articles[0]?.print?.kind !== "foreword" ||
        articles[1]?.print?.kind !== "contents" ||
        articles[1].issueId !== articles[0].issueId) {
      throw new Error("Missing issue front matter");
    }
    // The general API can also include KV records outside this volume.
    return articles.filter((entry) => entry.issueId === articles[0].issueId);
  }

  async function loadLatestArticles() {
    try {
      const articles = await readIssue("./api/articles?edition=print").catch(() =>
        readIssue("./articles.json"),
      );
      const cards = articles.map((article) => renderArticleCard(article, articles));
      const opening = node("div", "issue-opening");
      opening.append(...cards.splice(0, 2));
      articleGrid.replaceChildren(opening, ...cards);
      articleStatus?.remove();
      if (location.hash.startsWith("#article-")) {
        document.getElementById(location.hash.slice(1))?.scrollIntoView();
      }
    } catch {
      setArticleStatusMessage(articleMessages.error, true);
    }
  }

  function setLanguage(lang) {
    const nextLang = normalizeLang(lang);

    body.dataset.lang = nextLang;
    html.dataset.preferredLang = nextLang;
    html.lang = nextLang === "zh" ? "zh-CN" : "en";
    document.title = titleText[nextLang];
    updateInternalLinks(nextLang);
    updateCurrentUrl(nextLang);

    if (langSwitch) {
      langSwitch.textContent = nextLang === "zh" ? "EN" : "中文";
      langSwitch.setAttribute(
        "aria-label",
        nextLang === "zh" ? "Switch to English" : "切换到中文",
      );
    }
  }

  if (langSwitch) {
    langSwitch.addEventListener("click", () => {
      const nextLang = body.dataset.lang === "zh" ? "en" : "zh";
      setLanguage(nextLang);
    });
  }

  setLanguage(getInitialLanguage());
  if (articleGrid) loadLatestArticles();
})();
