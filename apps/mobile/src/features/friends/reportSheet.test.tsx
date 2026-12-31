import { act } from 'react';
import { createRoot, type TestInstance } from 'test-renderer';

import { renderOnceBeforeTests } from '@/lib/firstRenderTesting';
import { renderedTexts } from '@/lib/renderedTexts';
import type { ReportForm } from '@watchline/client';

import { ReportSheet } from './ReportSheet';

let mockForm: ReportForm;
const mockUpdate = jest.fn();
const mockSend = jest.fn(() => Promise.resolve(true));

jest.mock('@watchline/client', () => ({ useReportForm: () => mockForm }));
jest.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({ colors: {} }) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

function formWith(patch: Partial<ReportForm> = {}): ReportForm {
  return {
    draft: { reason: null, explanation: '' },
    update: mockUpdate,
    explanationLength: 0,
    explanationLimit: 500,
    errors: {},
    status: 'idle',
    failure: null,
    send: mockSend,
    ...patch,
  };
}

const onBlock = jest.fn();
const onClose = jest.fn();

async function renderSheet({ canBlock = true } = {}) {
  const root = createRoot();
  await act(async () =>
    root.render(
      <ReportSheet
        reportedId="u-marin"
        name="marin"
        canBlock={canBlock}
        onBlock={onBlock}
        onClose={onClose}
      />,
    ),
  );
  return root.container;
}

const texts = renderedTexts;

const byTestID = (screen: TestInstance, id: string) =>
  screen.queryAll((n) => n.props.testID === id)[0];

beforeAll(() => {
  mockForm = formWith();
});
renderOnceBeforeTests(renderSheet);

beforeEach(() => {
  mockForm = formWith();
  jest.clearAllMocks();
});

describe('ReportSheet', () => {
  it('offers the six reasons and says who reads the Report and what it sends', async () => {
    const screen = await renderSheet();

    expect(texts(screen)).toEqual(
      expect.arrayContaining([
        'report.reasons.harassment',
        'report.reasons.hateful_or_sexual',
        'report.reasons.offensive_profile',
        'report.reasons.impersonation',
        'report.reasons.spam',
        'report.reasons.other',
        'report.whoReads',
      ]),
    );
  });

  it('picks a reason, and sends on Send', async () => {
    const screen = await renderSheet();

    await act(async () => byTestID(screen, 'report-reason-spam')?.props.onClick());
    await act(async () => byTestID(screen, 'report-send')?.props.onClick());

    expect(mockUpdate).toHaveBeenCalledWith({ reason: 'spam' });
    expect(mockSend).toHaveBeenCalledTimes(1);
  });

  it('says to try again tomorrow once the day’s 5 Reports are sent', async () => {
    mockForm = formWith({ failure: 'limitReached' });
    const screen = await renderSheet();
    expect(texts(screen)).toContain('report.limitReached');
  });

  it('says sending failed, keeping what was typed in the field', async () => {
    mockForm = formWith({
      failure: 'sendingFailed',
      draft: { reason: 'other', explanation: 'Il m’insulte' },
    });
    const screen = await renderSheet();
    expect(texts(screen)).toContain('report.sendingFailed');
    expect(byTestID(screen, 'report-explanation')?.props.value).toBe('Il m’insulte');
  });

  it('thanks the reporter once sent, and offers to Block the person too', async () => {
    mockForm = formWith({ status: 'sent' });
    const screen = await renderSheet();

    expect(texts(screen)).toEqual(
      expect.arrayContaining(['report.thanksTitle', 'report.alsoBlock']),
    );
    await act(async () => byTestID(screen, 'report-block')?.props.onClick());
    expect(onBlock).toHaveBeenCalledTimes(1);
  });

  it('does not offer to Block someone already Blocked', async () => {
    mockForm = formWith({ status: 'sent' });
    const screen = await renderSheet({ canBlock: false });

    expect(texts(screen)).toContain('report.thanksTitle');
    expect(byTestID(screen, 'report-block')).toBeUndefined();
  });
});
