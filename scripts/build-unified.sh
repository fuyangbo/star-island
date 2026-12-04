#!/usr/bin/env bash
set -euo pipefail

STAR_DIR="/Volumes/WorkDrive/付羊波/个人项目/star-island"
ENGLISH_WEB_DIR="/Volumes/WorkDrive/付羊波/english-growth/apps/web"
MATH_ROOT_DIR="/Volumes/WorkDrive/付羊波/math-growth"
MATH_WEB_DIR="${MATH_ROOT_DIR}/apps/web"
OUT_DIR="${STAR_DIR}/unified-dist"

echo "==> [1/4] 校验并构建主学习机 (star-island)..."
cd "${STAR_DIR}"
pnpm typecheck
pnpm vitest run
pnpm build

echo "==> [2/4] 校验并构建英语子模块 (/english/ + /english-api)..."
cd "${ENGLISH_WEB_DIR}"
pnpm typecheck
pnpm test
VITE_BASE_PATH=/english/ VITE_API_BASE=/english-api pnpm build

echo "==> [3/4] 校验并构建数学整卷错题子模块 (/math-paper/ + /math-api)..."
cd "${MATH_ROOT_DIR}"
pnpm vitest run tests/web-client-paths.test.ts
pnpm --filter @math/web typecheck
VITE_BASE_PATH=/math-paper/ VITE_API_BASE=/math-api pnpm --filter @math/web build

echo "==> [4/4] 组装单一部署产物到 ${OUT_DIR}..."
rm -rf "${OUT_DIR}"
mkdir -p "${OUT_DIR}/english" "${OUT_DIR}/math-paper"
cp -R "${STAR_DIR}/dist/." "${OUT_DIR}/"
cp -R "${ENGLISH_WEB_DIR}/dist/." "${OUT_DIR}/english/"
cp -R "${MATH_WEB_DIR}/dist/." "${OUT_DIR}/math-paper/"

# 清理 macOS 元数据垃圾文件（若存在）
find "${OUT_DIR}" -name '._*' -o -name '.DS_Store' | xargs rm -f || true

# 完整性门控校验
for required in \
  "${OUT_DIR}/index.html" \
  "${OUT_DIR}/english/index.html" \
  "${OUT_DIR}/english/favicon.svg" \
  "${OUT_DIR}/english/audio/garden-follow.m4a" \
  "${OUT_DIR}/english/images/learning-island-v2.webp" \
  "${OUT_DIR}/math-paper/index.html"
do
  if [[ ! -f "${required}" ]]; then
    echo "ERROR: 缺少必要构建产物: ${required}" >&2
    exit 1
  fi
done

echo "==> 统一构建完成！"
du -sh "${OUT_DIR}" "${OUT_DIR}/assets" "${OUT_DIR}/english" "${OUT_DIR}/math-paper"
