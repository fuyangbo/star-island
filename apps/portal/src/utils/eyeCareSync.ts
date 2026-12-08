/**
 * 门户护眼同步：统一复用三端共享底座（packages/shared/src/eyeCare.ts），
 * 保证 `body` 与 `html` 同步 `.eye-care`，并监听 `storage`（跨标签页）与 `pageshow`（BFCache 恢复）联动。
 */
export {
  SHARED_EYECARE_KEY,
  applyEyeCareClass,
  readSharedEyeCare,
  subscribeEyeCareSync,
  writeSharedEyeCare
} from '../../../../packages/shared/src/eyeCare';
