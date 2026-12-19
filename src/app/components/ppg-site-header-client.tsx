"use client";

import Image from "next/image";
import Link from "next/link";
import { createPortal } from "react-dom";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { ArrowUpRight, ChevronDown, Mail, Menu, X } from "lucide-react";
import PpgThemeToggle from "./ppg-theme-toggle";

export type MenuItem = {
  id: string;
  label: string;
  href: string;
  description?: string;
  external?: boolean;
  folder?: boolean;
  children: MenuItem[];
};
export type MenuGroup = MenuItem;

/** Keep in sync with the 1200px breakpoint in ppg-header.css. */
const DESKTOP_QUERY = "(min-width: 1200px)";
const HOVER_CLOSE_DELAY_MS = 140;
const VIEWPORT_GUTTER_PX = 16;
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function isPageActive(pathname: string, href: string) {
  if (!href || href === "#") return false;
  if (href === "/services") {
    return pathname === "/services" || (pathname.startsWith("/services/") && !pathname.startsWith("/services/visa-processing"));
  }
  if (href === "/services/visa-processing") return pathname.startsWith(href);
  if (href === "/about" || href === "/careers") return pathname === href;
  return pathname === href || pathname.startsWith(`${href.replace(/\/$/, "")}/`);
}

function treeItemIsActive(pathname: string, item: MenuItem): boolean {
  return (!item.folder && isPageActive(pathname, item.href)) || item.children.some((child) => treeItemIsActive(pathname, child));
}

/** True when `path` is the open path or one of its ancestors. */
function isPrefix(path: string[], open: string[]) {
  return path.length <= open.length && path.every((id, index) => open[index] === id);
}

function domId(path: string[]) {
  return `ppgh-${path.join("-").replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

function usesWidePanel(item: MenuItem) {
  return item.children.length > 5 || item.children.some((child) => child.children.length > 0);
}

type HeaderProps = {
  groups: MenuGroup[]
  brandName?: string
  brandTagline?: string
  logo?: string
  toplineText?: string
  primaryEmail?: string
  recruitmentEmail?: string
  recruitmentLabel?: string
  homeLabel?: string
  contactLabel?: string
  contactHref?: string
}

export default function PpgSiteHeaderClient({
  groups,
  brandName = 'PEOPLE PULSE',
  brandTagline = 'GLOBAL LTD',
  logo = '/img/ppg_logo.png',
  toplineText = 'UK-based professional services · People · Business · Community',
  primaryEmail = 'info@peoplepulseglobal.net',
  recruitmentEmail = 'recruitment@peoplepulseglobal.net',
  recruitmentLabel = 'Recruitment enquiries',
  homeLabel = 'Home',
  contactLabel = 'Contact',
  contactHref = '/contact',
}: HeaderProps) {
  const pathname = usePathname() || "/";
  const [drawerOpen, setDrawerOpen] = useState(false);
  // The open branch of the menu tree, e.g. ["services", "visa"]. Ancestors of
  // an open submenu stay open, which fixes nested items collapsing their parent.
  const [openPath, setOpenPath] = useState<string[]>([]);
  const [isDesktop, setIsDesktop] = useState(true);
  const [scrolled, setScrolled] = useState(false);

  const navRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const hoverTimer = useRef<number | null>(null);
  const wasDrawerOpen = useRef(false);

  const isOpen = (path: string[]) => isPrefix(path, openPath);
  const toggle = (path: string[]) => setOpenPath((current) => (isPrefix(path, current) ? path.slice(0, -1) : path));

  const cancelHoverClose = () => {
    if (hoverTimer.current !== null) {
      window.clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  };

  const closeAll = useCallback(() => {
    setDrawerOpen(false);
    setOpenPath([]);
  }, []);

  const openDrawer = () => {
    const currentGroup = groups.find((group) => group.children.length > 0 && treeItemIsActive(pathname, group));
    setOpenPath(currentGroup ? [currentGroup.id] : []);
    setDrawerOpen(true);
  };

  // Track the desktop/drawer breakpoint and reset menus when it changes.
  useIsomorphicLayoutEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY);
    const sync = () => {
      const desktop = query.matches;
      setIsDesktop(desktop);
      // A breakpoint transition closes the drawer before navigation is moved
      // between the header and the body portal.
      setDrawerOpen(false);
      setOpenPath([]);
    };
    sync();
    // Safari versions before MediaQueryList.addEventListener use addListener.
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", sync);
      return () => query.removeEventListener("change", sync);
    }
    query.addListener(sync);
    return () => query.removeListener(sync);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => closeAll(), [pathname, closeAll]);
  useEffect(() => () => cancelHoverClose(), []);

  // Lock page scroll behind the drawer.
  useEffect(() => {
    if (!drawerOpen) return;
    const body = document.body.style.overflow;
    const root = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = body;
      document.documentElement.style.overflow = root;
    };
  }, [drawerOpen]);

  // Escape closes the drawer, or the open desktop panel (returning focus to its caret).
  useEffect(() => {
    if (!drawerOpen && openPath.length === 0) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (drawerOpen) {
        closeAll();
        return;
      }
      const groupId = openPath[0];
      setOpenPath([]);
      document.querySelector<HTMLButtonElement>(`[data-ppgh-caret="${CSS.escape(groupId)}"]`)?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, openPath, closeAll]);

  // Desktop: a click anywhere outside the navigation closes the open panel.
  useEffect(() => {
    if (!isDesktop || openPath.length === 0) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) setOpenPath([]);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [isDesktop, openPath.length]);

  // Desktop: keep the open panel inside the viewport. Measured from the
  // untransformed trigger position so the open animation does not skew it.
  useIsomorphicLayoutEffect(() => {
    if (!isDesktop || !openPath[0]) return;
    const panel = navRef.current?.querySelector<HTMLElement>(`[data-ppgh-panel="${CSS.escape(openPath[0])}"]`);
    const anchor = panel?.parentElement;
    if (!panel || !anchor) return;
    const clamp = () => {
      const viewport = document.documentElement.clientWidth;
      const left = anchor.getBoundingClientRect().left;
      const right = left + panel.offsetWidth;
      let shift = 0;
      if (right > viewport - VIEWPORT_GUTTER_PX) shift = viewport - VIEWPORT_GUTTER_PX - right;
      if (left + shift < VIEWPORT_GUTTER_PX) shift = VIEWPORT_GUTTER_PX - left;
      panel.style.setProperty("--ppgh-shift", `${Math.round(shift)}px`);
    };
    clamp();
    window.addEventListener("resize", clamp);
    return () => window.removeEventListener("resize", clamp);
  }, [isDesktop, openPath]);

  // Drawer focus management: move focus in, trap Tab, restore focus on close.
  useEffect(() => {
    if (!drawerOpen) {
      if (wasDrawerOpen.current) menuButtonRef.current?.focus();
      wasDrawerOpen.current = false;
      return;
    }
    wasDrawerOpen.current = true;
    closeButtonRef.current?.focus();
    const trapTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const items = Array.from(navRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(
        (item) => item.getClientRects().length > 0 && getComputedStyle(item).visibility !== "hidden",
      );
      if (!items.length) return event.preventDefault();
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", trapTab);
    return () => document.removeEventListener("keydown", trapTab);
  }, [drawerOpen]);

  const renderLink = (item: MenuItem, variant: "top" | "panel", current: boolean, path?: string[]): ReactNode => {
    if (item.folder) {
      const cls = variant === "top" ? "ppgh-link ppgh-folder-label" : "ppgh-heading";
      // In the drawer a folder label has no page to open, so the whole label
      // toggles its submenu instead of being a dead tap target.
      if (!isDesktop && path && item.children.length) {
        return (
          <button
            type="button"
            className={`${cls} ppgh-folder-toggle`}
            aria-expanded={isOpen(path)}
            aria-controls={domId(path)}
            onClick={() => toggle(path)}
          >
            {item.label}
          </button>
        );
      }
      return <span className={cls}>{item.label}</span>;
    }
    const className = `${variant === "top" ? "ppgh-link" : "ppgh-panel-link"}${current ? " is-active" : ""}`;
    const content = variant === "top"
      ? <>{item.label}{item.external && <ArrowUpRight size={13} aria-hidden="true" />}</>
      : <><span>{item.label}</span>{item.description && <small>{item.description}</small>}<ArrowUpRight size={14} aria-hidden="true" /></>;

    if (item.external) {
      return (
        <a className={className} href={item.href} target="_blank" rel="noopener noreferrer" onClick={closeAll}>
          {content}<span className="ppgh-sr"> (opens in a new tab)</span>
        </a>
      );
    }
    return (
      <Link className={className} href={item.href} aria-current={pathname === item.href ? "page" : undefined} onClick={closeAll}>
        {content}
      </Link>
    );
  };

  const renderPanelItems = (items: MenuItem[], parent: string[]): ReactNode =>
    items.map((item) => {
      const path = [...parent, item.id];
      const key = path.join("/");
      if (!item.children.length) {
        return item.folder
          ? <span key={key} className="ppgh-heading">{item.label}</span>
          : <div key={key} className="ppgh-leaf">{renderLink(item, "panel", isPageActive(pathname, item.href))}</div>;
      }
      const open = isOpen(path);
      const listId = domId(path);
      return (
        <div key={key} className={`ppgh-sub${open ? " is-open" : ""}`}>
          <div className="ppgh-sub-head">
            {renderLink(item, "panel", !item.folder && isPageActive(pathname, item.href), path)}
            <button
              type="button"
              className="ppgh-caret"
              aria-expanded={open}
              aria-controls={listId}
              aria-label={`${item.label} submenu`}
              onClick={() => toggle(path)}
            >
              <ChevronDown size={16} aria-hidden="true" />
            </button>
          </div>
          <div id={listId} className="ppgh-sub-list">{renderPanelItems(item.children, path)}</div>
        </div>
      );
    });

  const onGroupPointerEnter = (groupId: string) => (event: ReactPointerEvent) => {
    // Touch "hover" would open the panel and the tap would then close it again.
    if (!isDesktop || event.pointerType !== "mouse") return;
    cancelHoverClose();
    setOpenPath((current) => (current[0] === groupId ? current : [groupId]));
  };

  const onGroupPointerLeave = (groupId: string) => (event: ReactPointerEvent) => {
    if (!isDesktop || event.pointerType !== "mouse") return;
    cancelHoverClose();
    hoverTimer.current = window.setTimeout(
      () => setOpenPath((current) => (current[0] === groupId ? [] : current)),
      HOVER_CLOSE_DELAY_MS,
    );
  };

  const onGroupBlur = (groupId: string) => (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (isDesktop && next && !event.currentTarget.contains(next)) {
      setOpenPath((current) => (current[0] === groupId ? [] : current));
    }
  };

  const mobileNavMode = !isDesktop;
  const drawerMode = drawerOpen && mobileNavMode;
  const contactActive = pathname.startsWith("/contact");

  // Portal the mobile drawer to document.body so sticky/transformed header
  // ancestors cannot capture fixed positioning or place it behind the page.
  const navigation = (
    <nav
      id="ppg-primary-navigation"
      ref={navRef}
      className={`ppgh-nav${drawerOpen ? " is-open" : ""}${mobileNavMode ? " ppgh-drawer-portal" : ""}`}
      style={drawerMode ? ({
        position: "fixed",
        inset: "0 0 0 auto",
        zIndex: 10002,
        display: drawerOpen ? "flex" : "none",
        flexDirection: "column",
        alignItems: "stretch",
        justifyContent: "flex-start",
        width: "min(460px, 100vw)",
        height: "100dvh",
        minHeight: "100svh",
        maxHeight: "100dvh",
        paddingTop: "calc(env(safe-area-inset-top, 0px) + 10px)",
        paddingRight: "max(18px, env(safe-area-inset-right, 0px))",
        paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 14px)",
        paddingLeft: "max(18px, env(safe-area-inset-left, 0px))",
        overflow: "hidden",
        background: "var(--ppgh-surface, #ffffff)",
        color: "var(--ppgh-fg, #233e51)",
        borderLeft: "1px solid var(--ppgh-line, #d7e3ea)",
        boxShadow: "var(--ppgh-shadow, 0 18px 44px rgba(35,54,68,.16))",
        boxSizing: "border-box",
      } as CSSProperties) : undefined}
      aria-label="Main navigation"
      role={drawerMode ? "dialog" : undefined}
      aria-modal={drawerMode ? true : undefined}
      aria-hidden={mobileNavMode ? !drawerOpen : undefined}
    >
      <div className="ppgh-drawer-head">
        <Link href="/" className="ppgh-brand ppgh-drawer-brand" aria-label="People Pulse Global Ltd home" onClick={closeAll}>
          <Image src={logo || "/img/ppg_logo.png"} alt="" width={42} height={42} unoptimized />
          <span className="ppgh-wordmark"><strong>{brandName}</strong><small>{brandTagline}</small></span>
        </Link>
        <button ref={closeButtonRef} type="button" className="ppgh-icon-btn" onClick={closeAll} aria-label="Close navigation">
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <div className="ppgh-links">
        <div className="ppgh-item">
          <Link className={`ppgh-link${pathname === "/" ? " is-active" : ""}`} aria-current={pathname === "/" ? "page" : undefined} href="/" onClick={closeAll}>
            {homeLabel}
          </Link>
        </div>

        {groups.map((group) => {
          const path = [group.id];
          if (!group.children.length) {
            return <div key={group.id} className="ppgh-item">{renderLink(group, "top", isPageActive(pathname, group.href))}</div>;
          }
          const open = isOpen(path);
          const current = treeItemIsActive(pathname, group);
          const panelId = domId(path);
          return (
            <div
              key={group.id}
              className={`ppgh-item ppgh-group${open ? " is-open" : ""}${current ? " is-current" : ""}`}
              onPointerEnter={onGroupPointerEnter(group.id)}
              onPointerLeave={onGroupPointerLeave(group.id)}
              onBlur={onGroupBlur(group.id)}
            >
              <div className="ppgh-trigger">
                {renderLink(group, "top", current, path)}
                <button
                  type="button"
                  className="ppgh-caret"
                  data-ppgh-caret={group.id}
                  aria-expanded={open}
                  aria-controls={panelId}
                  aria-label={`${group.label} menu`}
                  onClick={() => { cancelHoverClose(); toggle(path); }}
                >
                  <ChevronDown size={16} aria-hidden="true" />
                </button>
              </div>
              <div id={panelId} data-ppgh-panel={group.id} className={`ppgh-panel${usesWidePanel(group) ? " is-wide" : ""}`}>
                {renderPanelItems(group.children, path)}
              </div>
            </div>
          );
        })}
      </div>

      <Link className={`ppgh-cta${contactActive ? " is-active" : ""}`} href={contactHref || "/contact"} aria-current={contactActive ? "page" : undefined} onClick={closeAll}>
        {contactLabel} <ArrowUpRight size={15} aria-hidden="true" />
      </Link>
    </nav>
  );
  const mobileDrawer = mobileNavMode && typeof document !== "undefined"
    ? createPortal(
        <>
          <div hidden={!drawerOpen} className="ppgh-scrim ppgh-portal-scrim" aria-hidden="true" onClick={closeAll} style={drawerOpen ? { position: "fixed", inset: 0, zIndex: 10001, background: "var(--ppgh-scrim, rgba(12,26,36,.5))" } : undefined} />
          {navigation}
        </>,
        document.body,
      )
    : null;

  return (
    <>
      <div className="ppgh-topline">
        <div className="ppgh-topline-inner">
          <a href={`mailto:${primaryEmail}`} className="flex items-center gap-2 mx-auto"><Mail size={13} aria-hidden="true" /> {primaryEmail}</a>
          <div className="ppgh-toplinks">
            <Link href="/admin" className="btn btn-sm btn-primary px-2 mx-auto">
              SignIn <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      <header className={`ppgh-header${scrolled ? " is-scrolled" : ""}${drawerOpen ? " is-nav-open" : ""}`}>
        <div className="ppg-container ppgh-inner">
          <Link href="/" className="ppgh-brand" aria-label="People Pulse Global Ltd home" onClick={closeAll}>
            <Image src={logo || "/img/ppg_logo.png"} alt="" width={62} height={62} priority unoptimized />
            <span className="ppgh-wordmark"><strong>{brandName}</strong><small>{brandTagline}</small></span>
          </Link>

          {isDesktop ? navigation : null}

          <div className="ppgh-actions">
            <PpgThemeToggle className="ppgh-theme" />
            <button
              ref={menuButtonRef}
              type="button"
              className="ppgh-icon-btn ppgh-menu-btn"
              onClick={() => (drawerOpen ? closeAll() : openDrawer())}
              aria-label={drawerOpen ? "Close menu" : "Open menu"}
              aria-expanded={drawerOpen}
              aria-controls="ppg-primary-navigation"
            >
              {drawerOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>
      {mobileDrawer}
    </>
  );
}