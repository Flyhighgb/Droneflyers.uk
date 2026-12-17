/**
 * Educational guides. Facts here must be checked against CAA sources before
 * publication and re-reviewed when rules change. Each guide lists its sources
 * and a review date. This is general information, not legal advice.
 */
export interface Guide {
  slug: string;
  title: string;
  description: string;
  readMinutes: number;
  reviewed: string; // ISO date
  sections: { heading: string; body: string[] }[];
  sources: { label: string; url: string }[];
}

export const GUIDES: Guide[] = [
  {
    slug: "uk-drone-rules-2026",
    title: "UK drone rules in 2026: what changed",
    description: "The UK's drone rules changed on 1 January 2026. Here's what it means for recreational and commercial pilots.",
    readMinutes: 5,
    reviewed: "2026-12-17",
    sections: [
      {
        heading: "The headline changes",
        body: [
          "From 1 January 2026 the threshold for needing a Flyer ID dropped from 250g to 100g. If your drone or model aircraft weighs 100g or more, you need a Flyer ID, which you get by passing the CAA's free online theory test.",
          "New drones sold in the UK now carry UK class marks (UK0 to UK6). The class mark, together with the aircraft's weight, determines where and how it can be flown in the Open Category.",
          "Remote ID requirements are being introduced in phases, starting with certain class-marked drones from 1 January 2026 and extending to more aircraft from 1 January 2028.",
        ],
      },
      {
        heading: "What hasn't changed",
        body: [
          "You must still follow the Drone Code, keep your drone in direct sight, stay well away from people and buildings as required for your category, and respect airspace restrictions such as Flight Restriction Zones around protected aerodromes.",
          "Airspace permission and landowner permission are separate. Being outside restricted airspace does not give you the right to take off from private land.",
        ],
      },
      {
        heading: "What to do now",
        body: [
          "Check your aircraft's weight and class mark, make sure you hold the right IDs, label your drone with your Operator ID where required, and review the CAA's latest guidance for your category.",
        ],
      },
    ],
    sources: [
      { label: "CAA: Getting what you need to fly legally", url: "https://www.caa.co.uk/drones/open-category/drone-code/getting-what-you-need-to-fly-legally/" },
      { label: "CAA: Remote ID", url: "https://www.caa.co.uk/drones/drone-regulations/policy-programmes/remote-id-rid/" },
      { label: "CAA: Drone news and updates", url: "https://www.caa.co.uk/drones/drones-news-and-updates/news-and-updates/" },
    ],
  },
  {
    slug: "flyer-id-and-operator-id",
    title: "Flyer ID and Operator ID explained",
    description: "Who needs a Flyer ID, who needs an Operator ID, and how weight and cameras affect the answer.",
    readMinutes: 4,
    reviewed: "2026-12-17",
    sections: [
      {
        heading: "Flyer ID: the pilot",
        body: [
          "A Flyer ID shows that the person flying has passed the CAA's theory test. You need one to fly a drone or model aircraft weighing 100g or more. It's recommended below 100g.",
        ],
      },
      {
        heading: "Operator ID: the person responsible",
        body: [
          "An Operator ID is for the person or organisation responsible for the drone. You need one if your drone weighs 250g or more, or weighs 100g or more and has a camera. The Operator ID must be displayed on the aircraft.",
          "You must be 18 or over to register for an Operator ID. If you're younger, a parent or guardian registers instead.",
        ],
      },
      {
        heading: "Quick reference",
        body: [
          "250g to under 25kg: Flyer ID and Operator ID required.",
          "100g to under 250g with a camera: Flyer ID and Operator ID required.",
          "100g to under 250g without a camera: Flyer ID required, Operator ID optional.",
          "Under 100g: Flyer ID recommended, Operator ID optional.",
        ],
      },
    ],
    sources: [{ label: "CAA: Getting what you need to fly legally", url: "https://www.caa.co.uk/drones/open-category/drone-code/getting-what-you-need-to-fly-legally/" }],
  },
  {
    slug: "understanding-uk-airspace-restrictions",
    title: "Understanding UK airspace restrictions for drones",
    description: "Flight Restriction Zones, prohibited, restricted and danger areas, and temporary restrictions: what they are and where to check them.",
    readMinutes: 6,
    reviewed: "2026-12-17",
    sections: [
      {
        heading: "Permanent restrictions",
        body: [
          "Some airspace is permanently restricted for drones. Restrictions around protected aerodromes are published as Flight Restriction Zones (FRZs) in the UK Aeronautical Information Publication (AIP), section ENR 5.1. Other permanent restrictions include prohibited, restricted and danger areas, often around sites such as military ranges, prisons and royal palaces.",
          "To fly in an aerodrome's FRZ you need permission from that aerodrome. For other restricted airspace the CAA directs operators to its airspace coordination service.",
        ],
      },
      {
        heading: "Temporary restrictions",
        body: [
          "Temporary restrictions can be put in place for events, emergencies and other activity. These are notified through NOTAMs and temporary restricted areas, and can appear at short notice, so check close to the time you plan to fly.",
        ],
      },
      {
        heading: "Where to check",
        body: [
          "The CAA describes the NATS UK Aeronautical Information Service (AIS) as the primary source of information about airspace restrictions. Third-party apps, including FlightDesk, can help you find relevant information, but you remain responsible for checking that the service you use is up to date.",
        ],
      },
    ],
    sources: [
      { label: "CAA: Airspace restrictions", url: "https://www.caa.co.uk/drones/open-category/moving-on-to-more-advanced-flying/airspace/airspace-restrictions/" },
      { label: "CAA: Airspace restrictions for remotely piloted aircraft and drones", url: "https://caa.co.uk/drones/airspace-and-restrictions/airspace-restrictions-for-remotely-piloted-aircraft-and-drones" },
    ],
  },
  {
    slug: "checking-weather-before-you-fly",
    title: "Checking the weather before you fly a drone",
    description: "Which weather conditions matter for small drones, and how to set sensible limits for your own aircraft.",
    readMinutes: 4,
    reviewed: "2026-12-17",
    sections: [
      {
        heading: "Wind and gusts",
        body: [
          "Wind at ground level can be very different from wind at 60 to 120 metres. Gusts matter more than average wind, especially for lightweight aircraft. Check your manufacturer's stated wind resistance and set your own, more conservative, limit.",
        ],
      },
      {
        heading: "Rain, cloud and visibility",
        body: [
          "Most consumer drones are not waterproof. Low cloud and poor visibility make it harder to keep your drone in direct sight, which is a requirement in the Open Category.",
        ],
      },
      {
        heading: "Light and temperature",
        body: [
          "Check sunrise and sunset times. Flying at night has additional requirements, including a green flashing light. Cold weather reduces battery performance, so plan shorter flights and keep batteries warm.",
        ],
      },
    ],
    sources: [{ label: "CAA: Drone Code guidance", url: "https://www.caa.co.uk/drones/open-category/drone-code/getting-what-you-need-to-fly-legally/" }],
  },
];

export function getGuide(slug: string) {
  return GUIDES.find((g) => g.slug === slug);
}
