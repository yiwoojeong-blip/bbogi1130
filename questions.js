/**
 * 교실 발표용 질문 및 아이스브레이킹 미션 데이터
 * 카테고리: 인문/사회, 과학/기술, 창의/토론, 아이스브레이킹
 */
const PRESENTATION_QUESTIONS = [
  // 인문/사회 (7개)
  {
    category: "인문/사회",
    text: "역사 속 인물 한 명과 점심을 먹을 수 있다면 누구를 만나 어떤 질문을 하고 싶나요?"
  },
  {
    category: "인문/사회",
    text: "우리 학교나 동네에 새로운 규칙을 딱 하나 만들 수 있다면 무엇을 만들고 싶나요?"
  },
  {
    category: "인문/사회",
    text: "최근에 읽은 책, 영화, 또는 뉴스 중에서 친구들에게 꼭 추천하고 싶은 이야기는?"
  },
  {
    category: "인문/사회",
    text: "100년 뒤 미래의 역사 교과서에 오늘날의 어떤 문화가 가장 크게 실릴 것 같나요?"
  },
  {
    category: "인문/사회",
    text: "세계에서 딱 한 도시에서 1년 동안 살아볼 수 있다면 어디를 선택하고, 그 이유는 무엇인가요?"
  },
  {
    category: "인문/사회",
    text: "지금까지 배운 교과 내용 중 실제 생활에서 가장 유용하다고 느낀 지식은 무엇인가요?"
  },
  {
    category: "인문/사회",
    text: "타임머신을 타고 과거로 딱 10분만 돌아갈 수 있다면 언제로 가서 무엇을 보고 싶나요?"
  },

  // 과학/기술 (7개)
  {
    category: "과학/기술",
    text: "AI(인공지능)가 절대 대신할 수 없는 인간만의 가장 중요한 능력은 무엇이라고 생각하나요?"
  },
  {
    category: "과학/기술",
    text: "일상생활의 불편함을 해결하는 발명품을 하나 만든다면 어떤 기능을 넣고 싶나요?"
  },
  {
    category: "과학/기술",
    text: "화성에 인류 최초의 학교가 세워진다면, 지구 학교와 가장 크게 달라질 점은 무엇일까요?"
  },
  {
    category: "과학/기술",
    text: "지구의 기후 위기를 막기 위해 우리 반이 오늘부터 바로 실천할 수 있는 아이디어는?"
  },
  {
    category: "과학/기술",
    text: "스마트폰 없이 일주일을 보내야 한다면, 가장 먼저 무엇을 하며 시간을 보낼 건가요?"
  },
  {
    category: "과학/기술",
    text: "자율주행 자동차, 가상현실(VR), 로봇 중 10년 뒤 우리 삶에 가장 큰 변화를 줄 기술은?"
  },
  {
    category: "과학/기술",
    text: "동물의 언어 번역기가 발명된다면, 어떤 동물에게 가장 먼저 무슨 말을 걸어보고 싶나요?"
  },

  // 창의/토론 (7개)
  {
    category: "창의/토론",
    text: "'평생 여름만 있는 세상' vs '평생 겨울만 있는 세상' 중 하나를 고른다면? 이유를 설명해 주세요!"
  },
  {
    category: "창의/토론",
    text: "모든 기억을 완벽하게 저장하는 능력과 싫은 기억을 지우는 능력 중 하나를 고른다면?"
  },
  {
    category: "창의/토론",
    text: "학교 수업 시간을 하루 1시간 줄이는 대신 방학이 짧아진다면 찬성인가요, 반대인가요?"
  },
  {
    category: "창의/토론",
    text: "투명 인간이 되는 능력과 하늘을 나는 능력 중 하나만 가질 수 있다면 무엇을 선택할까요?"
  },
  {
    category: "창의/토론",
    text: "무인도에 딱 3가지 물건만 가져갈 수 있다면 무엇을 챙기고, 어떻게 활용할 건가요?"
  },
  {
    category: "창의/토론",
    text: "실패를 절대 하지 않는 인생과 실패는 많지만 크게 성공하는 인생 중 어떤 쪽이 더 나을까요?"
  },
  {
    category: "창의/토론",
    text: "우리 반을 대표하는 마스코트 캐릭터를 만든다면 어떤 모습과 이름을 지어주고 싶나요?"
  },

  // 아이스브레이킹 / 미션 (7개)
  {
    category: "아이스브레이킹",
    text: "오늘 발표를 시작하기 전에 우리 반 친구들에게 힘찬 응원 한마디를 전해주세요!"
  },
  {
    category: "아이스브레이킹",
    text: "최근 나를 가장 크게 웃게 만들었던 사소하지만 즐거운 순간을 30초 안에 소개해 주세요."
  },
  {
    category: "아이스브레이킹",
    text: "나를 가장 잘 표현하는 단어 3가지(해시태그)를 골라 이유와 함께 발표해 주세요."
  },
  {
    category: "아이스브레이킹",
    text: "지금 머릿속에 떠오르는 가장 좋아하는 음식의 매력을 광고 모델처럼 소개해 주세요!"
  },
  {
    category: "아이스브레이킹",
    text: "올해가 끝나기 전에 꼭 이루고 싶은 나만의 작은 목표 하나를 공유해 주세요."
  },
  {
    category: "아이스브레이킹",
    text: "오늘 기분을 날씨나 색깔로 표현한다면 무엇인가요? 그 이유도 짧게 들려주세요."
  },
  {
    category: "아이스브레이킹",
    text: "옆자리 또는 반 친구 한 명을 칭찬하는 따뜻한 한마디로 발표를 열어주세요!"
  }
];

let _lastQuestionIndex = -1;

/**
 * PRESENTATION_QUESTIONS 배열에서 무작위 발표 질문/미션을 반환합니다.
 * 직전에 선택된 질문과 연속 중복되지 않도록 처리합니다.
 * @returns {{ category: string, text: string }}
 */
function getRandomQuestion() {
  if (!Array.isArray(PRESENTATION_QUESTIONS) || PRESENTATION_QUESTIONS.length === 0) {
    return {
      category: "기본",
      text: "오늘의 주제에 대해 자유롭게 발표해 주세요!"
    };
  }

  if (PRESENTATION_QUESTIONS.length === 1) {
    _lastQuestionIndex = 0;
    return PRESENTATION_QUESTIONS[0];
  }

  let nextIndex;
  do {
    nextIndex = Math.floor(Math.random() * PRESENTATION_QUESTIONS.length);
  } while (nextIndex === _lastQuestionIndex);

  _lastQuestionIndex = nextIndex;
  return PRESENTATION_QUESTIONS[nextIndex];
}
