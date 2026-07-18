# AI Document Web

基于 Next.js、TypeScript 与 Tailwind CSS 的响应式 AI 文档助手界面。

```bash
npm install
npm run dev
```

开发服务器会将 `/api/*` 同源代理到 `http://127.0.0.1:8000`。如后端运行在其他地址，设置服务端环境变量 `API_PROXY_TARGET` 后重启 Next.js。

AI 抠图、背景替换和 LaMa 高清修复通过 Next.js 同源代理访问独立图片服务，默认地址为 `http://127.0.0.1:8030`。如服务部署在其他地址，请设置：

```text
AI_SERVICE_API_BASE=http://127.0.0.1:8030
```

LaMa 高清修复的服务地址和 Token 只配置在 Next.js 服务端：

```text
LONGTIAN_INPAINT_API_BASE=http://127.0.0.1:8030
LONGTIAN_INPAINT_SERVICE_TOKEN=<与 longtian-ai-service 的 INPAINT_SERVICE_TOKEN 相同>
```

未配置上述两个变量时，会兼容使用 `LONGTIAN_OCR_API_BASE` 和 `LONGTIAN_OCR_SERVICE_TOKEN`。浏览器只访问 `/api/ai/inpaint/*` 同源代理，不会获得服务 Token。

`/object-removal` 页面复用同一个画布 mask 编辑器，通过 `/api/ai/object-removal/*` 同源代理调用后端异步消除物体接口，支持 PNG 和 JPG 结果。该代理使用同一组 `LONGTIAN_INPAINT_*` 服务端配置。

## OCR 双后端切换

OCR 迁移期间，`parse-video-py` 与 `longtian-ai-service` 各自独立完成识别，二者不会互相调用。Next.js 服务端代理负责选择目标：

```text
# 默认后端：parse-video 或 longtian
OCR_PROVIDER=parse-video

# 原远程 OCR 服务
OCR_API_BASE=https://api.cdynb.top/parse/media-converter

# 独立的 longtian-ai-service OCR
LONGTIAN_OCR_API_BASE=http://127.0.0.1:8030
LONGTIAN_OCR_SERVICE_TOKEN=<与 longtian-ai-service 的 INTERNAL_SERVICE_TOKEN 相同>
```

如需在 OCR 页面显示“远程 OCR / 本地 OCR”切换按钮，还需配置：

```text
OCR_ALLOW_PROVIDER_OVERRIDE=true
NEXT_PUBLIC_OCR_PROVIDER_SWITCH_ENABLED=true
NEXT_PUBLIC_OCR_DEFAULT_PROVIDER=parse-video
```

`LONGTIAN_OCR_SERVICE_TOKEN` 只配置在 Next.js 服务端，不能使用 `NEXT_PUBLIC_` 前缀。Next.js 若运行在 Docker 中，本机 AI 服务地址通常应改为 `http://host.docker.internal:8030`；远程部署的 Next.js 无法通过 `127.0.0.1` 访问用户电脑。

`/mind-map` 页面通过 `/api/ai/mindmap` 调用图片服务同域下的文档思维导图接口。后端需配置 `LLM_API_KEY`，可选设置 `LLM_API_BASE_URL` 和 `LLM_MODEL`。

## AI 文档问答

`/qa` 页面支持上传 20MB 以内的 PDF、DOCX 和 TXT（PDF 最多 100 页），通过 Next.js 服务端代理调用 longtian-ai-service：

```text
POST   /api/ai/document-qa/documents
POST   /api/ai/document-qa/documents/{document_id}/questions
GET    /api/ai/document-qa/documents/{document_id}
DELETE /api/ai/document-qa/documents/{document_id}
```

服务地址和 Token 仅配置在 Next.js 服务端：

```text
LONGTIAN_DOCUMENT_QA_API_BASE=http://127.0.0.1:8030
LONGTIAN_DOCUMENT_QA_SERVICE_TOKEN=<与 longtian-ai-service 的 INTERNAL_SERVICE_TOKEN 相同>
```

未单独配置时，会兼容使用现有 `LONGTIAN_OCR_API_BASE` 和 `LONGTIAN_OCR_SERVICE_TOKEN`，浏览器不会获得内部 Token。页面支持全文连续问答、经过后端校验的原文短引和 PDF 原始页码展示；不展示或依赖相似度分数。重新上传或离开页面时会尽力主动删除会话，后端仍会在两小时后兜底清理。

## 登录接口契约

前端默认请求同源 `/api`，也可通过通用的 `NEXT_PUBLIC_API_BASE_URL` 指向后端（该变量不是 OAuth 配置）。

```text
POST /auth/qr/create
=> { qr_code_url, scene_token, expires_in }

GET /auth/qr/status/{scene_token}
=> { status: "waiting|scanned|confirmed|expired|cancelled", login_ticket? }

POST /auth/qr/exchange
<= { login_ticket }
=> { user: { display_name, avatar_url } }
```

`ticket` 必须由后端设置站内 HttpOnly 会话后立即作废。小程序确认扫码时，应使用已经通过 `wechat_miniprogram` 身份解析出的统一 `user_id`。

## AI 文档总结

首页上传区和 `/summary` 页面支持 5MB 以内的 PDF、DOCX，并依次调用：

```text
POST /auth/documents/upload
POST /auth/documents/{document_id}/parse
POST /auth/documents/{document_id}/summarize
POST /auth/documents/{document_id}/save
GET  /auth/documents/history
```

所有请求使用现有 HttpOnly 登录 Cookie，浏览器端不保存 DeepSeek API Key。
