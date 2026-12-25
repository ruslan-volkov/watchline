import { act } from 'react';
import { createRoot, type TestInstance } from 'test-renderer';

import { AnalyticsQuestion } from './AnalyticsQuestion';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({ colors: { accent: 'gold', surfaceAlt: 'grey' } }),
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

async function renderQuestion(onAnswer: (shares: boolean) => void) {
  const root = createRoot();
  await act(async () => root.render(<AnalyticsQuestion onAnswer={onAnswer} />));
  return root.container;
}

function button(screen: TestInstance, testID: string) {
  const [node] = screen.queryAll((n) => n.props.testID === testID);
  if (!node) throw new Error(`no button ${testID}`);
  return node;
}

const texts = (screen: TestInstance) =>
  screen.queryAll((n) => n.type === 'Text').flatMap((n) => n.children);

describe('AnalyticsQuestion', () => {
  it('asks whether to share usage statistics, and says what they never hold', async () => {
    const screen = await renderQuestion(jest.fn());

    expect(texts(screen)).toEqual(
      expect.arrayContaining([
        'analyticsQuestion.title',
        'analyticsQuestion.body',
        'analyticsQuestion.refuse',
        'analyticsQuestion.accept',
      ]),
    );
  });

  it.each([
    ['analytics-question-refuse', false],
    ['analytics-question-accept', true],
  ])('answers with %s', async (testID, shares) => {
    const onAnswer = jest.fn();
    const screen = await renderQuestion(onAnswer);

    await act(async () => button(screen, testID).props.onClick());

    expect(onAnswer).toHaveBeenCalledWith(shares);
  });

  it('gives Refuse and Accept the same weight', async () => {
    const screen = await renderQuestion(jest.fn());
    const refuse = button(screen, 'analytics-question-refuse');
    const accept = button(screen, 'analytics-question-accept');

    expect(refuse.props.style).toEqual(accept.props.style);
  });
});
