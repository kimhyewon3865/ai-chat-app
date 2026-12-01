# AGENTS.md

## Operational Commands

패키지 매니저는 pnpm만 사용한다 (`packageManager`: `pnpm@12.23.0`). npm, yarn, bun을 사용하지 않는다.

- 설치: `pnpm install`
- 개발 서버: `pnpm dev` (http://localhost:3000)
- 프로덕션 빌드: `pnpm build`
- 프로덕션 실행: `pnpm start`
- 린트: `pnpm lint`
- 타입체크: `pnpm exec tsc --noEmit`
- shadcn 프리미티브 추가: `pnpm dlx shadcn@latest add <name>`

`format` 스크립트와 `test` 스크립트는 없다. `pnpm test`, `pnpm typecheck`, `pnpm format`을 있는 명령으로 보고하지 않는다.

## Golden Rules

### Immutable

- 프레임워크는 Next.js App Router 하나다. 서버 로직은 Route Handler에 둔다.
- Gemini와 MCP 호출은 서버에서만 한다. 클라이언트에서 해당 엔드포인트를 직접 호출하지 않는다.
- 비밀값은 `.env.local`에만 둔다 (`GEMINI_API_KEY`, `GEMINI_MODEL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). 키를 하드코딩하거나 `.env*`를 커밋하지 않는다.
- 채팅 목록은 Supabase에 둔다. 스키마 변경은 Supabase MCP의 `apply_migration`으로 한다. ORM은 두지 않는다.
- 채팅은 이메일로 로그인한 사용자만 사용한다. 채팅방 소유자는 `chat_sessions.user_id`이고, 활성 대화는 사용자별 `chat_settings`에 둔다. RLS는 `authenticated`의 `auth.uid()`만 통과한다.
- 채팅은 `localStorage`에 두지 않는다. 로그인 세션 쿠키는 `@supabase/ssr`이 유지한다. 인스펙터의 서버 목록만 `sessionStorage`에 둔다. API 키와 토큰은 브라우저 저장소에 넣지 않는다.
- 요청된 범위만 구현한다. 전역 스토어, 인증, 별도 백엔드는 태스크가 요구할 때만 도입한다.
- 소스 파일은 500줄을 넘기지 않는다. 책임을 나눠 분리한다.

### Do

- Gemini는 서버에서 공식 SDK 또는 `fetch`로 호출한다. 다른 프로바이더는 서버 어댑터로 추가한다.
- 채팅 스트림은 Route Handler `/api/chat/stream`에서 SSE로 제공한다. `AbortController`로 취소할 수 있게 한다.
- 업스트림 401, 403, 429, 5xx는 하나의 에러 형태로 매핑한다. 화면에는 짧은 문구와 재시도 동작을 둔다.
- UI는 shadcn/ui, Tailwind CSS, Lucide를 쓴다. 프리미티브를 추가하거나 수정할 때는 `components/AGENTS.md`를 따른다.
- 상태는 React state와 작은 훅으로 둔다.
- 시맨틱 마크업, 키보드 접근, 로딩 상태, 에러 상태를 갖춘다.
- `next.config.ts`의 `cacheComponents`, `partialPrefetching`, Turbopack CSS 로더는 해당 설정이 태스크의 대상이 아니면 유지한다.

### Don't

- Client Component나 브라우저에서 Gemini 또는 MCP를 호출하지 않는다.
- API 키나 토큰을 `localStorage`에 넣지 않는다.
- npm, yarn, bun 락파일을 추가하지 않는다.
- Geist 폰트 변수를 제거하지 않는다. `--font-sans`는 `--font-geist-sans`를 참조해야 하며, 자기 자신을 참조하면 안 된다.
- 입력창의 `/`를 슬래시 커맨드 팔레트로 구현하지 않는다. 프롬프트 힌트다.

## Project Context

이 앱은 Gemini 모델과 대화하고 MCP 도구 결과를 보여주는 MCP 호스트이자 클라이언트다.

스택: Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS 4, shadcn/ui (`base-nova`, Base UI), Lucide, pnpm.

화면은 이메일 로그인 뒤에 왼쪽 대화 목록, 사용자·어시스턴트 버블이 있는 타임라인, 하단 입력창으로 구성한다. 첫 스트림 청크가 빨리 보여야 한다. 대화는 로그인한 사용자의 Supabase 행으로 남으므로 민감한 정보를 입력하지 않도록 경고한다.

기본 프로바이더는 Gemini다. 배포 대상은 Vercel이며, 호스트를 바꿀 때는 SSE가 동작하는지 확인한다.

## Standards & References

- 경로 별칭 `@/*`는 저장소 루트를 가리킨다. `src/` 디렉터리는 없다.
- TypeScript `strict`를 켠다. ESLint는 `eslint-config-next` (core web vitals, TypeScript)이고 설정 파일은 `eslint.config.mjs`다.
- UI 프리미티브 규칙은 `components/AGENTS.md`, 테마 토큰은 `app/globals.css`, 레지스트리 설정은 `components.json`을 본다.
- `README.md`의 실행 안내는 create-next-app 기본 문구다. 명령은 이 파일의 Operational Commands를 사용한다.
- 커밋은 Conventional Commits (`feat`, `fix`, `chore`, `docs`, `refactor`)를 따른다. 커밋 하나는 하나의 변경만 담고, 제목은 명령형으로 쓴다. `.env*`와 `node_modules`는 커밋하지 않는다.
- 유지보수: 규칙과 코드가 어긋나면 낡은 규칙을 따르거나 무시하지 말고, 해당하는 `AGENTS.md`의 수정을 제안한다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
