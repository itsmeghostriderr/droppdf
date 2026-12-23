import { TOOL_CATEGORIES, TOOLS_CATALOG } from '../engine/toolsCatalog';
import type { ToolCategory, ToolId } from '../engine/types';
import { getToolRouteById } from './routes';

export interface PrimaryNavItem {
  id: 'tools' | 'encode' | 'docs' | 'download' | 'faq';
  labelKey: 'tools' | 'encode' | 'docs' | 'download' | 'faq';
  fallbackLabel: string;
  href: string;
  routePath: string;
  hash?: string;
  hideInTauri?: boolean;
  isDropdown?: boolean;
}

export interface NavToolGroup {
  category: ToolCategory;
  labelKey: string;
  fallbackLabel: string;
  tools: Array<{
    id: ToolId;
    name: string;
    path: string;
    slug: string;
  }>;
}

const CATEGORY_FALLBACKS: Record<ToolCategory, string> = {
  organize: 'Organize',
  'convert-to-pdf': 'Convert to PDF',
  'convert-from-pdf': 'Convert from PDF',
  'edit-secure': 'Edit & Secure',
  images: 'Images',
};

export const PRIMARY_NAV_ITEMS: readonly PrimaryNavItem[] = [
  {
    id: 'tools',
    labelKey: 'tools',
    fallbackLabel: 'Tools',
    href: '/#tools',
    routePath: '/',
    hash: '#tools',
    isDropdown: true,
  },
  {
    id: 'encode',
    labelKey: 'encode',
    fallbackLabel: 'Encode',
    href: '/encode',
    routePath: '/encode',
  },
  {
    id: 'docs',
    labelKey: 'docs',
    fallbackLabel: 'Docs',
    href: '/docs',
    routePath: '/docs',
  },
  {
    id: 'download',
    labelKey: 'download',
    fallbackLabel: 'Download',
    href: '/download',
    routePath: '/download',
    hideInTauri: true,
  },
  {
    id: 'faq',
    labelKey: 'faq',
    fallbackLabel: 'FAQ',
    href: '/#faq',
    routePath: '/',
    hash: '#faq',
  },
];

export function getNavToolGroups(): NavToolGroup[] {
  return TOOL_CATEGORIES.map((cat) => ({
    category: cat.id,
    labelKey: cat.labelKey,
    fallbackLabel: CATEGORY_FALLBACKS[cat.id],
    tools: TOOLS_CATALOG.filter((tool) => tool.category === cat.id).map((tool) => {
      const route = getToolRouteById(tool.id);
      return {
        id: tool.id,
        name: tool.name,
        path: route.path,
        slug: route.slug,
      };
    }),
  }));
}
