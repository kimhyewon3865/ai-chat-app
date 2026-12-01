# UI Components

## Module Context

이 디렉터리는 shadcn/ui 프리미티브다. 스타일은 Base UI 기반 `base-nova`이고, 색과 반경은 `app/globals.css`의 CSS 변수를 따른다. 화면 기능은 이 프리미티브를 조합해 그 바깥에 둔다.

## Tech Stack & Constraints

- 프리미티브 기반은 `@base-ui/react`다. Radix를 추가하지 않는다.
- 배리언트는 `class-variance-authority`를 사용한다.
- 클래스 병합은 `cn` 패키지다. `lib/utils.ts`가 재내보내며, 앱 코드에서는 `@/lib/utils`에서 가져온다.
- 아이콘은 `lucide-react`만 사용한다.
- Tailwind CSS v4다. 토큰은 `app/globals.css`에 있다. `tailwind.config`는 없다.
- `components.json`이 기준이다. `style`은 `base-nova`, `baseColor`는 `neutral`, `cssVariables`는 true, `rtl`은 false, `iconLibrary`는 `lucide`다.

## Implementation Patterns

- 프리미티브는 `pnpm dlx shadcn@latest add <name>`으로 추가한다. 문서의 소스를 직접 붙여 넣지 않는다.
- 생성물의 `data-slot`과 variant API는 유지한다. `className`이나 `variant`로 표현되지 않을 때만 감싼다. 생성 파일을 복제해 포크하지 않는다.
- `components/ui` 안에서는 `bg-background`, `text-foreground`, `border-border`, `bg-primary` 같은 시맨틱 토큰을 쓴다. 팔레트 색을 하드코딩하지 않는다.
- `components.json`의 `rsc`는 true다. 프리미티브가 브라우저 API를 요구할 때만 클라이언트 컴포넌트로 둔다.
- 다크 모드는 `prefers-color-scheme`가 아니라 `.dark` 클래스다.

## Testing Strategy

컴포넌트 테스트 러너는 없다. UI를 바꾼 뒤에는 `pnpm lint`와 `pnpm exec tsc --noEmit`을 실행하고, 해당 화면에서 키보드 포커스, 비활성, 로딩, 에러 상태를 확인한다.

## Local Golden Rules

- 프리셋을 Radix나 React Aria로 바꾸지 않는다.
- `--font-sans: var(--font-sans)`처럼 폰트 변수가 자기 자신을 참조하게 만들지 않는다. sans는 `--font-geist-sans`, mono는 `--font-geist-mono`를 본다.
- 다른 아이콘 라이브러리나 컴포넌트 라이브러리를 설치하지 않는다.
- 토큰이 있는데 `components/ui`에 일회성 색 값을 넣지 않는다.
