/* oxlint-disable react/no-danger -- trusted content. */
import type { GrimoireEntry, GrimoireSection } from "@arkham-build/shared";
import {
  ChevronDownIcon,
  ExternalLinkIcon,
  ListIcon,
  LoaderCircleIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useCardLinkTooltip } from "@/components/card-tooltip/use-card-link-tooltip";
import { Button } from "@/components/ui/button";
import { Plane } from "@/components/ui/plane";
import { Tag } from "@/components/ui/tag";
import { useGrimoireQuery } from "@/queries/grimoire";
import { useStore } from "@/store";
import { selectMetadata } from "@/store/selectors/shared";
import { parseCardTextHtml } from "@/utils/card-utils";
import { cx } from "@/utils/cx";
import { getGrimoireMarkdownHtml } from "@/utils/grimoire-markdown";
import type {
  FilteredGrimoire,
  GrimoireMaps,
  GrimoireTocNode,
} from "./rules-chapter-two.helpers";
import {
  buildGrimoireMaps,
  buildGrimoireTocTree,
  filterGrimoire,
  getGrimoireCardTitle,
  getGrimoireCitationVersion,
  getGrimoireSearchNeedle,
  getLatestGrimoireVersion,
} from "./rules-chapter-two.helpers";
import { RulesDocument } from "./rules-document";
import {
  useIsCurrentRulesEntry,
  useTrackCurrentRulesEntry,
} from "./use-current-rules-entry";

const CARD_ERRATA_ENTRY_ID = "10.003";
const FAQ_ENTRY_ID = "11.000";

type HtmlMarkup = { __html: string };

type GrimoireHtmlMaps = {
  entryTextById: Map<string, HtmlMarkup>;
  entryTitleById: Map<string, string>;
  sectionTextById: Map<string, HtmlMarkup>;
  sectionTitleById: Map<string, string>;
};

export function RulesChapterTwo() {
  const { t } = useTranslation();
  const grimoire = useGrimoireQuery();
  const metadata = useStore(selectMetadata);

  const { cardLinkTooltip, referenceProps } = useCardLinkTooltip();
  const grimoireVersion = getLatestGrimoireVersion(grimoire.data);

  useEffect(() => {
    if (grimoire.isPending || grimoire.error || !window.location.hash) return;

    const id = window.location.hash.slice(1);
    if (!id.startsWith("grimoire-")) return;

    requestAnimationFrame(() => {
      const element = document.getElementById(id);
      if (element) {
        element.scrollIntoView({ behavior: "auto" });
      }
    });
  }, [grimoire.error, grimoire.isPending]);

  const entries = (() => {
    if (!grimoire.data) return [];

    const cardErrata = grimoire.data.errata
      .filter((item) => item.type === "card_errata")
      .filter((item) => item.citation.startsWith("grimoire-"))
      .map((item) => {
        const cards = (item.card_codes ?? [])
          .map((code) => getGrimoireCardTitle(code, metadata))
          .join(", ");

        return [cards && `#### ${cards}`, item.ruling]
          .filter(Boolean)
          .join("\n\n");
      });

    const faq = grimoire.data.faq
      .filter((item) => item.citation.startsWith("grimoire-"))
      .map((item) =>
        [`_Q: ${item.question}_`, `A: ${item.ruling}`].join("\n\n"),
      );

    return grimoire.data.entries.map((entry) => {
      const additions =
        entry.id === CARD_ERRATA_ENTRY_ID
          ? cardErrata
          : entry.id === FAQ_ENTRY_ID
            ? faq
            : [];

      if (!additions.length) return entry;

      return {
        ...entry,
        text: [entry.text, ...additions].filter(Boolean).join("\n\n"),
      };
    });
  })();

  const sections = grimoire.data?.sections ?? [];

  const grimoireMaps = buildGrimoireMaps(entries, sections);

  const grimoireHtmlMaps = buildGrimoireHtmlMaps(entries, sections);

  useTrackCurrentRulesEntry();

  return (
    <RulesDocument
      panelIcon={<ListIcon />}
      panelLabel={t("rules.toc")}
      searchPlaceholder={t("rules.search_placeholder")}
      render={(search) => {
        const needle = getGrimoireSearchNeedle(search);
        const searchActive = !!needle;
        const filteredGrimoire = filterGrimoire(
          entries,
          sections,
          grimoireMaps,
          needle,
        );
        const hasContent = !!filteredGrimoire.sectionIds.size;

        return {
          status: searchActive && (
            <output>
              {t("rules.grimoire.search_summary", {
                count: filteredGrimoire.entryIds.size,
                query: search.trim(),
              })}
            </output>
          ),
          content: (
            <div className="grimoire longform" {...referenceProps}>
              {!searchActive && (
                <header className="grimoire-header">
                  <h1 className="grimoire-title">
                    <span>{t("rules.grimoire.intro_title")}</span>
                    {grimoireVersion && <Tag size="xs">v{grimoireVersion}</Tag>}
                  </h1>
                  <p>{t("rules.grimoire.intro_description")}</p>
                  <Button
                    as="a"
                    href="https://cdn.svc.asmodee.net/production-fantasyflightgames/uploads/2026/12/Arkham-Grimoire-v1.2-web.pdf"
                    rel="noreferrer"
                    size="lg"
                    target="_blank"
                  >
                    <ExternalLinkIcon />
                    {t("rules.grimoire.open_link")}
                  </Button>
                </header>
              )}

              {grimoire.isPending && (
                <GrimoireStatus>
                  <LoaderCircleIcon className="spin" />
                  {t("rules.grimoire.loading")}
                </GrimoireStatus>
              )}

              {grimoire.error && (
                <GrimoireStatus>{t("rules.grimoire.error")}</GrimoireStatus>
              )}

              {hasContent && (
                <div className="grimoire-list">
                  {sections
                    .filter((section) =>
                      filteredGrimoire.sectionIds.has(section.id),
                    )
                    .map((section) => (
                      <GrimoireSectionBlock
                        filteredGrimoire={filteredGrimoire}
                        grimoireHtmlMaps={grimoireHtmlMaps}
                        grimoireMaps={grimoireMaps}
                        key={section.id}
                        section={section}
                      />
                    ))}
                </div>
              )}

              {!hasContent && !grimoire.isPending && !grimoire.error && (
                <GrimoireStatus>{t("rules.grimoire.empty")}</GrimoireStatus>
              )}

              {cardLinkTooltip}
            </div>
          ),
          panel: (
            <GrimoireToc
              filteredGrimoire={filteredGrimoire}
              grimoireHtmlMaps={grimoireHtmlMaps}
              grimoireMaps={grimoireMaps}
              searchActive={searchActive}
              sections={sections}
            />
          ),
        };
      }}
    />
  );
}

function GrimoireStatus(props: { children: React.ReactNode }) {
  const { children } = props;
  return <output className="grimoire-status">{children}</output>;
}

function GrimoireToc(props: {
  filteredGrimoire: FilteredGrimoire;
  grimoireHtmlMaps: GrimoireHtmlMaps;
  grimoireMaps: GrimoireMaps;
  searchActive: boolean;
  sections: GrimoireSection[];
}) {
  const {
    filteredGrimoire,
    grimoireHtmlMaps,
    grimoireMaps,
    searchActive,
    sections,
  } = props;

  const [collapsedIds, setCollapsedIds] = useState<string[]>([]);

  const onToggleSection = (id: string) => {
    setCollapsedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <nav className="grimoire-toc">
      <ol>
        {sections
          .filter((section) => filteredGrimoire.sectionIds.has(section.id))
          .map((section) => (
            <GrimoireTocSection
              entries={(
                grimoireMaps.entriesBySectionId.get(section.id) ?? []
              ).filter((entry) => filteredGrimoire.entryIds.has(entry.id))}
              grimoireHtmlMaps={grimoireHtmlMaps}
              key={section.id}
              onToggle={() => onToggleSection(section.id)}
              open={searchActive || !collapsedIds.includes(section.id)}
              section={section}
            />
          ))}
      </ol>
    </nav>
  );
}

function GrimoireTocSection(props: {
  entries: GrimoireEntry[];
  grimoireHtmlMaps: GrimoireHtmlMaps;
  onToggle: () => void;
  open: boolean;
  section: GrimoireSection;
}) {
  const { t } = useTranslation();
  const { entries, grimoireHtmlMaps, onToggle, open, section } = props;

  const tree = buildGrimoireTocTree(entries);

  return (
    <li>
      <div className="grimoire-toc-section">
        <GrimoireHtmlLink
          href={`#${getGrimoireSectionAnchorId(section.id)}`}
          html={grimoireHtmlMaps.sectionTitleById.get(section.id) ?? ""}
        />
        {!!tree.length && (
          <Button
            aria-expanded={open}
            aria-label={t(
              open ? "rules.collapse_section" : "rules.expand_section",
              { title: section.title },
            )}
            iconOnly
            onClick={onToggle}
            size="sm"
            variant="bare"
          >
            <ChevronDownIcon
              className={cx("grimoire-toc-caret", open && "open")}
            />
          </Button>
        )}
      </div>
      {open && !!tree.length && (
        <GrimoireTocList grimoireHtmlMaps={grimoireHtmlMaps} nodes={tree} />
      )}
    </li>
  );
}

function GrimoireTocList(props: {
  grimoireHtmlMaps: GrimoireHtmlMaps;
  nodes: GrimoireTocNode[];
}) {
  const { grimoireHtmlMaps, nodes } = props;

  return (
    <ul>
      {nodes.map((node) => (
        <li key={node.entry.id}>
          <GrimoireTocLink
            entryId={node.entry.id}
            html={grimoireHtmlMaps.entryTitleById.get(node.entry.id) ?? ""}
            parent={!!node.children.length}
          />
          {!!node.children.length && (
            <GrimoireTocList
              grimoireHtmlMaps={grimoireHtmlMaps}
              nodes={node.children}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

function GrimoireTocLink(props: {
  entryId: string;
  html: string;
  parent: boolean;
}) {
  const { entryId, html, parent } = props;
  const current = useIsCurrentRulesEntry(entryId);
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (current) ref.current?.scrollIntoView({ block: "nearest" });
  }, [current]);

  return (
    <a
      aria-current={current ? "location" : undefined}
      className={cx(
        "grimoire-toc-link",
        parent && "parent",
        current && "current",
      )}
      dangerouslySetInnerHTML={{ __html: html }}
      href={`#${getGrimoireEntryAnchorId(entryId)}`}
      ref={ref}
    />
  );
}

function GrimoireSectionBlock(props: {
  filteredGrimoire: FilteredGrimoire;
  grimoireHtmlMaps: GrimoireHtmlMaps;
  grimoireMaps: GrimoireMaps;
  section: GrimoireSection;
}) {
  const { filteredGrimoire, grimoireHtmlMaps, grimoireMaps, section } = props;

  const entries = (
    grimoireMaps.entriesBySectionId.get(section.id) ?? []
  ).filter((entry) => filteredGrimoire.entryIds.has(entry.id));

  const sectionText = grimoireHtmlMaps.sectionTextById.get(section.id);

  return (
    <section
      className="grimoire-section"
      id={getGrimoireSectionAnchorId(section.id)}
    >
      <h2 className="grimoire-section-title">
        <GrimoireHtmlLink
          href={`#${getGrimoireSectionAnchorId(section.id)}`}
          html={grimoireHtmlMaps.sectionTitleById.get(section.id) ?? ""}
        />
      </h2>

      {sectionText?.__html && (
        <div
          className="grimoire-text longform"
          dangerouslySetInnerHTML={sectionText}
        />
      )}

      {section.citation && (
        <p>
          <Tag size="xs">{getGrimoireCitationVersion(section.citation)}</Tag>
        </p>
      )}

      {entries.map((entry) => (
        <GrimoireEntryBlock
          entry={entry}
          grimoireHtmlMaps={grimoireHtmlMaps}
          key={entry.id}
        />
      ))}
    </section>
  );
}

function GrimoireEntryBlock(props: {
  entry: GrimoireEntry;
  grimoireHtmlMaps: GrimoireHtmlMaps;
}) {
  const { t } = useTranslation();
  const { entry, grimoireHtmlMaps } = props;
  const current = useIsCurrentRulesEntry(entry.id);
  const entryText = grimoireHtmlMaps.entryTextById.get(entry.id);

  return (
    <Plane
      as="article"
      className={cx("grimoire-entry", current && "current")}
      data-rules-entry={entry.id}
      id={getGrimoireEntryAnchorId(entry.id)}
    >
      <header className="grimoire-entry-header">
        <h3 className="grimoire-entry-title">
          <GrimoireHtmlLink
            href={`#${getGrimoireEntryAnchorId(entry.id)}`}
            html={grimoireHtmlMaps.entryTitleById.get(entry.id) ?? ""}
          />
        </h3>
        <Tag size="xs">{getGrimoireCitationVersion(entry.citation)}</Tag>
      </header>

      {entryText?.__html && (
        <div
          className="grimoire-text longform"
          dangerouslySetInnerHTML={entryText}
        />
      )}

      {!!entry.references?.length && (
        <footer className="grimoire-references">
          <span className="grimoire-references-label">
            {t("rules.grimoire.references")}
          </span>
          {entry.references.map((referenceId) => (
            <GrimoireHtmlLink
              href={`#${getGrimoireEntryAnchorId(referenceId)}`}
              html={
                grimoireHtmlMaps.entryTitleById.get(referenceId) ??
                getGrimoireHtml(referenceId)
              }
              key={referenceId}
            />
          ))}
        </footer>
      )}
    </Plane>
  );
}

function GrimoireHtmlLink(props: { href: string; html: string }) {
  const { href, html } = props;

  return <a dangerouslySetInnerHTML={{ __html: html }} href={href} />;
}

function buildGrimoireHtmlMaps(
  entries: GrimoireEntry[],
  sections: GrimoireSection[],
): GrimoireHtmlMaps {
  return {
    entryTextById: new Map(
      entries.map((entry) => [
        entry.id,
        {
          __html: entry.text ? getGrimoireMarkdownHtml(entry.text) : "",
        },
      ]),
    ),
    entryTitleById: new Map(
      entries.map((entry) => [entry.id, getGrimoireHtml(entry.title)]),
    ),
    sectionTextById: new Map(
      sections.map((section) => [
        section.id,
        {
          __html: section.text ? getGrimoireMarkdownHtml(section.text) : "",
        },
      ]),
    ),
    sectionTitleById: new Map(
      sections.map((section) => [section.id, getGrimoireHtml(section.title)]),
    ),
  };
}

function getGrimoireHtml(text: string) {
  return parseCardTextHtml(text, { newLines: "skip" });
}

function getGrimoireEntryAnchorId(id: string) {
  return `grimoire-entry-${encodeURIComponent(id)}`;
}

function getGrimoireSectionAnchorId(id: string) {
  return `grimoire-section-${encodeURIComponent(id)}`;
}
