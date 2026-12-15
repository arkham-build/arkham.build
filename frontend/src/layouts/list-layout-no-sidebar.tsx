/* oxlint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions, jsx-a11y/no-noninteractive-element-interactions -- TODO */
import { ChevronLeftIcon, FilterIcon } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { CardListContainer } from "@/components/card-list/card-list-container";
import { Filters } from "@/components/filters/filters";
import { Masthead } from "@/components/masthead";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/ui/page-title";
import { cx } from "@/utils/cx";
import { useGoBack } from "@/utils/use-go-back";
import { useMedia } from "@/utils/use-media";
import { useListLayoutContext } from "./list-layout-context";
import css from "./list-layout-no-sidebar.module.css";

interface Props extends React.ComponentProps<typeof CardListContainer> {
  headerActions?: React.ReactNode;
  headerNavigation?: React.ReactNode;
  headerTop?: React.ReactNode;
  omitBackButton?: boolean;
  titleString: string;
  title?: React.ReactNode;
}

/**
 * TODO: TECH DEBT
 * This component should be removed and folded into a refactored ListLayout component.
 */
export function ListLayoutNoSidebar(props: Props) {
  const {
    headerActions,
    headerNavigation,
    headerTop,
    omitBackButton,
    title,
    titleString,
    ...rest
  } = props;
  const { t } = useTranslation();

  const { filtersOpen, setFiltersOpen } = useListLayoutContext();

  const floatingFilters = useMedia("(max-width: 52rem)");

  const goBack = useGoBack();

  const preventBubble = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  const onContentClick = (evt: React.MouseEvent) => {
    if (filtersOpen && floatingFilters) {
      evt.preventDefault();
      setFiltersOpen(false);
    }
  };

  const floatingMenuOpen =
    floatingFilters && filtersOpen && css["floating-menu-open"];

  useEffect(() => {
    setFiltersOpen(!floatingFilters);

    return () => {
      setFiltersOpen(!floatingFilters);
    };
  }, [floatingFilters, setFiltersOpen]);

  return (
    <div
      className={cx(
        css["layout"],
        floatingMenuOpen && css["floating-menu-open"],
      )}
      onClick={onContentClick}
    >
      <PageTitle>{titleString}</PageTitle>
      <Masthead className={css["masthead"]}>
        {!omitBackButton && (
          <Button onClick={goBack} variant="bare" size="sm">
            <ChevronLeftIcon /> {t("common.back")}
          </Button>
        )}
      </Masthead>
      <main
        className={cx(css["content"], !filtersOpen && css["collapsed-filters"])}
      >
        <CardListContainer
          {...rest}
          slotRight={
            !filtersOpen && (
              <Button onClick={() => setFiltersOpen(true)} iconOnly size="lg">
                <FilterIcon />
              </Button>
            )
          }
          topContent={
            <header className={css["header"]}>
              {(headerTop || headerNavigation) && (
                <div className={css["header-top"]}>
                  {headerTop && (
                    <div className={css["header-top-content"]}>{headerTop}</div>
                  )}
                  {headerNavigation}
                </div>
              )}
              <div className={css["title-row"]}>
                <h1 className={css["title"]}>{title ?? titleString}</h1>
                {headerActions && (
                  <div className={css["header-actions"]}>{headerActions}</div>
                )}
              </div>
            </header>
          }
        />
      </main>
      <nav
        className={cx(css["filters"], floatingFilters && css["floating"])}
        data-state={filtersOpen ? "open" : "closed"}
        onClick={floatingFilters ? preventBubble : undefined}
      >
        <Filters targetDeck={undefined} />
      </nav>
    </div>
  );
}
