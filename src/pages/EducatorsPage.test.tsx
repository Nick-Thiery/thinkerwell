import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { EducatorsPage } from './EducatorsPage';

// These tests cover the pages without an address (src/app/contact.ts); contactEmail.test.tsx covers them with the real one.
vi.mock('../app/contact', () => ({ CONTACT_EMAIL: null }));

function renderAt(path = '/educators') {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  const router = createMemoryRouter([{ path: '/educators', element: <EducatorsPage /> }], { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

describe('EducatorsPage', () => {
  it('starts with the hero: browse the course, set up a device, a lesson on paper, and what you need', () => {
    renderAt();
    expect(screen.getByRole('heading', { level: 1, name: 'For educators' })).toBeInTheDocument();
    expect(screen.getByText('Run a Thinkerwell lesson with your group')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse the courses' })).toHaveAttribute('href', '/courses');
    expect(screen.getByRole('link', { name: 'Set up a device' })).toHaveAttribute('href', '/educators/setup');
    expect(screen.getByRole('link', { name: 'See a lesson on paper' })).toHaveAttribute('href', '/lesson/finding-out-about-the-past/print');
    expect(screen.getByText('One device for every 1 to 3 learners, or one big screen')).toBeInTheDocument();
    // No link points at the old lesson list.
    expect(document.querySelector('a[href^="#"]')).toBeNull();
  });

  it('is a short start page: running a session, short videos, materials, this device, resources for a group, then questions', () => {
    renderAt();
    const order = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
    expect(order).toEqual([
      'What you need',
      'Run a session',
      'Short videos',
      'Teaching materials',
      'On this device',
      'Resources for your group',
      'Questions, or something to fix?',
    ]);
    // The lesson list is gone from this page: it lives at /educators/guides.
    expect(screen.queryByText('Preview any lesson')).toBeNull();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryAllByRole('link', { name: /^Teacher guide for Lesson/ })).toHaveLength(0);
  });

  it('says how to run a session in three short steps', () => {
    renderAt();
    const how = screen.getByRole('region', { name: 'Run a session' });
    expect(within(how).getAllByRole('listitem').map((item) => item.querySelector('.h3')?.textContent)).toEqual([
      'Choose your lessons',
      'Read, respond and discuss',
      'Reflect together',
    ]);
  });

  it('offers three short videos, each with a written version, and downloads none of them', () => {
    renderAt();
    const row = screen.getByRole('region', { name: 'Short videos' });
    expect(within(row).getAllByRole('heading', { level: 3 }).map((title) => title.textContent)).toEqual(['Run a session', 'Follow your class online', 'A tutor on the device']);
    expect(within(row).getAllByRole('button', { name: /^Play the video: / })).toHaveLength(3);
    expect(within(row).getAllByRole('button', { name: 'Read instead' })).toHaveLength(3);
    expect(document.querySelector('video')).toBeNull();
  });

  it('links the teaching materials and the tools for this device', () => {
    renderAt();
    const materials = screen.getByRole('region', { name: 'Teaching materials' });
    expect(within(materials).getByText('Teacher guides and answer keys')).toBeInTheDocument();
    expect(within(materials).getByRole('link', { name: 'Open the list' })).toHaveAttribute('href', '/educators/guides');
    const device = screen.getByRole('region', { name: 'On this device' });
    expect(within(device).getByText('Progress stays on the device it was made on.')).toBeInTheDocument();
    expect(within(device).getByRole('link', { name: 'See the class' })).toHaveAttribute('href', '/educators/class');
    expect(within(device).getByRole('link', { name: 'Print all certificates' })).toHaveAttribute('href', '/educators/class/certificates');
  });

  it('lists the resources for a group, with no learning study package', () => {
    renderAt();
    const group = screen.getByRole('region', { name: 'Resources for your group' });
    const titles = [...group.querySelectorAll('.tw-edu-check-title')].map((title) => title.textContent);
    expect(titles).toEqual(['Using Thinkerwell with a group', 'Session guide', 'Session record and feedback', 'Learner code cards']);
    expect(within(group).getByRole('link', { name: 'Read more' })).toHaveAttribute('href', '/organisations');
    expect(within(group).getByRole('link', { name: 'Print the guide' })).toHaveAttribute('href', '/educators/session-guide');
    expect(within(group).getByRole('link', { name: 'Make code cards' })).toHaveAttribute('href', '/educators/code-cards');

    // The optional learning study (information sheet, consent form, learning check) was retired on 11 November 2026.
    expect(document.body.textContent).not.toMatch(/learning study|Information sheet|Consent form|Learning check|Print the check|Print consent forms|Print information sheets/i);
    expect(document.querySelector('a[href*="consent-form"], a[href*="information-sheet"], a[href*="learning-check"]')).toBeNull();
    expect(document.querySelector('.tw-edu-study')).toBeNull();
  });

  it('says nothing about pilots except where to send pilot feedback, and nothing about what codes will do later', () => {
    renderAt();
    const card = screen.getByRole('region', { name: 'Questions, or something to fix?' });
    // For an organisation running a pilot (20 November 2026): one line and one button, in the questions card.
    expect(within(card).getByText('Running a pilot with Thinkerwell? Tell us what worked and what to change.')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Send pilot feedback' })).toHaveAttribute('href', '/contact?topic=pilot');
    const outside = document.body.textContent.replace(card.textContent, '');
    expect(outside).not.toMatch(/pilot|Later, codes/i);
    expect(card.textContent.match(/pilot/gi)).toHaveLength(2);
  });

  it('sends questions to the contact form, and shows no placeholder or form of its own while there is no address', () => {
    renderAt();
    const card = screen.getByRole('region', { name: 'Questions, or something to fix?' });
    expect(within(card).getByRole('link', { name: 'Send an enquiry' })).toHaveAttribute('href', '/contact');
    expect(screen.queryByText(/\[FEEDBACK EMAIL\]|\[CONTACT EMAIL\]/)).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });
});
