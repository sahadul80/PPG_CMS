import {
  Briefcase, Building2, Coins, Database, FileSpreadsheet, FileText, Globe, Image as ImageIcon, LayoutDashboard, LayoutGrid,
  Network, PanelsTopLeft, Settings, TreePine, Type, Users, Workflow, Newspaper, FolderTree, ClipboardList, Palette, Plug,
  type LucideIcon,
} from 'lucide-react'

/**
 * Plugins refer to sidebar icons by name (functions cannot cross the server/client boundary).
 * Add names here when a plugin needs another icon.
 */
export const ADMIN_ICONS: Record<string, LucideIcon> = {
  briefcase: Briefcase, building: Building2, coins: Coins, database: Database, spreadsheet: FileSpreadsheet, file: FileText,
  globe: Globe, image: ImageIcon, dashboard: LayoutDashboard, grid: LayoutGrid, network: Network, panels: PanelsTopLeft,
  settings: Settings, tree: TreePine, type: Type, users: Users, workflow: Workflow, news: Newspaper, folder: FolderTree,
  clipboard: ClipboardList, palette: Palette, plug: Plug,
}
export function resolveIcon(name?: string): LucideIcon { return (name && ADMIN_ICONS[name]) || FileText }
