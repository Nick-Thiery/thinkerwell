import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../../i18n';
import { LessonRow } from './LessonRow';

function renderRow(title: string, question: string) {
  render(
    <I18nProvider>
      <LessonRow number={1} title={title} question={question} time="About 25–35 min" href="/lesson/x/read" />
    </I18nProvider>,
  );
}

describe('LessonRow', () => {
  it('shows the guiding question under the title', () => {
    renderRow('What can a pot tell us?', 'What can objects tell us about people who left no writing?');
    expect(screen.getByText('What can objects tell us about people who left no writing?')).toBeInTheDocument();
  });

  it('does not say a question twice when it is the title (World Geography’s lessons)', () => {
    renderRow('Why do people move between places?', 'Why do people move between places?');
    expect(screen.getAllByText('Why do people move between places?')).toHaveLength(1);
  });
});
