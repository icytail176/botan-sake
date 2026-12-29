<div align="center">

<h1>ぼたんの酒手帖</h1>
<p>《上伊那ぼたん、酔へる姿は百合の花》非官方酒款图鉴</p>
<p>作品からたどる、小さなお酒の図鑑。</p>

<p>
  <img alt="Astro" src="https://img.shields.io/badge/Astro-6-805760?style=flat-square" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-546E7A?style=flat-square" />
  <img alt="GitHub Pages" src="https://img.shields.io/badge/GitHub_Pages-5E685A?style=flat-square" />
  <a href="https://github.com/icytail176/botan-sake/actions/workflows/deploy.yml"><img alt="GitHub Pages deployment" src="https://github.com/icytail176/botan-sake/actions/workflows/deploy.yml/badge.svg?branch=main" /></a>
</p>

<p><a href="https://icytail176.github.io/botan-sake/"><strong>在线访问 / Webサイト →</strong></a></p>

</div>

[简体中文](#简体中文) · [日本語](#日本語)

---

## 简体中文

### 项目简介

**ぼたんの酒手帖** 是《上伊那ぼたん、酔へる姿は百合の花》的非官方酒款图鉴，目前收录 10 款酒。如果只记得某个场景，可以先按漫画卷数筛选，再对照瓶身照片和原作画面找到那款酒。

网站界面为日文，支持电脑和手机浏览。本 README 提供简体中文和日文说明。

### 网站预览

截图来自[正式网站](https://icytail176.github.io/botan-sake/)。点击图片可查看大图。

![桌面端首页，展示酒名搜索、酒类与登场卷筛选及四列酒款图鉴](docs/assets/home-desktop.webp)

<details>
<summary>查看手机端首页与酒款详情 / スマートフォン表示と銘柄の詳細を見る</summary>

**手机端首页 / スマートフォンのトップページ**

<a href="docs/assets/home-mobile.webp"><img src="docs/assets/home-mobile.webp" alt="手机端首页，筛选栏下方是两列酒款卡片" width="320" /></a>

**「百年の孤独」详情页 / 「百年の孤独」の詳細ページ**

![百年の孤独的商品照片、基本规格、风味、品牌背景、原作画面及参考资料](docs/assets/sake-detail.webp)

[打开这款酒的详情页 / この銘柄をサイトで見る →](https://icytail176.github.io/botan-sake/sake/v01-006/)

</details>

### 主要功能

- **查找酒款**
  用日文酒名搜索，按酒类和登场卷筛选。可一键清空所有条件。
- **核对资料**
  查看商品规格，点击数字标注可跳到对应来源。部分酒款还附有风味描述和酒厂背景。
- **对照原作**
  查看登场卷和原比例漫画截图。商品图和漫画截图都能按原始尺寸查看，也能缩放至适合屏幕的大小。
- **按登场顺序浏览**
  在详情页直接切换到上一款或下一款酒。

### 技术栈

Astro · TypeScript · 原生 CSS · Sharp。静态生成，由 GitHub Actions 构建并发布到 GitHub Pages。

### 本地运行

Node.js 22.12+，推荐24 LTS。在项目根目录执行：

```sh
npm ci
npm run dev
```

访问终端显示的 `http://127.0.0.1:4321/botan-sake/`。完整验证：

```sh
npm run verify
```

### 项目维护文档

| 文档 | 内容 |
| --- | --- |
| [内容维护指南](docs/CONTENT_GUIDE.md) | 图片命名、info.txt、人工数据、新卷与跨卷关联 |
| [商品资料考据](docs/RESEARCH_GUIDE.md) | 规格、介绍、风味、来源及版本冲突 |
| [构建与部署](docs/DEPLOYMENT.md) | 本地检查、Git提交、Actions与线上验收 |
| [update-sake-catalog Skill](.agents/skills/update-sake-catalog/SKILL.md) | 辅助新增酒款、维护资料和执行验证 |
| [AGENTS.md](AGENTS.md) | Codex项目协作规则 |

维护资料时可使用 `$update-sake-catalog`。人工资料写入 `data/manual.json`，重新导入不会覆盖；详细操作请按上表查阅。

### 非官方声明与版权

本项目为非官方粉丝资料整理网站，与作品出版社、动画制作方及酒类生产商无官方关联。
漫画和动画截图、商品照片及商标等权利属于各自权利人。商品规格及背景资料尽量标注具体可靠来源；风味描述注明其来源归属。

仓库公开不代表源码和图片均获自由再许可授权；目前未设置统一的 LICENSE。
纠错、资料补充及权利相关反馈请使用 [GitHub Issues](https://github.com/icytail176/botan-sake/issues)。

---

## 日本語

### プロジェクトについて

**ぼたんの酒手帖** は、『上伊那ぼたん、酔へる姿は百合の花』に登場するお酒を集めた非公式の図鑑です。現在、10銘柄を掲載しています。銘柄を思い出せないときは、登場した巻から探して、ボトルの写真と原作のシーンを見比べてみてください。

サイトの表示言語は日本語です。PCでもスマートフォンでもご利用いただけます。READMEは中国語（簡体字）と日本語でご覧いただけます。

### スクリーンショット

[公開サイトのプレビュー](#网站预览)から、スマートフォンでの表示や銘柄の詳細ページもご覧いただけます。

- [PCのトップページ](docs/assets/home-desktop.webp)
- [スマートフォンのトップページ](docs/assets/home-mobile.webp)
- [「百年の孤独」の詳細ページ](docs/assets/sake-detail.webp)

[公開サイトを開く →](https://icytail176.github.io/botan-sake/)

### 主な機能

- **銘柄を探す**
  銘柄名で検索したり、お酒の種類や登場巻で絞り込んだりできます。検索条件はまとめてリセットできます。
- **お酒を知る**
  基本情報の各項目に付いた番号から、参照した資料をたどれます。銘柄によっては、香りや味わい、造り手の歩みも紹介しています。
- **原作と見比べる**
  登場巻と原作のシーンを銘柄ごとに確認できます。商品写真も原作の画像も、縦横比を保ったまま、画面に収まるサイズと原寸を切り替えて表示できます。
- **登場順にたどる**
  詳細ページから、前後の銘柄へ移動できます。

### 技術スタック

Astro · TypeScript · CSS · Sharp。静的サイトをGitHub Actionsでビルドし、GitHub Pagesで公開しています。

### ローカルでの実行

Node.js 22.12以上を使用してください。24 LTSを推奨します。プロジェクトのルートで実行します。

```sh
npm ci
npm run dev
```

ターミナルに表示される `http://127.0.0.1:4321/botan-sake/` を開きます。データとビルドの検証：

```sh
npm run verify
```

### ドキュメント

以下の詳しいメンテナンス資料は中国語で記載しています。

| ドキュメント | 内容 |
| --- | --- |
| [コンテンツの管理](docs/CONTENT_GUIDE.md) | 画像名、info.txt、手動データ、新しい巻・巻をまたぐ関連付け |
| [商品情報の調査](docs/RESEARCH_GUIDE.md) | 仕様・紹介文・味わいの記録、出典と版の違い |
| [ビルドと公開](docs/DEPLOYMENT.md) | ローカル検証、Git、Actions、公開後の確認 |
| [update-sake-catalog Skill](.agents/skills/update-sake-catalog/SKILL.md) | 銘柄の追加、情報の更新、検証を補助するCodex Skill |
| [AGENTS.md](AGENTS.md) | Codex向けのプロジェクトルール |

Codexでの更新には `$update-sake-catalog` を利用できます。手動の情報は `data/manual.json` に保存し、再インポート時にも維持されます。

### 免責事項・著作権について

本サイトはファンによる非公式の資料整理プロジェクトです。原作の出版社、アニメ制作関係者、酒類メーカーとの公式な関係はありません。
漫画・アニメの画像、商品写真、商標などの権利は、それぞれの権利者に帰属します。商品仕様や背景情報にはできる限り具体的な出典を示し、味わいの説明にも情報提供元を記載しています。

リポジトリの公開は、コードや画像の自由な再利用を一律に許諾するものではありません。現時点で全体を対象とするLICENSEは設けていません。
誤記、追加情報、権利に関するお問い合わせは [GitHub Issues](https://github.com/icytail176/botan-sake/issues) へお願いします。
