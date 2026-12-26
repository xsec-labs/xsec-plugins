# 插件开发与发布生命周期

本文定义官方插件市场的分布式构建与中心索引发布流程。

## 支持范围与兼容要求

插件必须兼容 **Windows、macOS、Linux 三个平台**，其中 macOS 仅覆盖 Apple Silicon（arm64），原生矩阵统一为三平台三目标（`targetMatrixVersion = 3`）：

| 操作系统 | CPU 架构 | Rust Target |
| --- | --- | --- |
| macOS | aarch64 | `aarch64-apple-darwin` |
| Linux | x86_64 | `x86_64-unknown-linux-gnu` |
| Windows | x86_64 | `x86_64-pc-windows-msvc` |

纯前端插件发布跨平台 `any/any` 包。日常开发、更新和发布**默认不运行跨平台 Desktop Host Smoke**，也不将其作为市场入库门禁；需要时通过 `xSecDesktop` 的手动入口 `marketplace-plugin-smoke.yml` 按需验收。详见 Desktop 侧 `docs/plugins/plugin-platform-support.md`。

## 架构分工：插件仓并行构建 + 中心仓轻量索引

1. **各插件仓库独立构建（无全局锁）**：
   - 每个官方插件仓库在其 `.github/workflows/release.yml` 中调用 `xsec-labs/xsec-plugins` 维护的标准 Reusable Workflow：
     - 纯前端插件（6 个）：`reusable-release-frontend.yml`（单机 Linux，~1 分钟）
     - Go 纯静态 Sidecar 插件（4 个）：`reusable-release-go-sidecar.yml`（单机 Linux `CGO_ENABLED=0` 交叉编译三平台，~1.5 分钟）
     - Browser 插件（1 个）：`reusable-release-browser-sidecar.yml`（三平台矩阵 + Node/pnpm 缓存）
     - Rust+C++ / Python PyInstaller 插件（2 个）：`reusable-release-native-matrix.yml`（三平台矩阵 + Cargo/引擎/pip 缓存）
   - 推送到 `main` 时先执行版本门控（`reconcile_releases.py check-version`）：版本号未变化时 10 秒内跳过；版本号须严格高于已发布 SemVer。
   - 打包器 `package_plugin.py` 仅打入运行时必需文件（剔除 `tests/`、`frontend-src/`、`sidecar/` 源码、`.github/` 等开发期文件），生成确定性 `.xsec-plugin` ZIP 与 `release-manifest.json`，发布至本仓不可变 GitHub Release `v<version>`，并通过 `actions/attest-build-provenance@v2` 签发 GitHub OIDC 构建证明。
   - 最后派发中心仓 `ingest-release.yml`。

2. **中心仓 `xsec-plugins` 纯索引与不可变 Release 镜像（~30 秒）**：
   - 校验 `.xsec-factory/official-registry.json` 白名单（`status == "active"`）、tag 与 `main` 祖先关系。
   - 下载子仓 Release 资产并对 `release-manifest.json` 及每个 `.xsec-plugin` 执行 `gh attestation verify`（强制要求 `--repo`、`--source-digest`、`--source-ref refs/heads/main`、`--signer-repo xsec-labs/xsec-plugins` 且 signer workflow 匹配 4 套标准模板之一）。
   - 运行 `scripts/ingest_release.py` 校验 ZIP 安全、SHA-256、manifest/MCP 契约与 `canonicalReleaseID`，将 `.xsec-plugin` 镜像至 `xsec-labs/xsec-plugins` 不可变 GitHub Release（tag `<pluginId>-v<version>`），并仅提交更新后的 `catalog/<pluginId>/plugin.json`、`catalog/<pluginId>/.xsec-market/releases.json` 与 `.agents/plugins/marketplace.json` 至 `main`。
   - `xsec-plugins` Git 仓库不再存放任何 `.xsec-plugin` 二进制、完整源码快照或 Git submodules。

3. **兜底对账**：
   - `reconcile-releases.yml` 每日定时（及支持手动触发）检查已注册插件仓的最新 GitHub Release，对漏派发但已合法签名的版本自动补发 `ingest-release.yml`。

## 不可变性、修复与下架

- 同一 SemVer 不可对应不同 package bytes；内容变化必须提高版本。
- `releaseId` 绑定 `version`、`engines`、`artifacts`（`os`/`arch`/`sha256`，不含 `url`）及可选的 `nativeSidecarProvenance`。
- 修复已发布问题须发布更高版本；客户端回滚使用已保留的不可变历史 Release 资产。
- 下架将 `.xsec-factory/official-registry.json` 中对应条目标为 `disabled` 并从 `.agents/plugins/marketplace.json` 移除，历史 Release 与 `catalog/` 索引记录保持不可变留存。
