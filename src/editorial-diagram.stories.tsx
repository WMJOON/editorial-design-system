import type { Meta, StoryObj } from "@storybook/react-vite";
import { EditorialMarkdown } from "./editorial-markdown.js";

const meta = { title: "Editorial/Diagram", component: EditorialMarkdown } satisfies Meta<typeof EditorialMarkdown>;
export default meta;
type Story = StoryObj<typeof meta>;

const fence = (variant: string, body: string) => `\`\`\`diagram ${variant}\n${body}\n\`\`\``;

export const Steps: Story = { args: { content: fence("steps", `# diagram steps
eyebrow: 예시 · 작은 제품으로 가설 확인
title: 두 제품으로 시장의 양쪽을 잇는 순서 (예시)
- 1단계 | 가설 정하기 | 어느 쪽 고객의\\n무엇을 확인할지 정한다
#> 예시: "식당이 예약 관리 도구에 돈을 낼 것인가"처럼 한 문장으로 적는다.
- 2단계 | 한쪽 제품 | 한쪽 고객에게 먼저 낸다 | items: 작게 만든다 ; 직접 설명한다 *
#> 예시: 직접 설명한 고객 수와 반응을 적어 둔다.
- 3단계 | 반대쪽 제품 | 먼저 모은 쪽의 데이터를 바탕으로 낸다
#> 예시: 앞 단계의 고객이 충분하지 않으면 이 단계를 미룬다.
foundation: 확인할 것 | 단계마다 무엇이 확인되면 넘어갈지 미리 적는다
caption: 화면을 빨리 만들어도 고객을 찾아가는 시간은 같은 비율로 줄지 않는다.`) } };

export const Compare: Story = { args: { content: fence("compare", `# diagram compare
eyebrow: 예시 · 지어낸 비교
title: 양면시장을 여는 두 순서 (예시)
criteria: 처음 만나는 고객 | 초기 비용 | 가장 큰 위험
- 한쪽 먼저 | 한 종류 | 낮음 | 반대쪽이 따라오지 않음 *
- 양쪽 동시 | 두 종류 | 높음 | 서로를 기다림
caption: 이 표의 값은 화면을 보여 주려고 지어낸 예시입니다.`) } };

export const Timeline: Story = { args: { content: fence("timeline", `# diagram timeline
eyebrow: 글에 나온 시점
title: 글에 나온 세 시점
- 2017-09 | 식당용 베타 | 캐치테이블이 식당용 예약 관리 시스템의 베타 버전을 냈다 *
#> 손님용 앱보다 식당 쪽 제품이 먼저였다.
- 2020-05 | Buffer Reply 종료 | 다른 회사의 사례. Buffer가 고객 응대 제품 Reply를 접었다
#> 두 제품이 서로 다른 고객을 상대할 때의 비용을 보여 주는 사례로 글에 나온다.
- 2020-09 | 손님용 앱 | 가맹점 데이터베이스를 쌓은 뒤 손님용 앱을 냈다 *
source: [월간조선, 캐치테이블 기사](https://monthly.chosun.com/news/articleView.html?idxno=22490)
check: reported
note: 캐치테이블 두 시점의 출처입니다. Buffer 항목의 출처는 Buffer의 2020-05-11 공지입니다.`) } };

export const Bar: Story = { args: { content: fence("bar", `# diagram bar
eyebrow: NBER 35275
title: AI 코딩 에이전트의 누적 효과
unit: %
- 커밋 | 240
#> 커밋은 코드 변경 기록이다.
- 프로젝트 수 | 80
- 실제 릴리스 | 30 *
#> 릴리스는 실제 출시를 뜻한다.
source: [Demirer, Musolff, Yang, Writing Code vs. Shipping Code](https://www.nber.org/papers/w35275)
caption: 실제 릴리스에서 나타난 효과는 커밋에서 나타난 효과보다 훨씬 작다.
asof: 2026-12-30 수집
note: 작업논문이며 초록만 확인한 수치입니다. GitHub 개발자 50만 명 이상의 자료를 분석했습니다.`) } };

/** 계열이 둘 이상이면 계열 선택이, 값이 섞인 순서면 정렬이 나타난다. 값은 모두 지어낸 예시다. */
export const StackedBar: Story = { args: { content: fence("bar", `title: 증감 분해 (예시)
series: 시장 효과 | 점유 효과
total: 순증감
unit: 억
- 클라우드 | 120 | 190
- 하드웨어 | 70 | -310
- 교육 | -40 | 25`) } };

export const SortableBar: Story = { args: { content: fence("bar", `title: 채널별 문의 (예시)
unit: 건
- 메일 | 40
- 채팅 | 88
- 전화 | 25
- 방문 | 52`) } };

export const InvalidSourceFallback: Story = { args: { content: fence("steps", "# diagram steps\n- 단계가 하나뿐이면 원문이 보인다") } };
