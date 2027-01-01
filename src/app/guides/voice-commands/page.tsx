import Link from 'next/link';
import { AppFooter } from '../../../components/AppFooter';
import { AppHeader } from '../../../components/AppHeader';
import { Breadcrumbs } from '../../../components/Breadcrumbs';
import { JsonLd } from '../../../components/JsonLd';
import { getHomeVoiceCommands } from '../../../lib/dictation/home-commands';
import {
  buildBreadcrumbLd,
  buildPageMetadata,
  buildTechArticleLd,
} from '../../../lib/seo';

const title = 'Voice Commands & Keyboard Shortcuts — OpenDocTTS';
const description =
  'Complete reference for OpenDocTTS hands-free voice commands in 9 languages (home screen), 12 in-editor English formatting commands, custom snippets, and keyboard shortcuts.';

export const metadata = buildPageMetadata({
  title,
  description,
  path: '/guides/voice-commands/',
  type: 'article',
});

const LANG_LIST = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'mr', label: 'Marathi (मराठी)' },
  { code: 'ur', label: 'Urdu (اردو)' },
  { code: 'es', label: 'Spanish (Español)' },
  { code: 'it', label: 'Italian (Italiano)' },
  { code: 'pt', label: 'Portuguese (Português)' },
  { code: 'fr', label: 'French (Français)' },
  { code: 'de', label: 'German (Deutsch)' },
] as const;

const EDITOR_COMMANDS = [
  { say: 'new line', action: 'Insert a line break inside the current paragraph.' },
  { say: 'new paragraph', action: 'Start a new paragraph.' },
  { say: 'delete that', action: 'Delete the last dictated utterance.' },
  { say: 'undo', action: 'Undo the previous edit.' },
  { say: 'redo', action: 'Redo the previously undone edit.' },
  { say: 'bold that', action: 'Toggle bold formatting on the last dictated phrase.' },
  { say: 'italic that', action: 'Toggle italic formatting on the last dictated phrase.' },
  { say: 'heading one / heading 1', action: 'Apply Heading 1 style.' },
  { say: 'heading two / heading 2', action: 'Apply Heading 2 style.' },
  { say: 'bullet list', action: 'Start or toggle a bulleted list.' },
  { say: 'numbered list', action: 'Start or toggle a numbered list.' },
  { say: 'insert snippet <name>', action: 'Insert a saved snippet matching <name> from Settings.' },
  { say: 'stop listening', action: 'Stop active microphone dictation immediately.' },
];

export default function VoiceCommandsPage() {
  const breadcrumbs = [
    { name: 'Home', path: '/' },
    { name: 'Help', path: '/help/' },
    { name: 'Voice Commands', path: '/guides/voice-commands/' },
  ];

  return (
    <>
      <JsonLd
        data={[
          buildTechArticleLd({ title, description, path: '/guides/voice-commands/' }),
          buildBreadcrumbLd(breadcrumbs),
        ]}
      />
      <AppHeader />
      <main className="content-page">
        <Breadcrumbs items={breadcrumbs} />
        <h1>Voice Commands &amp; Keyboard Shortcuts</h1>
        <p className="tldr-box">
          Navigate the home screen hands-free in any of <strong>9 supported languages</strong>, and
          format documents inside the editor using whole-utterance English voice commands. Press{' '}
          <code>Ctrl/Cmd + Shift + D</code> anytime to toggle dictation.
        </p>

        <section className="card">
          <h2>In-Editor Voice Commands (English)</h2>
          <p>
            Commands match only <strong>whole utterances between pauses</strong>. Saying
            &ldquo;please insert a new paragraph here&rdquo; types normally instead of triggering
            a command. Voice commands can also be toggled off in Settings.
          </p>
          <table>
            <thead>
              <tr>
                <th>Say (alone)</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {EDITOR_COMMANDS.map((cmd) => (
                <tr key={cmd.say}>
                  <td>
                    <code>{cmd.say}</code>
                  </td>
                  <td>{cmd.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card">
          <h2>Home Screen Voice Commands (All 9 Languages)</h2>
          <p>
            On the OpenDocTTS landing screen, each command below is displayed dynamically for your
            selected language and can be spoken or clicked.
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Language</th>
                  <th>Create doc</th>
                  <th>Open doc</th>
                  <th>Start dictation</th>
                  <th>Stop listening</th>
                </tr>
              </thead>
              <tbody>
                {LANG_LIST.map(({ code, label }) => {
                  const locale = getHomeVoiceCommands(code);
                  const byAction = new Map(locale.commands.map((c) => [c.action, c.phrase]));
                  return (
                    <tr key={code}>
                      <td>
                        <strong>{label}</strong>
                      </td>
                      <td>{byAction.get('create_doc')}</td>
                      <td>{byAction.get('open_doc')}</td>
                      <td>{byAction.get('start_dictation')}</td>
                      <td>{byAction.get('stop_listening')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="guide-note">
            Source of truth: generated directly from <code>src/lib/dictation/home-commands.ts</code>
            . Common politeness prefixes (<em>&ldquo;please&rdquo;</em>, <em>&ldquo;hey&rdquo;</em>
            , <em>&ldquo;ok&rdquo;</em>) and trailing punctuation are normalized automatically.
          </p>
        </section>

        <section className="card">
          <h2>Keyboard Shortcuts</h2>
          <table>
            <thead>
              <tr>
                <th>Shortcut</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <code>Ctrl/Cmd + Shift + D</code>
                </td>
                <td>Toggle on-device dictation on or off anywhere in the app.</td>
              </tr>
              <tr>
                <td>
                  <code>Enter</code> (in document title)
                </td>
                <td>Confirm rename and return focus directly to the document canvas.</td>
              </tr>
              <tr>
                <td>
                  <code>Ctrl/Cmd + Z</code> / <code>Shift + Z</code>
                </td>
                <td>Undo / Redo edits inside the DOCX editor.</td>
              </tr>
              <tr>
                <td>
                  <code>Ctrl/Cmd + P</code>
                </td>
                <td>Open clean print / PDF export view (strips all editor chrome).</td>
              </tr>
            </tbody>
          </table>
        </section>

        <div className="inline-cta-row">
          <Link href="/" className="btn btn-primary landing-action-btn" style={{ textDecoration: 'none' }}>
            Try voice commands
          </Link>
          <Link href="/guides/languages/" className="btn landing-action-btn" style={{ textDecoration: 'none' }}>
            Supported Languages
          </Link>
          <Link href="/guides/getting-started/" className="btn landing-action-btn" style={{ textDecoration: 'none' }}>
            Quick Start Guide
          </Link>
        </div>
      </main>
      <AppFooter />
    </>
  );
}
