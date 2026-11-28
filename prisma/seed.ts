import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required for seeding");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const tags = [
  { slug: "privacy", label: "Digital privacy", category: "topic" },
  { slug: "harassment", label: "Harassment", category: "topic" },
  { slug: "doxxing", label: "Doxxing", category: "risk" },
  { slug: "mental-health", label: "Mental health", category: "topic" },
  { slug: "legal", label: "Legal support", category: "topic" },
  { slug: "academic", label: "Academic support", category: "topic" },
  { slug: "safety", label: "Personal safety", category: "risk" },
  { slug: "platform-safety", label: "Platform safety", category: "topic" },
  { slug: "confidential", label: "Confidential support", category: "workflow" },
];

// Descriptions are intentionally generic: verify contact details against the
// organisation's official channels before shipping a public deployment.
const resources = [
  {
    title: "Nigeria Data Protection Commission — Complaints",
    category: "legal",
    description:
      "The national regulator for personal data. File a complaint about unlawful collection, sharing, or exposure of your personal information.",
    externalLink: "https://ndpc.gov.ng/",
    relevanceTags: "legal,privacy,doxxing,data-breach",
    incidentTypes: "data_breach,doxxing,unauthorized_access,surveillance",
    harmCategories: "reputation,financial_loss",
    order: 1,
  },
  {
    title: "National Human Rights Commission of Nigeria",
    category: "legal",
    description:
      "Independent national human rights institution. Useful when a violation involves a public institution or a serious threat to dignity and safety.",
    externalLink: "https://www.nhrcnigeria.org/",
    relevanceTags: "legal,safety,harassment",
    incidentTypes: "harassment,surveillance,outing,other",
    harmCategories: "reputation,physical_safety,social_ostracism",
    order: 2,
  },
  {
    title: "Nigerian Communications Commission — Consumer complaints",
    category: "platform-safety",
    description:
      "Regulator for telecommunications and internet services. Escalate platform or network-level abuse that the provider has not resolved.",
    externalLink: "https://www.ncc.gov.ng/",
    relevanceTags: "platform-safety,privacy",
    incidentTypes: "cyberstalking,harassment,phishing,other",
    harmCategories: "financial_loss",
    order: 3,
  },
  {
    title: "Nigeria Police Force — Cybercrime unit",
    category: "legal",
    description:
      "For threats, extortion, impersonation, or non-consensual image distribution. Document evidence before making a report.",
    externalLink: "https://npf.gov.ng/",
    relevanceTags: "legal,safety,doxxing",
    incidentTypes: "revenge_porn,doxxing_threat,cyberstalking,account_takeover",
    harmCategories: "physical_safety,fear_safety,ptsd_symptoms",
    order: 4,
  },
  {
    title: "University counselling and wellbeing services",
    category: "mental-health",
    description:
      "Confidential emotional support for students dealing with distress, anxiety, shame, or trauma after an incident.",
    externalLink: "https://futminna.edu.ng/",
    relevanceTags: "mental-health,academic,confidential",
    incidentTypes: "harassment,nonconsensual_sharing,outing,cyberstalking",
    harmCategories: "anxiety,distress,humiliation,ptsd_symptoms,self_blame,isolation",
    order: 5,
  },
  {
    title: "University ICT and information security office",
    category: "institutional",
    description:
      "The internal team that can secure an institutional account, reset credentials, and preserve logs after unauthorized access.",
    externalLink: "https://futminna.edu.ng/",
    relevanceTags: "platform-safety,academic",
    incidentTypes: "unauthorized_access,account_takeover,phishing,data_breach",
    harmCategories: "academic_penalty,lost_opportunity,reputation",
    order: 6,
  },
  {
    title: "Academic affairs and student welfare office",
    category: "academic",
    description:
      "For incidents affecting grades, standing, or participation in class. Ask about formal appeal and accommodation processes.",
    externalLink: "https://futminna.edu.ng/",
    relevanceTags: "academic,confidential",
    incidentTypes: "impersonation,doxxing,nonconsensual_sharing,outing",
    harmCategories: "academic_penalty,academic_anxiety,lost_opportunity",
    order: 7,
  },
  {
    title: "Amnesty International Nigeria",
    category: "legal",
    description:
      "Human rights documentation and advocacy. Relevant where an incident is part of a wider pattern of intimidation or abuse.",
    externalLink: "https://www.amnesty.org/en/location/africa/west-and-central-africa/nigeria/",
    relevanceTags: "legal,safety,harassment",
    incidentTypes: "surveillance,harassment,outing,other",
    harmCategories: "physical_safety,social_ostracism,reputation",
    order: 8,
  },
  {
    title: "UN Women Nigeria — Ending violence against women",
    category: "safety",
    description:
      "Guidance and referral pathways for gender-based violence, including technology-facilitated abuse and image-based abuse.",
    externalLink: "https://www.unwomen.org/en/country/nigeria",
    relevanceTags: "safety,confidential,mental-health",
    incidentTypes: "revenge_porn,nonconsensual_sharing,cyberstalking,intimate_partner",
    harmCategories: "fear_safety,physical_safety,humiliation,distress",
    order: 9,
  },
  {
    title: "ActionAid Nigeria — Women and girls safety",
    category: "safety",
    description:
      "Community-based programmes and referral support for women and girls facing violence, including online abuse.",
    externalLink: "https://nigeria.actionaid.org/",
    relevanceTags: "safety,confidential",
    incidentTypes: "revenge_porn,harassment,cyberstalking,outing",
    harmCategories: "fear_safety,physical_safety,isolation",
    order: 10,
  },
  {
    title: "Platform safety and reporting centres",
    category: "platform-safety",
    description:
      "Use the in-product reporting tools of the platform where the incident happened. Request removal of content and preserve the case reference.",
    externalLink: "https://www.google.com/safetycenter/",
    relevanceTags: "platform-safety,privacy",
    incidentTypes: "doxxing,impersonation,harassment,nonconsensual_sharing,other",
    harmCategories: "reputation,humiliation",
    order: 11,
  },
  {
    title: "Mental health emergency guidance",
    category: "mental-health",
    description:
      "If you are in immediate danger or may harm yourself, contact local emergency services or a trusted person now. You do not have to wait for a report to be reviewed.",
    externalLink: "https://www.who.int/health-topics/mental-health",
    relevanceTags: "mental-health,safety,confidential",
    incidentTypes: "harassment,cyberstalking,nonconsensual_sharing,other",
    harmCategories: "distress,ptsd_symptoms,fear_safety,self_blame",
    order: 12,
  },
];

async function main() {
  for (const tag of tags) {
    await prisma.tag.upsert({
      where: { slug: tag.slug },
      create: tag,
      update: { label: tag.label, category: tag.category },
    });
  }

  for (const resource of resources) {
    await prisma.resource.upsert({
      where: { title: resource.title },
      create: resource,
      update: resource,
    });
  }

  const [tagCount, resourceCount] = await Promise.all([
    prisma.tag.count(),
    prisma.resource.count(),
  ]);
  console.log(`Seeded ${tagCount} tags and ${resourceCount} support resources.`);
  console.log("To create an administrator: sign up normally, then run scripts/promote-admin.ts <email>");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
