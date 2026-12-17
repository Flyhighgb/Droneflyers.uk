/**
 * The system document templates, mirrored from
 * supabase/migrations/20261217000400_business.sql for the demo workspace.
 * A unit test keeps the two in sync.
 */
import type { DocumentKind } from "@/lib/supabase/types";
import type { TemplateSection } from "./schema";

export const SYSTEM_TEMPLATES: {
  id: string;
  kind: DocumentKind;
  name: string;
  schema: TemplateSection[];
}[] = [
  {
    id: "00000000-0000-4000-8000-00000000d001",
    kind: "site_assessment",
    name: "Site assessment",
    schema: [
      {
        id: "site",
        title: "Site details",
        fields: [
          {
            id: "site_name",
            label: "Site name or address",
            type: "text",
          },
          {
            id: "site_ref",
            label: "Grid reference, coordinates or what3words",
            type: "text",
          },
          {
            id: "survey_date",
            label: "Date assessed",
            type: "date",
          },
          {
            id: "assessed_by",
            label: "Assessed by",
            type: "text",
          },
          {
            id: "landowner_permission",
            label: "Landowner permission to take off and land",
            type: "yesno",
          },
          {
            id: "landowner_contact",
            label: "Landowner or site contact",
            type: "text",
          },
        ],
      },
      {
        id: "surroundings",
        title: "Surroundings",
        fields: [
          {
            id: "tola",
            label: "Take-off and landing area",
            type: "textarea",
            help: "Surface, size, and how it will be kept clear.",
          },
          {
            id: "uninvolved_people",
            label: "Uninvolved people likely to be present",
            type: "yesno",
          },
          {
            id: "people_notes",
            label: "People and crowds",
            type: "textarea",
          },
          {
            id: "structures",
            label: "Buildings and structures nearby",
            type: "textarea",
          },
          {
            id: "transport",
            label: "Roads, railways and public rights of way",
            type: "textarea",
          },
          {
            id: "obstacles",
            label: "Obstacles (wires, trees, masts, cranes)",
            type: "textarea",
          },
        ],
      },
      {
        id: "airspace",
        title: "Airspace and permissions",
        fields: [
          {
            id: "airspace_sources",
            label: "Airspace and NOTAM sources checked, and when",
            type: "textarea",
            help: "Record the official sources you checked. A map showing no restriction does not mean you are authorised to fly.",
          },
          {
            id: "permissions",
            label: "Permissions or authorisations needed",
            type: "textarea",
          },
        ],
      },
      {
        id: "access",
        title: "Access and emergencies",
        fields: [
          {
            id: "access_route",
            label: "Access route and parking",
            type: "textarea",
          },
          {
            id: "emergency",
            label: "Nearest emergency services and access point",
            type: "text",
          },
          {
            id: "signal",
            label: "Mobile signal on site",
            type: "select",
            options: ["Good", "Limited", "None", "Not checked"],
          },
        ],
      },
      {
        id: "conclusion",
        title: "Conclusion",
        fields: [
          {
            id: "suitability",
            label: "Site suitability",
            type: "select",
            options: ["Suitable", "Suitable with mitigations", "Not suitable"],
          },
          {
            id: "conclusion_notes",
            label: "Notes and mitigations",
            type: "textarea",
          },
        ],
      },
    ],
  },
  {
    id: "00000000-0000-4000-8000-00000000d002",
    kind: "risk_assessment",
    name: "Risk assessment",
    schema: [
      {
        id: "operation",
        title: "Operation",
        fields: [
          {
            id: "description",
            label: "Description of the operation",
            type: "textarea",
          },
          {
            id: "category",
            label: "Operating category",
            type: "select",
            options: [
              "Open A1",
              "Open A2",
              "Open A3",
              "Specific (operational authorisation)",
              "Other",
            ],
          },
          {
            id: "operation_date",
            label: "Date of operation",
            type: "date",
          },
          {
            id: "remote_pilot",
            label: "Remote pilot",
            type: "text",
          },
          {
            id: "crew",
            label: "Observers and crew",
            type: "text",
          },
        ],
      },
      {
        id: "register",
        title: "Risk register",
        fields: [
          {
            id: "risks",
            label: "Hazards",
            type: "risks",
            help: "Score likelihood and severity from 1 to 5 using the definitions in your own procedures. Scores are your judgement; FlightDesk only multiplies them.",
          },
        ],
      },
      {
        id: "signoff",
        title: "Sign-off",
        fields: [
          {
            id: "residual_acceptable",
            label: "Residual risk accepted by the remote pilot",
            type: "yesno",
          },
          {
            id: "signed_by",
            label: "Assessed by",
            type: "text",
          },
          {
            id: "signed_on",
            label: "Date",
            type: "date",
          },
          {
            id: "signoff_notes",
            label: "Notes",
            type: "textarea",
          },
        ],
      },
    ],
  },
  {
    id: "00000000-0000-4000-8000-00000000d003",
    kind: "preflight_checklist",
    name: "Pre-flight checklist",
    schema: [
      {
        id: "aircraft",
        title: "Aircraft",
        fields: [
          {
            id: "frame",
            label: "Airframe and arms undamaged and locked",
            type: "check",
          },
          {
            id: "props",
            label: "Propellers undamaged and secure",
            type: "check",
          },
          {
            id: "batteries",
            label: "Batteries charged, undamaged and seated",
            type: "check",
          },
          {
            id: "camera",
            label: "Camera, gimbal and payload secure",
            type: "check",
          },
          {
            id: "firmware",
            label: "Firmware and app status checked",
            type: "check",
          },
          {
            id: "compass",
            label: "Compass and GNSS status normal",
            type: "check",
          },
        ],
      },
      {
        id: "control",
        title: "Control and link",
        fields: [
          {
            id: "controller",
            label: "Controller charged and linked",
            type: "check",
          },
          {
            id: "rth",
            label: "Return-to-home height and failsafe set",
            type: "check",
          },
          {
            id: "remote_id",
            label: "Remote ID on, where required",
            type: "check",
          },
        ],
      },
      {
        id: "site",
        title: "Site and conditions",
        fields: [
          {
            id: "weather",
            label: "Weather reviewed against your own limits",
            type: "check",
          },
          {
            id: "airspace",
            label: "Airspace and NOTAMs checked from official sources",
            type: "check",
          },
          {
            id: "tola_clear",
            label: "Take-off and landing area clear",
            type: "check",
          },
          {
            id: "briefing",
            label: "Crew and bystanders briefed",
            type: "check",
          },
        ],
      },
      {
        id: "paperwork",
        title: "Registration and paperwork",
        fields: [
          {
            id: "operator_id",
            label: "Operator ID displayed on the aircraft",
            type: "check",
          },
          {
            id: "competency",
            label: "Flyer ID or required competency held",
            type: "check",
          },
          {
            id: "insurance",
            label: "Insurance in place, where required",
            type: "check",
          },
          {
            id: "notes",
            label: "Notes",
            type: "textarea",
          },
        ],
      },
    ],
  },
  {
    id: "00000000-0000-4000-8000-00000000d004",
    kind: "operational_notes",
    name: "Operational notes",
    schema: [
      {
        id: "summary",
        title: "Summary",
        fields: [
          {
            id: "date",
            label: "Date",
            type: "date",
          },
          {
            id: "location",
            label: "Location",
            type: "text",
          },
          {
            id: "crew",
            label: "Crew",
            type: "text",
          },
          {
            id: "flights",
            label: "Number of flights",
            type: "number",
          },
        ],
      },
      {
        id: "notes",
        title: "Notes",
        fields: [
          {
            id: "notes",
            label: "Operational notes",
            type: "textarea",
          },
          {
            id: "occurrences",
            label: "Incidents or occurrences",
            type: "textarea",
          },
          {
            id: "actions",
            label: "Follow-up actions",
            type: "textarea",
          },
        ],
      },
    ],
  },
  {
    id: "00000000-0000-4000-8000-00000000d005",
    kind: "postflight_report",
    name: "Post-flight report",
    schema: [
      {
        id: "flights",
        title: "Flights",
        fields: [
          {
            id: "date",
            label: "Date",
            type: "date",
          },
          {
            id: "aircraft",
            label: "Aircraft used",
            type: "text",
          },
          {
            id: "flight_count",
            label: "Number of flights",
            type: "number",
          },
          {
            id: "flight_minutes",
            label: "Total flight time (minutes)",
            type: "number",
          },
        ],
      },
      {
        id: "outcome",
        title: "Outcome",
        fields: [
          {
            id: "objectives_met",
            label: "Objectives met",
            type: "select",
            options: ["Yes", "Partly", "No"],
          },
          {
            id: "data_captured",
            label: "Data or imagery captured",
            type: "textarea",
          },
          {
            id: "occurrence",
            label: "Any incident or occurrence",
            type: "yesno",
            help: "Follow your own procedures and any legal reporting requirements.",
          },
          {
            id: "occurrence_details",
            label: "Incident details",
            type: "textarea",
          },
        ],
      },
      {
        id: "equipment",
        title: "Equipment",
        fields: [
          {
            id: "equipment_issues",
            label: "Equipment issues",
            type: "textarea",
            help: "Record follow-up work in Maintenance so it gets a reminder.",
          },
          {
            id: "battery_notes",
            label: "Battery notes",
            type: "textarea",
          },
        ],
      },
    ],
  },
  {
    id: "00000000-0000-4000-8000-00000000d006",
    kind: "client_report",
    name: "Client report",
    schema: [
      {
        id: "job",
        title: "Client and job",
        fields: [
          {
            id: "client",
            label: "Client",
            type: "text",
          },
          {
            id: "reference",
            label: "Job reference",
            type: "text",
          },
          {
            id: "dates",
            label: "Date(s) of work",
            type: "text",
          },
          {
            id: "location",
            label: "Location",
            type: "text",
          },
        ],
      },
      {
        id: "report",
        title: "Report",
        fields: [
          {
            id: "summary",
            label: "Summary",
            type: "textarea",
          },
          {
            id: "work",
            label: "Work carried out",
            type: "textarea",
          },
          {
            id: "deliverables",
            label: "Deliverables provided",
            type: "textarea",
          },
          {
            id: "findings",
            label: "Observations and findings",
            type: "textarea",
          },
          {
            id: "limitations",
            label: "Limitations",
            type: "textarea",
            help: "For example weather, access, or areas that could not be captured.",
          },
          {
            id: "prepared_by",
            label: "Prepared by",
            type: "text",
          },
        ],
      },
    ],
  },
];
