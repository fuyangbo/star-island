#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="${ROOT_DIR}/unified-dist"

cd "${ROOT_DIR}"

echo "==> [0/4] 构建共享契约包 (@math/shared)..."
pnpm --filter @math/shared build

echo "==> [1/4] 校验并构建主学习机 (@star/portal)..."
pnpm --filter @star/portal typecheck
pnpm --filter @star/portal test
pnpm --filter @star/portal build

echo "==> [2/4] 校验并构建英语子模块 (@star/english -> /english/ + /api)..."
pnpm --filter @star/english typecheck
pnpm --filter @star/english test
VITE_BASE_PATH=/english/ VITE_API_BASE=/api pnpm --filter @star/english build

echo "==> [3/4] 校验并构建数学整卷错题子模块 (@star/math-paper -> /math-paper/ + /api)..."
pnpm --filter @star/math-paper typecheck
pnpm --filter @star/math-paper test
pnpm vitest run tests/web-client-paths.test.ts
VITE_BASE_PATH=/math-paper/ VITE_API_BASE=/api pnpm --filter @star/math-paper build

echo "==> [4/4] 组装单一部署产物到 ${OUT_DIR}..."
rm -rf "${OUT_DIR}"
mkdir -p "${OUT_DIR}/english" "${OUT_DIR}/math-paper"
cp -R "${ROOT_DIR}/apps/portal/dist/." "${OUT_DIR}/"
cp -R "${ROOT_DIR}/apps/english/dist/." "${OUT_DIR}/english/"
cp -R "${ROOT_DIR}/apps/math-paper/dist/." "${OUT_DIR}/math-paper/"

# 清理 macOS 元数据垃圾文件（若存在）
find "${OUT_DIR}" \( -name '._*' -o -name '.DS_Store' \) -delete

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
