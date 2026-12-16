import { useEffect, useState } from 'react';
import type { SettingsSection } from '@shared/types';
import { Icon, type IconName } from './components/Icon';
import { TitleBar } from './components/TitleBar';
import { Toasts } from './components/Toasts';
import { Button } from './components/ui';
import { GeneralSection, TimersSection } from './components/settings/BasicSections';
import { AboutSection } from './components/settings/AboutSection';
import { ScheduleSection } from './components/settings/ScheduleSection';
import { TeamSection } from './components/settings/TeamSection';
import {
  BatterySection,
  DownloadSection,
  MeetingSection,
  PowSection,
  PresentationSection,
  ProcessSection,
} from './components/settings/SmartSections';
import type { SectionProps } from './components/settings/Controls';
import { api } from './lib/api';
import { cn } from './lib/cn';
import { useLumomamto, useTheme, useToasts } from './lib/useLumomamto';

interface NavItem {
  id: SettingsSection;
  label: string;
  icon: IconName;
}

const NAV_GROUPS: Array<{ title?: string; items: NavItem[] }> = [
  {
    items: [
      { id: 'general', label: 'General', icon: 'gear' },
      { id: 'timers', label: 'Timers & hotkeys', icon: 'clock' },
    ],
  },
  {
    title: 'Smart Modes',
    items: [
      { id: 'meeting', label: 'Meeting Guardian', icon: 'mic' },
      { id: 'downloads', label: 'Download Buddy', icon: 'download' },
      { id: 'processes', label: 'Compile Keeper', icon: 'terminal' },
      { id: 'presentation', label: 'Presentation Mode', icon: 'screen' },
      { id: 'battery', label: 'Battery guard', icon: 'battery' },
      { id: 'pow', label: 'Proof-of-Work', icon: 'activity' },
    ],
  },
  {
    title: 'Automation',
    items: [
      { id: 'schedule', label: 'Awake Schedule', icon: 'calendar' },
      { id: 'team', label: 'Team Awake', icon: 'users' },
    ],
  },
  {
    items: [{ id: 'about', label: 'About & privacy', icon: 'info' }],
  },
];

const SECTION_META: Record<SettingsSection, { label: string; description: string }> = {
  general: { label: 'General', description: 'Appearance, startup and notifications.' },
  timers: {
    label: 'Timers & hotkeys',
    description: 'How long Lumomamto stays awake, and how you control it.',
  },
  meeting: {
    label: 'Meeting Guardian',
    description: 'Automatic keep-awake during calls.',
  },
  downloads: {
    label: 'Download Buddy',
    description: 'Watch large transfers that are still growing.',
  },
  processes: {
    label: 'Compile Keeper',
    description: 'Watch builds, renders, syncs and containers.',
  },
  presentation: {
    label: 'Presentation Mode',
    description: 'One switch for demos, screensaver and DND extras.',
  },
  battery: {
    label: 'Battery guard',
    description: 'Safety release when you are running on battery.',
  },
  pow: {
    label: 'Proof-of-Work',
    description: 'Only stay awake while you are actually present.',
  },
  schedule: {
    label: 'Awake Schedule',
    description: 'Paint the hours that should stay awake each week.',
  },
  team: {
    label: 'Team Awake',
    description: 'Optional LAN presence. Privacy first, off by default.',
  },
  about: {
    label: 'About & privacy',
    description: 'Version, diagnostics and the offline promise.',
  },
};

export default function SettingsApp(): JSX.Element {
  const { status, settings, loading, error, updateSettings, clearError } = useLumomamto();
  const { toasts, dismiss } = useToasts();
  const [section, setSection] = useState<SettingsSection>('general');
  useTheme(settings);

  useEffect(() => {
    return api.onNavigate((next) => setSection(next));
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        void api.closeSettings();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (loading && (!status || !settings)) {
    return (
      <div className="app-shell flex h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <span className="aurora-fill flex h-12 w-12 animate-breathe items-center justify-center rounded-xl2 text-onaurora">
            <Icon name="gear" className="h-6 w-6" />
          </span>
          <p className="text-xs text-muted">Loading settings…</p>
        </div>
      </div>
    );
  }

  if (!status || !settings) {
    return (
      <div className="app-shell flex h-screen flex-col items-center justify-center gap-3 px-8 text-center">
        <Icon name="alert" className="h-6 w-6 text-warn" />
        <p className="text-sm font-medium">Settings unavailable</p>
        <p className="text-xs text-muted">{error ?? 'Unknown error.'}</p>
        <Button size="sm" onClick={() => void api.closeSettings()}>
          Close
        </Button>
      </div>
    );
  }

  const sectionProps: SectionProps = {
    status,
    settings,
    update: updateSettings,
  };

  const meta = SECTION_META[section];
  const scheduleActive = Boolean(
    status.detectors.find((detector) => detector.id === 'schedule')?.active,
  );

  const badgeFor = (id: SettingsSection): boolean => {
    if (id === 'team') return settings.team.enabled;
    if (id === 'schedule') return scheduleActive;
    if (id === 'meeting') return settings.meeting.enabled;
    if (id === 'downloads') return settings.download.enabled;
    if (id === 'processes') return settings.process.enabled;
    return false;
  };

  return (
    <div className="app-shell flex h-screen flex-col text-ink">
      <TitleBar platform={status.platform} context="settings" />

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-[204px] shrink-0 flex-col border-r border-line/50 bg-surface/40">
          <nav
            aria-label="Settings sections"
            className="scrollbar-thin flex-1 space-y-3.5 overflow-y-auto px-2 pb-3 pt-3"
          >
            {NAV_GROUPS.map((group, index) => (
              <div key={group.title ?? `group-${index}`}>
                {group.title ? (
                  <p className="px-2 pb-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
                    {group.title}
                  </p>
                ) : null}
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = item.id === section;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-current={active ? 'page' : undefined}
                          onClick={() => setSection(item.id)}
                          className={cn(
                            'group flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[11.5px] transition duration-150',
                            active
                              ? 'bg-aurora1/[0.12] font-medium text-ink shadow-[inset_2px_0_0_oklch(var(--aurora-1))]'
                              : 'text-muted hover:bg-elevated/50 hover:text-ink',
                          )}
                        >
                          <Icon
                            name={item.icon}
                            className={cn(
                              'h-3.5 w-3.5 shrink-0',
                              active ? 'text-aurora1' : 'text-faint group-hover:text-muted',
                            )}
                          />
                          <span className="truncate">{item.label}</span>
                          {badgeFor(item.id) ? (
                            <span
                              className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-good"
                              aria-label="active"
                            />
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>

          <div className="border-t border-line/50 px-3 py-2.5">
            <p className="flex items-center gap-1.5 text-[10px] text-faint">
              <span className="h-1 w-1 rounded-full bg-good" aria-hidden="true" />
              Offline by design
            </p>
            <p className="mt-1 text-[10px] text-faint/80">Version {status.version}</p>
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          <header className="flex shrink-0 items-start justify-between gap-3 border-b border-line/50 px-5 py-3.5">
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-semibold leading-5">{meta.label}</h1>
              <p className="mt-0.5 truncate text-[11px] text-muted">{meta.description}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden items-center gap-1.5 text-[10px] text-faint sm:flex">
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    status.awake ? 'bg-good' : 'bg-faint',
                  )}
                  aria-hidden="true"
                />
                {status.awake ? 'Screen awake' : 'Can sleep'}
              </span>
              <Button
                size="sm"
                variant="secondary"
                className="h-8 px-3"
                onClick={() => void api.closeSettings()}
              >
                Done
              </Button>
            </div>
          </header>

          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
            <div className="w-full px-5 py-4 pb-14">
              {error ? (
                <button
                  type="button"
                  onClick={clearError}
                  className="mb-3 flex w-full items-start gap-2 rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-left"
                >
                  <Icon name="alert" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />
                  <span className="flex-1 text-[11px] leading-4 text-warn">{error}</span>
                  <Icon name="x" className="h-3.5 w-3.5 text-warn/70" />
                </button>
              ) : null}

              <SectionBody section={section} props={sectionProps} />
            </div>
          </div>
        </main>
      </div>

      <Toasts toasts={toasts} dismiss={dismiss} />
    </div>
  );
}

function SectionBody({
  section,
  props,
}: {
  section: SettingsSection;
  props: SectionProps;
}): JSX.Element {
  switch (section) {
    case 'general':
      return <GeneralSection {...props} />;
    case 'timers':
      return <TimersSection {...props} />;
    case 'meeting':
      return <MeetingSection {...props} />;
    case 'downloads':
      return <DownloadSection {...props} />;
    case 'processes':
      return <ProcessSection {...props} />;
    case 'presentation':
      return <PresentationSection {...props} />;
    case 'battery':
      return <BatterySection {...props} />;
    case 'pow':
      return <PowSection {...props} />;
    case 'schedule':
      return <ScheduleSection {...props} />;
    case 'team':
      return <TeamSection {...props} />;
    case 'about':
      return <AboutSection {...props} />;
    default:
      return <GeneralSection {...props} />;
  }
}
