export type HelpCategorySlug = "ai-document" | "pdf-tools" | "image-processing" | "file-storage" | "other";

export type HelpCategory = {
  slug: HelpCategorySlug;
  title: string;
  description: string;
  icon: "ai" | "pdf" | "image" | "storage" | "other";
  color: "violet" | "blue" | "green";
};

export type HelpArticle = {
  slug: string;
  category: HelpCategorySlug;
  title: string;
  summary: string;
  body: string[];
  keywords: string[];
  faq?: boolean;
};

export const helpCategories: HelpCategory[] = [
  { slug: "ai-document", title: "AI 文档", description: "了解文档总结、问答、翻译等功能的使用方法", icon: "ai", color: "violet" },
  { slug: "pdf-tools", title: "PDF 工具", description: "PDF 转换、压缩、合并等功能使用说明", icon: "pdf", color: "blue" },
  { slug: "image-processing", title: "图像处理", description: "抠图、修复、快速消除等功能使用说明", icon: "image", color: "green" },
  { slug: "file-storage", title: "文件与存储", description: "文件上传、存储、下载相关问题", icon: "storage", color: "blue" },
  { slug: "other", title: "其他问题", description: "其他功能和技术问题解答", icon: "other", color: "violet" },
];

export const helpArticles: HelpArticle[] = [
  {
    slug: "ai-document-summary",
    category: "ai-document",
    title: "如何使用 AI 文档总结？",
    summary: "上传 PDF 或 DOCX 后，AI 会生成摘要、要点和风险提示。",
    body: ["进入 AI 文档总结页面，选择需要处理的 PDF 或 DOCX 文件。", "文件上传并完成文本解析后，AI 会自动生成结构化总结。您可以根据文档类型重新生成结果。", "扫描版 PDF 若无法提取文本，可先使用 OCR 文字识别功能。"],
    keywords: ["AI 总结", "摘要", "要点", "风险提示", "PDF", "DOCX"],
  },
  {
    slug: "document-qa-guide",
    category: "ai-document",
    title: "如何进行 AI 文档问答？",
    summary: "上传文档后可持续提问，并查看可核验的原文引用。",
    body: ["在 AI 文档问答页面上传支持格式的文档，等待文本解析完成。", "在输入框中输入问题，AI 会基于文档原文回答，并在可用时提供引用内容。", "问题和引用仅在当前临时处理期间保留，请及时保存需要的内容。"],
    keywords: ["文档问答", "引用", "提问", "原文"],
  },
  {
    slug: "document-translation-guide",
    category: "ai-document",
    title: "文档翻译支持哪些格式？",
    summary: "当前文档翻译支持 DOCX，并可选择源语言、目标语言和翻译风格。",
    body: ["文档翻译当前仅支持 DOCX 文件。选择源语言、目标语言、展示模式和翻译风格后即可开始。", "术语表可按“原词 = 译词”逐行填写，用于固定专业名词的翻译结果。", "PDF 翻译暂未开放，请先转换为 DOCX 后再使用翻译功能。"],
    keywords: ["文档翻译", "DOCX", "术语表", "源语言", "目标语言", "PDF 翻译"],
  },
  {
    slug: "ocr-language-support",
    category: "ai-document",
    title: "OCR 文字识别支持哪些语言？",
    summary: "OCR 可识别中文、英文、日文、韩文等多种语言的图片和扫描件文字。",
    body: ["OCR 文字识别支持常见中文、英文、日文、韩文等语言内容。", "请上传清晰的 JPG、PNG、WebP 图片或扫描版 PDF，以提升识别准确率。", "倾斜、模糊、低分辨率的图片可能影响结果，可先调整图片清晰度后再次识别。"],
    keywords: ["OCR", "文字识别", "中文", "英文", "日文", "韩文", "扫描 PDF"],
    faq: true,
  },
  {
    slug: "pdf-conversion-guide",
    category: "pdf-tools",
    title: "如何转换 PDF 和 Word？",
    summary: "可使用 PDF 转 Word、Word 转 PDF 等功能处理常见文档格式。",
    body: ["在 PDF 与文档工具中选择对应的转换功能，并上传符合提示格式的文件。", "处理完成后可在当前页面下载结果，或在处理历史中找到记录。", "复杂排版、加密文件或扫描件的转换效果可能受原文件质量影响。"],
    keywords: ["PDF 转 Word", "Word 转 PDF", "文档转换", "下载"],
  },
  {
    slug: "pdf-file-size-limit",
    category: "pdf-tools",
    title: "文件大小有限制吗？",
    summary: "不同功能的文件大小限制会在上传区域明确显示，请按页面提示上传。",
    body: ["每项工具会根据处理能力设置文件大小和页数限制，具体限制以上传区域提示为准。", "文件过大时可先使用 PDF 压缩或图片压缩功能降低体积。", "上传失败时请检查文件是否为空、格式是否正确，以及是否超过当前功能限制。"],
    keywords: ["文件大小", "限制", "50MB", "上传失败", "页数"],
    faq: true,
  },
  {
    slug: "pdf-merge-split-guide",
    category: "pdf-tools",
    title: "如何合并、拆分或删除 PDF 页面？",
    summary: "上传 PDF 后可调整文件顺序、选择页面范围并导出新的文件。",
    body: ["PDF 合并可上传多个文件并调整顺序后生成一个新文件。", "拆分和删除页面功能需要先选择需要保留或移除的页码范围。", "操作完成前请确认页码选择，导出文件可在当前页或处理历史中下载。"],
    keywords: ["PDF 合并", "PDF 拆分", "删除页面", "页码"],
  },
  {
    slug: "pdf-security-guide",
    category: "pdf-tools",
    title: "PDF 加密后如何使用？",
    summary: "可为 PDF 设置打开密码，请妥善保管密码以免无法再次打开文件。",
    body: ["在 PDF 加密页面上传文件并填写密码后开始处理。", "密码不会显示在处理历史中，请自行安全保存。", "忘记密码后无法从加密文件中恢复内容。"],
    keywords: ["PDF 加密", "密码", "安全", "打开密码"],
  },
  {
    slug: "image-background-removal-guide",
    category: "image-processing",
    title: "如何使用 AI 抠图？",
    summary: "上传 JPG、PNG 或 WebP 图片后，AI 会识别主体并生成透明背景图片。",
    body: ["进入 AI 抠图页面后上传图片，等待处理完成。", "建议使用主体清晰、背景对比明显的图片，以获得更稳定的抠图结果。", "结果图通常为带透明背景的 PNG，可直接下载使用。"],
    keywords: ["AI 抠图", "去背景", "透明背景", "PNG"],
  },
  {
    slug: "quick-remove-guide",
    category: "image-processing",
    title: "快速消除适合处理哪些内容？",
    summary: "适合涂抹消除文字、污点、水印和较小物体。",
    body: ["上传图片后，请完整涂抹需要消除的目标及其边缘，可适当多涂一点。", "该功能更适合文字、污点、水印和较小杂物。", "人物、大型物体或复杂背景可能出现修复痕迹，建议每次只处理一个较小区域。"],
    keywords: ["快速消除", "消除物体", "水印", "污点", "修复"],
  },
  {
    slug: "image-format-conversion-guide",
    category: "image-processing",
    title: "图片格式转换和压缩说明",
    summary: "支持常用图片格式转换与压缩，可在处理前按页面提示选择输出格式。",
    body: ["格式转换可在 JPG、PNG、WebP 等常见图片格式间转换。", "图片压缩会降低文件体积，建议先预览或保留原文件。", "批量处理时请关注页面显示的文件数量和大小限制。"],
    keywords: ["图片压缩", "格式转换", "JPG", "PNG", "WebP"],
  },
  {
    slug: "supported-file-formats",
    category: "file-storage",
    title: "支持哪些文件格式？",
    summary: "平台支持常见 PDF、Word、TXT、JPG、PNG、WebP 等格式，具体以功能上传提示为准。",
    body: ["不同工具支持的文件格式不同，请以对应页面上传区域的说明为准。", "文档工具常见支持 PDF、DOCX 和 TXT；图片工具常见支持 JPG、PNG、WebP。", "视频与音频工具会在上传区域显示支持的格式和文件限制。"],
    keywords: ["文件格式", "PDF", "Word", "TXT", "JPG", "PNG", "WebP"],
    faq: true,
  },
  {
    slug: "processing-history-guide",
    category: "file-storage",
    title: "如何查看和管理处理历史？",
    summary: "登录后可在历史记录中查看已完成的文件处理任务和下载信息。",
    body: ["点击侧边栏的历史记录，即可查看 PDF、图片、视频和 AI 文档处理记录。", "历史记录会展示原文件、功能类型、处理状态、输出文件和处理时间。", "可在历史列表中下载未过期的结果，或删除不再需要的记录。"],
    keywords: ["历史记录", "处理历史", "下载", "删除记录"],
  },
  {
    slug: "favorites-guide",
    category: "file-storage",
    title: "如何收藏常用处理结果？",
    summary: "在处理历史中点击星标，即可将需要保留的记录加入收藏夹。",
    body: ["登录后，您可在处理历史列表中点击星标收藏对应记录。", "收藏内容会集中显示在收藏夹页面，方便后续查找。", "再次点击星标可取消收藏。"],
    keywords: ["收藏夹", "收藏", "星标", "处理结果"],
  },
  {
    slug: "file-retention-and-security",
    category: "file-storage",
    title: "处理后的文件会保存多久？文件安全吗？",
    summary: "文件仅用于本次处理，处理结果会按服务规则自动过期，可在历史记录中及时下载。",
    body: ["上传文件仅用于完成您发起的处理任务，处理完成后会按服务规则定时清理。", "处理结果的可下载时间以历史记录中显示的状态为准，请及时下载需要保留的文件。", "请勿上传含有他人隐私或您无权处理的文件。"],
    keywords: ["文件保存", "过期", "下载", "隐私", "安全"],
    faq: true,
  },
  {
    slug: "processing-failed-guide",
    category: "other",
    title: "遇到处理失败怎么办？",
    summary: "请先检查文件格式、大小和网络状态，再重新上传或更换文件尝试。",
    body: ["请先确认文件不是空文件，并符合页面要求的格式、大小和页数限制。", "若文件来源于扫描件、加密文档或内容复杂，建议先尝试对应的 OCR、压缩或格式转换功能。", "仍无法处理时，请记录错误提示并通过邮件联系支持团队。"],
    keywords: ["处理失败", "错误", "上传失败", "重试", "联系支持"],
    faq: true,
  },
  {
    slug: "contact-support",
    category: "other",
    title: "如何联系支持团队？",
    summary: "可发送邮件至 2256498040@qq.com 获取帮助。",
    body: ["如遇到无法解决的问题，可通过 2256498040@qq.com 联系支持团队。", "邮件中建议说明所使用的功能、文件格式、出现时间和错误提示，便于定位问题。", "请勿通过邮件发送敏感文件或账号凭据。"],
    keywords: ["客服", "支持", "邮箱", "联系", "2256498040@qq.com"],
    faq: true,
  },
];

export function getHelpCategory(slug: string) {
  return helpCategories.find(category => category.slug === slug);
}

export function getArticlesByCategory(category: HelpCategorySlug) {
  return helpArticles.filter(article => article.category === category);
}

export function getHelpArticle(slug: string) {
  return helpArticles.find(article => article.slug === slug);
}

export function getFaqArticles() {
  return helpArticles.filter(article => article.faq);
}

export function searchHelpArticles(query: string) {
  const keyword = query.trim().toLocaleLowerCase();
  if (!keyword) return helpArticles;
  return helpArticles.filter(article => [article.title, article.summary, ...article.body, ...article.keywords]
    .join(" ")
    .toLocaleLowerCase()
    .includes(keyword));
}
