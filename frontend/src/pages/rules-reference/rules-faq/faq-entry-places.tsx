import { useTranslation } from "react-i18next";
import EncounterIcon from "@/components/icons/encounter-icon";
import PackIcon from "@/components/icons/pack-icon";
import { useStore } from "@/store";
import { selectMetadata } from "@/store/selectors/shared";
import { displayPackName } from "@/utils/formatting";
import css from "./faq-entry-places.module.css";

type Props = {
  cycleCodes: string[];
  scenarioCodes: string[];
};

type Place = {
  href: string;
  icon: React.ReactNode;
  name: string;
  subtitle?: string;
};

export function FaqEntryPlaces(props: Props) {
  const { cycleCodes, scenarioCodes } = props;
  const { t } = useTranslation();
  const metadata = useStore(selectMetadata);

  const scenarios = scenarioCodes.flatMap((code): Place[] => {
    const scenario = metadata.scenarios[code];
    if (!scenario) return [];

    const campaign = scenario.campaign_code
      ? metadata.campaigns[scenario.campaign_code]
      : undefined;

    return [
      {
        href: `/scenario/${code}`,
        icon: <EncounterIcon code={code} />,
        name: displayPackName(scenario),
        subtitle: campaign
          ? displayPackName(campaign)
          : t("card_scenarios.standalone"),
      },
    ];
  });

  const campaigns = cycleCodes.flatMap((code): Place[] => {
    const campaign = Object.values(metadata.campaigns).find(
      (campaign) => campaign.cycle_code === code && !campaign.variant_of_code,
    );
    if (!campaign) return [];

    return [
      {
        href: `/campaign/${campaign.code}`,
        icon: <PackIcon code={campaign.code} />,
        name: displayPackName(campaign),
      },
    ];
  });

  const places = [...scenarios, ...campaigns];

  if (!places.length) return null;

  return (
    <ul className={css["places"]}>
      {places.map((place) => (
        <li key={place.href}>
          <a
            className={css["place"]}
            href={place.href}
            rel="noreferrer"
            target="_blank"
          >
            <span aria-hidden="true" className={css["icon"]}>
              {place.icon}
            </span>
            <span className={css["text"]}>
              <span className={css["name"]}>{place.name}</span>
              {place.subtitle && (
                <span className={css["subtitle"]}>{place.subtitle}</span>
              )}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
