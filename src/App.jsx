import { useEffect, useMemo, useRef, useState } from "react";
import {
  AirplaneTilt, ArrowClockwise, ArrowLeft, ArrowRight, BookOpenText, Briefcase,
  CalendarBlank, Check, Code, CornersOut, Database, DownloadSimple, Eye, EyeSlash,
  File, FileCode, FileImage, FileText, FolderOpen, FolderSimple, Gear, GithubLogo,
  GitBranch, GitCommit, GraduationCap, Image, Lightbulb, Lock, MagicWand, PencilSimple,
  Plus, ShareNetwork, ShieldCheck, Sparkle, SquaresFour, Tag, TreeEvergreen, UploadSimple, UserCircle,
  X,
} from "@phosphor-icons/react";
import { COMMIT_TYPES, INITIAL_COMMITS, RELEASES, hydrateCommits, makeCommitId, sortCommits, storageKey } from "./data.js";
import {
  INITIAL_PROJECTS, INITIAL_README_STATE, RESUME_PROFILE, hydrateProjects, makeId, ownerStorageKey, projectStorageKey,
  readmeStorageKey, slugify,
} from "./productData.js";
import { apiRequest, importPublicGithubRepository } from "./api.js";

const topRoutes = [
  { path: "/", label: "概览", icon: SquaresFour },
  { path: "/timeline", label: "时间线", icon: GitCommit },
  { path: "/projects", label: "项目", icon: FolderSimple },
  { path: "/resume", label: "履历", icon: Briefcase },
  { path: "/release", label: "人生版本", icon: Tag },
];

const typeMeta = {
  Life: { color: "green", icon: TreeEvergreen }, Project: { color: "blue", icon: Code },
  Learning: { color: "blue", icon: BookOpenText }, Idea: { color: "amber", icon: Lightbulb },
  Experience: { color: "green", icon: Briefcase }, Travel: { color: "amber", icon: AirplaneTilt },
  Milestone: { color: "blue", icon: GraduationCap },
};
const typeLabels = { Life: "生活", Project: "项目", Learning: "学习", Idea: "想法", Experience: "经历", Travel: "旅行", Milestone: "里程碑" };
const tabType = { 全部: null, 里程碑: ["Milestone", "Life"], 项目与经历: ["Project", "Experience"], 想法: ["Idea"], 学习: ["Learning"] };

function loadJson(key, fallback) {
  try { const saved = localStorage.getItem(key); return saved ? JSON.parse(saved) : fallback; }
  catch { return fallback; }
}

function formatLongDate(dateString) {
  return new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${dateString}T00:00:00Z`));
}
function formatDateTime(value) {
  return new Intl.DateTimeFormat("zh-CN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}
function formatBytes(value = 0) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}
function normalizeText(value = "") {
  return String(value || "").replace(/\s+/g, " ").trim();
}
function dedupe(items = []) {
  const seen = new Set();
  return items
    .map((item) => normalizeText(item))
    .filter((item) => item && (seen.has(item.toLowerCase()) ? false : (seen.add(item.toLowerCase()), true)));
}
function cleanMarkdownLine(line = "") {
  return line
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[(.+?)\]\([^)]+\)/g, "$1")
    .replace(/[#>*_~]/g, "")
    .replace(/^\s*[-*+]\s+/, "")
    .trim();
}
function inferSummaryFromProfile(profile = {}) {
  const bullets = dedupe([
    ...(profile.responsibilities || []),
    ...(profile.key_design || []),
    ...(profile.interaction?.core_objects || []),
    ...(profile.evidence || []),
  ]).slice(0, 5);
  const summary = normalizeText(profile.one_liner || profile.background || profile.description || profile.idea);
  return { summary, highlights: bullets };
}
function inferSummaryFromReadme(readme = "") {
  const lines = String(readme).replace(/\r/g, "").split("\n").map((item) => item.trim());
  const summary = lines
    .map(cleanMarkdownLine)
    .find((line) => line.length > 20 && !line.startsWith("#") && !line.startsWith(">"));
  const highlights = dedupe(lines.flatMap((line) => {
    const list = line.match(/^\s*(?:[-*]|\d+\.)\s+(.+)$/);
    if (!list) return [];
    const text = cleanMarkdownLine(list[1]);
    return text ? [text] : [];
  })).slice(0, 5);
  return { summary: summary || "", highlights };
}
function inferSummaryFromFiles(files = []) {
  const safeFiles = Array.isArray(files) ? files.filter((file) => file && file.path) : [];
  if (!safeFiles.length) return { summary: "", highlights: [] };

  const parseCodeSignals = (file) => {
    if (!file.content || file.kind !== "code") return [];
    const lines = String(file.content).replace(/\r/g, "").split("\n").map((line) => normalizeText(line));
    const signalCandidates = lines
      .slice(0, 80)
      .map((line) => {
        const match = line.match(/^(?:export\s+)?(?:async\s+)?(?:function)\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/i)
          || line.match(/^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:async\s*)?(?:function|\()/i)
          || line.match(/^class\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/i)
          || line.match(/^def\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/i);
        if (!match) return null;
        return `${match[1]}(${file.path})`;
      })
      .filter(Boolean);
    return signalCandidates.slice(0, 2);
  };

  const kinds = safeFiles.reduce((memo, file) => {
    memo[file.kind] = (memo[file.kind] || 0) + 1;
    return memo;
  }, {});
  const languages = dedupe(safeFiles.map((file) => file.language).filter(Boolean));
  const keyEntries = safeFiles
    .filter((file) => /(^|\/)(index|app|main|server|worker|src|lib|api|components?)\.(jsx?|tsx?|py|go|js|ts)$/i.test(file.path))
    .slice(0, 3)
    .map((file) => file.path.split("/").pop());
  const codeSignals = safeFiles.filter((file) => file.kind === "code").flatMap(parseCodeSignals).slice(0, 4);
  const highlights = dedupe([
    safeFiles.length ? `该项目可见文件共 ${safeFiles.length} 个` : "",
    kinds.code ? `代码文件 ${kinds.code} 个` : "",
    kinds.markdown ? `文档文件 ${kinds.markdown} 个` : "",
    kinds.image ? `图片 ${kinds.image} 张` : "",
    languages.length ? `技术线索：${languages.slice(0, 3).join("、")}` : "",
    ...codeSignals.map((signal) => `代码结构线索：${signal}`),
    keyEntries.length ? `主要入口：${keyEntries.join("、")}` : "",
  ]).slice(0, 5);
  const languageText = languages.length ? `技术栈 ${languages.slice(0, 3).join("、")}` : "";
  const summary = languageText || `${safeFiles.length} 个文件构成的项目`;
  return { summary, highlights };
}
function deriveProjectDigest(project = {}) {
  const profileDigest = inferSummaryFromProfile(project.profileData || {});
  const readmeDigest = inferSummaryFromReadme(project.readme || project.description || "");
  const fileDigest = inferSummaryFromFiles(project.files || []);
  const summary = normalizeText(
    project.summary || profileDigest.summary || readmeDigest.summary || fileDigest.summary
  ) || "该项目正在持续补充中，核心目标与成果将持续更新。";
  const highlights = dedupe(project.highlights?.length ? project.highlights : [
    ...(profileDigest.highlights || []),
    ...(readmeDigest.highlights || []),
    ...(fileDigest.highlights || []),
  ]).slice(0, 5);
  const coverImage = project.coverImage || project.files?.find((file) => file.kind === "image")?.previewUrl;
  return { ...project, summary, highlights, coverImage };
}
function buildProjectDigest(projects = []) {
  return Array.isArray(projects) ? projects.filter((project) => !["prompt-notes", "hackathon"].includes(project?.slug)).map(deriveProjectDigest) : projects;
}
function currentRoute() {
  const legacy = window.location.hash.replace("#", "");
  if (legacy) {
    const map = { overview: "/", timeline: "/timeline", repository: "/projects", release: "/release" };
    if (map[legacy]) window.history.replaceState(null, "", map[legacy]);
  }
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path.startsWith("/projects/")) return { name: "project", slug: decodeURIComponent(path.slice(10)) };
  if (path === "/timeline") return { name: "timeline" };
  if (path === "/projects") return { name: "projects" };
  if (path === "/resume") return { name: "resume" };
  if (path === "/release") return { name: "release" };
  if (path === "/readme") return { name: "readme" };
  if (path === "/admin" || path === "/admin/projects") return { name: "admin-projects" };
  if (path === "/admin/readme") return { name: "admin-readme" };
  return { name: "overview" };
}
function navigate(path) {
  window.history.pushState(null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function AppHeader({ route, ownerMode, needsLogin, onOwnerToggle, onOpenSettings }) {
  const activePath = route.name === "overview" ? "/" : route.name === "project" ? "/projects" : `/${route.name}`;
  const enterFullscreen = () => document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.();
  return (
    <header className="app-header">
      <button className="brand" type="button" onClick={() => navigate("/")}><TreeEvergreen size={32} weight="fill" /><span>LIFE GIT</span></button>
      <nav className="top-nav" aria-label="主导航">
        {topRoutes.map(({ path, label, icon: Icon }) => <button className={`nav-item ${activePath === path ? "is-active" : ""}`} key={path} type="button" onClick={() => navigate(path)}><Icon size={23} /><span>{label}</span></button>)}
      </nav>
      <div className="header-actions">
        <button className={`owner-switch ${ownerMode ? "is-owner" : ""}`} type="button" onClick={onOwnerToggle} title={needsLogin ? "使用 GitHub 登录" : ownerMode ? "切换为访客预览" : "进入 Tulip 管理台"}><UserCircle size={21} /><span>{needsLogin ? "GitHub 登录" : ownerMode ? "管理中" : "访客"}</span></button>
        <button className="icon-button" aria-label="设置" title="设置" onClick={onOpenSettings} type="button"><Gear size={23} /></button>
        <button className="icon-button" aria-label="切换全屏" title="切换全屏" onClick={enterFullscreen} type="button"><CornersOut size={23} /></button>
      </div>
    </header>
  );
}

function Sidebar({ ownerMode, publicProjectCount }) {
  return (
    <aside className="sidebar">
      <button className="readme-title readme-button" type="button" onClick={() => navigate(ownerMode ? "/admin/readme" : "/readme")}><FileText size={17} /> /README.md <ArrowRight size={15} /></button><div className="sidebar-rule" />
      <section className="identity-block">
        <div className="bracket-label"><span>身份</span></div>
        <div className="profile-art-frame"><img src="/assets/tulip-pixel-portrait.png" alt="Tulip 像素风个人头像" /></div>
        <h2>Tulip</h2><strong>v2.9.0</strong><span>正在构建</span>
      </section>
      <div className="sidebar-rule" />
      <button className="sidebar-link" type="button" onClick={() => navigate("/projects")}><span>公开项目</span><strong><GitBranch size={24} /> main</strong><em>{publicProjectCount} 个可浏览案例</em></button>
      <div className="sidebar-rule" />
      <button className="sidebar-link" type="button" onClick={() => navigate("/timeline")}><span>当前章节</span><strong>第二章</strong><em>构建 · 学习 · 交付</em></button>
      <div className="sidebar-rule" />
      <button className="sidebar-link" type="button" onClick={() => navigate("/resume")}><span>公开履历</span><strong><Briefcase size={23} /> AI 产品</strong><em>教育 · 实习 · 项目</em></button>
      {ownerMode && <><div className="sidebar-rule" /><button className="sidebar-link admin-link" type="button" onClick={() => navigate("/admin/projects")}><span>私有区</span><strong><ShieldCheck size={23} /> Tulip 管理台</strong><em>导入、上传与发布</em></button></>}
      <div className="sidebar-rule" />
      <blockquote>我不是一个<br />完成品。<br />我是一段<br />版本历史。</blockquote>
      <div className="sidebar-version">LIFE GIT v2.9.0</div>
    </aside>
  );
}

function PageIntro({ eyebrow, title, description, action }) {
  return <div className="page-intro"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}

function ContributionGraph({ commits }) {
  const [selectedDate, setSelectedDate] = useState("2026-08-19");
  const cells = useMemo(() => {
    const byDate = commits.reduce((map, commit) => ({ ...map, [commit.date]: (map[commit.date] || 0) + 1 }), {});
    const start = new Date("2025-12-28T00:00:00Z"); const visibleUntil = new Date("2026-08-21T00:00:00Z");
    return Array.from({ length: 371 }, (_, index) => { const date = new Date(start); date.setUTCDate(start.getUTCDate() + index); const key = date.toISOString().slice(0, 10); const base = date > visibleUntil || !key.startsWith("2026") ? 0 : ((index * 17 + index * index * 7) % 19 < 9 ? (index % 3) + 1 : 0); return { key, count: byDate[key] || base }; });
  }, [commits]);
  const selected = cells.find((cell) => cell.key === selectedDate); const selectedCommits = commits.filter((commit) => commit.date === selectedDate);
  return <section className="contribution-panel" aria-label="人生贡献图"><div className="panel-heading"><h2>2026 年人生轨迹</h2><div className="legend"><span>活跃较少</span>{[0,1,2,3,4].map((level) => <i key={level} className={`level-${level}`} />)}<span>活跃较多</span></div></div><div className="month-labels">{["1月","2月","3月","4月","5月","6月","7月","8月","9月","10月","11月","12月"].map((month) => <span key={month}>{month}</span>)}</div><div className="heatmap-wrap"><div className="day-labels"><span>周一</span><span>周三</span><span>周五</span></div><div className="heatmap-grid">{cells.map((cell) => <button key={cell.key} type="button" className={`heat-cell level-${cell.count === 0 ? 0 : Math.min(4, cell.count)} ${selectedDate === cell.key ? "is-selected" : ""}`} aria-label={`${cell.key}：${cell.count} 次活动`} title={`${cell.key}：${cell.count} 次活动`} onClick={() => setSelectedDate(cell.key)} />)}</div></div>{selected && <div className="heatmap-tooltip" role="status"><strong>{formatLongDate(selectedDate)}</strong><span>{selectedCommits.length || selected.count} 次记录</span><em>{selectedCommits[0]?.title || (selected.count ? "人生继续向前。" : "安静的一天。")}</em></div>}</section>;
}

function TypeBadge({ type }) { const meta = typeMeta[type] || typeMeta.Life; return <span className={`type-badge type-${meta.color}`}>{typeLabels[type] || type}</span>; }
function CommitRow({ commit, newest, onOpen }) {
  return <button className={`commit-row ${newest ? "is-newest" : ""}`} type="button" onClick={() => onOpen(commit)}><span className="timeline-node" /><span className="commit-date"><strong>{formatLongDate(commit.date).replace(",", "")}</strong></span><span className="commit-copy"><strong>{commit.title}</strong><small>{commit.description}</small></span><code>{commit.id}</code><TypeBadge type={commit.type} /><time>{new Date(commit.createdAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false })}</time><ArrowRight size={18} className="row-arrow" /></button>;
}
function RecentCommits({ commits, onOpen }) {
  const [filter, setFilter] = useState("全部"); const visible = commits.filter((commit) => !tabType[filter] || tabType[filter].includes(commit.type)).slice(0, 5);
  return <section className="recent-section"><div className="section-toolbar"><h2><GitCommit size={27} /> 最近提交</h2><div className="filter-tabs" role="tablist">{Object.keys(tabType).map((tab) => <button key={tab} role="tab" aria-selected={filter === tab} className={filter === tab ? "is-active" : ""} onClick={() => setFilter(tab)} type="button">{tab}</button>)}</div></div><div className="commit-list">{visible.map((commit, index) => <CommitRow key={commit.id} commit={commit} newest={index === 0} onOpen={onOpen} />)}</div><button className="text-link center-link" type="button" onClick={() => navigate("/timeline")}>查看完整历史 <ArrowRight size={18} /></button></section>;
}

function ReleaseCard({ release = RELEASES[0], onOpen, compact = true }) {
  return <article className={`release-card ${compact ? "is-compact" : ""}`}><img className="tape-asset" src="/assets/release-tape.png" alt="" /><div className="release-card-heading">最新人生版本</div><div className="release-version"><Tag size={38} /><strong>{release.version}</strong></div><h3>— {release.title}</h3><dl><div><dt><CalendarBlank size={17} /> 发布于</dt><dd>{release.releasedOn}</dd></div><div><dt><GitCommit size={17} /> 提交数</dt><dd>{release.commits}</dd></div><div><dt><FileText size={17} /> 活跃天数</dt><dd>{release.activeDays}</dd></div></dl><div className="release-notes"><span>版本说明</span><p>{release.notes}</p></div><button className="text-link" type="button" onClick={onOpen}>查看版本 <ArrowRight size={18} /></button></article>;
}

function Overview({ commits, projects, publishedReadme, ownerMode, onNewCommit, onOpenCommit }) {
  const showcaseProjects = [...projects]
    .filter((project) => ownerMode || project.visibility === "public")
    .sort((a, b) => new Date(b.lastSyncedAt || 0) - new Date(a.lastSyncedAt || 0))
    .slice(0, 7);
  return <div className="overview-page page-enter"><PageIntro title="Tulip" description="我不是一个完成品。我是一段版本历史。" eyebrow="v2.9.0 · 当前版本" action={ownerMode ? <button className="pixel-button" type="button" onClick={onNewCommit}><Plus size={29} weight="bold" /> 提交</button> : null} /><ContributionGraph commits={commits} /><section className="profile-readme-strip"><div><span>/README.md</span><h2>你好，我是 Tulip</h2><p>{publishedReadme?.markdown.split("\n").find((line) => line && !line.startsWith("#"))}</p></div><button className="secondary-button" type="button" onClick={() => navigate("/readme")}>阅读自我介绍 <ArrowRight size={18} /></button></section><section className="featured-projects"><div className="section-toolbar"><h2><FolderOpen size={27} /> {showcaseProjects.length} 个项目精华</h2><button className="text-link" type="button" onClick={() => navigate("/projects")}>查看全部项目 <ArrowRight size={17} /></button></div><div className="project-card-grid">{showcaseProjects.map((project) => <ProjectCard key={project.id} project={project} />)}</div></section><div className="overview-lower"><RecentCommits commits={commits} onOpen={onOpenCommit} /><ReleaseCard onOpen={() => navigate("/release")} /></div></div>;
}

function ProjectCard({ project, ownerMode = false }) {
  const cover = project.coverImage || project.files?.find((file) => file.kind === "image")?.previewUrl;
  return (
    <button className="project-card" type="button" onClick={() => navigate(`/projects/${encodeURIComponent(project.slug)}`)}>
      {cover ? <img src={cover} alt={project.coverAlt || `${project.name} 封面`} /> : <div className="project-card-icon"><FolderOpen size={38} /></div>}
      <div className="project-card-copy">
        <div><span className={`visibility-dot ${project.visibility}`} /><small>{project.visibility === "public" ? "公开" : "私密"}</small></div>
        <h3>{project.name}</h3>
        <p>{project.summary || project.description}</p>
        {project.highlights?.length ? <ul className="project-highlights">{project.highlights.slice(0, 3).map((item) => <li key={item}>{item}</li>)}</ul> : null}
      </div>
      <ArrowRight size={19} />
    </button>
  );
}

function ProjectsPage({ projects, ownerMode }) {
  const visible = ownerMode ? projects : projects.filter((project) => project.visibility === "public");
  return <div className="page page-enter"><PageIntro eyebrow="LIFE PORTFOLIO" title="精选项目" description="这里记录我把想法变成真实产品的过程，也展示每一次尝试留下的成果。" action={ownerMode && <button className="pixel-button small" type="button" onClick={() => navigate("/admin/projects")}><Plus size={21} /> 导入项目</button>} /><div className="project-summary-bar"><div><FolderOpen size={26} /><span><strong>{visible.length}</strong><small>{ownerMode ? "全部项目" : "公开项目"}</small></span></div><div><FileText size={26} /><span><strong>{visible.filter((project) => Boolean(project.coverImage)).length}</strong><small>项目封面</small></span></div><div><FileText size={26} /><span><strong>{visible.reduce((count, project) => count + (project.summary ? 1 : 0), 0)}</strong><small>内容摘要</small></span></div></div><div className="project-card-grid large">{visible.map((project) => <ProjectCard key={project.id} project={project} ownerMode={ownerMode} />)}</div>{!visible.length && <div className="empty-state large">还没有公开项目。</div>}</div>;
}

function FileIcon({ kind, size = 19 }) { if (kind === "image") return <FileImage size={size} />; if (kind === "markdown") return <FileText size={size} />; if (kind === "code") return <FileCode size={size} />; if (kind === "blocked") return <Lock size={size} />; return <File size={size} />; }

function MarkdownView({ markdown = "" }) {
  const blocks = markdown.replace(/\r/g, "").split("\n"); const nodes = []; let list = [];
  const flush = () => { if (list.length) { nodes.push(<ul key={`list-${nodes.length}`}>{list.map((item, index) => <li key={index}>{renderInline(item)}</li>)}</ul>); list = []; } };
  blocks.forEach((line, index) => { if (/^[-*] /.test(line)) { list.push(line.slice(2)); return; } flush(); if (line.startsWith("### ")) nodes.push(<h3 key={index}>{renderInline(line.slice(4))}</h3>); else if (line.startsWith("## ")) nodes.push(<h2 key={index}>{renderInline(line.slice(3))}</h2>); else if (line.startsWith("# ")) nodes.push(<h1 key={index}>{renderInline(line.slice(2))}</h1>); else if (/^\d+\. /.test(line)) nodes.push(<p className="numbered" key={index}>{renderInline(line)}</p>); else if (line.trim()) nodes.push(<p key={index}>{renderInline(line)}</p>); }); flush(); return <div className="markdown-body">{nodes}</div>;
}
function ShareButton({ title, text, onToast }) {
  const share = async () => {
    const payload = { title, text, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(payload);
      else { await navigator.clipboard.writeText(window.location.href); onToast?.("链接已复制，可以直接分享"); }
    } catch (error) { if (error?.name !== "AbortError") onToast?.("暂时无法分享，请复制地址栏链接"); }
  };
  return <button className="share-button" type="button" onClick={share}><ShareNetwork size={18} /> 分享这页</button>;
}

function ProjectCaseStudy({ project, onToast }) {
  const data = project.profileData;
  if (!data) return null;
  const bullets = data.responsibilities || data.key_design || data.interaction?.core_objects || [];
  const evidence = data.evidence || [];
  return <section className="project-case-study"><header><div><span>CASE STUDY / VERIFIED NOTES</span><h2>{data.name}</h2></div><ShareButton title={data.name} text={data.one_liner || project.description} onToast={onToast} /></header><div className="case-study-lead"><strong>{data.one_liner}</strong><p>{data.background || data.description || data.idea}</p></div><div className="case-study-grid">{data.role && <article><span>我的角色</span><strong>{data.role}</strong></article>}{data.product_idea && <article><span>产品思路</span><p>{data.product_idea}</p></article>}{data.positioning && <article><span>方向</span><strong>{data.positioning}</strong></article>}{bullets.length > 0 && <article><span>关键工作</span><ul>{bullets.slice(0, 6).map((item) => <li key={item}>{item}</li>)}</ul></article>}</div>{evidence.length > 0 && <div className="evidence-strip"><span><ShieldCheck size={18} /> 能力与证据</span><div>{evidence.map((item) => <code key={item}>{item}</code>)}</div></div>}{(data.personal_takeaway || data.personal_meaning || data.why_i_like_it) && <blockquote>{data.personal_takeaway || data.personal_meaning || data.why_i_like_it}</blockquote>}<footer><span>来源：Tulip 个人资料导入文件</span><span>公开案例内容，不包含内部附件</span></footer></section>;
}
function renderInline(value) {
  const parts = String(value).split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, index) => part.startsWith("**") ? <strong key={index}>{part.slice(2,-2)}</strong> : part.startsWith("`") ? <code key={index}>{part.slice(1,-1)}</code> : part);
}

function ProjectDetailPage({ project, ownerMode, onUpdateProject, onToast }) {
  const isBmo = project.slug === "advx-bmo";
  const fallbackContext = isBmo ? {
    title: "Adventure X 2026 黑客松",
    dates: "2026.07.22–07.27",
    track: "Photon 赛道",
    role: "实体 Agent / 交互原型",
    description: "我们把 BMO 做成一个可以被触摸、被看见、也能在关键动作前征得确认的实体伙伴。项目重点不是堆叠功能，而是探索 Agent 如何从“理解”可靠地走到“行动”。",
  } : null;
  const fallbackGallery = isBmo ? [
    { src: "/assets/bmo-hackathon-device.jpg", alt: "Adventure X 黑客松现场的 BMO 实体原型", caption: "现场原型：把语音、屏幕和实体按键放进一个可交互的 BMO 外壳。" },
    { src: "/assets/bmo-hackathon-character.jpg", alt: "BMO 概念形象", caption: "概念形象：用熟悉而有情绪的角色感，降低人与 Agent 第一次互动的距离。" },
  ] : [];
  const cover = project.coverImage || project.files.find((file) => file.kind === "image")?.previewUrl;
  const summary = isBmo ? "这是我在 Adventure X 黑客松期间完成的 BMO 原型：把一个会听、会理解、会行动的 Agent 装进实体设备。它先通过语音理解意图，再在屏幕上让人确认，最后才执行消息或其他操作。" : project.summary || "这个项目正在持续补充中。可继续添加关键目标、方法与结果。";
  const context = project.context || fallbackContext;
  const gallery = project.gallery?.length ? project.gallery : fallbackGallery;
  const highlights = project.highlights?.length
    ? project.highlights
    : inferSummaryFromReadme(project.readme || "").highlights;
  const toggleProject = () => { onUpdateProject({ ...project, visibility: project.visibility === "public" ? "private" : "public" }); onToast(project.visibility === "public" ? "项目已转为私密" : "项目已发布"); };
  return (
    <div className="page project-detail-page page-enter">
      <button className="back-link" type="button" onClick={() => navigate("/projects")}><ArrowLeft size={17} /> 返回项目</button>
      <PageIntro eyebrow="项目作品" title={project.name} description={summary} action={ownerMode && <div className="project-owner-actions"><button className={`pixel-button small ${project.visibility === "public" ? "published" : ""}`} type="button" onClick={toggleProject}>{project.visibility === "public" ? <EyeSlash size={19} /> : <Eye size={19} />}{project.visibility === "public" ? "转为私密" : "发布项目"}</button></div>} />
      <div className="project-share-row"><ShareButton title={project.name} text={project.summary || project.description} onToast={onToast} /></div>
      {context && <section className="project-context"><div className="project-context-heading"><span>现场项目 / HACKATHON</span><h2>{context.title}</h2></div><div className="project-context-grid"><div><span>时间</span><strong>{context.dates}</strong></div><div><span>赛道</span><strong>{context.track}</strong></div><div><span>作品形态</span><strong>{context.role}</strong></div></div><p>{context.description}</p></section>}
      <section className="project-detail-summary">
        <div className="project-detail-cover">
          {cover ? <img src={cover} alt={project.coverAlt || `${project.name} 封面`} /> : <FolderOpen size={64} />}
        </div>
        <article>
          <span className={`visibility-dot ${project.visibility}`}>{project.visibility === "public" ? "公开" : "私密"}</span>
          {ownerMode && <p className="project-detail-meta">当前展示：项目摘要与关键成果（不展示源码树）</p>}
      <h2>项目摘要</h2>
      <p>{summary}</p>
      {!!highlights?.length && (
        <ul className="project-detail-highlights">
          {highlights.slice(0, 4).map((item) => <li key={item}>{item}</li>)}
        </ul>
      )}
      <div className="project-case-actions"><code>版本快照：{project.headSha}</code></div>
      </article>
      </section>
      {gallery.length > 0 && <section className="project-gallery"><header><div><span>现场记录 / PROCESS</span><h2>{project.galleryTitle || "过程与结果"}</h2></div><p>{project.galleryDescription || "项目过程中留下的过程图、实验记录与结果截图。"}</p></header><div className="project-gallery-grid">{gallery.map((photo) => <figure key={photo.src}><img src={photo.src} alt={photo.alt} /><figcaption>{photo.caption}</figcaption></figure>)}</div></section>}
      <ProjectCaseStudy project={project} onToast={onToast} />
      {project.sourceType === "github" && project.readme && <section className="project-readme-section"><header><div><span>README / GITHUB</span><h2><FileText size={25} /> 项目 README</h2></div><p>这份内容跟着仓库一起更新，每两个月同步一次。</p></header><div className="project-readme-body"><MarkdownView markdown={project.readme} /></div></section>}
      <section className="project-detail-section"><h2><Image size={21} /> 项目状态</h2><p>最近同步：{formatDateTime(project.lastSyncedAt)} · 可见性：{project.visibility === "public" ? "公开" : "私密"}。</p></section>
      </div>
  );
}

function TimelinePage({ commits, ownerMode, onOpenCommit, onNewCommit }) {
  const [filter, setFilter] = useState("全部"); const filtered = commits.filter((commit) => filter === "全部" || commit.type === filter); const years = filtered.reduce((groups, commit) => ({ ...groups, [commit.date.slice(0,4)]: [...(groups[commit.date.slice(0,4)] || []), commit] }), {});
  return <div className="page page-enter"><PageIntro eyebrow="分支 / main" title="人生时间线" description="每一次提交都会留下轨迹。点击主线节点，打开完整记录。" action={ownerMode ? <button className="pixel-button small" type="button" onClick={onNewCommit}><Plus size={22} /> 提交</button> : null} /><div className="timeline-controls">{["全部", ...COMMIT_TYPES].map((type) => <button key={type} className={filter === type ? "is-active" : ""} type="button" onClick={() => setFilter(type)}>{type === "全部" ? type : typeLabels[type]}</button>)}</div><div className="year-groups">{Object.entries(years).sort(([a],[b]) => b.localeCompare(a)).map(([year, items]) => <section className="year-group" key={year}><h2>{year}</h2><div className="timeline-full-list">{items.map((commit) => { const Icon = typeMeta[commit.type]?.icon || GitCommit; return <button className="timeline-entry" type="button" key={commit.id} onClick={() => onOpenCommit(commit)}><span className="timeline-full-node"><Icon size={18} /></span><time>{formatLongDate(commit.date).replace(`, ${year}`, "")}</time><span><strong>{commit.title}</strong><small>{commit.description}</small></span><TypeBadge type={commit.type} /><code>{commit.id}</code><ArrowRight size={19} /></button>; })}</div></section>)}</div></div>;
}

function ReleasePage() { const [selected, setSelected] = useState(RELEASES[0]); return <div className="page page-enter"><PageIntro eyebrow="版本历史" title="人生版本" description="版本不会替代过去，它只解释我发生了哪些变化。" /><div className="release-page-grid"><div className="version-picker">{RELEASES.map((release) => <button type="button" key={release.version} className={selected.version === release.version ? "is-active" : ""} onClick={() => setSelected(release)}><span>{release.version}</span><strong>{release.title}</strong><small>{release.range}</small><ArrowRight size={18} /></button>)}</div><ReleaseCard release={selected} compact={false} onOpen={() => {}} /><section className="major-changes"><span>主要变化</span><h2>{selected.version} 发生了什么</h2>{selected.changes.map((change) => <div key={change}><Check size={20} weight="bold" /><span>{change}</span></div>)}</section></div></div>; }

function PublicReadmePage({ readme }) {
  return <div className="page readme-page page-enter"><PageIntro eyebrow="/README.md" title="关于 Tulip" description="这是我当前的自我介绍。它会随项目、学习与人生提交继续演进。" /><article className="readme-document"><header><FileText size={21} /><strong>README.md</strong><span>v{readme?.version || 1}</span><time>{readme?.publishedAt ? formatDateTime(readme.publishedAt) : ""}</time></header><MarkdownView markdown={readme?.markdown || "# Tulip"} /><footer><GitCommit size={18} /><span>这份自我介绍由 Tulip 确认后发布。</span></footer></article></div>;
}

function ResumePage() {
  const profile = RESUME_PROFILE;
  return <div className="page resume-page page-enter">
    <PageIntro eyebrow="PUBLIC PROFILE / BUILDER" title={`${profile.displayName} · ${profile.englishName}`} description={profile.summary} action={<div className="resume-page-actions"><ShareButton title={`${profile.displayName} · ${profile.englishName}`} text={profile.summary} /><a className="secondary-button resume-github-link" href="https://github.com/tulip627722-byte" target="_blank" rel="noreferrer"><GithubLogo size={19} /> GitHub 主页</a></div>} />
    <div className="resume-hero imported-profile-hero"><div><span>HELLO, I BUILD THINGS</span><h2>{profile.headline}</h2><blockquote>{profile.tagline}</blockquote><p>{profile.longIntro}</p></div><div className="resume-skill-cloud">{profile.skills.slice(0, 16).map((skill) => <span key={skill}>{skill}</span>)}</div></div>
    <section className="resume-section"><div className="resume-section-title"><Sparkle size={27} /><div><span>PERSONALITY</span><h2>我是怎样的人</h2></div></div><div className="profile-trait-grid">{profile.traits.map((trait) => <article key={trait.name}><strong>{trait.name}</strong><p>{trait.description}</p></article>)}</div><div className="working-style-list">{profile.workingStyle.map((item) => <span key={item}><Check size={16} weight="bold" />{item}</span>)}</div><blockquote className="self-definition">{profile.selfDefinition}</blockquote></section>
    <section className="resume-section"><div className="resume-section-title"><GraduationCap size={27} /><div><span>EDUCATION</span><h2>教育经历</h2></div></div><article className="education-card"><header><strong>{profile.education.school}</strong><time>{profile.education.period}</time></header><h3>{profile.education.program}</h3><p>{profile.education.detail}</p>{profile.education.meaning && <blockquote>{profile.education.meaning}</blockquote>}</article></section>
    <section className="resume-section"><div className="resume-section-title"><Briefcase size={27} /><div><span>EXPERIENCE</span><h2>实习经历</h2></div></div><div className="experience-list rich-experience-list">{profile.experiences.map((experience) => <article key={experience.company}><header><div><strong>{experience.company}</strong><span>{experience.role} · {experience.positioning}</span></div><time>{experience.period}</time></header><h3>{experience.oneLiner}</h3><p>{experience.summary}</p>{experience.projects.length > 0 && <div className="experience-projects">{experience.projects.map((project) => <div key={project.name}><strong>{project.name}</strong><p>{project.description}</p>{project.evidence.length > 0 && <ul>{project.evidence.slice(0, 5).map((item) => <li key={item}>{item}</li>)}</ul>}</div>)}</div>}<ul>{experience.points.map((point) => <li key={point}>{point}</li>)}</ul><blockquote>{experience.takeaway}</blockquote></article>)}</div></section>
    <section className="resume-section"><div className="resume-section-title"><Code size={27} /><div><span>BACKGROUND</span><h2>技术与产品背景</h2></div></div><div className="technical-background-grid">{profile.technicalBackground.map((area) => <article key={area.title}><span>{area.title}</span><p>{area.description}</p><div>{area.keywords.map((keyword) => <code key={keyword}>{keyword}</code>)}</div></article>)}</div></section>
    <section className="resume-section"><div className="resume-section-title"><Sparkle size={27} /><div><span>SELECTED WORK</span><h2>项目与成果</h2></div></div><div className="resume-highlight-grid">{profile.highlights.map((highlight) => <article key={highlight.title}><span>{highlight.meta}</span><h3>{highlight.title}</h3><p>{highlight.detail}</p></article>)}</div></section>
    <section className="resume-section"><div className="resume-section-title"><Tag size={27} /><div><span>SKILLS</span><h2>能力地图</h2></div></div><div className="skill-group-grid">{profile.skillGroups.map((group) => <article key={group.category}><strong>{group.category}</strong><div>{group.items.map((item) => <span key={item}>{item}</span>)}</div></article>)}</div></section>
    <section className="resume-section public-contact-section"><div className="resume-section-title"><ShareNetwork size={27} /><div><span>LET'S CONNECT</span><h2>公开联系</h2></div></div><p>如果你想聊 AI 产品、Agent、硬件或一起做个 Prototype，可以通过下面的公开账号找到我。</p><div className="contact-links">{profile.contact.taraUrl ? <a href={profile.contact.taraUrl} target="_blank" rel="noreferrer">TARA 384874 <ArrowRight size={17} /></a> : <span className="contact-placeholder">TARA 384874</span>}{profile.contact.xiaohongshuUrl ? <a href={profile.contact.xiaohongshuUrl} target="_blank" rel="noreferrer">小红书 428816610 <ArrowRight size={17} /></a> : <span className="contact-placeholder">小红书 428816610</span>}</div></section><footer className="resume-source-note"><ShieldCheck size={21} /><span>已按个人资料文件导入公开内容；内部文件名、手机号与引用标记没有进入网页。README 新内容仍是待确认草稿。</span></footer>
  </div>;
}

function createLocalReadmeDraft(projects, commits, versions) {
  const publicProjects = projects.filter((project) => project.visibility === "public"); const recent = commits.slice(0, 3); const projectLines = publicProjects.map((project) => `- **${project.name}** — ${project.description}`).join("\n"); const skillSet = [...new Set(publicProjects.flatMap((project) => project.technologies))].slice(0, 8);
  const markdown = `# 你好，我是 Tulip\n\n我喜欢把模糊的想法变成可以被使用、被验证的产品。这里记录我正在构建什么，以及这些经历如何改变我。\n\n## 此刻正在做\n\n${recent.map((commit) => `- ${commit.title}：${commit.description}`).join("\n")}\n\n## 代表项目\n\n${projectLines || "还没有公开项目。"}\n\n## 能力与证据\n\n${skillSet.length ? `我在这些项目里持续使用：${skillSet.join("、")}。` : "我正在通过真实项目积累能力证据。"}\n\n## 我如何构建\n\n先保留原始记录，再构建小原型，最后用真实使用证据调整方向。\n\n## 正在探索\n\n让 AI 成为整理经历的助手，但不让它替我改写事实。`;
  return { id: makeId("readme"), version: Math.max(...versions.map((version) => version.version), 0) + 1, status: "draft", createdAt: new Date().toISOString(), publishedAt: null, generationMode: "local-preview", markdown, sourceRefs: [...publicProjects.map((project) => `project:${project.slug}`), ...recent.map((commit) => `commit:${commit.id}`)] };
}

function AdminReadmePage({ projects, commits, readmeState, onChange, onToast }) {
  const published = readmeState.versions.find((item) => item.id === readmeState.publishedId) || readmeState.versions[0]; const draft = readmeState.versions.find((item) => item.id === readmeState.draftId); const [draftText, setDraftText] = useState(draft?.markdown || ""); const [generating, setGenerating] = useState(false); useEffect(() => setDraftText(draft?.markdown || ""), [draft?.id, draft?.markdown]);
  const generate = async () => { setGenerating(true); let next; try { const payload = await apiRequest("/api/profile/readme/generate", { method: "POST", body: JSON.stringify({ force: false }) }); next = payload.version; if (payload.unchanged && next.status === "published") { onToast("项目与人生记录没有变化，已发布版本仍是最新"); setGenerating(false); return; } onToast(payload.unchanged ? "已打开尚未处理的草稿" : "AI 已根据最新资料生成草稿"); } catch { next = createLocalReadmeDraft(projects, commits, readmeState.versions); onToast("未配置 AI 服务，已生成可交互的本地草稿预览"); } const exists = readmeState.versions.some((item) => item.id === next.id); onChange({ ...readmeState, draftId: next.id, versions: exists ? readmeState.versions.map((item) => item.id === next.id ? next : item) : [next, ...readmeState.versions] }); setGenerating(false); };
  const saveDraft = async () => { if (!draft) return; try { await apiRequest(`/api/profile/readme/versions/${draft.id}`, { method: "PATCH", body: JSON.stringify({ markdown: draftText }) }); } catch { /* Local preview persists below. */ } onChange({ ...readmeState, versions: readmeState.versions.map((item) => item.id === draft.id ? { ...item, markdown: draftText } : item) }); onToast("草稿已保存"); };
  const rejectDraft = async () => { if (!draft) return; try { await apiRequest(`/api/profile/readme/versions/${draft.id}`, { method: "DELETE" }); } catch { /* Local preview persists below. */ } onChange({ ...readmeState, draftId: null, versions: readmeState.versions.filter((item) => item.id !== draft.id) }); onToast(`README v${draft.version} 草稿已拒绝`); };
  const publish = async () => { if (!draft) return; const now = new Date().toISOString(); try { await apiRequest(`/api/profile/readme/versions/${draft.id}/publish`, { method: "POST", body: "{}" }); } catch { /* Local preview persists below. */ } onChange({ ...readmeState, publishedId: draft.id, draftId: null, versions: readmeState.versions.map((item) => item.id === draft.id ? { ...item, status: "published", markdown: draftText, publishedAt: now } : item.id === readmeState.publishedId ? { ...item, status: "superseded" } : item) }); onToast(`README v${draft.version} 已发布`); };
  const restore = async (version) => { let next; try { const payload = await apiRequest(`/api/profile/readme/versions/${version.id}/restore`, { method: "POST", body: "{}" }); next = payload.version; } catch { next = { ...version, id: makeId("readme"), version: Math.max(...readmeState.versions.map((item) => item.version)) + 1, status: "draft", createdAt: new Date().toISOString(), publishedAt: null, generationMode: "rollback" }; } onChange({ ...readmeState, draftId: next.id, versions: [next, ...readmeState.versions] }); onToast(`已从 v${version.version} 创建恢复草稿`); };
  return <div className="page admin-readme-page page-enter"><PageIntro eyebrow="TULIP / PRIVATE" title="我的 README" description="AI 只辅助更新这份自我介绍。项目中的 README 永远保持 GitHub 原文。" action={<button className="pixel-button small" type="button" disabled={generating} onClick={generate}>{generating ? <ArrowClockwise className="spin" size={20} /> : <MagicWand size={20} />}{generating ? "分析中…" : "检测变化并更新"}</button>} /><div className="readme-safety-note"><ShieldCheck size={24} /><div><strong>事实优先</strong><p>只使用已公开项目、Life Commit 和你手动确认的资料。敏感文件不会进入生成上下文。</p></div></div>{draft ? <><div className="readme-compare"><section><header><span>当前已发布</span><strong>v{published.version}</strong></header><div className="compare-scroll"><MarkdownView markdown={published.markdown} /></div></section><section className="draft-pane"><header><span>新草稿</span><strong>v{draft.version} · {draft.generationMode === "local-preview" ? "本地预览" : "AI"}</strong></header><textarea aria-label="README 草稿" value={draftText} onChange={(event) => setDraftText(event.target.value)} /><footer><button className="secondary-button danger-action" type="button" onClick={rejectDraft}>拒绝草稿</button><button className="secondary-button" type="button" onClick={saveDraft}><PencilSimple size={18} /> 保存草稿</button><button className="pixel-button small published" type="button" onClick={publish}><Check size={19} /> 确认发布</button></footer></section></div><div className="source-evidence"><span>本次使用的信息来源</span><div>{draft.sourceRefs.map((ref) => <code key={ref}>{ref}</code>)}</div></div></> : <div className="readme-current"><article className="readme-document"><header><FileText size={21} /><strong>已发布 README</strong><span>v{published.version}</span></header><MarkdownView markdown={published.markdown} /></article><aside><Sparkle size={32} /><h2>没有待审核草稿</h2><p>点击“检测变化并更新”，系统会比较当前项目与提交，只在有新资料时生成草稿。</p></aside></div>}<section className="readme-history"><div className="section-toolbar"><h2><GitBranch size={25} /> README 版本历史</h2><span>{readmeState.versions.length} 个版本</span></div>{readmeState.versions.filter((item) => item.status !== "draft").map((version) => <div key={version.id}><span className="timeline-node" /><strong>v{version.version}</strong><span>{version.status === "published" ? "当前版本" : "历史版本"}</span><time>{formatDateTime(version.publishedAt || version.createdAt)}</time><button type="button" onClick={() => restore(version)}>恢复为草稿</button></div>)}</section></div>;
}

function AdminProjectsPage({ projects, commits, onImport, onUpdateProject, onMigrate, onToast }) {
  const [importOpen, setImportOpen] = useState(false); const totalFiles = projects.reduce((count, project) => count + project.files.length, 0);
  const sync = async (project) => { try { await apiRequest(`/api/projects/${project.id}/sync`, { method: "POST", body: "{}" }); onToast("已开始同步"); } catch { onUpdateProject({ ...project, lastSyncedAt: new Date().toISOString() }); onToast("本地预览中无法访问 GitHub App；已保留当前快照"); } };
  return <div className="page admin-page page-enter"><PageIntro eyebrow="TULIP / PRIVATE" title="项目管理台" description="在这里连接 GitHub、补充项目资料，再决定哪些内容对外发布。" action={<button className="pixel-button small" type="button" onClick={() => setImportOpen(true)}><GithubLogo size={21} /> 连接 GitHub</button>} /><div className="admin-stats"><div><FolderOpen size={28} /><strong>{projects.length}</strong><span>项目</span></div><div><FileCode size={28} /><strong>{totalFiles}</strong><span>文件索引</span></div><div><Eye size={28} /><strong>{projects.filter((project) => project.visibility === "public").length}</strong><span>已公开</span></div><div><GitCommit size={28} /><strong>{commits.length}</strong><span>Life Commits</span></div></div><div className="migration-card"><Database size={30} /><div><strong>现有 Demo 数据</strong><p>将当前浏览器里的 {commits.length} 条 Life Commit 准备为服务端迁移数据。</p></div><button className="secondary-button" type="button" onClick={onMigrate}>一键迁移</button></div><section className="admin-project-list"><header><span>项目</span><span>来源</span><span>状态</span><span>可见性</span><span /></header>{projects.map((project) => <div key={project.id}><button className="admin-project-name" type="button" onClick={() => navigate(`/projects/${project.slug}`)}><FolderOpen size={21} /><span><strong>{project.name}</strong><small>{project.files.length} 个文件</small></span></button><span>{project.sourceType === "github" ? <><GithubLogo size={18} /> GitHub</> : <><UploadSimple size={18} /> 上传</>}</span><span className={`sync-pill ${project.syncStatus}`}><span />{project.syncStatus === "synced" ? "已同步" : "本地"}</span><button className="visibility-button" type="button" onClick={() => onUpdateProject({ ...project, visibility: project.visibility === "public" ? "private" : "public" })}>{project.visibility === "public" ? <Eye size={16} /> : <Lock size={16} />}{project.visibility === "public" ? "公开" : "私密"}</button><button className="icon-button" type="button" aria-label={`同步 ${project.name}`} onClick={() => sync(project)}><ArrowClockwise size={19} /></button></div>)}</section>{importOpen && <ImportProjectModal onClose={() => setImportOpen(false)} onImport={(project) => { onImport(project); setImportOpen(false); }} onToast={onToast} />}</div>;
}

function Modal({ title, children, onClose, className = "" }) { return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className={`modal ${className}`} role="dialog" aria-modal="true" aria-label={title}><header><div><span>/life-git</span><h2>{title}</h2></div><button type="button" onClick={onClose} aria-label="关闭"><X size={24} /></button></header>{children}</section></div>; }

function ImportProjectModal({ onClose, onImport, onToast }) {
  const [url, setUrl] = useState(""); const [visibility, setVisibility] = useState("private"); const [busy, setBusy] = useState(false); const installationId = new URLSearchParams(window.location.search).get("installation");
  const installGithubApp = async () => { try { const payload = await apiRequest("/api/github/install", { method: "POST", body: "{}" }); window.location.assign(payload.url); } catch { onToast("本地预览无需安装 GitHub App；可以直接导入公开仓库"); } };
  const submit = async (event) => { event.preventDefault(); setBusy(true); try { let project; try { const payload = await apiRequest("/api/projects/import", { method: "POST", body: JSON.stringify({ githubUrl: url, visibility, installationId }) }); project = deriveProjectDigest(payload.project); } catch { const { repository, files, readme } = await importPublicGithubRepository(url); project = deriveProjectDigest({ id: makeId("project"), slug: slugify(repository.name), name: repository.name, description: repository.description || "导入自 GitHub 的项目", sourceType: "github", githubUrl: repository.html_url, repoFullName: repository.full_name, defaultBranch: repository.default_branch, headSha: files[0]?.sha?.slice(0,7) || "imported", visibility, syncStatus: "synced", lastSyncedAt: new Date().toISOString(), technologies: repository.language ? [repository.language] : [], readme, files }); onToast("使用 GitHub 公开 API 完成本地导入；部署后可换为 GitHub App 私有仓库授权"); } onImport(project); } catch (error) { onToast(error.message); } finally { setBusy(false); } };
  return <Modal title="导入 GitHub 项目" onClose={onClose} className="import-modal"><form onSubmit={submit}><div className="github-app-note"><GithubLogo size={32} /><div><strong>{installationId ? "GitHub App 已连接" : "只读 GitHub 连接"}</strong><p>{installationId ? `安装 ${installationId} 已授权，可导入所选私有仓库。` : "不会修改原仓库或回写 README。部署后通过 GitHub App 只授权你选择的仓库。"}</p></div>{!installationId && <button className="secondary-button" type="button" onClick={installGithubApp}>选择仓库</button>}</div><label>GitHub 仓库地址<input autoFocus value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://github.com/owner/repository" required /></label><fieldset><legend>导入后可见性</legend><div className="visibility-options"><button type="button" className={visibility === "private" ? "is-active" : ""} onClick={() => setVisibility("private")}><Lock size={20} /><span><strong>先保持私密</strong><small>检查文件后再发布</small></span></button><button type="button" className={visibility === "public" ? "is-active" : ""} onClick={() => setVisibility("public")}><Eye size={20} /><span><strong>公开项目</strong><small>文件仍需单独标记为公开</small></span></button></div></fieldset><footer><button type="button" className="secondary-button" onClick={onClose}>取消</button><button className="pixel-button small" type="submit" disabled={busy}>{busy ? <ArrowClockwise className="spin" size={19} /> : <GithubLogo size={19} />}{busy ? "正在读取…" : "导入仓库"}</button></footer></form></Modal>;
}

function CommitModal({ onClose, onSave }) {
  const titleRef = useRef(null); const [form, setForm] = useState({ title: "", rawContent: "", type: "Life", date: "2026-08-21", tags: "" }); const [saving, setSaving] = useState(false); useEffect(() => titleRef.current?.focus(), []); const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const submit = (event) => { event.preventDefault(); if (!form.title.trim() || !form.rawContent.trim()) return; setSaving(true); window.setTimeout(() => { const now = new Date().toISOString(); onSave({ id: makeCommitId(), title: form.title.trim(), description: form.rawContent.trim(), rawContent: form.rawContent.trim(), type: form.type, date: form.date, tags: form.tags.split(",").map((tag) => tag.trim()).filter(Boolean), createdAt: now, updatedAt: now, enrichment: null }); }, 300); };
  return <Modal title="新建提交" onClose={onClose} className="commit-modal"><form onSubmit={submit}><label>发生了什么？<input ref={titleRef} value={form.title} onChange={(event) => update("title", event.target.value)} placeholder="写下一个清晰的标题" required /></label><label>原始记录<textarea value={form.rawContent} onChange={(event) => update("rawContent", event.target.value)} placeholder="用自己的话写下今天发生了什么。" required /></label><fieldset><legend>类型</legend><div className="type-options">{COMMIT_TYPES.map((type) => <button key={type} type="button" className={form.type === type ? "is-active" : ""} onClick={() => update("type", type)}>{typeLabels[type]}</button>)}</div></fieldset><div className="form-row"><label>日期<input type="date" value={form.date} onChange={(event) => update("date", event.target.value)} required /></label><label>标签<input value={form.tags} onChange={(event) => update("tags", event.target.value)} placeholder="AI, 产品" /></label></div><div className="raw-note"><Database size={18} /><span>原始内容会先保存。AI 永远不会覆盖它。</span></div><footer><button type="button" className="secondary-button" onClick={onClose}>取消</button><button type="submit" className="pixel-button small" disabled={saving}>{saving ? "保存中…" : "提交"}</button></footer></form></Modal>;
}
function CommitDetail({ commit, onClose }) { return <Modal title="提交详情" onClose={onClose} className="detail-modal"><div className="commit-detail"><div className="detail-hash"><GitCommit size={26} /><span>commit</span><code>{commit.id}</code></div><h2>{commit.title}</h2><div className="detail-meta"><TypeBadge type={commit.type} /><span>{formatLongDate(commit.date)}</span></div><section><span>原始记录</span><p>{commit.rawContent}</p></section><div className="detail-tags">{commit.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div><div className="detail-status"><Check size={18} weight="bold" /> 原始记录已完整保留</div></div></Modal>; }

function SettingsModal({ ownerMode, onOwnerToggle, commits, projects, onClose, onReset }) {
  const exportData = () => { const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), commits, projects }, null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = "life-git-export.json"; anchor.click(); URL.revokeObjectURL(url); };
  return <Modal title="仓库设置" onClose={onClose}><div className="settings-content"><div><Database size={26} /><span><strong>{ownerMode ? "Tulip 管理模式" : "公开访客预览"}</strong><small>本地预览使用浏览器存储；部署后切换为 D1 与 R2。</small></span></div><button type="button" onClick={onOwnerToggle}><UserCircle size={21} /> {ownerMode ? "切换为访客预览" : "进入 Tulip 管理台"}</button><button type="button" onClick={exportData}><DownloadSimple size={21} /> 导出完整产品数据</button><button type="button" className="danger-action" onClick={onReset}>恢复产品示例数据</button></div></Modal>;
}

export function App() {
  const [route, setRoute] = useState(currentRoute); const [commits, setCommits] = useState(() => hydrateCommits(loadJson(storageKey, null))); const [projects, setProjects] = useState(() => buildProjectDigest(hydrateProjects(loadJson(projectStorageKey, null)))); const [readmeState, setReadmeState] = useState(() => loadJson(readmeStorageKey, INITIAL_README_STATE)); const [ownerMode, setOwnerMode] = useState(() => loadJson(ownerStorageKey, false));
  const [serverState, setServerState] = useState({ available: false, owner: false, githubConfigured: false, aiConfigured: false }); const [newCommitOpen, setNewCommitOpen] = useState(false); const [selectedCommit, setSelectedCommit] = useState(null); const [settingsOpen, setSettingsOpen] = useState(false); const [toast, setToast] = useState(""); const orderedCommits = useMemo(() => sortCommits(commits), [commits]); const publishedReadme = readmeState.versions.find((item) => item.id === readmeState.publishedId) || readmeState.versions[0];
  useEffect(() => { const onPop = () => setRoute(currentRoute()); window.addEventListener("popstate", onPop); return () => window.removeEventListener("popstate", onPop); }, []);
  useEffect(() => { let active = true; (async () => { try { const sessionResponse = await fetch("/api/session", { headers: { accept: "application/json" } }); if (!(sessionResponse.headers.get("content-type") || "").includes("application/json")) return; const session = await sessionResponse.json().catch(() => ({})); if (!active) return; const authenticated = sessionResponse.ok && Boolean(session.owner); setServerState({ available: true, owner: authenticated, githubConfigured: Boolean(session.githubConfigured), aiConfigured: Boolean(session.aiConfigured) }); setOwnerMode(authenticated); const [projectsResponse, profileResponse, versionsResponse] = await Promise.all([fetch(authenticated ? "/api/projects" : "/api/public/projects", { headers: { accept: "application/json" } }), fetch("/api/public/profile", { headers: { accept: "application/json" } }), authenticated ? fetch("/api/profile/readme/versions", { headers: { accept: "application/json" } }) : Promise.resolve(null)]); const projectPayload = await projectsResponse.json(); const profilePayload = await profileResponse.json(); if (!active) return; if (Array.isArray(projectPayload.projects) && projectPayload.projects.length) setProjects(buildProjectDigest(projectPayload.projects)); if (Array.isArray(profilePayload.commits) && profilePayload.commits.length) setCommits(profilePayload.commits); if (versionsResponse?.ok) { const versionPayload = await versionsResponse.json(); const versions = versionPayload.versions || []; if (versions.length) { const published = versions.find((item) => item.status === "published"); const draft = versions.find((item) => item.status === "draft"); setReadmeState({ publishedId: published?.id || versions[0].id, draftId: draft?.id || null, sourceFingerprint: draft?.sourceFingerprint || published?.sourceFingerprint || "", versions }); } } else if (profilePayload.readme) setReadmeState({ publishedId: profilePayload.readme.id, draftId: null, sourceFingerprint: profilePayload.readme.sourceFingerprint || "", versions: [profilePayload.readme] }); } catch { /* Vite local preview intentionally uses browser data. */ } })(); return () => { active = false; }; }, []);
  useEffect(() => { localStorage.setItem(storageKey, JSON.stringify(commits)); }, [commits]);
  useEffect(() => { try { localStorage.setItem(projectStorageKey, JSON.stringify(projects)); } catch { setToast("浏览器存储空间不足，大图片只会保留在当前会话"); } }, [projects]);
  useEffect(() => { localStorage.setItem(readmeStorageKey, JSON.stringify(readmeState)); }, [readmeState]); useEffect(() => { localStorage.setItem(ownerStorageKey, JSON.stringify(ownerMode)); }, [ownerMode]); useEffect(() => { if (!toast) return undefined; const timeout = window.setTimeout(() => setToast(""), 3600); return () => window.clearTimeout(timeout); }, [toast]);
  const saveCommit = (commit) => { setCommits((current) => [commit, ...current]); setNewCommitOpen(false); navigate("/"); setToast(`已提交 ${commit.id} · ${commit.title}`); };
  const updateProject = (updated) => { setProjects((current) => { const previous = current.find((item) => item.id === updated.id); if (serverState.available && serverState.owner && previous) { if (previous.visibility !== updated.visibility) apiRequest(`/api/projects/${updated.id}`, { method: "PATCH", body: JSON.stringify({ visibility: updated.visibility }) }).catch(() => setToast("项目可见性未能写入服务端")); const previousFiles = new Map(previous.files.map((file) => [file.path, file])); for (const file of updated.files) { const before = previousFiles.get(file.path); if (before && before.visibility !== file.visibility) apiRequest(`/api/projects/${updated.id}/files`, { method: "PATCH", body: JSON.stringify({ path: file.path, visibility: file.visibility }) }).catch(() => setToast("文件可见性未能写入服务端")); if (!before && ["code", "markdown", "image"].includes(file.kind)) { const isDataUrl = file.kind === "image" && file.previewUrl?.startsWith("data:"); const content = isDataUrl ? file.previewUrl.split(",")[1] : file.content || ""; const contentType = isDataUrl ? file.previewUrl.slice(5, file.previewUrl.indexOf(";")) : file.kind === "markdown" ? "text/markdown" : "text/plain"; apiRequest(`/api/projects/${updated.id}/uploads`, { method: "POST", body: JSON.stringify({ path: file.path, content, contentType, encoding: isDataUrl ? "base64" : "utf8" }) }).catch(() => setToast(`文件 ${file.path} 未能上传到服务端`)); } } } return current.map((project) => project.id === updated.id ? deriveProjectDigest(updated) : project); }); };
  const toggleOwner = () => { if (serverState.available && !serverState.owner) { if (serverState.githubConfigured) window.location.assign("/api/auth/github/start"); else setToast("公开主页已上线；Tulip 管理登录将在配置 GitHub App 后开放"); return; } setOwnerMode((current) => !current); if (ownerMode && route.name.startsWith("admin")) navigate("/"); };
  const migrate = async () => { try { const result = await apiRequest("/api/migrate/local", { method: "POST", body: JSON.stringify({ commits, projects, readmeState }) }); setToast(`已迁移 ${result.commits ?? commits.length} 条提交、${result.projects ?? projects.length} 个项目`); } catch { setToast("本地预览已生成迁移数据；部署并绑定 D1/R2 后即可写入服务端"); } }; const reset = () => { setCommits(INITIAL_COMMITS); setProjects(buildProjectDigest(INITIAL_PROJECTS)); setReadmeState(INITIAL_README_STATE); setSettingsOpen(false); setToast("产品示例数据已恢复"); };
  const project = route.name === "project" ? projects.find((item) => item.slug === route.slug && (ownerMode || item.visibility === "public")) : null; let page;
  if (route.name === "overview") page = <Overview commits={orderedCommits} projects={projects} publishedReadme={publishedReadme} ownerMode={ownerMode} onNewCommit={() => setNewCommitOpen(true)} onOpenCommit={setSelectedCommit} />; else if (route.name === "timeline") page = <TimelinePage commits={orderedCommits} ownerMode={ownerMode} onOpenCommit={setSelectedCommit} onNewCommit={() => setNewCommitOpen(true)} />; else if (route.name === "projects") page = <ProjectsPage projects={projects} ownerMode={ownerMode} />; else if (route.name === "project") page = project ? <ProjectDetailPage project={project} ownerMode={ownerMode} onUpdateProject={updateProject} onToast={setToast} /> : <div className="page not-found"><Lock size={45} /><h1>项目不存在或尚未公开</h1><button className="secondary-button" type="button" onClick={() => navigate("/projects")}>返回项目</button></div>; else if (route.name === "resume") page = <ResumePage />; else if (route.name === "release") page = <ReleasePage />; else if (route.name === "readme") page = <PublicReadmePage readme={publishedReadme} />; else if (route.name === "admin-projects" && ownerMode) page = <AdminProjectsPage projects={projects} commits={commits} onImport={(item) => setProjects((current) => [deriveProjectDigest(item), ...current])} onUpdateProject={updateProject} onMigrate={migrate} onToast={setToast} />; else if (route.name === "admin-readme" && ownerMode) page = <AdminReadmePage projects={projects} commits={orderedCommits} readmeState={readmeState} onChange={setReadmeState} onToast={setToast} />; else page = <PublicReadmePage readme={publishedReadme} />;
  return <div className="app-shell"><AppHeader route={route} ownerMode={ownerMode} needsLogin={serverState.available && !serverState.owner && serverState.githubConfigured} onOwnerToggle={toggleOwner} onOpenSettings={() => setSettingsOpen(true)} /><Sidebar ownerMode={ownerMode} publicProjectCount={projects.filter((item) => item.visibility === "public").length} /><main className="main-content">{page}</main>{ownerMode && <button className="floating-commit" type="button" onClick={() => setNewCommitOpen(true)} aria-label="新建提交"><Plus size={25} weight="bold" /></button>}{newCommitOpen && <CommitModal onClose={() => setNewCommitOpen(false)} onSave={saveCommit} />}{selectedCommit && <CommitDetail commit={selectedCommit} onClose={() => setSelectedCommit(null)} />}{settingsOpen && <SettingsModal ownerMode={ownerMode} onOwnerToggle={toggleOwner} commits={orderedCommits} projects={projects} onClose={() => setSettingsOpen(false)} onReset={reset} />}{toast && <div className="toast"><Check size={19} weight="bold" /> {toast}</div>}</div>;
}
