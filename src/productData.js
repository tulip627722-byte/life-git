import { IMPORTED_PROFILE, IMPORTED_PROJECTS, IMPORTED_README_MARKDOWN } from "./profileAdapter";
import githubSync from "./content/github-sync.json";

export const projectStorageKey = "life-git.projects.zh-cn.v5";
export const readmeStorageKey = "life-git.profile-readme.zh-cn.v6";
// Visitors are the safe default for a fresh/local preview; Tulip can enter management mode explicitly.
export const ownerStorageKey = "life-git.owner-demo.zh-cn.v2";

const githubOwner = "tulip627722-byte";

function rawUrl(repo, branch, path) {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `https://raw.githubusercontent.com/${githubOwner}/${repo}/${branch}/${encoded}`;
}

function githubFile(repo, branch, path, kind, language, size, sha, visibility = "public") {
  const url = rawUrl(repo, branch, path);
  return {
    path, kind, language, size, sha, visibility,
    ...(kind === "image" ? { previewUrl: url } : { remoteUrl: url }),
  };
}

const readmes = {
  bmo: `# advx-bmo — BMO (AdventureX 2026)

一个装进口袋的 BMO：Tuya T5AI-Board 负责面部、语音与触屏，Orange Pi 3B 作为常驻大脑。

仓库覆盖 AI 交易、Photon 消息、StepFun 电脑 Agent 和 LiberNovo 常驻 Agent 四个赛道。Photon 通过语音生成草稿，再由触屏完成发送、编辑或取消确认。

这是 Adventure X 团队项目的公开仓库快照，完整架构、交接和构建说明请查看 GitHub 原始 README。`,
  antiFomo: `# 反 FOMO

“这个 AI 名词值得我花时间学吗？”

用第一性原理从核心价值、应用前景和学习成本三个维度拆解 AI 技术热点，并给出投入学习、持续关注或暂时观望的判断。

项目包含分析接口、历史记录、认证、数据库与部署配置。`,
  coffee: `# Coffee Decision

面向选择困难的咖啡比价与健康决策工具。根据清醒、省钱或健身模式调整权重，横向比较多个平台，并用 AI 给出最终购买建议。`,
  promptReverse: `# Prompt Reverse

用于分析、逆向拆解和迭代提示词的 TypeScript 工具，包含分析与优化接口、预设模板以及交互式前端。`,
  college: `# My College Work

大学课程与实践项目归档，包括 Kinect v2 RGB-D 数据处理、绿植三维重建、数理综合、花样滑冰与创业课程资料。`,
  lifeGit: `# life-git

一个把 GitHub 仓库、README 与提交记录统一到同一条个人作品时间线上展示的轻量站点，支持公开/私密控制、文件级展示和生命周期追踪。`,
  loom: `# Loom

本地优先的多智能体桌面工作台，自带持久化 Agent 编排内核。

Planner、Executor、UI、Research、Reviewer 五个角色分工，计划与命令都需要人工审批，每个写任务跑在独立 Git worktree 里。`,
  multimodal: `# 多模态感知信息实时融合系统

把 ADT7880 毫米波雷达、视觉相机和 Livox MID-70 激光雷达接进同一条时间轴。

先做同步采集，再做外参标定和点云融合，最后用可复现实验验证精度与稳定性。`,
  plant: `# Kinect V2 植物三维重建与表型分析

用多视角 RGB-D 数据把一盆绿植重建成可测量的三维模型。

流程包括深度对齐、点云配准、TSDF 融合、Poisson 建面，以及株高、冠幅、叶面积等表型参数提取。`,
  rover: `# ROS 2 智能小车建图与导航

在 Gazebo 中搭建差速轮式机器人，用 slam_toolbox 建图，用 Nav2 完成定位、路径规划、避障与到达目标点。`,
  xunyi: `# 寻忆｜一颗珠珠，接住突然想起的话

面向老人与家庭的声音记忆产品。

老人通过手机挂绳上的声音记忆珠完成低门槛录音；回到手机后，App 把零散原声整理为可回听、可补充、可传承的家庭故事。

真声是主角，AI 负责整理；自动沉淀不等于自动分享。`,
  garden: `# 园光 · 园林日照分析工具

一个面向园林场地分析的纯前端小工具。

在平面图上标出建筑与乔木，按时间与太阳高度角计算阴影范围，直接看出哪块场地在什么时候有日照。`,
  pendulum: `# Inverted Pendulum Cart — STM32F103

基于 STM32F103RCT6、WHEELTEC D24A 四轮底盘与 WDD35D4 角位移传感器的一阶倒立摆。

已实现角度采样、2 ms 中断平衡环、编码器测速、LCD 本地调试与串口输出；手动扶到接近直立后，靠前后移动保持平衡。`,
  rfid: `# RFID 电子钱包

基于 STM32F103RC 与 YMC1501 高频读写器的 Mifare S50 电子钱包。

支持余额初始化、充值、扣款和查询，配合 128×128 SPI LCD 与三个按键完成全部操作。`,
  moisture: `# Moisture Meter Modbus Slave

用 STM32F103RC 模拟一台土壤湿度计，作为 Modbus RTU 从站挂在串口转以太网模块后面。

上位机通过 TCP 读取湿度与温度寄存器，支持功能码 03 与 06。`,
};

export const HOMEPAGE_PROJECT_SLUGS = [
  "multimodal-fusion",
  "loom",
  "xunyi",
  "plant-phenotyping",
  "ros2-rover",
  "inverted-pendulum",
  "garden-sunlight",
  "advx-bmo",
  "life-git",
  "prompt-reverse",
  "personal-following-pd",
  "my-college-work",
  "anti-fomo",
  "coffee-decision",
  "rfid-wallet",
  "moisture-meter",
];

const GITHUB_PROJECTS = [
  {
    id: "github-advx-bmo", slug: "advx-bmo", name: "Adventure X · BMO / Photon",
    description: "Adventure X 2026 黑客松 Photon 赛道项目：以 Tuya T5AI 与 Orange Pi 构建可触摸、可确认、可执行的实体 Agent。",
    summary: "这是我在 Adventure X 黑客松期间完成的 BMO 原型：把一个会听、会理解、会行动的 Agent 装进实体设备。它先通过语音理解意图，再在屏幕上让人确认，最后才执行消息或其他操作。",
    highlights: ["黑客松时间：2026.07.22–07.27", "主流程：语音识别 + Touch UI + 触发执行", "加入确认机制，减少误操作", "结合 Tuya T5AI、Orange Pi 与 Photon 消息编排"],
    context: {
      title: "Adventure X 2026 黑客松",
      dates: "2026.07.22–07.27",
      track: "Photon 赛道",
      role: "实体 Agent / 交互原型",
      description: "我们把 BMO 做成一个可以被触摸、被看见、也能在关键动作前征得确认的实体伙伴。项目重点不是堆叠功能，而是探索 Agent 如何从“理解”可靠地走到“行动”。",
    },
    gallery: [
      { src: "/assets/bmo-hackathon-device.jpg", alt: "Adventure X 黑客松现场的 BMO 实体原型", caption: "现场原型：把语音、屏幕和实体按键放进一个可交互的 BMO 外壳。" },
      { src: "/assets/bmo-hackathon-character.jpg", alt: "BMO 概念形象", caption: "概念形象：用熟悉而有情绪的角色感，降低人与 Agent 第一次互动的距离。" },
    ],
    galleryTitle: "从概念到实体原型",
    galleryDescription: "黑客松期间留下的 BMO 视觉与现场记录。",
    coverImage: "/assets/cover-bmo.jpg",
    coverAlt: "黑客松深夜桌面：BMO 实体机器人正在屏幕上弹出确认",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/advx-bmo`, repoFullName: `${githubOwner}/advx-bmo`, defaultBranch: "main", headSha: "ac2c249", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-07-25T10:19:23Z",
    technologies: ["C", "LVGL", "IoT", "Agent"], readme: readmes.bmo,
    files: [
      githubFile("advx-bmo", "main", "README.md", "markdown", "Markdown", 3991, "60ae00a"),
      githubFile("advx-bmo", "main", "BMO_HANDOFF.md", "markdown", "Markdown", 21012, "0b03b31"),
      githubFile("advx-bmo", "main", "app/src/app_photon.c", "code", "C", 15686, "333bfc2"),
      githubFile("advx-bmo", "main", "app/src/app_face.c", "code", "C", 12517, "912e405"),
      githubFile("advx-bmo", "main", "app/src/app_brain.c", "code", "C", 16157, "96e19e0"),
    ],
  },
  {
    id: "github-anti-fomo", slug: "anti-fomo", name: "Anti-FOMO",
    description: "用第一性原理判断 AI 技术是否值得投入学习，减少名词膨胀与热点焦虑。",
    summary: "我常被技术热点刷屏，项目最核心的价值是：把“是否值得学”拆成可复用判断框架，避免盲目跟风。",
    highlights: ["先判断需求价值再决定学习深度", "结合市场、成本和风险给出建议", "产出清晰的“继续/暂停/观察”决策结果"],
    coverImage: "/assets/cover-anti-fomo.jpg",
    coverAlt: "在热点气泡的岔路口，用指南针判断方向",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/Anti-fomo`, repoFullName: `${githubOwner}/Anti-fomo`, defaultBranch: "main", headSha: "caef0a3", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-05-12T14:11:48Z",
    technologies: ["Next.js", "TypeScript", "AI", "SQLite"], readme: readmes.antiFomo,
    files: [
      githubFile("Anti-fomo", "main", "README.md", "markdown", "Markdown", 4857, "2a52ce6"),
      githubFile("Anti-fomo", "main", "app/page.tsx", "code", "TypeScript", 12035, "ab9b983"),
      githubFile("Anti-fomo", "main", "app/api/analyze/route.ts", "code", "TypeScript", 15530, "c030a1a"),
      githubFile("Anti-fomo", "main", "lib/db.ts", "code", "TypeScript", 3572, "0c8679f"),
      githubFile("Anti-fomo", "main", "static/index.html", "code", "HTML", 41279, "c82e055"),
    ],
  },
  {
    id: "github-coffee-decision", slug: "coffee-decision", name: "Coffee Decision",
    description: "按清醒、省钱与健身目标进行多平台咖啡比价，并生成可解释的 AI 购买建议。",
    summary: "这个项目把“挑咖啡”变成可量化的决策。不是只给你一个推荐，而是给出不同目标下的选择逻辑。",
    highlights: ["三种目标模式：清醒、预算、健康", "多平台价格对比与透明逻辑", "可解释输出：为什么这个选择更适配你"],
    coverImage: "/assets/cover-coffee.jpg",
    coverAlt: "咖啡杯、比价天平与三种目标模式",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/Coffee-Decision`, repoFullName: `${githubOwner}/Coffee-Decision`, defaultBranch: "main", headSha: "eed4ef7", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-06-04T08:59:36Z",
    technologies: ["React", "TypeScript", "Gemini", "Vite"], readme: readmes.coffee,
    files: [
      githubFile("Coffee-Decision", "main", "README.md", "markdown", "Markdown", 553, "196aa7e"),
      githubFile("Coffee-Decision", "main", "App.tsx", "code", "TypeScript", 3085, "f85f239"),
      githubFile("Coffee-Decision", "main", "components/ComparisonMatrix.tsx", "code", "TypeScript", 8334, "5434cc5"),
      githubFile("Coffee-Decision", "main", "components/SearchProducts.tsx", "code", "TypeScript", 8868, "9868435"),
      githubFile("Coffee-Decision", "main", "services/geminiService.ts", "code", "TypeScript", 1831, "3641737"),
    ],
  },
  {
    id: "github-prompt-reverse", slug: "prompt-reverse", name: "Prompt Reverse",
    description: "把提示词拆成结构、约束与目标，再辅助分析和迭代优化的交互工具。",
    summary: "把提示词当作“产品需求文档”来处理：先定位目标，再拆解上下文、约束和预期，避免一次成型才发现效果不稳定。",
    highlights: ["结构化拆解提示词", "给出可执行优化建议", "沉淀可复用提示词模板"],
    coverImage: "/assets/cover-prompt.jpg",
    coverAlt: "对话气泡被拆解成结构化积木",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/Prompt-reverse`, repoFullName: `${githubOwner}/Prompt-reverse`, defaultBranch: "main", headSha: "494a6be", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-06-14T09:27:40Z",
    technologies: ["React", "TypeScript", "Gemini", "Prompt"], readme: readmes.promptReverse,
    files: [
      githubFile("Prompt-reverse", "main", "README.md", "markdown", "Markdown", 542, "3ddb5af"),
      githubFile("Prompt-reverse", "main", "src/App.tsx", "code", "TypeScript", 52572, "90633f5"),
      githubFile("Prompt-reverse", "main", "api/analyze.ts", "code", "TypeScript", 5457, "2156495"),
      githubFile("Prompt-reverse", "main", "api/refine.ts", "code", "TypeScript", 3307, "6f4b8ea"),
      githubFile("Prompt-reverse", "main", "src/presets.ts", "code", "TypeScript", 9630, "90b5696"),
    ],
  },
  {
    id: "github-college", slug: "my-college-work", name: "My College Work",
    description: "课程与实践档案：Kinect v2 RGB-D 采集、绿植三维重建、Python 工具及大学学习记录。",
    summary: "把大学项目做成“可复用方法库”：从传感器采集、重建算法到展示流程，记录了从问题定义到实验迭代的全链路。",
    highlights: ["Kinect RGB-D 数据采集与配准流程", "绿植三维重建可视化", "课程实践与交付文档汇总"],
    coverImage: "/assets/cover-college.jpg",
    coverAlt: "深度相机扫描绿植并重建为点云网格",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/my-college-work`, repoFullName: `${githubOwner}/my-college-work`, defaultBranch: "master", headSha: "b6c313a", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-06-13T09:14:09Z",
    technologies: ["Python", "Kinect", "RGB-D", "3D"], readme: readmes.college,
    files: [
      githubFile("my-college-work", "master", "Kinect v2 3d还原花盆绿植/RGB-DEPTH/README.md", "markdown", "Markdown", 6486, "ca9c872"),
      githubFile("my-college-work", "master", "Kinect v2 3d还原花盆绿植/RGB-DEPTH/kinect_sync_data_manual/reconstruct_v3.py", "code", "Python", 18367, "e92f683"),
      githubFile("my-college-work", "master", "Kinect v2 3d还原花盆绿植/RGB-DEPTH/kinect_sync_data_manual/render_results.py", "code", "Python", 5338, "68ab3e4"),
      githubFile("my-college-work", "master", "Kinect v2 3d还原花盆绿植/RGB-DEPTH/kinect_sync_data_manual/_real_view_0001.png", "image", "PNG", 162020, "117ec5b"),
      githubFile("my-college-work", "master", "Kinect v2 3d还原花盆绿植/RGB-DEPTH/kinect_sync_data_manual/screenshots/mesh_pos_front.png", "image", "PNG", 374363, "4f4a8e8"),
    ],
  },
  {
    id: "github-personal-pd", slug: "personal-following-pd", name: "Personal Following PD",
    description: "个人产品与学习方向的待整理仓库；GitHub 当前为空，保留为下一阶段入口。",
    summary: "这个仓库是我后续放置“长期跟进主题”的主入口，当前先保留结构，等下一批内容整理好后再逐步上线。",
    highlights: ["产品观察与学习方向归档", "每季度更新学习计划", "后续对外展示可直接从这里扩展"],
    coverImage: "/assets/cover-pd.jpg",
    coverAlt: "笔记本上的成长路径与远方旗帜",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/Personal-following-pd`, repoFullName: `${githubOwner}/Personal-following-pd`, defaultBranch: "main", headSha: "empty", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-06-13T10:23:52Z",
    technologies: ["Product", "Planning"], readme: "# Personal Following PD\n\n这个公开仓库当前为空。", files: [],
  },
  {
    id: "github-life-git", slug: "life-git", name: "Life Git",
    description: "将 GitHub 项目、提交记录和个人主页做成长期维护的作品展示系统，支持生命周期可追踪。",
    summary: "这是当前网站本身的构想：让创作记录、项目里程碑和公开展示连成同一条可持续更新的生命线。",
    highlights: ["项目摘要驱动展示，不依赖一次性搬运仓库", "可持续更新：新内容可直接归档到主页", "访客端和管理端逻辑分离，便于长期维护"],
    coverImage: "/assets/life-landscape.png",
    coverAlt: "像素山水：持续生长的作品生命线",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/life-git`, repoFullName: `${githubOwner}/life-git`, defaultBranch: "main", headSha: "0000000", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-09-01T08:00:00Z",
    technologies: ["React", "Cloudflare Workers", "D1", "R2", "GitHub API"], readme: readmes.lifeGit,
    files: [
      githubFile("life-git", "main", "README.md", "markdown", "Markdown", 3000, "life-git-readme", "public"),
      githubFile("life-git", "main", "worker/index.js", "code", "JavaScript", 6000, "life-git-worker", "private"),
    ],
  },
  {
    id: "github-multimodal-fusion", slug: "multimodal-fusion", name: "多模态感知实时融合系统",
    description: "毫米波雷达、相机与激光雷达的同步采集、外参标定和点云融合，用于 3–7 m 室内外感知验证。",
    summary: "把三种传感器接进同一条时间轴：先保证采集不丢帧，再解决坐标对齐，最后把点云融在一起，并用可复现实验验证误差。",
    highlights: ["相机–雷达外参板心误差 0.473 m → 0.150 m", "五组实验平均三维误差 0.359 m → 0.102 m", "LiDAR–雷达标定误差中位数 241 mm → 62 mm", "C# 四路同步采集 + MATLAB 处理链，连续 30 min 稳定性测试"],
    coverImage: "/assets/cover-multimodal.jpg",
    coverAlt: "像素风传感器：雷达波纹、激光雷达环与对齐的红色点云",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/signal-processing-multimodal-fusion`, repoFullName: `${githubOwner}/signal-processing-multimodal-fusion`, defaultBranch: "main", headSha: "8d2386f", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-12-16T07:58:45Z",
    technologies: ["C#", "Python", "MATLAB", "ADT7880", "Livox MID-70", "Open3D"], readme: readmes.multimodal,
    files: [],
  },
  {
    id: "github-loom", slug: "loom", name: "Loom · 本地多智能体工作台",
    description: "基于 DeepSeek Harness 改造的个人 Coding Agent 工作台：Plan 审批、双 Agent 评审、项目记忆与产出预览。",
    summary: "把“让 AI 帮我写代码”做成一个有边界的工作台：先出计划、人工审批，再执行；重要改动还要过一轮独立评审，过程和产出都能回看。",
    highlights: ["Planner / Executor / UI / Research / Reviewer 五个角色分工", "Plan 与命令双审批，SSE 实时事件与中断恢复", "每个写任务独立 Git worktree，SQLite WAL + FTS5 记忆", "Tauri 2 + React 桌面端，模型可自由切换"],
    coverImage: "/assets/cover-loom.jpg",
    coverAlt: "像素风工作台：绿色显示器上的计划清单与红色确认印章",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/loom`, repoFullName: `${githubOwner}/loom`, defaultBranch: "main", headSha: "fab384d", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-11-14T09:16:12Z",
    technologies: ["Tauri 2", "React", "TypeScript", "Rust", "SQLite"], readme: readmes.loom,
    files: [],
  },
  {
    id: "github-plant-phenotyping", slug: "plant-phenotyping", name: "Kinect V2 植物三维重建",
    description: "36 组多视角 RGB-D 数据的点云配准、TSDF 重建与株高、冠幅、叶面积等表型参数提取。",
    summary: "用 36 组多视角 RGB-D 数据，把一盆绿植重建成可以测量的三维模型，再自动提取株高、冠幅、叶面积这类表型参数。",
    highlights: ["深度图去畸变并对齐彩色图，反投影为彩色点云", "Point-to-Plane ICP 配准 + TSDF 融合 + Poisson 建面", "DBSCAN / PCA 提取株高、冠幅、叶面积与叶倾角", "每一步独立脚本，参数集中在 config.py 便于复现"],
    coverImage: "/assets/cover-plant-3d.jpg",
    coverAlt: "像素风绿植与它的红色线框三维网格、尺寸标注",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/kinect-v2-plant-reconstruction`, repoFullName: `${githubOwner}/kinect-v2-plant-reconstruction`, defaultBranch: "main", headSha: "b9fadaf", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-11-10T08:30:44Z",
    technologies: ["Python", "Open3D", "OpenCV", "NumPy", "scikit-learn"], readme: readmes.plant,
    files: [],
  },
  {
    id: "github-ros2-rover", slug: "ros2-rover", name: "ROS 2 智能小车建图与导航",
    description: "Gazebo 中的差速轮式机器人：URDF 建模、激光雷达仿真、SLAM 建图与 Nav2 自主导航。",
    summary: "在 Gazebo 里从零搭一台差速小车：搭场景、跑 SLAM 建图，再用 Nav2 规划路径、绕开障碍并到达目标点。",
    highlights: ["Xacro / URDF 描述差速底盘与激光雷达", "slam_toolbox 完成 8 m × 5 m 场景的二维栅格建图", "Nav2 + AMCL + NavFn + DWB 完成定位、规划与控制", "配套课程报告、提交材料与演示录屏"],
    coverImage: "/assets/cover-ros2-rover.jpg",
    coverAlt: "像素风小车在网格地图上避开障碍，沿红色路径驶向终点",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/ros2-smart-rover-navigation`, repoFullName: `${githubOwner}/ros2-smart-rover-navigation`, defaultBranch: "main", headSha: "3fa30fa", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-11-10T08:30:35Z",
    technologies: ["ROS 2 Humble", "Gazebo", "SLAM Toolbox", "Nav2", "Python"], readme: readmes.rover,
    files: [],
  },
  {
    id: "github-xunyi", slug: "xunyi", name: "寻忆 · 声音记忆珠",
    description: "面向老人与家庭的声音记忆产品：挂绳上的实体珠珠一键录音，App 把零散原声整理成可回听、可补充的家庭故事。",
    summary: "老人很难“对着手机录一段故事”，但按一下珠珠可以。寻忆把录音这一步做成实体按键，AI 只负责整理，不替人说话。",
    highlights: ["实体按键触发录音，App 不直接收音", "新原声自动匹配地点、人物与主题，接回旧故事", "每条整理结果都能追溯到原声来源", "无需构建的静态交互原型 + 飞书预赛材料"],
    coverImage: "/assets/cover-xunyi.jpg",
    coverAlt: "像素风绿色记忆珠挂在手机上，红色声波连着几张故事卡",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/anker-hanker`, repoFullName: `${githubOwner}/anker-hanker`, defaultBranch: "main", headSha: "sync-pending", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-12-06T00:00:00Z",
    technologies: ["产品设计", "交互原型", "HTML"], readme: readmes.xunyi,
    files: [],
  },
  {
    id: "github-garden", slug: "garden-sunlight", name: "园光 · 园林日照分析工具",
    description: "面向园林场地分析的纯前端小工具：在平面图上标注建筑与乔木，按时间与太阳高度角计算阴影与日照范围。",
    summary: "园林做场地分析时，日照往往靠经验和软件来回试。这个工具把平面图、太阳方位和阴影计算放在一个网页里，打开就能用。",
    highlights: ["纯前端网页工具，不需要安装和构建", "平面图上标注建筑与乔木，实时计算阴影", "按时间与太阳高度角判断场地日照情况"],
    coverImage: "/assets/cover-garden.jpg",
    coverAlt: "像素风园林平面图，红色太阳在图纸上投下阴影",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/-`, repoFullName: `${githubOwner}/-`, defaultBranch: "main", headSha: "sync-pending", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-11-05T00:00:00Z",
    technologies: ["HTML", "JavaScript", "前端工具"], readme: readmes.garden,
    files: [],
  },
  {
    id: "github-pendulum", slug: "inverted-pendulum", name: "STM32 倒立摆小车",
    description: "STM32F103RCT6 + WHEELTEC D24A 四轮底盘的一阶倒立摆：手动扶正后靠前后移动保持平衡。",
    summary: "一块开发板、一台四轮底盘、一根会倒的杆。控制目标很朴素：别让它倒下来。",
    highlights: ["WDD35D4 角度采样与角度换算", "TIM1 2 ms 中断驱动平衡控制环", "角度为主、角速度抑制、速度阻尼、位置纠偏四级反馈", "1.44 英寸 LCD 本地调试 + 串口实时曲线"],
    coverImage: "/assets/cover-pendulum.jpg",
    coverAlt: "像素风四轮小车托着竖直摆杆与 STM32 开发板",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/Inverted-pendulum`, repoFullName: `${githubOwner}/Inverted-pendulum`, defaultBranch: "main", headSha: "sync-pending", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-11-09T00:00:00Z",
    technologies: ["C", "STM32F103", "Keil MDK", "PID"], readme: readmes.pendulum,
    files: [],
  },
  {
    id: "github-rfid", slug: "rfid-wallet", name: "RFID 电子钱包",
    description: "STM32F103RC + YMC1501 读写器的 Mifare S50 电子钱包，支持建档、充值、扣款与余额查询。",
    summary: "把一张 Mifare 卡做成钱包：刷卡建档、按键选金额、余额写回卡里，整个过程都在一块开发板上完成。",
    highlights: ["YMC1501 高频读写器串口协议驱动", "KEY1 / KEY2 / KEY3 完成初始化、存取款与查询", "10 / 20 / 50 / 100 元档位与余额写卡", "128×128 SPI LCD 实时反馈"],
    coverImage: "/assets/cover-rfid.jpg",
    coverAlt: "像素风 STM32 开发板、RFID 读写器与 Mifare 卡片",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/rfid-wallet`, repoFullName: `${githubOwner}/rfid-wallet`, defaultBranch: "main", headSha: "sync-pending", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-11-09T00:00:00Z",
    technologies: ["C", "STM32F103", "Mifare S50", "USART"], readme: readmes.rfid,
    files: [],
  },
  {
    id: "github-moisture", slug: "moisture-meter", name: "Modbus 土壤湿度计",
    description: "STM32F103RC 模拟的土壤湿度计 Modbus RTU 从站，经串口转以太网模块与上位机通信。",
    summary: "让一台 STM32 假装成土壤湿度计：上位机通过 Modbus 读寄存器，就能看到湿度、温度和参数设置。",
    highlights: ["支持功能码 03 读寄存器、06 写单寄存器", "湿度与温度每秒随机游走，模拟真实传感器", "只读寄存器拒绝写入，地址与参数可配置", "USART2 走 Modbus，USART1 实时调试输出"],
    coverImage: "/assets/cover-moisture.jpg",
    coverAlt: "像素风土壤湿度探头、STM32 板与以太网模块",
    sourceType: "github", githubUrl: `https://github.com/${githubOwner}/-stm32-moisture-meter-modbus`, repoFullName: `${githubOwner}/-stm32-moisture-meter-modbus`, defaultBranch: "main", headSha: "sync-pending", visibility: "public", syncStatus: "synced", lastSyncedAt: "2026-11-09T00:00:00Z",
    technologies: ["C", "STM32F103", "Modbus RTU", "以太网透传"], readme: readmes.moisture,
    files: [],
  },
];

// 定时同步脚本（scripts/sync-github.mjs）生成的动态字段：分支、最新提交、README 原文、时间与过程图。
// 手写文案仍然保留在上面，同步只覆盖会随 GitHub 变化的字段。
const SYNCED_PROJECTS = githubSync.projects || {};

function applyGithubSync(project) {
  const entry = SYNCED_PROJECTS[project.slug];
  if (!entry) return project;
  return {
    ...project,
    githubUrl: entry.htmlUrl || project.githubUrl,
    repoFullName: entry.repo || project.repoFullName,
    defaultBranch: entry.defaultBranch || project.defaultBranch,
    headSha: entry.headSha ? entry.headSha.slice(0, 7) : project.headSha,
    syncStatus: "synced",
    lastSyncedAt: entry.pushedAt || project.lastSyncedAt,
    readme: entry.readme || project.readme,
    technologies: [...new Set([...(project.technologies || []), ...(entry.technologies || [])])].slice(0, 6),
    ...(entry.gallery?.length ? { gallery: entry.gallery } : {}),
  };
}

// 资料导入项目（tulip-profile.json）没有封面字段，在这里按 slug 补充主题配图
const PROFILE_COVERS = {
  "x-bort": { coverImage: "/assets/cover-x-bort.jpg", coverAlt: "X-bort 桌面陪伴机器人原型与设计草图" },
};

const importedSlugs = new Set(IMPORTED_PROJECTS.map((project) => project.slug));
export const INITIAL_PROJECTS = [
  ...IMPORTED_PROJECTS.map((project) => {
    const repository = GITHUB_PROJECTS.find((item) => item.slug === project.slug);
    return repository ? { ...repository, ...project, id: repository.id, sourceType: repository.sourceType, githubUrl: repository.githubUrl, repoFullName: repository.repoFullName, defaultBranch: repository.defaultBranch, headSha: repository.headSha, syncStatus: repository.syncStatus, lastSyncedAt: repository.lastSyncedAt, technologies: [...new Set([...repository.technologies, ...project.technologies])], files: repository.files } : { ...project, ...(PROFILE_COVERS[project.slug] || {}) };
  }),
  ...GITHUB_PROJECTS.filter((project) => !importedSlugs.has(project.slug)),
].map(applyGithubSync);

// 浏览器里可能存着上一次构建的数据。每次加载都把构建期同步的 GitHub 内容合并回来，
// 只保留你手动设置的可见性，这样 GitHub 更新后不会再被旧缓存挡住。
export function hydrateProjects(stored) {
  if (!Array.isArray(stored) || !stored.length) return INITIAL_PROJECTS;
  const fresh = new Map(INITIAL_PROJECTS.map((project) => [project.slug, project]));
  const merged = stored.map((project) => {
    const latest = fresh.get(project.slug);
    if (!latest) return project;
    fresh.delete(project.slug);
    return { ...latest, visibility: project.visibility === "private" ? "private" : latest.visibility };
  });
  return [...merged, ...fresh.values()];
}

export const RESUME_PROFILE = IMPORTED_PROFILE;

const initialReadmeMarkdown = `# 你好，我是 Tulip

我是一名 AI Product Manager，也一直在硬件和嵌入式那一侧来回折腾。
最近在探索一个问题：如何把 AI Agent 从“会回答问题”做成真正可用、可控、可验证，并能进入真实业务与生活的产品。

我喜欢从模糊问题出发，把它拆成产品机制、Agent 能力与可验证的系统，再通过真实场景不断迭代。
也喜欢把传感器、开发板和代码放在一起，看一个想法能不能真的跑起来。

## 我正在做的事

**Agent Product** — 企业级 Agent Builder、Skill / Tool / Knowledge 编排与 Agent 工作流

**Agent Engineering** — Harness、Eval、Badcase 归因与 Agent 稳定性

**Agent Interaction** — 多模态、端侧 Agent，以及真实行动中的 Human-in-the-loop

**Hardware × Perception** — 毫米波雷达、相机与激光雷达的同步采集、外参标定与点云融合

**Productization** — 探索如何让 Agent 从 Demo 走向真实业务与用户场景

## 代表项目

**多模态感知实时融合系统**
把 ADT7880 毫米波雷达、相机和 Livox 激光雷达接进同一条时间轴：同步采集、外参标定、点云融合。相机–雷达外参误差从 0.473 m 降到 0.150 m，五组实验平均三维误差 0.359 m → 0.102 m。

**Loom · 本地多智能体工作台**
基于 DeepSeek Harness 改造的桌面 Coding 工作台：Plan 与命令双审批、五个角色分工、每个写任务独立 Git worktree，配合 SQLite 项目记忆。

**寻忆 · 声音记忆珠**
面向老人与家庭的声音记忆产品，用实体珠珠降低录音门槛，AI 只负责把原声整理成可追溯、可补充的家庭故事。

**NIO · Enterprise Agent Platform**
参与企业级通用 Agent 基础建设，围绕 Agent 配置、Skill / Tool 编排、运行与评测，探索让业务团队能够自主构建和迭代 Agent。

**NIO · Agent Engineering / Eval Harness**
将业务反馈、需求理解、研发执行、验收与结果回流连接起来，并探索通过 Harness + Eval 建立 Agent 的持续优化闭环。

**XPeng · VUI Agent**
从复杂车载多轮交互中的真实 Badcase 出发，进行意图、上下文与交互策略设计，并建立从问题归因到评测验证的优化方法。

**Adventure X · BMO / Photon**
探索具有独立身份的实体 Agent，以及真实环境中的安全确认交互，获得 Photon 赛道第一名。

## 我相信

Agent 的核心价值不只是“更聪明地回答”。

更重要的是：
理解 → 决策 → 执行 → 确认 → 反馈 → 迭代

如何形成一个可靠的闭环。

因此，我尤其关注 Context、Skill、Memory、Tool、Eval 与 Harness 如何共同决定一个 Agent 的行为。

## Side Projects

**Life Git** — 用 Git / Commit / Evidence 记录和版本化个人成长

**Anti-FOMO** — 用第一性原理判断一项 AI 技术是否值得投入

**Coffee Decision** — 将 AI 用于真实消费决策

**Prompt Reverse** — 分析、拆解与迭代 Prompt 结构

**Kinect 植物三维重建** — 36 组多视角 RGB-D，配准、TSDF 融合与 Poisson 建面，输出株高、冠幅、叶面积

**ROS 2 智能小车** — Gazebo 差速小车，slam_toolbox 建图 + Nav2 规划避障

## Currently Exploring

### Agent × Reality

如何让 Agent 从一个聊天窗口里的模型，逐渐成为能够理解环境、拥有持续状态、执行真实行动，并在关键节点与人协作确认的存在。

### Hardware × AI

最近又把硬件捡了回来：从 STM32 课设到 Kinect 三维重建，再到三路传感器融合。
做 AI 产品久了会习惯讨论“体验好不好”，而硬件会逼着你把“误差到底多大”量出来。

我也在持续把自己的项目、学习与人生记录沉淀进 Life Git，让每一次能力增长都留下可以追溯的证据。`;

export const INITIAL_README_STATE = {
  publishedId: "readme-v6", draftId: null, sourceFingerprint: "tulip-public-readme-2026-12-23",
  versions: [
    { id: "readme-v6", version: 6, status: "published", createdAt: "2026-12-23T04:00:00.000Z", publishedAt: "2026-12-23T04:00:00.000Z", generationMode: "manual-curated", markdown: initialReadmeMarkdown, sourceRefs: ["profile:tulip", "project:advx-bmo", "project:multimodal-fusion", "project:loom", "project:xunyi", "project:plant-phenotyping", "project:ros2-rover"] },
  ],
};

export function sortFiles(files = []) {
  return [...files].sort((a, b) => a.path.split("/").length - b.path.split("/").length || a.path.localeCompare(b.path));
}

export function makeId(prefix) {
  const bytes = new Uint32Array(2); crypto.getRandomValues(bytes);
  return `${prefix}-${Array.from(bytes, (value) => value.toString(16)).join("").slice(0, 10)}`;
}

export function slugify(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-").replace(/^-|-$/g, "") || `project-${Date.now()}`;
}
