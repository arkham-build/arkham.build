import {
  BookOpenTextIcon,
  BookTextIcon,
  ChevronDownIcon,
  DatabaseIcon,
  KeyboardIcon,
  LogOutIcon,
  MapIcon,
  MenuIcon,
  PinIcon,
  RefreshCwIcon,
  SettingsIcon,
  UserIcon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useSearch } from "wouter";
import {
  useAccountSyncMutation,
  useLogoutMutation,
} from "@/queries/mutations/auth";
import { useStore } from "@/store";
import { selectSession } from "@/store/selectors/auth";
import { selectAccountSyncStatus } from "@/store/selectors/sync";
import type { SyncStatus } from "@/store/slices/sync.types";
import { cx } from "@/utils/cx";
import {
  createAuthRedirectPath,
  getCurrentLocalPath,
} from "@/utils/navigation-returns";
import { useMedia } from "@/utils/use-media";
import { Logo } from "./icons/logo";
import { LocaleQuickSwitch } from "./locale-quick-switch";
import css from "./masthead.module.css";
import { Button } from "./ui/button";
import {
  DropdownButton,
  DropdownItem,
  DropdownMenu,
  DropdownMenuSection,
} from "./ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { StatusBubble } from "./ui/status-bubble";
import { Avatar } from "./user-account/avatar";

type Props = {
  className?: string;
  children?: React.ReactNode;
  slotRight?: React.ReactNode;
  navSlot?: React.ReactNode;
  invert?: boolean;
};

type MastheadSection =
  | "cards"
  | "content"
  | "decklists"
  | "decks"
  | "rules"
  | "settings";

export function Masthead(props: Props) {
  const { children, className, invert, navSlot, slotRight } = props;

  const { t } = useTranslation();

  const [location] = useLocation();

  const session = useStore(selectSession);
  const collapseNav = useMedia("(max-width: 52rem)");
  const isAuthPage =
    location.startsWith("/auth") ||
    location.includes("/account-migration") ||
    location.includes("/oauth");

  return (
    <header
      className={cx(
        className,
        css["masthead"],
        invert && css["invert"],
        isAuthPage && css["borderless"],
      )}
      id="masthead"
    >
      <div className={css["left"]}>
        <Link className={css["logo"]} href="~/" data-testid="masthead-logo">
          <Logo />
          <span className="sr-only">{import.meta.env.VITE_PAGE_NAME}</span>
        </Link>
        {!collapseNav && !isAuthPage && (
          <MastheadNav location={location} navSlot={navSlot} />
        )}
        {children}
      </div>
      <nav className={css["right"]}>
        {slotRight}
        {!isAuthPage && (
          <>
            {!session && (
              <Link
                asChild
                href={createAuthRedirectPath(
                  "~/auth/login",
                  getCurrentLocalPath(),
                )}
              >
                <Button as="a" variant="primary" size="sm">
                  {t("auth.login.action")}
                </Button>
              </Link>
            )}
            {!collapseNav && <LocaleQuickSwitch variant="compact" />}
            <NavLink
              className={css["icon-link"]}
              href="~/settings"
              iconOnly
              location={location}
              section="settings"
              testId="masthead-settings"
              tooltip={t("settings.title")}
            >
              <SettingsIcon />
            </NavLink>
            <AccountMenu collapseNav={collapseNav} location={location} />
          </>
        )}
      </nav>
    </header>
  );
}

function MastheadNav(props: { location: string; navSlot?: React.ReactNode }) {
  const { location, navSlot } = props;
  const { t } = useTranslation();

  return (
    <nav className={css["nav"]} aria-label={t("masthead.navigation")}>
      <NavLink
        className={css["nav-link"]}
        href="~/decks"
        location={location}
        section="decks"
        testId="masthead-my-decks"
      >
        <i className="icon-deck" />
        {t("deck_collection.title")}
      </NavLink>
      <DatabaseMenu location={location} />
      <NavLink
        className={css["nav-link"]}
        href="~/decklists"
        location={location}
        section="decklists"
        testId="masthead-deck-guides"
      >
        <BookTextIcon />
        {t("decklists.browse.title")}
      </NavLink>
      <NavLink
        className={css["nav-link"]}
        href="~/rules"
        location={location}
        section="rules"
        testId="masthead-rules"
      >
        <BookOpenTextIcon />
        {t("masthead.rules")}
      </NavLink>
      {navSlot}
    </nav>
  );
}

function NavLink(props: {
  children: React.ReactNode;
  className?: string;
  href: string;
  iconOnly?: boolean;
  location: string;
  section: MastheadSection;
  testId: string;
  tooltip?: React.ReactNode;
}) {
  const {
    children,
    className,
    href,
    iconOnly,
    location,
    section,
    testId,
    tooltip,
  } = props;
  const active = isMastheadPathActive(location, section);

  return (
    <Link asChild href={href}>
      <Button
        as="a"
        aria-current={active ? "page" : undefined}
        className={cx(className, active && css["active"])}
        data-testid={testId}
        iconOnly={iconOnly}
        size={iconOnly ? undefined : "sm"}
        tooltip={tooltip}
        variant="bare"
      >
        {children}
      </Button>
    </Link>
  );
}

function NavDropdownLink(props: {
  active?: boolean;
  children: React.ReactNode;
  href: string;
  location: string;
  onClick?: () => void;
  section: MastheadSection;
  testId: string;
}) {
  const { children, href, location, onClick, section, testId } = props;
  const active = props.active ?? isMastheadPathActive(location, section);

  return (
    <Link asChild href={href} onClick={onClick}>
      <DropdownButton
        as="a"
        aria-current={active ? "page" : undefined}
        className={active ? css["menu-link-active"] : undefined}
        data-testid={testId}
      >
        {children}
      </DropdownButton>
    </Link>
  );
}

function DatabaseMenu(props: { location: string }) {
  const { location } = props;
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const active =
    isMastheadPathActive(location, "cards") ||
    isMastheadPathActive(location, "content");

  const closeMenu = () => setOpen(false);

  return (
    <Popover onOpenChange={setOpen} open={open} placement="bottom-start">
      <PopoverTrigger asChild>
        <Button
          className={cx(css["nav-link"], active && css["active"])}
          data-testid="masthead-database"
          size="sm"
          variant="bare"
        >
          <DatabaseIcon />
          {t("masthead.database")}
          <ChevronDownIcon className={css["nav-chevron"]} />
        </Button>
      </PopoverTrigger>
      <PopoverContent>
        <DropdownMenu>
          <DatabaseLinks location={location} onNavigate={closeMenu} />
        </DropdownMenu>
      </PopoverContent>
    </Popover>
  );
}

function DatabaseLinks(props: { location: string; onNavigate?: () => void }) {
  const { location, onNavigate } = props;
  const { t } = useTranslation();

  const contentTab = new URLSearchParams(useSearch()).get("tab");
  const onContentPage = isMastheadPathActive(location, "content");
  const standaloneActive =
    onContentPage && contentTab === "standalone-scenarios";

  return (
    <>
      <NavDropdownLink
        href="~/browse"
        location={location}
        onClick={onNavigate}
        section="cards"
        testId="masthead-browse-cards"
      >
        <i className="icon-card-outline-bold" />
        {t("masthead.cards")}
      </NavDropdownLink>
      <NavDropdownLink
        active={onContentPage && !standaloneActive}
        href="~/content?tab=campaigns"
        location={location}
        onClick={onNavigate}
        section="content"
        testId="masthead-browse-content"
      >
        <MapIcon />
        {t("content.tabs.campaigns")}
      </NavDropdownLink>
      <NavDropdownLink
        active={standaloneActive}
        href="~/content?tab=standalone-scenarios"
        location={location}
        onClick={onNavigate}
        section="content"
        testId="masthead-browse-standalone-scenarios"
      >
        <PinIcon />
        {t("content.tabs.standalone_scenarios")}
      </NavDropdownLink>
    </>
  );
}

function AccountMenu(props: { collapseNav: boolean; location: string }) {
  const { collapseNav, location } = props;
  const { t } = useTranslation();
  const session = useStore(selectSession);
  const toggleKeyboardShortcuts = useStore(
    (state) => state.toggleKeyboardShortcuts,
  );
  const syncStatus = useAccountSyncStatus();
  const isSyncPending = isPendingSyncStatus(syncStatus);
  const onSyncAccount = useAccountSyncAction();

  const logoutMutation = useLogoutMutation();

  const actionNodes = (
    <>
      {collapseNav && (
        <DropdownMenuSection>
          <DropdownItem>
            <LocaleQuickSwitch fullWidth portal={false} />
          </DropdownItem>
        </DropdownMenuSection>
      )}
      {session && (
        <DropdownMenuSection
          title={t("auth.menu.logged_in_as", {
            name: session.account.name,
          })}
        >
          <Link asChild href="~/settings?tab=account">
            <DropdownButton as="a" data-testid="masthead-account">
              <UserIcon />
              {t("settings.account.title")}
            </DropdownButton>
          </Link>
          <DropdownButton
            data-testid="masthead-account-sync"
            disabled={isSyncPending || logoutMutation.isPending}
            onClick={onSyncAccount}
          >
            <RefreshCwIcon />
            {t("auth.menu.sync_account")}
          </DropdownButton>
          {isProblemSyncStatus(syncStatus) && (
            <DropdownItem>
              <p className={css["sync-status"]}>
                {t(`auth.menu.sync_status.${syncStatus}`)}
              </p>
            </DropdownItem>
          )}
        </DropdownMenuSection>
      )}
      {collapseNav && (
        <>
          <DropdownMenuSection>
            <NavDropdownLink
              href="~/decks"
              location={location}
              section="decks"
              testId="masthead-my-decks"
            >
              <i className="icon-deck" />
              {t("deck_collection.title")}
            </NavDropdownLink>
          </DropdownMenuSection>
          <DropdownMenuSection title={t("masthead.database")}>
            <DatabaseLinks location={location} />
          </DropdownMenuSection>
          <DropdownMenuSection>
            <NavDropdownLink
              href="~/decklists"
              location={location}
              section="decklists"
              testId="masthead-deck-guides"
            >
              <BookTextIcon />
              {t("decklists.browse.title")}
            </NavDropdownLink>
            <NavDropdownLink
              href="~/rules"
              location={location}
              section="rules"
              testId="masthead-rules"
            >
              <BookOpenTextIcon />
              {t("masthead.rules")}
            </NavDropdownLink>
          </DropdownMenuSection>
        </>
      )}
      <DropdownMenuSection>
        <DropdownButton hotkey="?" onClick={toggleKeyboardShortcuts}>
          <KeyboardIcon /> {t("help.shortcuts.title")}
        </DropdownButton>
      </DropdownMenuSection>
      <DropdownMenuSection>
        <Link asChild href="~/about">
          <DropdownButton as="a" data-testid="masthead-about">
            {t("help.about")}
          </DropdownButton>
        </Link>
        <Link asChild href="~/terms">
          <DropdownButton as="a" data-testid="masthead-terms">
            {t("footer.terms")}
          </DropdownButton>
        </Link>
        <Link asChild href="~/privacy">
          <DropdownButton as="a" data-testid="masthead-privacy">
            {t("footer.privacy")}
          </DropdownButton>
        </Link>
        <Link asChild href="~/legal-notice">
          <DropdownButton as="a" data-testid="masthead-legal-notice">
            {t("footer.legal_notice")}
          </DropdownButton>
        </Link>
      </DropdownMenuSection>
    </>
  );

  return (
    <Popover>
      {session ? (
        <PopoverTrigger asChild>
          <Button
            data-testid="masthead-account-menu"
            variant="bare"
            iconOnly
            size="none"
          >
            <Avatar account={session.account}>
              <StatusBubble
                data-sync-status={syncStatus}
                data-testid="masthead-account-sync-status"
                variant={syncStatusToBubbleVariant(syncStatus)}
              />
            </Avatar>
          </Button>
        </PopoverTrigger>
      ) : (
        <PopoverTrigger asChild>
          <Button data-testid="masthead-account-menu" variant="bare" iconOnly>
            <MenuIcon />
          </Button>
        </PopoverTrigger>
      )}
      <PopoverContent>
        <DropdownMenu>
          {actionNodes}
          {session && (
            <>
              <hr />
              <DropdownButton
                disabled={logoutMutation.isPending}
                onClick={() => logoutMutation.mutate()}
              >
                <LogOutIcon />
                {t("auth.logout")}
              </DropdownButton>
            </>
          )}
        </DropdownMenu>
      </PopoverContent>
    </Popover>
  );
}

function isMastheadPathActive(
  location: string,
  section: MastheadSection,
): boolean {
  switch (section) {
    case "cards":
      return location.startsWith("/browse");
    case "content":
      return location.startsWith("/content");
    case "decklists":
      return location.startsWith("/decklists");
    case "decks":
      return location === "/decks";
    case "rules":
      return location.startsWith("/rules");
    case "settings":
      return location.startsWith("/settings");
  }
}

function useAccountSyncStatus(): SyncStatus {
  return useStore(selectAccountSyncStatus);
}

function isProblemSyncStatus(status: SyncStatus) {
  return status === "conflict" || status === "error" || status === "partial";
}

function syncStatusToBubbleVariant(
  status: SyncStatus,
): React.ComponentProps<typeof StatusBubble>["variant"] {
  switch (status) {
    case "conflict":
    case "partial":
      return "warning";
    case "error":
      return "error";
    case "loading":
    case "saving":
      return "loading";
    case "idle":
    case "synced":
      return "success";
  }
}

function isPendingSyncStatus(status: SyncStatus) {
  return status === "loading" || status === "saving";
}

function useAccountSyncAction() {
  const { mutateAsync } = useAccountSyncMutation();

  return () => {
    void mutateAsync({ forceArkhamdbSync: true }).catch(console.error);
  };
}
