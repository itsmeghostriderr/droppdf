import { useId } from 'react';
import {
  buildContactMailto,
  getConfiguredSocialLinks,
  isEmailConfigured,
  SOCIAL_LINKS,
  SUPPORT_EMAIL,
  type SocialLinkItem,
  type SocialPlatformId,
} from '../config/support';
import { getUiText } from '../i18n/uiText';
import { useAppStore } from '../store/useAppStore';
import { handleExternalAnchorClick } from '../utils/externalLinks';

export interface SocialLinksProps {
  includeEmail?: boolean;
  className?: string;
  socialLinks?: readonly SocialLinkItem[];
  supportEmail?: string;
}

const ICON_SIZE_CLASS = 'w-5 h-5 shrink-0';
const LINK_BUTTON_CLASS =
  'inline-flex items-center justify-center w-10 h-10 sm:w-9 sm:h-9 rounded-[9px] border border-[var(--color-border)] bg-[var(--color-bg)]/80 hover:border-[var(--color-primary)] hover:bg-[var(--color-surface)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]';

function InstagramLogo({ gradientId }: { gradientId: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={ICON_SIZE_CLASS}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={gradientId} cx="30%" cy="107%" r="150%">
          <stop offset="0%" stopColor="#fdf497" />
          <stop offset="5%" stopColor="#fdf497" />
          <stop offset="45%" stopColor="#fd5949" />
          <stop offset="60%" stopColor="#d6249f" />
          <stop offset="90%" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <path
        fill={`url(#${gradientId})`}
        d="M12 0C8.74 0 8.333.015 7.053.072 5.775.132 4.905.333 4.14.63c-.789.306-1.459.717-2.126 1.384S.935 3.35.63 4.14C.333 4.905.131 5.775.072 7.053.012 8.333 0 8.74 0 12s.015 3.667.072 4.947c.06 1.277.261 2.148.558 2.913a5.885 5.885 0 0 0 1.384 2.126A5.868 5.868 0 0 0 4.14 23.37c.766.296 1.636.499 2.913.558C8.333 23.988 8.74 24 12 24s3.667-.015 4.947-.072c1.277-.06 2.148-.262 2.913-.558a5.898 5.898 0 0 0 2.126-1.384 5.86 5.86 0 0 0 1.384-2.126c.296-.765.499-1.636.558-2.913.06-1.28.072-1.687.072-4.947s-.015-3.667-.072-4.947c-.06-1.277-.262-2.149-.558-2.913a5.89 5.89 0 0 0-1.384-2.126A5.847 5.847 0 0 0 19.86.63c-.765-.297-1.636-.499-2.913-.558C15.667.012 15.26 0 12 0zm0 2.16c3.203 0 3.585.016 4.85.071 1.17.055 1.805.249 2.227.415.562.217.96.477 1.382.896.419.42.679.819.896 1.381.164.422.36 1.057.413 2.227.057 1.266.07 1.646.07 4.85s-.015 3.585-.074 4.85c-.061 1.17-.256 1.805-.421 2.227a3.81 3.81 0 0 1-.899 1.382 3.744 3.744 0 0 1-1.38.896c-.42.164-1.065.36-2.235.413-1.274.057-1.649.07-4.859.07-3.211 0-3.586-.015-4.859-.074-1.171-.061-1.816-.256-2.236-.421a3.716 3.716 0 0 1-1.379-.899 3.644 3.644 0 0 1-.9-1.38c-.165-.42-.359-1.065-.42-2.235-.045-1.26-.061-1.649-.061-4.844 0-3.196.016-3.586.061-4.861.061-1.17.255-1.814.42-2.234.21-.57.479-.96.9-1.381.419-.419.81-.689 1.379-.898.42-.166 1.051-.361 2.221-.421 1.275-.045 1.65-.06 4.859-.06l.045.03zm0 3.678a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 1 0 0-12.324zM12 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm7.846-10.405a1.441 1.441 0 0 1-2.88 0 1.441 1.441 0 0 1 2.88 0z"
      />
    </svg>
  );
}

function FacebookLogo() {
  return (
    <svg
      viewBox="0 0 24 24"
      className={ICON_SIZE_CLASS}
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12.073" r="11.5" fill="#FFFFFF" />
      <path
        fill="#0866FF"
        d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
      />
    </svg>
  );
}

function XLogo() {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`${ICON_SIZE_CLASS} text-black dark:text-white`}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function ThreadsLogo() {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`${ICON_SIZE_CLASS} text-black dark:text-white`}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098c1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015c-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164c1.43 1.783 3.631 2.698 6.54 2.717c2.623-.02 4.358-.631 5.8-2.045c1.647-1.613 1.618-3.593 1.09-4.798c-.31-.71-.873-1.3-1.634-1.75c-.192 1.352-.622 2.446-1.284 3.272c-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801c-1.063-.689-1.685-1.74-1.752-2.964c-.065-1.19.408-2.285 1.33-3.082c.88-.76 2.119-1.207 3.583-1.291a14 14 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757c-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32l-1.757-1.18c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388q.163.07.321.142c1.49.7 2.58 1.761 3.154 3.07c.797 1.82.871 4.79-1.548 7.158c-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69q-.362 0-.739.021c-1.836.103-2.98.946-2.916 2.143c.067 1.256 1.452 1.839 2.784 1.767c1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221" />
    </svg>
  );
}

function MailEnvelopeLogo() {
  return (
    <svg
      viewBox="0 0 24 24"
      className={ICON_SIZE_CLASS}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="2" y="4" width="20" height="16" rx="3.2" fill="#0F9D8A" />
      <path d="M4.2 5.5 12 12l7.8-6.5A2.4 2.4 0 0 0 18.8 4H5.2c-.36 0-.7.1-.99.27z" fill="#14B8A6" />
      <path
        d="M3.5 6.4 12 13.1l8.5-6.7"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function renderPlatformIcon(id: SocialPlatformId, instagramGradId: string) {
  switch (id) {
    case 'instagram':
      return <InstagramLogo gradientId={instagramGradId} />;
    case 'facebook':
      return <FacebookLogo />;
    case 'x':
      return <XLogo />;
    case 'threads':
      return <ThreadsLogo />;
  }
}

export function SocialLinks({
  includeEmail = false,
  className = '',
  socialLinks = SOCIAL_LINKS,
  supportEmail = SUPPORT_EMAIL,
}: SocialLinksProps) {
  const language = useAppStore((s) => s.language);
  const rawId = useId();
  const instagramGradId = `ig-grad-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const configuredSocials = getConfiguredSocialLinks(socialLinks);
  const showEmail = includeEmail && isEmailConfigured(supportEmail);

  if (configuredSocials.length === 0 && !showEmail) {
    return null;
  }

  const emailHref = showEmail ? buildContactMailto('', supportEmail) : '';
  const emailLabel = getUiText(language, 'Email DropPDF support');

  return (
    <div
      role="group"
      aria-label={getUiText(language, 'Social links')}
      className={`flex flex-wrap items-center gap-2 ${className}`.trim()}
    >
      {configuredSocials.map((item) => {
        const label = getUiText(language, item.labelKey);
        return (
          <a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            title={label}
            onClick={(e) => {
              void handleExternalAnchorClick(e, item.url);
            }}
            className={LINK_BUTTON_CLASS}
          >
            {renderPlatformIcon(item.id, instagramGradId)}
          </a>
        );
      })}
      {showEmail && (
        <a
          href={emailHref}
          rel="noopener noreferrer"
          aria-label={emailLabel}
          title={emailLabel}
          onClick={(e) => {
            void handleExternalAnchorClick(e, emailHref);
          }}
          className={LINK_BUTTON_CLASS}
        >
          <MailEnvelopeLogo />
        </a>
      )}
    </div>
  );
}
