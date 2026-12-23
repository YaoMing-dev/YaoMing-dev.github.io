// Build the static site and the CV PDFs from content/cv.json + content/flows.json.
// No dependencies. Usage:
//   node scripts/build.mjs           -> writes index.html, projects/, experience/, cv/
//   node scripts/build.mjs --pdf     -> also prints CV_LyTongMinh_ML.pdf and _SWE.pdf with local Chrome/Edge
//   node scripts/build.mjs --og      -> also redraws assets/og.png (link preview) and assets/icon-180.png
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cv = JSON.parse(readFileSync(join(ROOT, 'content/cv.json'), 'utf8'));
const flows = JSON.parse(readFileSync(join(ROOT, 'content/flows.json'), 'utf8'));
const MAIN_TRACK = 'ml';                       // the CV linked from the site
const CV_FILES = { ml: 'CV_LyTongMinh_ML.pdf', swe: 'CV_LyTongMinh_SWE.pdf' };
const ORDER = ['medical-ner', 'label-ocr', 'cashew', 'cashew-label-studio', 'gemini-flow-studio', 'mmt-event', 'label-ocr-local',
  'aireadcv', 'countai', 'karaa', 'projectlung', 'eduaion', 'tradeup', 'kickzone'];
// The projects page leads with these; the rest sit behind "more". ORDER still drives the CV pages.
const LEAD = ['cashew', 'medical-ner', 'label-ocr', 'gemini-flow-studio', 'mmt-event'];

/* ---------- helpers ---------- */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const en = (v) => (v == null ? '' : typeof v === 'string' ? v : v.en ?? '');
const vi = (v) => (v == null ? '' : typeof v === 'string' ? v : v.vi ?? v.en ?? '');
// bilingual element: English in the markup, Vietnamese in data-vi (HTML allowed in both: content is ours)
const bi = (tag, v, attrs = '') => {
  const a = attrs ? ' ' + attrs : '';
  if (typeof v === 'string' || en(v) === vi(v)) return `<${tag}${a}>${en(v)}</${tag}>`;
  return `<${tag}${a} data-vi="${esc(vi(v))}">${en(v)}</${tag}>`;
};
const inTrack = (item, track) => !item.tracks || !track || item.tracks.includes(track);
const pick = (v, track) => (v && (v.default || v.swe || v.ml) ? (v[track] || v.default || v.ml || v.swe) : v);
const projects = ORDER.map((id) => cv.projects.find((p) => p.id === id)).filter(Boolean);
const STATUS = {
  research: { en: 'Ongoing research', vi: 'Đang nghiên cứu' },
  live: { en: 'Live', vi: 'Đang chạy' },
  release: { en: 'Released', vi: 'Đã phát hành' },
  code: { en: 'Completed', vi: 'Hoàn thành' }
};
const C = cv.profile.contact;

const ICON = {
  github: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z"/></svg>'
};

/* ---------- page shell ---------- */
function page({ rel, path, title, desc, body, scripts = [], wide = false }) {
  const nav = [
    { href: `${rel}projects/`, key: 'projects', label: { en: 'Work', vi: 'Dự án' } },
    { href: `${rel}experience/`, key: 'experience', label: { en: 'Experience', vi: 'Kinh nghiệm' } },
    { href: `${rel}#contact`, key: 'contact', label: { en: 'Contact', vi: 'Liên hệ' } },
    { href: `${rel}${CV_FILES[MAIN_TRACK]}`, key: 'cv', label: { en: 'CV', vi: 'CV' } }
  ];
  const url = `${C.site}/${path === 'home' ? '' : path + '/'}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(en(desc))}" data-vi="${esc(vi(desc))}">
<link rel="canonical" href="${url}">
<link rel="icon" href="${rel}assets/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${rel}assets/icon-180.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(en(cv.profile.name))}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(en(desc))}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${C.site}/assets/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(`${en(cv.profile.name)}. ${en(cv.profile.headline)}`)}">
<meta name="twitter:card" content="summary_large_image">
<script data-goatcounter="https://lyminh.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,400;6..72,500&family=Hanken+Grotesk:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${rel}assets/tokens.css">
<link rel="stylesheet" href="${rel}assets/site.css">
<script>try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;}catch(e){}</script>
</head>
<body>
<a class="skip" href="#main" data-vi="Bỏ qua tới nội dung">Skip to content</a>
<div class="container${wide ? ' container--wide' : ''}">
  <nav class="nav" aria-label="Main">
    <a class="wordmark" href="${rel || './'}"${path === 'home' ? ' aria-current="page"' : ''}>${en(cv.profile.name)}</a>
    <div class="nav__right">
      <ul class="nav__links">
${nav.map((n) => `        <li>${bi('a', n.label, `href="${n.href}"${n.key === path ? ' aria-current="page"' : ''}`)}</li>`).join('\n')}
      </ul>
      <button type="button" class="theme-toggle" id="themeToggle"></button>
      <div class="lang" role="group" aria-label="Language">
        <button type="button" data-lang="en" aria-pressed="true">EN</button><span aria-hidden="true">/</span><button type="button" data-lang="vi" aria-pressed="false">VI</button>
      </div>
    </div>
  </nav>
  <main id="main">
${body}
  </main>
</div>
${footer(rel, wide)}
<script src="${rel}assets/site.js"></script>
${scripts.map((s) => `<script src="${rel}${s}"></script>`).join('\n')}
</body>
</html>
`;
}

function footer(rel, wide) {
  const hire = cv.profile.hire;
  return `<footer class="footer" id="contact">
  <div class="container${wide ? ' container--wide' : ''}">
    <section class="hire" aria-labelledby="h-hire">
      <div>
        ${bi('h2', hire.title, 'class="hire__title" id="h-hire"')}
        ${bi('p', hire.text, 'class="hire__text"')}
      </div>
      <div class="hire__actions">
        ${bi('a', { en: 'Send an email', vi: 'Gửi email' }, `class="btn" href="mailto:${C.email}"`)}
        ${bi('a', { en: 'View CV', vi: 'Xem CV' }, `class="btn btn--line" href="${rel}${CV_FILES[MAIN_TRACK]}"`)}
      </div>
    </section>
    <div class="footer__colophon">
      <span>© 2026 ${en(cv.profile.name)}</span>
      <ul class="nav__links">
        <li><a href="mailto:${C.email}">${C.email}</a></li>
        <li><a href="${C.github}">GitHub</a></li>
        <li><a href="${C.linkedin}">LinkedIn</a></li>
        <li><a href="${rel}${CV_FILES.ml}" data-vi="CV (ML / AI)">CV (ML / AI)</a></li>
        <li><a href="${rel}${CV_FILES.swe}" data-vi="CV (Software Engineer)">CV (Software Engineer)</a></li>
      </ul>
    </div>
  </div>
</footer>`;
}

/* ---------- home ---------- */
function heroFlow() {
  const cfg = cv.home.heroFlow;
  const src = flows[cfg.project].flows.find((f) => f.id === cfg.flow);
  const flow = JSON.parse(JSON.stringify(src));
  flow.id = 'hero-' + flow.id;
  flow.nodes.forEach((n) => { const at = cfg.layout[n.id]; if (at) { n.col = at[0]; n.row = at[1]; } if (cfg.layoutNarrow?.[n.id]) n.narrow = cfg.layoutNarrow[n.id]; });
  return flow;
}

function workRow(p) {
  const st = STATUS[p.status || 'code'];
  const fig = p.figure
    ? `<span class="figure__value">${p.figure.value}</span>${bi('span', p.figure.label, 'class="figure__label"')}`
    : '';
  if (p.image) {
    return `      <li class="row row--photo">
        <div class="row__main">
          <h3 class="row__title">${bi('a', p.name, `href="projects/?p=${p.id}"`)} ${bi('span', st, 'class="row__status"')}</h3>
          ${bi('p', p.summary, 'class="row__summary"')}
          <p class="stack">${p.stack.map((s) => `<span>${esc(s)}</span>`).join('')}</p>
          <div class="row__figure">${fig}</div>
        </div>
        <figure class="row__photo">
          <img src="${p.image.src}" width="${p.image.width}" height="${p.image.height}" loading="lazy" alt="${esc(en(p.image.alt))}">
          ${bi('figcaption', p.image.caption)}
        </figure>
      </li>`;
  }
  return `      <li class="row">
        <div class="row__main">
          <h3 class="row__title">${bi('a', p.name, `href="projects/?p=${p.id}"`)} ${bi('span', st, 'class="row__status"')}</h3>
          ${bi('p', p.summary, 'class="row__summary"')}
          <p class="stack">${p.stack.map((s) => `<span>${esc(s)}</span>`).join('')}</p>
        </div>
        <div class="row__figure">${fig}</div>
        <span class="row__go" aria-hidden="true">→</span>
      </li>`;
}

// the lead project: pipeline photo plus its confusion matrices, drawn as real tables
function matrix(m, classes) {
  const heads = classes.map((c) => `<th scope="col">${bi('span', c)}</th>`).join('');
  const rows = m.counts.map((row, i) => {
    const n = row.reduce((a, b) => a + b, 0);
    const cells = n
      ? row.map((v, k) => {
        const pct = Math.round((v / n) * 100);
        return `<td${k === i ? ' class="is-hit"' : ''} style="--v:${pct}%" title="${v} / ${n}">${pct || '<span class="visually-hidden">0</span>'}</td>`;
      }).join('')
      : bi('td', { en: 'no samples', vi: 'không có mẫu' }, 'class="is-none" colspan="6"');
    return `<tr>${bi('th', classes[i], 'scope="row"')}${cells}</tr>`;
  }).join('\n            ');
  return `        <figure class="matrix">
          <figcaption><span class="figure__value">${m.value}</span> <span class="matrix__unit">Macro-F1</span>${bi('b', m.title, 'class="matrix__title"')}</figcaption>
          <table>
            <thead><tr><td></td>${heads}</tr></thead>
            <tbody>
            ${rows}
            </tbody>
          </table>
          ${bi('p', m.text, 'class="matrix__text"')}
        </figure>`;
}

function featureBlock(f) {
  const p = projects.find((x) => x.id === f.project);
  return `    <article class="feature" aria-labelledby="h-feature">
      <div class="feature__top">
        <div>
          <h3 class="feature__title" id="h-feature">${bi('a', p.name, `href="projects/?p=${p.id}"`)} ${bi('span', STATUS[p.status || 'code'], 'class="row__status"')}</h3>
          ${bi('p', p.summary, 'class="row__summary"')}
          <p class="stack">${p.stack.map((s) => `<span>${esc(s)}</span>`).join('')}</p>
          ${bi('a', { en: 'See how it works →', vi: 'Xem cách hoạt động →' }, `class="link-quiet feature__more" href="projects/?p=${p.id}"`)}
        </div>
        <figure class="feature__photo">
          <img src="${f.image.src}" width="${f.image.width}" height="${f.image.height}" loading="lazy" alt="${esc(en(f.image.alt))}">
          ${bi('figcaption', f.image.caption)}
        </figure>
      </div>
      <div class="feature__matrices">
${f.matrices.map((m) => matrix(m, f.classes)).join('\n')}
      </div>
      ${bi('p', f.note, 'class="feature__note"')}
    </article>`;
}

function home() {
  const rel = '';
  const P = cv.profile;
  const hp = projects.find((p) => p.id === cv.home.heroFlow.project);
  const selected = cv.home.selected.filter((id) => id !== cv.home.feature.project).map((id) => projects.find((p) => p.id === id));
  const body = `
  <header class="intro" id="top">
    <div class="intro__text">
      <p class="intro__eyebrow"><b>${en(P.name)}</b> ${bi('span', P.eyebrow)}</p>
      ${bi('h1', P.headline, 'class="intro__title"')}
      ${bi('p', P.intro, 'class="intro__lede"')}
      <div class="intro__actions">
        ${bi('a', { en: 'See my work', vi: 'Xem dự án' }, 'class="btn" href="projects/"')}
        ${bi('a', { en: 'Get in touch', vi: 'Liên hệ' }, 'class="btn btn--line" href="#contact"')}
      </div>
      <p class="intro__status">${bi('span', P.status, 'class="intro__open"')}<span aria-hidden="true"> · </span>${bi('span', P.graduation)}<span aria-hidden="true"> · </span>${bi('span', { en: 'Based in Ho Chi Minh City', vi: 'Sống tại TP. Hồ Chí Minh' })}</p>
    </div>
    <aside class="panel intro__panel" id="heroPanel" aria-label="${esc(en(hp.name))} request flow">
      <div class="panel__head"><span class="panel__title" id="heroFlowTitle" data-name="${esc(en(hp.name))}"><b>${esc(en(hp.name))}</b> request flow</span><span class="panel__counter" id="heroCounter"></span></div>
      <div class="panel__canvas" id="heroCanvas" tabindex="0"></div>
      <ol class="log" id="heroLog" aria-label="Log"></ol>
      <a class="panel__foot link-quiet" href="projects/?p=${hp.id}" data-vi="Xem từng bước →">Step through it →</a>
    </aside>
    <script type="application/json" id="hero-flow-data">${JSON.stringify(heroFlow()).replace(/</g, '\\u003c')}</script>
  </header>

  <section class="numbers" aria-label="In numbers">
    <dl class="figures">
${cv.highlights.map((h) => `      <div>${bi('dt', h.label, 'class="figure__label"')}<dd style="margin:0"><a class="figure__value" href="projects/?p=${h.project}">${h.value}</a></dd></div>`).join('\n')}
    </dl>
  </section>

  <section class="section" id="experience" aria-labelledby="h-exp">
    <div class="section__bar">${bi('h2', { en: 'Where I\'ve worked', vi: 'Nơi tôi đã làm' }, 'class="section__title" id="h-exp"')}
      ${bi('a', { en: 'Full experience →', vi: 'Xem đầy đủ →' }, 'class="link-quiet" href="experience/"')}</div>
    <ul class="jobs">
${cv.experience.map((x) => `      <li>${bi('span', pick(x.role, MAIN_TRACK), 'class="jobs__role"')}${bi('span', x.org, 'class="jobs__org"')}${bi('span', x.period, 'class="jobs__when"')}</li>`).join('\n')}
    </ul>
  </section>

  <section class="section" id="work" aria-labelledby="h-work">
    <div class="section__bar">${bi('h2', { en: 'Selected work', vi: 'Dự án tiêu biểu' }, 'class="section__title" id="h-work"')}
      ${bi('a', { en: `All ${projects.length} projects →`, vi: `Tất cả ${projects.length} dự án →` }, 'class="link-quiet" href="projects/"')}</div>
${featureBlock(cv.home.feature)}
    <ol class="rows">
${selected.map(workRow).join('\n')}
    </ol>
  </section>`;
  return page({ rel, path: 'home', title: en(cv.profile.name), body, wide: true, scripts: ['assets/pipeline-flow.js', 'assets/home.js'],
    desc: { en: 'Ly Tong Minh, AI engineer and full-stack developer in Ho Chi Minh City. Computer vision, Vietnamese NLP and OCR, with the services around them.', vi: 'Lý Tông Minh, kỹ sư AI và lập trình viên full-stack tại TP. Hồ Chí Minh. Thị giác máy tính, NLP và OCR tiếng Việt, cùng các dịch vụ xung quanh.' } });
}

/* ---------- experience ---------- */
function experience() {
  const rel = '../';
  const body = `
  <header class="page-head">
    ${bi('h1', { en: 'Experience', vi: 'Kinh nghiệm' })}
    ${bi('p', { en: 'Research on model reliability, production computer vision at a robotics company, and where it started: building websites.', vi: 'Nghiên cứu độ tin cậy của mô hình, thị giác máy tính chạy thật ở một công ty robot, và điểm bắt đầu: làm website.' })}
  </header>
  <section class="section" aria-labelledby="h-roles">
    <h2 class="visually-hidden" id="h-roles">Roles</h2>
    <ol class="timeline">
${cv.experience.map((x, i) => `      <li class="timeline__entry${i === 0 ? ' timeline__entry--current' : ''}">
        <div class="timeline__when">${bi('span', x.period, 'class="mono"')}${bi('span', x.type)}<br>${bi('span', x.location)}</div>
        <div>
          ${bi('h3', x.org, 'class="timeline__org"')}
          ${bi('p', pick(x.role, MAIN_TRACK), 'class="timeline__role"')}
          ${x.title ? bi('p', x.title, 'class="timeline__role" style="font-style:italic"') : ''}
          <ul>
${x.bullets.map((b) => `            ${bi('li', b)}`).join('\n')}
          </ul>
        </div>
      </li>`).join('\n')}
    </ol>
  </section>
  <section class="section" aria-labelledby="h-edu">
    <div class="section__head">${bi('h2', { en: 'Education', vi: 'Học vấn' }, 'class="section__title" id="h-edu"')}</div>
    <ol class="timeline">
${cv.education.map((e) => `      <li class="timeline__entry">
        <div class="timeline__when">${bi('span', e.period, 'class="mono"')}</div>
        <div>${bi('h3', e.org, 'class="timeline__org"')}<p class="timeline__role">${bi('span', e.degree)}, GPA ${e.gpa}</p></div>
      </li>`).join('\n')}
    </ol>
  </section>
  <section class="section" aria-labelledby="h-skills">
    <div class="section__head">${bi('h2', { en: 'Tools I use', vi: 'Công cụ tôi dùng' }, 'class="section__title" id="h-skills"')}</div>
    <dl class="skills">
${cv.skills.map((s) => `      ${bi('dt', s.group)}<dd>${s.items.map((i) => (typeof i === 'string' ? esc(i) : bi('span', i))).join(', ')}</dd>`).join('\n')}
    </dl>
  </section>
  <section class="section" id="story" aria-labelledby="h-story">
    <div class="section__head">${bi('h2', { en: 'Selected through application screening', vi: 'Được chọn qua vòng hồ sơ' }, 'class="section__title" id="h-story"')}
      ${bi('p', { en: 'Two places that moved my application forward.', vi: 'Hai nơi đã chọn hồ sơ của tôi để đi tiếp.' }, 'class="section__intro"')}</div>
    <div class="story">
${cv.story.map((s) => `      <div class="story-item">
        ${bi('p', s.text)}
        <a class="proof" href="${rel}${s.image.src}"><img src="${rel}${s.image.src}" width="${s.image.width}" height="${s.image.height}" loading="lazy" alt="${esc(en(s.image.alt))}"></a>
      </div>`).join('\n')}
    </div>
  </section>`;
  return page({ rel, path: 'experience', title: `Experience · ${en(cv.profile.name)}`, body,
    desc: { en: 'Experience of Ly Tong Minh: ML reliability research, AI and full-stack work at DeltaX Robotics, web development at InDMP.', vi: 'Kinh nghiệm của Lý Tông Minh: nghiên cứu độ tin cậy ML, AI và full-stack tại DeltaX Robotics, lập trình web tại InDMP.' } });
}

/* ---------- projects ---------- */
function projectsPage() {
  const rel = '../';
  const lead = LEAD.map((id) => projects.find((p) => p.id === id)).filter(Boolean);
  const rest = projects.filter((p) => !lead.includes(p));
  const listed = [...lead, ...rest];
  const data = {
    projects: listed.map((p) => ({ id: p.id, name: p.name, kind: p.kind, status: STATUS[p.status || 'code'], summary: p.summary,
      figure: p.figure || null, stack: p.stack, links: p.links })),
    flows
  };
  // text version for no-JS readers and search engines
  const noscript = listed.map((p) => {
    const f = flows[p.id] || { flows: [] };
    return `<section class="section"><h2 class="project__name">${esc(en(p.name))}</h2><p>${esc(en(p.summary))}</p>${f.flows.map((fl) => `<h3>${esc(en(fl.title))}</h3><ol>${fl.steps.map((s) => `<li>${esc(en(s.text))}</li>`).join('')}</ol>`).join('')}</section>`;
  }).join('\n');
  const body = `
  <header class="page-head">
    ${bi('h1', { en: 'How my projects work', vi: 'Các dự án của tôi chạy thế nào' })}
    ${bi('p', { en: 'Pick a project and follow one real request through it, step by step. Nodes, endpoints and log lines come from each project\'s code; timings show — until they are measured.', vi: 'Chọn một dự án và theo một request thật đi qua nó, từng bước. Node, endpoint và dòng log lấy từ code của từng dự án; thời gian hiện — cho đến khi được đo thật.' })}
  </header>
  <div class="picker">
    <div class="picker__tabs" id="picker-tabs" role="tablist" aria-label="Projects">
${listed.map((p, i) => `      ${bi('button', p.name, `type="button" role="tab" id="tab-${p.id}" data-project="${p.id}" aria-controls="project-view" aria-selected="${i === 0}"${rest.includes(p) ? ' data-more hidden' : ''}`)}`).join('\n')}
    </div>
    <button type="button" class="picker__more" id="pickerMore" aria-expanded="false" aria-controls="picker-tabs" data-more-en="${rest.length} more projects" data-more-vi="${rest.length} dự án khác" data-less-en="Show fewer" data-less-vi="Thu gọn">${rest.length} more projects</button>
  </div>
  <section class="project" id="project-view" role="tabpanel" aria-live="off"></section>
  <noscript>${noscript}</noscript>
  <script type="application/json" id="projects-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
  return page({ rel, path: 'projects', title: `How my projects work · ${en(cv.profile.name)}`, body, wide: true,
    scripts: ['assets/pipeline-flow.js', 'assets/projects.js'],
    desc: { en: 'Step-by-step request flows through Ly Tong Minh\'s projects, drawn from each project\'s code.', vi: 'Luồng request từng bước qua các dự án của Lý Tông Minh, vẽ từ code của từng dự án.' } });
}

/* ---------- CV (print) ---------- */
function cvPage(track) {
  const L = (v) => esc(en(v));
  const p = cv.profile;
  const exp = cv.experience.filter((x) => inTrack(x, track));
  const ordered = track === 'ml' ? exp : [exp.find((x) => x.id === 'deltax'), ...exp.filter((x) => x.id !== 'deltax')].filter(Boolean);
  const projs = projects.filter((x) => x.tracks && x.tracks.includes(track) && (x.featured || ['aireadcv', 'karaa'].includes(x.id)));
  const skills = cv.skills.filter((s) => inTrack(s, track));
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${L(p.name)} CV</title>
<link href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,400;6..72,500&family=Hanken+Grotesk:wght@400;500;600&family=IBM+Plex+Mono:wght@400&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../assets/tokens.css">
<style>
  @page { size: A4; margin: 13mm 14mm; }
  :root { --color-paper: #fff; }
  body { margin: 0; font: 400 9.6pt/1.42 var(--font-body); color: var(--color-ink); }
  h1 { font: 400 22pt/1 var(--font-display); margin: 0; letter-spacing: -0.01em; }
  .role { font-size: 10.5pt; color: var(--color-ink-2); margin: 2pt 0 4pt; }
  .contact { font-size: 8.6pt; color: var(--color-ink-2); }
  .contact a { color: inherit; text-decoration: none; }
  h2 { font: 600 8pt/1 var(--font-body); letter-spacing: 0.08em; text-transform: uppercase; color: var(--color-accent); margin: 11pt 0 4pt; padding-bottom: 3pt; border-bottom: 0.6pt solid var(--color-ink); }
  .item { margin-bottom: 6pt; break-inside: avoid; }
  .row { display: flex; justify-content: space-between; gap: 8pt; }
  .row b { font-weight: 600; }
  .meta { font-size: 8.6pt; color: var(--color-muted); white-space: nowrap; }
  .sub { color: var(--color-ink-2); font-size: 9pt; }
  ul { margin: 2pt 0 0; padding-left: 11pt; } li { margin-bottom: 1.5pt; }
  .fig { font-family: var(--font-display); color: var(--color-accent); font-size: 11pt; }
  .stack { font: 8pt var(--font-mono); color: var(--color-muted); }
  dl { display: grid; grid-template-columns: 26mm 1fr; gap: 2pt 8pt; margin: 0; } dt { font-weight: 600; } dd { margin: 0; }
  p { margin: 0; }
</style></head><body>
<h1>${L(p.name)}</h1>
<p class="role">${L(p.title[track])}</p>
<p class="contact">${L(C.location)} · ${esc(C.phone)} · <a href="mailto:${C.email}">${C.email}</a> · <a href="${C.github}">github.com/YaoMing-dev</a> · <a href="${C.linkedin}">linkedin.com/in/minhly-aiengineer</a> · <a href="${C.site}">yaoming-dev.github.io</a></p>
<h2>Summary</h2><p>${L(p.summary[track])}</p>
<h2>Experience</h2>
${ordered.map((x) => `<div class="item"><div class="row"><span><b>${x.id === 'research' ? 'Scientific Research: Reliable AI for Cashew Kernel Grading' : L(x.org)}</b></span><span class="meta">${L(x.period)}</span></div>
<div class="row sub"><span>${L(pick(x.role, track))}</span><span class="meta">${x.id === 'research' ? 'Van Lang University' : L(x.location)}</span></div>
<ul>${x.bullets.filter((b) => inTrack(b, track)).map((b) => `<li>${L(b)}</li>`).join('')}</ul></div>`).join('\n')}
<h2>Projects</h2>
${projs.map((x) => `<div class="item"><div class="row"><span><b>${L(x.name)}</b> · <span class="stack">${x.stack.slice(0, 6).map(esc).join(', ')}</span></span><span class="meta">${x.figure ? `<span class="fig">${x.figure.value}</span> ${L(x.figure.label)}` : (x.status === 'live' ? 'Live' : 'GitHub')}</span></div>
<ul>${(x.bullets || []).filter((b) => inTrack(b, track)).map((b) => `<li>${L(b)}</li>`).join('')}</ul></div>`).join('\n')}
<h2>Education</h2>
${cv.education.map((e) => `<div class="item"><div class="row"><span><b>${L(e.org)}</b>, ${L(e.degree)}; GPA ${e.gpa}</span><span class="meta">${L(e.period)}</span></div></div>`).join('')}
<h2>Technical skills</h2>
<dl>${skills.map((s) => `<dt>${L(s.group)}</dt><dd>${s.items.map((i) => esc(en(i))).join(', ')}</dd>`).join('')}</dl>
</body></html>`;
}

/* ---------- link preview card (1200x630) ---------- */
function ogCard() {
  const P = cv.profile;
  return `<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,400&family=Hanken+Grotesk:wght@400;600&family=IBM+Plex+Mono:wght@400&display=swap" rel="stylesheet">
<style>${readFileSync(join(ROOT, 'assets/tokens.css'), 'utf8')}
  body { margin: 0; width: 1200px; height: 630px; box-sizing: border-box; padding: 72px 80px 64px; display: flex; flex-direction: column; justify-content: space-between; background: var(--color-paper); color: var(--color-ink); font: 400 28px/1.4 var(--font-body); }
  p { margin: 0; } b { font-weight: 600; } span { color: var(--color-ink-2); }
  h1 { margin: 0; font: 400 104px/1.02 var(--font-display); letter-spacing: -0.015em; max-width: 11em; }
  .foot { display: flex; justify-content: space-between; border-top: 2px solid var(--color-ink); padding-top: 24px; font: 400 24px/1.4 var(--font-mono); }
  .foot b { color: var(--color-accent); font-weight: 400; }
</style></head><body>
<p><b>${esc(en(P.name))}</b> &nbsp;<span>${esc(en(P.eyebrow))}</span></p>
<h1>${esc(en(P.headline))}</h1>
<p class="foot"><b>${esc(C.site.replace('https://', ''))}</b><span>Computer vision · Vietnamese NLP · OCR</span></p>
</body></html>`;
}

/* ---------- write ---------- */
function out(rel, html) {
  const f = join(ROOT, rel);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, html);
  console.log('wrote', rel);
}
out('index.html', home());
out('experience/index.html', experience());
out('projects/index.html', projectsPage());
out('cv/ml.html', cvPage('ml'));
out('cv/swe.html', cvPage('swe'));

function findBrowser() {
  const browsers = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ];
  const exe = browsers.find((b) => existsSync(b));
  if (!exe) { console.error('No Chrome/Edge found.'); process.exit(1); }
  return exe;
}

if (process.argv.includes('--og')) {
  const exe = findBrowser();
  const tmp = mkdtempSync(join(tmpdir(), 'og-'));
  const shot = (name, w, h, html) => {
    const src = join(tmp, name + '.html');
    writeFileSync(src, html);
    execFileSync(exe, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--virtual-time-budget=5000',
      `--window-size=${w},${h}`, `--screenshot=${join(ROOT, 'assets', name)}`, pathToFileURL(src).href], { stdio: 'ignore' });
    console.log('drew', `assets/${name}`);
  };
  shot('og.png', 1200, 630, ogCard());
  shot('icon-180.png', 180, 180, `<!doctype html><style>body{margin:0}svg{display:block;width:180px;height:180px}</style>${readFileSync(join(ROOT, 'assets/icon.svg'), 'utf8').replace('rx="4"', '')}`);
  rmSync(tmp, { recursive: true, force: true });
}

if (process.argv.includes('--pdf')) {
  const exe = findBrowser();
  for (const track of ['ml', 'swe']) {
    const target = join(ROOT, CV_FILES[track]);
    execFileSync(exe, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--virtual-time-budget=5000',
      `--print-to-pdf=${target}`, pathToFileURL(join(ROOT, `cv/${track}.html`)).href], { stdio: 'ignore' });
    console.log('printed', CV_FILES[track]);
  }
}
