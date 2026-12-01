import { mkdirSync, readdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";

const FEED_URL = "https://www.spreaker.com/show/5748998/episodes/feed";
const SITE_URL = "https://agorariminipodcast.it";
const OUTPUT_DIR = "puntate";
const ARCHIVE_FILE = "data/episodes.json";

const specials = new Set(["73400955","70256448","67090518","66749489","66192868","63768712","53271819"]);
const interviews = new Set([
  "52509702","52641150","53551154","53943457","54091965","54252867","54500475",
  "55805524","58479511","58678086","60256336","64286783","70798189"
]);

const decode = (value = "") => value
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));

const escapeHtml = (value = "") => String(value)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const stripHtml = (value = "") => decode(value)
  .replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ")
  .replace(/\s+/g, " ").trim();

const readTag = (xml, name) => {
  const match = xml.match(new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + name + ">", "i"));
  return match ? decode(match[1]).trim() : "";
};

const slugify = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 78);

const isoDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "" : date.toISOString();
};

const humanDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "" : new Intl.DateTimeFormat("it-IT", {
    day: "numeric", month: "long", year: "numeric"
  }).format(date);
};

const durationIso = (value) => {
  if (!value) return "";
  if (/^P/.test(value)) return value;
  const parts = value.split(":").map(Number);
  if (parts.some(Number.isNaN)) return "";
  let seconds = 0;
  if (parts.length === 3) seconds = parts[0] * 3600 + parts[1] * 60 + parts[2];
  else if (parts.length === 2) seconds = parts[0] * 60 + parts[1];
  else seconds = parts[0];
  return "PT" + Math.max(0, seconds) + "S";
};

const archiveOnly = process.argv.includes("--archive-only");
let xml = "";
if (!archiveOnly) {
  const response = await fetch(FEED_URL, { headers: { "user-agent": "AgoraRiminiPodcastSite/1.0" } });
  if (!response.ok) throw new Error("Feed Spreaker non disponibile: HTTP " + response.status);
  xml = await response.text();
}
const rawItems = [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].map((m) => m[1]);

const allEpisodes = rawItems.map((item) => {
  const link = readTag(item, "link");
  const guid = readTag(item, "guid");
  // The RSS link becomes our website URL after a custom page is set in Spreaker.
  const id = (guid.match(/episode\/(\d+)(?:\D|$)/i)
    || item.match(/<enclosure\b[^>]*\burl=["'][^"']*\/episode\/(\d+)\//i)
    || link.match(/--(\d+)(?:\D|$)/))?.[1] || "";
  const title = stripHtml(readTag(item, "title"));
  const rawDescription = readTag(item, "description");
  const image = item.match(/<itunes:image[^>]+href=["']([^"']+)["']/i)?.[1] || "";
  return {
    id, title, link: "https://www.spreaker.com/episode/" + id, description: stripHtml(rawDescription), pubDate: readTag(item, "pubDate"),
    duration: readTag(item, "itunes:duration"), image
  };
}).filter((episode) => episode.id && episode.title);

if (!archiveOnly && !allEpisodes.length) throw new Error("Il feed non contiene puntate utilizzabili.");
const archive = new Map();
// Recover previously published pages before importing the feed. Never remove them.
if (existsSync(OUTPUT_DIR)) {
  for (const entry of readdirSync(OUTPUT_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^[a-z0-9-]+-\d+$/.test(entry.name)) continue;
    const file = join(OUTPUT_DIR, entry.name, "index.html");
    if (!existsSync(file)) continue;
    const html = readFileSync(file, "utf8");
    const source = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
    if (!source) continue;
    const ld = JSON.parse(source);
    if (ld["@type"] !== "PodcastEpisode") continue;
    const id = entry.name.match(/-(\d+)$/)[1];
    archive.set(id, {
      id, slug: entry.name, title: ld.name, description: ld.description || "",
      pubDate: ld.datePublished || "", duration: ld.duration || "", image: ld.image || "",
      link: "https://www.spreaker.com/episode/" + id
    });
  }
}
if (existsSync(ARCHIVE_FILE)) {
  for (const episode of JSON.parse(readFileSync(ARCHIVE_FILE, "utf8"))) {
    if (!/^\d+$/.test(episode.id) || !/^[a-z0-9-]+$/.test(episode.slug) || !episode.slug.endsWith("-" + episode.id)) {
      throw new Error("Voce non valida nell'archivio permanente delle puntate.");
    }
    archive.set(episode.id, episode);
  }
}
for (const episode of allEpisodes) {
  const existing = archive.get(episode.id);
  archive.set(episode.id, {
    ...episode, slug: existing?.slug || slugify(episode.title) + "-" + episode.id
  });
}
if (!archive.size) throw new Error('Archivio vuoto');
const episodes = [...archive.values()].sort((a, b) => (new Date(b.pubDate) - new Date(a.pubDate)) || Number(b.id) - Number(a.id));

const category = (episode) => specials.has(episode.id) ? "Puntata speciale" : interviews.has(episode.id) ? "Intervista" : "Puntata";
const pageSlug = (episode) => episode.slug;
const legacySlug = (episode) => slugify(episode.title);
const aliasCounts = new Map();
for (const episode of episodes) {
  const alias = legacySlug(episode);
  aliasCounts.set(alias, (aliasCounts.get(alias) || 0) + 1);
}
const legacyRedirectHtml = (canonical) => `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="robots" content="noindex,follow">
<link rel="canonical" href="${canonical}"><meta http-equiv="refresh" content="0;url=${canonical}">
<title>Puntata spostata | Agorà Rimini Podcast</title></head>
<body><p>La puntata è disponibile all'indirizzo aggiornato:
<a href="${canonical}">Apri la puntata</a>.</p>
<script>location.replace(${JSON.stringify(canonical)})</script></body></html>`;

// Temi editoriali verificati sulle descrizioni delle puntate pubblicate.
// Non sono dichiarati come tag importati da Spreaker.
const editorialTopics = new Map(Object.entries({
  "75793653": ["Raccolta differenziata", "Hera e gestione rifiuti", "Politica ambientale", "Proteste in Francia"],
  "75552602": ["DDL antisemitismo", "Libertà di critica", "Dibattito politico"],
  "75265070": ["Cambiamento climatico", "Etichette politiche", "Patriottismo", "Attualità italiana"],
  "73400955": ["Finale di stagione", "Bilancio del podcast", "Attualità e società"],
  "73164640": ["Fatti di Bologna", "Ipocrisia politica", "Dibattito pubblico"],
  "72999361": ["Podcast indipendente", "Libertà di opinione", "Confronto con gli ascoltatori"],
  "72874416": ["Cambiamento climatico", "Dissenso e confronto", "Comunicazione pubblica"],
  "72729986": ["Informazione sul clima", "Media mainstream", "Comunicazione ambientale"],
  "72637953": ["Regno Unito", "Grooming gangs", "Informazione e censura"],
  "72525096": ["Caso Henry Nowak", "Cronaca e informazione", "Indignazione pubblica"]
}));
const editorialRelated = new Map(Object.entries({
  "75552602": [{ title: "Antisemitismo o anti-critica?", url: "/articoli/antisemitismo-o-anti-critica/" }],
  "75265070": [{ title: "Ultrastupidità", url: "/articoli/ultra-stupidita/" }],
  "72874416": [{ title: "La Distopia Europea", url: "/articoli/la-distopia-europea/" }]
}));
// Conservative topic matching against actual editorial text; no fabricated summaries.
const taxonomy = [
  ["politica-societa","Politica e società",/\b(politic\w*|govern\w*|democraz\w*|elezion\w*|societ[aà]|parlamento|referendum)\b/i],
  ["satira","Satira e politicamente corretto",/\b(satir\w*|politicamente corretto|ironi\w*|misoginistan)\b/i],
  ["informazione-propaganda","Informazione e propaganda",/\b(propaganda|giornalis\w*|informazione|mainstream|censura|sensazionalismo)\b/i],
  ["liberta-espressione","Libertà di espressione",/\b(libert[àa] di (espressione|opinione|critica)|censura|dissenso)\b/i],
  ["attualita-internazionale","Attualità internazionale",/\b(geopolitic\w*|guerra|ucraina|israele|palestina|europa|nato|francia|regno unito)\b/i],
  ["scienza-tecnologia","Scienza e tecnologia",/\b(scienz\w*|tecnolog\w*|intelligenza artificiale|chatgpt|digital id|biolab\w*)\b/i],
  ["economia","Economia",/\b(economi\w*|inflazione|tasse|mercat\w*|finanz\w*|salari\w*)\b/i],
  ["ambiente","Ambiente e clima",/\b(clima\w*|ambient\w*|rifiuti|green deal|riscaldamento globale|hera)\b/i]
];
const editorialArticles = JSON.parse(readFileSync("data/articles.json", "utf8")).filter(a => /^\/articoli\/[a-z0-9-]+\/$/.test(a.url) && existsSync(join(a.url.slice(1),"index.html")));
const textOf = item => [item.title,item.description,item.subtitle,item.seoDescription].filter(Boolean).join(" ");
const themesOf = item => taxonomy.filter(t => t[2].test(textOf(item)));
const episodeTopics = episode => [...new Set([...(editorialTopics.get(episode.id)||[]), ...themesOf(episode).map(t=>t[1])])].slice(0,8);
const episodeItem = e => ({...e,url:"/puntate/"+e.slug+"/"});
const score = (a,b) => themesOf(a).filter(t=>themesOf(b).some(u=>u[0]===t[0])).length;
const relatedToEpisode = episode => {
  const curated = (editorialRelated.get(episode.id)||[]).filter(item=>existsSync(join(item.url.slice(1),"index.html")));
  const ranked = [...editorialArticles,...episodes.filter(e=>e.id!==episode.id).map(episodeItem)].map(item=>({item,score:score(episode,item)})).filter(x=>x.score>=2).sort((a,b)=>b.score-a.score||a.item.url.localeCompare(b.item.url)).map(x=>x.item);
  return [...new Map([...curated,...ranked].map(x=>[x.url,x])).values()].slice(0,5);
};
const topicBlock = (topics, related) => !topics.length && !related.length ? "" : `
<section class="episode-topics" aria-label="Argomenti trattati">
  <h2>Argomenti trattati</h2>
  <ul class="topic-list">${topics.map((topic) => `<li>${escapeHtml(topic)}</li>`).join("")}</ul>
  ${related.length ? `<p class="related-reading">Approfondisci: ${related.map((item) => `<a href="${item.url}">${escapeHtml(item.title)}</a>`).join(" · ")}</p>` : ""}
</section>`;
const shortDescription = (episode) => {
  let full = episode.description || episode.title || "Ascolta Agorà Rimini Podcast.";
  if(episode.title && full.startsWith(episode.title) && full.length>episode.title.length+40)full=full.slice(episode.title.length).trim();
  return full.length <= 160 ? full : full.slice(0,157).replace(/\s+\S*$/, "") + "…";
};
const json = (value) => JSON.stringify(value).replace(/</g, "\\u003c");

const sharedStyle = `
:root{--blue:#0b57a3;--ink:#071421;--paper:#f8f7f3;--line:rgba(7,20,33,.14)}
*{box-sizing:border-box}body{margin:0;color:var(--ink);background:var(--paper);font-family:Inter,Arial,sans-serif}
a{color:inherit}.top{min-height:74px;padding:12px clamp(20px,5vw,72px);display:flex;align-items:center;justify-content:space-between;gap:24px;background:#fff;border-bottom:1px solid var(--line)}
.top img{width:142px;height:52px;object-fit:contain}.top a{text-decoration:none;font-weight:800}.wrap{width:min(1040px,calc(100% - 40px));margin:0 auto;padding:64px 0 90px}
.kicker{color:var(--blue);font-size:12px;font-weight:900;letter-spacing:.14em;text-transform:uppercase}
h1{max-width:900px;margin:10px 0 22px;font-size:clamp(42px,7vw,82px);line-height:.91;letter-spacing:-.045em}
.meta{display:flex;flex-wrap:wrap;gap:8px 22px;color:#52616e;font-size:14px}.lead{max-width:780px;margin:28px 0;color:#344653;font-size:17px;line-height:1.75}
.player{margin:38px 0 30px;padding:16px;background:#fff;border:1px solid var(--line);box-shadow:0 24px 65px rgba(3,27,53,.12)}
.player iframe{display:block;width:100%;height:200px;border:0}.actions{display:flex;flex-wrap:wrap;gap:12px}
.button{padding:14px 20px;color:#fff;background:var(--blue);border-radius:3px;text-decoration:none;font-size:13px;font-weight:800}
.button.alt{color:var(--blue);background:#fff;border:1px solid var(--blue)}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:40px}.card{padding:24px;background:#fff;border:1px solid var(--line);text-decoration:none}
.card small{color:var(--blue);font-weight:900;text-transform:uppercase}.card h2{margin:10px 0 12px;font-size:25px;line-height:1}.card p{margin:0;color:#52616e;font-size:14px;line-height:1.55}
.episode-topics{margin:26px 0;padding:20px 24px;border-left:4px solid var(--blue);background:#e9eef2}
.episode-topics h2{margin:0 0 12px;font-size:22px}.topic-list{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0}
.topic-list li{padding:7px 11px;border:1px solid rgba(11,87,163,.25);border-radius:4px;background:white;font-size:13px}
.related-reading{margin:14px 0 0;font-size:14px;line-height:1.6}.related-reading a{font-weight:700;color:var(--blue)}
footer{padding:32px 20px;text-align:center;color:#60717f;background:#e9eef2;font-size:12px}
@media(max-width:680px){.wrap{padding-top:42px}.grid{grid-template-columns:1fr}.top span{display:none}.player iframe{height:180px}}
`;

const head = ({ title, description, canonical, image, type = "article", ld }) => `<!doctype html>
<html lang="it"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#0b57a3"><meta name="robots" content="index, follow, max-image-preview:large">
<title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${canonical}"><link rel="alternate" type="application/rss+xml" title="Agorà Rimini Podcast" href="${FEED_URL}">
<meta property="og:locale" content="it_IT"><meta property="og:site_name" content="Agorà Rimini Podcast"><meta property="og:type" content="${type}">
<meta property="og:title" content="${escapeHtml(title)}"><meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${canonical}"><meta property="og:image" content="${image || SITE_URL + "/assets/hero-hosts.webp"}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@AgoraRiminiPod">
<meta name="twitter:title" content="${escapeHtml(title)}"><meta name="twitter:description" content="${escapeHtml(description)}">
<meta name="twitter:image" content="${image || SITE_URL + "/assets/hero-hosts.webp"}">
<script type="application/ld+json">${json(ld)}</script><style>${sharedStyle}</style></head>`;

mkdirSync(OUTPUT_DIR, { recursive: true });

for (const [index, episode] of episodes.entries()) {
  const slug = pageSlug(episode);
  const topics = episodeTopics(episode, index);
  const related = relatedToEpisode(episode);
  const canonical = SITE_URL + "/puntate/" + slug + "/";
  const description = shortDescription(episode);
  const fullDescription = episode.description || description;
  const seoTitles = {
    "76304369":"Elezioni midterm USA e caso Ueno Bank in Bolivia",
    "76112509":"Green Deal, crisi automotive europea e Commissione Covid",
    "75974214":"Proteste al Sud e a Milano: il racconto dei media",
    "75793653":"Hera, raccolta differenziata e proteste in Francia",
    "75552602":"DDL antisemitismo e libertà di critica: il dibattito",
    "75265070":"Cambiamento climatico, estrema destra e patriottismo",
    "73164640":"Fatti di Bologna e ipocrisia politica",
    "72874416":"Cambiamento climatico e libertà di dissenso",
    "72729986":"Informazione sul clima e critica ai media",
    "72637953":"Grooming gangs nel Regno Unito e ruolo dei media",
    "72525096":"Caso Henry Nowak, cronaca e indignazione pubblica",
    "72034786":"Rifugi climatici a Rimini e El Niño",
    "71947148":"Digital ID, Chat Control e controllo digitale in Europa",
    "71747938":"Digital ID europeo e libertà individuale"
  };
  const seoTitle = seoTitles[episode.id] || episode.title.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,"").trim() || episode.title;
  const published = isoDate(episode.pubDate);
  const ld = {
    "@context": "https://schema.org", "@type": "PodcastEpisode", name: episode.title,
    description, url: canonical, keywords: topics.length ? topics.join(", ") : undefined, datePublished: published || undefined,
    duration: durationIso(episode.duration) || undefined,
    image: episode.image || SITE_URL + "/assets/logo.jpg",
    partOfSeries: { "@type": "PodcastSeries", name: "Agorà Rimini Podcast", url: SITE_URL + "/" },
    associatedMedia: { "@type": "MediaObject", embedUrl: "https://widget.spreaker.com/player?episode_id=" + episode.id },
    sameAs: episode.link
  };
  const html = head({
    title: episode.title + " | Agorà Rimini Podcast", description, canonical, image: episode.image, ld
  }) + `<body><header class="top"><a href="/"><img src="/assets/logo.jpg" alt="Agorà Rimini Podcast"></a><span>I Tre Folli Idealisti</span></header>
<main class="wrap"><p class="kicker">${category(episode)}</p><h1>${escapeHtml(episode.title)}</h1>
<div class="meta"><span>${escapeHtml(humanDate(episode.pubDate))}</span>${episode.duration ? `<span>Durata: ${escapeHtml(episode.duration)}</span>` : ""}</div>
${fullDescription ? `<p class="lead">${escapeHtml(fullDescription)}</p>` : ""}
${topicBlock(topics, related)}
<div class="player"><iframe title="${escapeHtml(episode.title)}" src="https://widget.spreaker.com/player?episode_id=${episode.id}&theme=light&autoplay=false&playlist=false" allow="autoplay" loading="lazy"></iframe></div>
<div class="actions"><a class="button" href="${escapeHtml(episode.link)}" target="_blank" rel="noopener noreferrer">Ascolta su Spreaker ↗</a><a class="button alt" href="/puntate/">Tutte le puntate</a></div></main>
<footer>© Agorà Rimini Podcast · Rimini, Italia</footer></body></html>`;
  const file = join(OUTPUT_DIR, slug, "index.html");
  mkdirSync(dirname(file), { recursive: true });
  // Targeted update: keep historic custom markup, canonical URLs and players.
  {
    const previous = existsSync(file) ? readFileSync(file, "utf8") : html;
    let updated = previous.replace(/<p class="lead">[\s\S]*?<\/p>/, () => '<p class="lead">' + escapeHtml(fullDescription) + '</p>');
    updated = updated.replace(/\s*<section class="episode-topics"[\s\S]*?<\/section>\s*/g, "\n");
    updated = updated.replace(/\s*<div class="player">/, () => '\n' + topicBlock(topics, related).trim() + (topicBlock(topics, related) ? '\n' : '') + '<div class="player">');
    updated = updated.replace(/(<meta name="description" content=")[^"]*"/, (_, prefix) => prefix + escapeHtml(description) + '"');
    updated = updated.replace(/<title>[\s\S]*?<\/title>/,()=>'<title>'+escapeHtml(seoTitle+" | Agorà Rimini Podcast")+'</title>');
    const links = themesOf(episode).filter(t=>episodes.filter(e=>t[2].test(textOf(e))).length>=3).map(t=>'<a href="/temi/'+t[0]+'/">'+escapeHtml(t[1])+'</a>').join(" · ");
    updated = updated.replace(/<!-- agora-themes-start -->[\s\S]*?<!-- agora-themes-end -->/g,"");
    if(links)updated=updated.replace('</main>',()=> '<!-- agora-themes-start --><p class="related-reading">Esplora i temi: '+links+'</p><!-- agora-themes-end --></main>');
    // Optional real transcript, never generate substitute text or index empty sections.
    const transcriptFile = join("data","transcripts",episode.id+".txt");
    updated=updated.replace(/<!-- agora-transcript-start -->[\s\S]*?<!-- agora-transcript-end -->/g,"");
    if(existsSync(transcriptFile)){
      const transcript=readFileSync(transcriptFile,"utf8").trim();
      if(transcript)updated=updated.replace("</main>",()=> '<!-- agora-transcript-start --><details><summary>Trascrizione della puntata</summary><div>'+transcript.split(/\n\s*\n/).map(p=>'<p>'+escapeHtml(p)+'</p>').join("")+'</div></details><!-- agora-transcript-end --></main>');
    }
    if (!existsSync(file) || updated !== previous) writeFileSync(file, updated);
  }
  // Preserve historical title-only URLs without duplicating indexable episode pages.
  const alias = legacySlug(episode);
  if (alias && alias !== slug && aliasCounts.get(alias) === 1) {
    const aliasFile = join(OUTPUT_DIR, alias, "index.html");
    mkdirSync(dirname(aliasFile), { recursive: true });
    if (!existsSync(aliasFile)) writeFileSync(aliasFile, legacyRedirectHtml(canonical));
  }

}

// Static topic hubs, published only where multiple relevant contents exist.
const allContent = [...episodes.map(episodeItem), ...editorialArticles];
const hubs = taxonomy.map(([slug,label,pattern])=>({slug,label,items:allContent.filter(item=>pattern.test(textOf(item)))})).filter(h=>h.items.length>=3);
const hubLinks = hubs.map(h=>'<li><a href="/temi/'+h.slug+'/">'+escapeHtml(h.label)+'</a></li>').join("");
const hubNav = '<nav aria-label="Temi del podcast"><h2>Esplora per argomento</h2><ul>'+hubLinks+'</ul></nav>';
const hubPage = (title,description,url,body,items) => head({title:title+" | Agorà Rimini Podcast",description,canonical:SITE_URL+url,type:"website",ld:{"@context":"https://schema.org","@type":"CollectionPage",name:title,url:SITE_URL+url,mainEntity:{"@type":"ItemList",itemListElement:items.map((item,i)=>({"@type":"ListItem",position:i+1,name:item.title,url:SITE_URL+item.url}))}}})+'<body><header class="top"><a href="/">Agorà Rimini Podcast</a><a href="/puntate/">Tutte le puntate</a></header><main class="wrap"><h1>'+escapeHtml(title)+'</h1><p class="lead">'+escapeHtml(description)+'</p>'+body+'</main></body></html>';
const hubUrls = [];
if(hubs.length){
  mkdirSync("temi",{recursive:true});
  writeFileSync("temi/index.html",hubPage("Temi del podcast","Esplora puntate e articoli di Agorà Rimini Podcast per argomento.","/temi/",hubNav,hubs.map(h=>({title:h.label,url:"/temi/"+h.slug+"/"}))));
  hubUrls.push({loc:SITE_URL+"/temi/"});
  for(const h of hubs){
    const url="/temi/"+h.slug+"/";
    const body='<div class="grid">'+h.items.map(item=>'<a class="card" href="'+escapeHtml(item.url)+'"><small>'+(item.id?"Puntata":"Articolo")+'</small><h2>'+escapeHtml(item.title)+'</h2><p>'+escapeHtml(shortDescription({...item,description:item.description||item.seoDescription||item.subtitle}))+'</p></a>').join("")+'</div>'+hubNav;
    mkdirSync(join("temi",h.slug),{recursive:true});
    writeFileSync(join("temi",h.slug,"index.html"),hubPage(h.label,"Puntate e articoli di Agorà Rimini Podcast su "+h.label.toLowerCase()+".",url,body,h.items));
    hubUrls.push({loc:SITE_URL+url});
  }
}
// Static reciprocal links and article metadata: never replace editorial body.
for(const article of editorialArticles){
  const file=join(article.url.slice(1),"index.html");
  const original=readFileSync(file,"utf8");
  let updated=original.replace(/<!-- agora-seo-start -->[\s\S]*?<!-- agora-seo-end -->/g,"");
  const related=episodes.map(e=>({item:episodeItem(e),score:score(article,e)+(editorialRelated.get(e.id)||[]).some(a=>a.url===article.url)*10})).filter(x=>x.score>=2).sort((a,b)=>b.score-a.score||a.item.url.localeCompare(b.item.url)).slice(0,4);
  const links=related.map(x=>'<li><a href="'+escapeHtml(x.item.url)+'">'+escapeHtml(x.item.title)+'</a></li>').join("");
  const themeLinks=hubs.filter(h=>h.items.some(i=>i.url===article.url)).map(h=>'<li><a href="/temi/'+h.slug+'/">'+escapeHtml(h.label)+'</a></li>').join("");
  if(links||themeLinks){
    const block='<!-- agora-seo-start --><section aria-label="Contenuti correlati"><h2>Approfondisci su Agorà</h2><ul>'+links+themeLinks+'</ul></section><!-- agora-seo-end -->';
    updated=updated.replace(/<\/article>/,()=>block+'</article>');
  }
  // Article structured data uses only the existing editorial metadata.
  updated=updated.replace(/<!-- agora-article-schema-start -->[\s\S]*?<!-- agora-article-schema-end -->/g,"");
  if(!/"@type"\s*:\s*"(?:Article|BlogPosting|NewsArticle)"/.test(updated)){
    const ld={"@context":"https://schema.org","@type":"Article",headline:article.title,description:article.seoDescription||article.subtitle,author:article.author?{"@type":"Person",name:article.author}:undefined,datePublished:/^\d{4}-\d{2}-\d{2}$/.test(article.dateISO||"")?article.dateISO:undefined,mainEntityOfPage:SITE_URL+article.url,image:article.image?new URL(article.image,SITE_URL).href:undefined,publisher:{"@type":"Organization",name:"Agorà Rimini Podcast",url:SITE_URL}};
    updated=updated.replace("</head>",()=> '<!-- agora-article-schema-start --><script type="application/ld+json">'+json(ld)+'</script><!-- agora-article-schema-end --></head>');
  }
  if(article.seoDescription)updated=updated.replace(/(<meta name="description" content=")[^"]*"/,(_,prefix)=>prefix+escapeHtml(article.seoDescription)+'"');
  if(updated!==original)writeFileSync(file,updated);
}
const cards = episodes.map((episode) => `<a class="card" href="/puntate/${pageSlug(episode)}/"><small>${category(episode)} · ${escapeHtml(humanDate(episode.pubDate))}</small><h2>${escapeHtml(episode.title)}</h2><p>${escapeHtml(shortDescription(episode).slice(0, 150))}</p></a>`).join("");
const listCanonical = SITE_URL + "/puntate/";
const listLd = {
  "@context": "https://schema.org", "@type": "CollectionPage", name: "Puntate di Agorà Rimini Podcast",
  url: listCanonical, mainEntity: { "@type": "ItemList", numberOfItems: episodes.length,
    itemListElement: episodes.map((episode, index) => ({
      "@type": "ListItem", position: index + 1, name: episode.title,
      url: SITE_URL + "/puntate/" + pageSlug(episode) + "/"
    }))
  }
};
const listHtml = head({
  title: "Puntate | Agorà Rimini Podcast",
  description: "Ascolta tutte le puntate, gli speciali e le interviste di Agorà Rimini Podcast.",
  canonical: listCanonical, type: "website", ld: listLd
}) + `<body><header class="top"><a href="/"><img src="/assets/logo.jpg" alt="Agorà Rimini Podcast"></a><span>I Tre Folli Idealisti</span></header>
<main class="wrap"><p class="kicker">Archivio audio</p><h1>Tutte le puntate</h1><p class="lead">Tutte le uscite, le puntate speciali e le nostre interviste. L’archivio si aggiorna automaticamente dal feed ufficiale.</p>${hubNav}<div class="grid">${cards}</div></main>
<footer>© Agorà Rimini Podcast · Rimini, Italia</footer></body></html>`;
writeFileSync(join(OUTPUT_DIR, "index.html"), listHtml);
await import("./build-content-catalog.mjs");

const articles = JSON.parse(readFileSync("data/articles.json", "utf8"));
const articleUrls = articles.filter((article) =>
  /^\/articoli\/[a-z0-9-]+\/$/.test(article.url) &&
  existsSync(join(article.url.slice(1), "index.html"))
).map((article) => ({
  loc: SITE_URL + article.url,
  lastmod: /^\d{4}-\d{2}-\d{2}$/.test(article.dateISO || "") ? article.dateISO : undefined,
  priority: "0.8", changefreq: "monthly"
}));
// Stable dates avoid commits and deployments when the RSS content is unchanged.
const now = episodes.map((episode) => isoDate(episode.pubDate)).filter(Boolean).sort().at(-1)?.slice(0, 10) || "2026-01-01";
const urls = [
  { loc: SITE_URL + "/", priority: "1.0", changefreq: "weekly" },
  { loc: listCanonical, priority: "0.9", changefreq: "weekly" },
  ...articleUrls,
  ...hubUrls.map(h=>({...h,priority:"0.6",changefreq:"weekly"})),
  ...episodes.map((episode) => ({
    loc: SITE_URL + "/puntate/" + pageSlug(episode) + "/",
    lastmod: isoDate(episode.pubDate).slice(0, 10), priority: "0.7", changefreq: "monthly"
  }))
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((entry) => `  <url>
    <loc>${escapeHtml(entry.loc)}</loc>
    <lastmod>${entry.lastmod || now}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`).join("\n")}
</urlset>
`;
writeFileSync("sitemap.xml", sitemap);
mkdirSync(dirname(ARCHIVE_FILE), { recursive: true });
writeFileSync(ARCHIVE_FILE, JSON.stringify(episodes, null, 2) + "\n");
console.log("Generate " + episodes.length + " pagine puntata e sitemap.xml");
