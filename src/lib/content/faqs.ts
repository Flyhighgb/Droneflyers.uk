export const FAQS: { q: string; a: string }[] = [
  {
    q: "Does a clear result in the Flight Checker mean I'm allowed to fly?",
    a: "No. A result only describes what the available data shows for airspace and temporary restrictions. You still need permission to take off and land from the landowner, must meet the operational requirements for your category and aircraft, and remain responsible for checking official sources before every flight.",
  },
  {
    q: "Where does FlightDesk get its aviation data?",
    a: "We are integrating published UK aviation data, prioritising the NATS UK Aeronautical Information Service and CAA guidance. Every check shows the sources used and when they were retrieved. Until a verified source is connected, the checker runs in a clearly labelled demonstration mode.",
  },
  {
    q: "Is FlightDesk suitable for recreational pilots?",
    a: "Yes. The Free Flyer plan covers basic flight checks, one drone, a basic logbook and a weather summary. Pro adds mission planning, full weather intelligence, batteries, maintenance and reports.",
  },
  {
    q: "Can I use FlightDesk for my commercial drone business?",
    a: "Yes. FlightDesk Professional adds customers, jobs, scheduling and editable documentation workflows. Templates are a starting point and do not replace your own approved operating procedures.",
  },
  {
    q: "Does FlightDesk connect to my drone?",
    a: "Not yet. FlightDesk does not control aircraft, upload waypoints or read battery telemetry. Battery and maintenance records are entered by you. We will only add hardware integrations that are verified with the manufacturer.",
  },
  {
    q: "Can I cancel or change plan at any time?",
    a: "Yes. Once paid plans launch you can upgrade, downgrade or cancel from your account settings. If you downgrade, your existing records stay readable.",
  },
  {
    q: "Where is my data stored and who can see it?",
    a: "Your records are stored in a managed PostgreSQL database with row-level security, so each account can only access its own organisation's data. We don't sell your data.",
  },
];
