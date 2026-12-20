const MAX_FEED_BYTES = 1_048_576;
const MAX_FEED_ITEMS = 30;

function decodeXml(value) {
  return String(value ?? "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const point = Number(code);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : "";
    })
    .replace(/&#x([\da-f]+);/gi, (_, code) => {
      const point = Number.parseInt(code, 16);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : "";
    })
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function firstTag(xml, names) {
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = xml.match(new RegExp("<(?:[\\w.-]+:)?" + escaped + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?" + escaped + "\\s*>", "i"));
    if (match) return match[1];
  }
  return "";
}

function firstText(xml, names, max = 1200) {
  return decodeXml(firstTag(xml, names)).slice(0, max);
}

function safeArticleUrl(value, feedUrl) {
  try {
    const url = new URL(String(value ?? "").trim(), feedUrl);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return "";
    url.hash = "";
    return url.toString().slice(0, 2048);
  } catch {
    return "";
  }
}

function extractLink(block, feedUrl, atom) {
  if (atom) {
    const links = [...block.matchAll(/<(?:[\w.-]+:)?link\b([^>]*)\/?\s*>/gi)];
    const preferred = links.find((match) => {
      const rel = (match[1].match(/\brel\s*=\s*["']([^"']+)["']/i)?.[1] || "alternate").toLowerCase();
      return rel === "alternate";
    }) || links[0];
    const href = preferred?.[1].match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1] || "";
    return safeArticleUrl(decodeXml(href), feedUrl);
  }
  return safeArticleUrl(firstText(block, ["link"], 2048), feedUrl);
}

export function validatePublicFeedUrl(value) {
  try {
    const url = new URL(String(value ?? "").trim());
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false, reason: "unsupported_protocol" };
    if (url.username || url.password || url.port) return { ok: false, reason: "credentials_or_port_not_allowed" };
    if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
        host.endsWith(".internal") || host.endsWith(".test") || host.endsWith(".invalid")) {
      return { ok: false, reason: "non_public_host" };
    }
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(":")) {
      return { ok: false, reason: "ip_literal_not_allowed" };
    }
    url.hash = "";
    return { ok: true, url: url.toString() };
  } catch {
    return { ok: false, reason: "invalid_url" };
  }
}

export function parseSyndicationFeed(xml, feedUrl, maxItems = MAX_FEED_ITEMS) {
  const source = String(xml ?? "");
  if (!source.trim() || source.length > MAX_FEED_BYTES) throw new Error("feed_size_invalid");
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error("xml_dtd_not_allowed");

  const rssChannel = source.match(/<(?:[\w.-]+:)?channel\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?channel\s*>/i)?.[1] || "";
  const atom = /<(?:[\w.-]+:)?feed\b/i.test(source) && !rssChannel;
  const rss = /<(?:[\w.-]+:)?rss\b/i.test(source) || /<(?:[\w.-]+:)?RDF\b/i.test(source);
  if (!atom && !rss) throw new Error("unsupported_feed_format");

  const container = atom ? source : (rssChannel || source);
  const title = firstText(container, ["title"], 240);
  const itemTag = atom ? "entry" : "item";
  const blocks = [...container.matchAll(new RegExp("<(?:[\\w.-]+:)?" + itemTag + "\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?" + itemTag + "\\s*>", "gi"))]
    .slice(0, Math.max(1, Math.min(MAX_FEED_ITEMS, Number(maxItems) || MAX_FEED_ITEMS)));

  const items = blocks.map((match) => {
    const block = match[1];
    const link = extractLink(block, feedUrl, atom);
    const itemTitle = firstText(block, ["title"], 300);
    const published = firstText(block, atom ? ["published", "updated"] : ["pubDate", "date"], 80);
    const description = firstText(block, atom ? ["summary", "content"] : ["description", "encoded"], 1200);
    const id = firstText(block, atom ? ["id"] : ["guid"], 500);
    return {
      title: itemTitle,
      url: link,
      published_at: published,
      summary: description,
      source_id: id,
    };
  }).filter((item) => item.title && item.url);

  const unique = [];
  const seen = new Set();
  for (const item of items) {
    if (seen.has(item.url)) continue;
    seen.add(item.url);
    unique.push(item);
  }

  return {
    format: atom ? "atom" : "rss",
    feed_url: feedUrl,
    title,
    item_count: unique.length,
    items: unique,
  };
}

export const FEED_LIMITS = Object.freeze({ max_bytes: MAX_FEED_BYTES, max_items: MAX_FEED_ITEMS });
