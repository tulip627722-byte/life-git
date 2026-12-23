#!/usr/bin/env node
/**
 * 从 GitHub 拉取精选仓库的最新信息，生成 src/content/github-sync.json，
 * 并把仓库里的过程图下载到 public/assets/github/。
 *
 * 用法：npm run sync:github
 * 环境变量：GITHUB_TOKEN（可选；GitHub Actions 中自动提供，可提高 API 速率限制）
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG_PATH = path.join(ROOT, "scripts", "github-sync.config.json");
const OUTPUT_PATH = path.join(ROOT, "src", "content", "github-sync.json");
const ASSET_DIR = path.join(ROOT, "public", "assets", "github");

const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
const headers = {
  Accept: "application/vnd.github+json",
  "User-Agent": "life-git-sync",
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
};

async function api(urlPath, accept) {
  const response = await fetch(`https://api.github.com${urlPath}`, {
    headers: accept ? { ...headers, Accept: accept } : headers,
  });
  if (!response.ok) throw new Error(`${urlPath} -> ${response.status} ${response.statusText}`);
  return response;
}

async function apiJson(urlPath) {
  return (await api(urlPath)).json();
}

function extensionOf(filePath) {
  const match = filePath.toLowerCase().match(/\.(png|jpe?g|webp|gif)$/);
  return match ? `.${match[1] === "jpeg" ? "jpg" : match[1]}` : "";
}

async function writeIfChanged(filePath, buffer) {
  try {
    const current = await fs.readFile(filePath);
    if (current.equals(buffer)) return false;
  } catch {
    /* 文件不存在，直接写入 */
  }
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, buffer);
  return true;
}

async function syncProject(owner, project, options = {}) {
  const maxImageKB = Number(options.maxImageKB) || 900;
  const maxGalleryImages = Number(options.maxGalleryImages) || 3;
  const repoPath = `/repos/${owner}/${project.repo}`;
  const repo = await apiJson(repoPath);
  const branch = repo.default_branch || "main";

  let headSha = "";
  try {
    headSha = (await apiJson(`${repoPath}/commits/${encodeURIComponent(branch)}`)).sha || "";
  } catch {
    headSha = "";
  }

  let readme = "";
  try {
    readme = await (await api(`${repoPath}/readme`, "application/vnd.github.raw")).text();
  } catch {
    readme = "";
  }

  const gallery = [];
  const wantedImages = Array.isArray(project.gallery) ? project.gallery.slice(0, maxGalleryImages) : [];
  const downloaded = [];
  for (const [index, image] of wantedImages.entries()) {
    const ext = extensionOf(image.path);
    if (!ext) continue;
    const rawPath = image.path.split("/").map(encodeURIComponent).join("/");
    const response = await fetch(`https://raw.githubusercontent.com/${owner}/${project.repo}/${branch}/${rawPath}`, {
      headers: { "User-Agent": "life-git-sync" },
    });
    if (!response.ok) {
      console.warn(`  ! 跳过图片 ${image.path}（HTTP ${response.status}）`);
      continue;
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > maxImageKB * 1024) {
      console.warn(`  ! 跳过图片 ${image.path}（${Math.round(buffer.length / 1024)}KB，超过 ${maxImageKB}KB）`);
      continue;
    }
    const fileName = `${project.slug}-${index + 1}${ext}`;
    await writeIfChanged(path.join(ASSET_DIR, fileName), buffer);
    downloaded.push(fileName);
    gallery.push({
      src: `/assets/github/${fileName}`,
      alt: image.alt || `${project.slug} 过程图 ${index + 1}`,
      caption: image.caption || "",
    });
  }

  const technologies = [repo.language, ...(repo.topics || [])]
    .filter(Boolean)
    .filter((item, index, list) => list.indexOf(item) === index)
    .slice(0, 8);

  return {
    downloaded,
    entry: {
      repo: repo.full_name,
      htmlUrl: repo.html_url,
      description: repo.description || "",
      defaultBranch: branch,
      headSha,
      pushedAt: repo.pushed_at,
      language: repo.language || "",
      topics: repo.topics || [],
      technologies,
      readme: readme.slice(0, 20000),
      gallery,
    },
  };
}

async function readExisting() {
  try {
    return JSON.parse(await fs.readFile(OUTPUT_PATH, "utf8"));
  } catch {
    return { projects: {} };
  }
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  const owner = config.owner;
  const previous = await readExisting();
  const nextProjects = { ...(previous.projects || {}) };
  const failed = [];
  const managedFiles = new Set();

  for (const project of config.projects || []) {
    process.stdout.write(`同步 ${project.repo} …\n`);
    try {
      const { entry, downloaded } = await syncProject(owner, project, config);
      nextProjects[project.slug] = entry;
      downloaded.forEach((fileName) => managedFiles.add(fileName));
      console.log(`  ✓ ${entry.repo} @ ${entry.headSha.slice(0, 7) || "unknown"} · ${entry.gallery.length} 张图`);
    } catch (error) {
      failed.push(`${project.repo}: ${error.message}`);
      console.warn(`  ! ${project.repo} 同步失败，保留上一次的数据`);
      const previousEntry = previous.projects?.[project.slug];
      if (previousEntry?.gallery) {
        previousEntry.gallery.forEach((image) => managedFiles.add(path.basename(image.src)));
      }
    }
  }

  // 清理配置里已经不用的旧图片
  try {
    const existingFiles = await fs.readdir(ASSET_DIR);
    for (const fileName of existingFiles) {
      if (config.projects.some((project) => fileName.startsWith(`${project.slug}-`)) && !managedFiles.has(fileName)) {
        await fs.rm(path.join(ASSET_DIR, fileName));
      }
    }
  } catch {
    /* 还没有图片目录 */
  }

  const orderedProjects = {};
  for (const project of config.projects || []) {
    if (nextProjects[project.slug]) orderedProjects[project.slug] = nextProjects[project.slug];
  }

  // 内容没变就沿用上次的时间戳，避免每次定时任务都产生一个空提交
  const unchanged = JSON.stringify(previous.projects || {}) === JSON.stringify(orderedProjects);
  const output = {
    generatedAt: unchanged && previous.generatedAt ? previous.generatedAt : new Date().toISOString(),
    owner,
    projects: orderedProjects,
  };
  await writeIfChanged(OUTPUT_PATH, Buffer.from(`${JSON.stringify(output, null, 2)}\n`));

  console.log(`\n已生成 ${path.relative(ROOT, OUTPUT_PATH)}`);
  if (failed.length) {
    console.warn(`有 ${failed.length} 个仓库同步失败：`);
    failed.forEach((message) => console.warn(`  - ${message}`));
  }
}

await main();
