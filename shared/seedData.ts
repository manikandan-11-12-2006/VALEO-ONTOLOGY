import { ORGANIZATION_PREDICATES } from './organizationPredicates.js';
import { Annotation, OntologyEntity, OntologyProject } from './types.js';

const SCHEMA_NS = 'https://schema.org/';
const PROV_NS = 'http://www.w3.org/ns/prov#';
const EX_NS = 'http://example.org/organization#';

function resolvePrefixedIri(prefixed: string): string {
  if (prefixed.startsWith('http://') || prefixed.startsWith('https://')) return prefixed;
  if (prefixed.startsWith('schema:')) return `${SCHEMA_NS}${prefixed.slice('schema:'.length)}`;
  if (prefixed.startsWith('prov:')) return `${PROV_NS}${prefixed.slice('prov:'.length)}`;
  if (prefixed === 'owl:Thing') return 'http://www.w3.org/2002/07/owl#Thing';
  return `${EX_NS}${prefixed}`;
}

function makeClassEntity(
  prefixed: string,
  label: string,
  description: string,
  parents: string[] = []
): OntologyEntity {
  const iri = resolvePrefixedIri(prefixed);
  const localName = prefixed.includes(':') ? prefixed.split(':')[1] : prefixed;
  return {
    iri,
    localName,
    label,
    type: 'Class',
    parents: parents.map(resolvePrefixedIri),
    annotations: [
      { property: 'rdfs:label', value: label, lang: 'en' },
      { property: 'rdfs:comment', value: description, lang: 'en' },
    ],
    disjointWith: [],
  };
}

export function createDefaultOrganizationProject(): OntologyProject {
  const now = new Date().toISOString();
  const entities: Record<string, OntologyEntity> = {};

  // Core Schema.org & PROV-O classes supporting Organization
  const coreClasses: [string, string, string, string[]][] = [
    ['schema:Thing', 'Thing', 'The most generic type of item in Schema.org.', []],
    [
      'schema:Organization',
      'Organization',
      'An organization such as a school, NGO, corporation, club, etc.',
      ['schema:Thing', 'prov:Agent'],
    ],
    [
      'prov:Agent',
      'prov:Agent',
      'Something that bears some form of responsibility for an activity taking place, for the existence of an entity, or for another agent activity.',
      [],
    ],
    [
      'prov:Organization',
      'prov:Organization',
      'An organization is a social or legal institution such as a company, society, etc. Subclass of prov:Agent.',
      ['prov:Agent', 'schema:Organization'],
    ],
    ['prov:Entity', 'prov:Entity', 'A physical, digital, conceptual, or other kind of thing with some fixed aspects.', []],
    ['prov:Activity', 'prov:Activity', 'Something that occurs over a period of time and acts upon or with entities.', []],
    ['prov:Location', 'prov:Location', 'A geographic or non-geographic place.', []],
    ['prov:Influence', 'prov:Influence', 'Capacity of an entity, activity, or agent to affect another.', []],
    ['prov:AgentInfluence', 'prov:AgentInfluence', 'Additional descriptions of an Agent binary influence.', ['prov:Influence']],
    ['prov:Delegation', 'prov:Delegation', 'Assignment of authority and responsibility to an agent acting on behalf of another.', ['prov:AgentInfluence']],
    ['prov:InstantaneousEvent', 'prov:InstantaneousEvent', 'An instantaneous event in PROV-O.', []],
    ['schema:Person', 'Person', 'A person (alive, dead, undead, or fictional).', ['schema:Thing']],
    ['schema:Place', 'Place', 'Entities that have a somewhat fixed, physical extension.', ['schema:Thing']],
    ['schema:PostalAddress', 'PostalAddress', 'The mailing address.', ['schema:Thing']],
    ['schema:ContactPoint', 'ContactPoint', 'A contact point—for example, a Customer Complaints department.', ['schema:Thing']],
    ['schema:Certification', 'Certification', 'Official certification or registration issued to an organization or item.', ['schema:Thing']],
    ['schema:Credential', 'Credential', 'A credential awarded to a Person or Organization.', ['schema:Thing']],
    ['schema:Grant', 'Grant', 'A grant, typically financial or otherwise quantifiable, of resources.', ['schema:Thing']],
    ['schema:MonetaryGrant', 'MonetaryGrant', 'A monetary grant.', ['schema:Grant']],
    ['schema:Offer', 'Offer', 'An offer to transfer some rights to an item or to provide a service.', ['schema:Thing']],
    ['schema:OfferCatalog', 'OfferCatalog', 'An OfferCatalog is an ItemList that contains related Offers.', ['schema:Thing']],
    ['schema:Demand', 'Demand', 'A demand entity representing the public needs for a product or service.', ['schema:Thing']],
    ['schema:Event', 'Event', 'An event happening at a certain time and location.', ['schema:Thing']],
    ['schema:Action', 'Action', 'An action performed by a direct agent and indirect participants.', ['schema:Thing']],
    ['schema:CreativeWork', 'CreativeWork', 'The most generic kind of creative work, including books, articles, and policies.', ['schema:Thing']],
    ['schema:Review', 'Review', 'A review of an item - for example, of a restaurant, movie, or store.', ['schema:CreativeWork']],
    ['schema:AggregateRating', 'AggregateRating', 'The average rating based on multiple ratings or reviews.', ['schema:Thing']],
    ['schema:Brand', 'Brand', 'A brand is a name used by an organization or business person for labeling a product or service.', ['schema:Thing']],
    ['schema:Product', 'Product', 'Any offered product or service.', ['schema:Thing']],
    ['schema:Service', 'Service', 'A service provided by an organization.', ['schema:Thing']],
    ['schema:LocalBusiness', 'LocalBusiness', 'A particular physical business or branch of an organization.', ['schema:Organization']],
    ['schema:JobPosting', 'JobPosting', 'A listing that describes a job opening in a certain organization.', ['schema:Thing']],
    ['schema:Legislation', 'Legislation', 'A legal document such as an act, decree, or regulation.', ['schema:CreativeWork']],
    ['schema:MemberProgram', 'MemberProgram', 'A loyalty or membership program offered by an Organization.', ['schema:Thing']],
    ['schema:MemberProgramTier', 'MemberProgramTier', 'A tier within a MemberProgram.', ['schema:Thing']],
    ['schema:ProgramMembership', 'ProgramMembership', 'Used to describe membership in an organization or club.', ['schema:Thing']],
    ['schema:ImageObject', 'ImageObject', 'An image file.', ['schema:CreativeWork']],
    ['schema:QuantitativeValue', 'QuantitativeValue', 'A point value or interval for product characteristics or employee counts.', ['schema:Thing']],
    ['schema:InteractionCounter', 'InteractionCounter', 'A summary of how users have interacted with a CreativeWork or Organization.', ['schema:Thing']],
    ['schema:OwnershipInfo', 'OwnershipInfo', 'A structured value providing information about when a certain organization or person owned a certain product.', ['schema:Thing']],
    ['schema:DefinedTerm', 'DefinedTerm', 'A word, name, acronym, phrase, etc. with a formal definition.', ['schema:Thing']],
    ['schema:Language', 'Language', 'Natural languages such as Spanish, Tamil, Hindi, English, etc.', ['schema:Thing']],
    ['schema:NonprofitType', 'NonprofitType', 'Enumerates several kinds of official non-profit types.', ['schema:Thing']],
    ['schema:MerchantReturnPolicy', 'MerchantReturnPolicy', 'A MerchantReturnPolicy provides information about product return policies.', ['schema:Thing']],
    ['schema:ShippingService', 'ShippingService', 'A shipping service offered by an organization.', ['schema:Thing']],
    ['schema:PaymentMethod', 'PaymentMethod', 'A payment method is a standardized procedure for transferring monetary amounts.', ['schema:Thing']],
    ['schema:LoanOrCredit', 'LoanOrCredit', 'A financial product for the loaning of an amount of money.', ['schema:Thing']],
    ['schema:PropertyValue', 'PropertyValue', 'A property-value pair, e.g. representing a feature or identifier.', ['schema:Thing']],
    ['schema:TextObject', 'TextObject', 'A text creative work.', ['schema:CreativeWork']],
    ['schema:Article', 'Article', 'An article, such as a news article or piece of investigative report.', ['schema:CreativeWork']],
    ['schema:AboutPage', 'AboutPage', 'Web page type: About page.', ['schema:CreativeWork']],
    ['schema:VirtualLocation', 'VirtualLocation', 'An online or virtual location for attending events or contacting an organization.', ['schema:Thing']],
    ['schema:AdministrativeArea', 'AdministrativeArea', 'A geographical region, typically under the jurisdiction of a particular government.', ['schema:Place']],
    ['schema:GeoShape', 'GeoShape', 'The geographic shape of a place.', ['schema:Thing']],
    ['schema:BroadcastService', 'BroadcastService', 'A delivery service through which content is provided via broadcast over the air or online.', ['schema:Service']],
    ['schema:FinancialIncentive', 'FinancialIncentive', 'Represents financial incentives such as rebates or tax credits.', ['schema:Thing']],
    ['schema:Invoice', 'Invoice', 'A statement of the money due for goods or services.', ['schema:Thing']],
    ['schema:Order', 'Order', 'An order is a confirmation of a transaction.', ['schema:Thing']],
    ['schema:Reservation', 'Reservation', 'Describes a reservation for travel, dining or an event.', ['schema:Thing']],
    ['schema:Message', 'Message', 'A single message from a sender to one or more organizations or people.', ['schema:CreativeWork']],
    ['schema:Permit', 'Permit', 'A permit issued by an organization, e.g. a parking pass.', ['schema:Thing']],
    ['schema:Ticket', 'Ticket', 'Used to describe a ticket to an event, a flight, a bus ride, etc.', ['schema:Thing']],
    ['schema:WebPage', 'WebPage', 'A web page.', ['schema:CreativeWork']],
    ['schema:Claim', 'Claim', 'A Claim in Schema.org represents a specific, factually-oriented claim.', ['schema:CreativeWork']],
    ['schema:Diet', 'Diet', 'A strategy of regulating the intake of food.', ['schema:CreativeWork']],
    ['schema:MedicalEntity', 'MedicalEntity', 'The most generic type of entity related to health and the practice of medicine.', ['schema:Thing']],
    ['schema:MusicRelease', 'MusicRelease', 'A MusicRelease is a specific release of a music album.', ['schema:CreativeWork']],
    ['schema:MusicComposition', 'MusicComposition', 'A musical composition.', ['schema:CreativeWork']],
    ['schema:Quotation', 'Quotation', 'A quotation.', ['schema:CreativeWork']],
    ['schema:MediaSubscription', 'MediaSubscription', 'A subscription which allows a user to access media.', ['schema:Thing']],
    ['schema:DigitalDocumentPermission', 'DigitalDocumentPermission', 'A permission for a particular person or group to access a digital document.', ['schema:Thing']],
    ['schema:GovernmentService', 'GovernmentService', 'A service provided by a government organization.', ['schema:Service']],
    ['schema:PublicationEvent', 'PublicationEvent', 'A PublicationEvent corresponds to the publication of a CreativeWork.', ['schema:Event']],
    ['schema:Rating', 'Rating', 'A rating is an evaluation on a numeric scale.', ['schema:Thing']],
    ['schema:UserComments', 'UserComments', 'UserInteraction and its subtypes are an old way of talking about users interacting with pages.', ['schema:Thing']],
  ];

  for (const [prefixed, label, desc, parents] of coreClasses) {
    const cls = makeClassEntity(prefixed, label, desc, parents);
    entities[cls.iri] = cls;
  }

  // All 163 Organization-related predicates from Schema.org and PROV-O
  for (const pred of ORGANIZATION_PREDICATES) {
    const annotations: Annotation[] = [
      { property: 'rdfs:label', value: pred.predicateName, lang: 'en' },
      { property: 'rdfs:comment', value: pred.description, lang: 'en' },
      { property: 'skos:inScheme', value: pred.sourceOntology, lang: 'en' },
      { property: 'dcterms:subject', value: pred.category, lang: 'en' },
    ];
    if (pred.inverseProperty) {
      annotations.push({
        property: 'owl:inverseOf',
        value: pred.inverseProperty,
      });
    }

    entities[pred.iri] = {
      iri: pred.iri,
      localName: pred.localName,
      label: pred.predicateName,
      type: pred.predicateType,
      parents: [],
      domains: pred.domain.map(resolvePrefixedIri),
      ranges: pred.range.map(resolvePrefixedIri),
      annotations,
    };
  }

  // Sample Organization Individuals
  entities[`${EX_NS}AcmeCorporation`] = {
    iri: `${EX_NS}AcmeCorporation`,
    localName: 'AcmeCorporation',
    label: 'Acme Corporation',
    type: 'Individual',
    parents: [`${SCHEMA_NS}Organization`, `${PROV_NS}Organization`],
    annotations: [
      { property: 'rdfs:label', value: 'Acme Corporation', lang: 'en' },
      {
        property: 'rdfs:comment',
        value: 'Example Organization instance demonstrating Schema.org and PROV-O predicates.',
        lang: 'en',
      },
    ],
    propertyAssertions: [
      { property: `${SCHEMA_NS}legalName`, value: 'Acme Corporation Inc.', isLiteral: true },
      { property: `${SCHEMA_NS}email`, value: 'contact@acme.example.org', isLiteral: true },
      { property: `${SCHEMA_NS}url`, value: 'https://acme.example.org', isLiteral: true },
      { property: `${SCHEMA_NS}department`, value: `${EX_NS}ResearchDivision`, isLiteral: false },
    ],
  };

  entities[`${EX_NS}ResearchDivision`] = {
    iri: `${EX_NS}ResearchDivision`,
    localName: 'ResearchDivision',
    label: 'Acme Research Division',
    type: 'Individual',
    parents: [`${SCHEMA_NS}Organization`],
    annotations: [
      { property: 'rdfs:label', value: 'Acme Research Division', lang: 'en' },
    ],
    propertyAssertions: [
      { property: `${SCHEMA_NS}parentOrganization`, value: `${EX_NS}AcmeCorporation`, isLiteral: false },
      { property: `${PROV_NS}actedOnBehalfOf`, value: `${EX_NS}AcmeCorporation`, isLiteral: false },
    ],
  };

  return {
    id: 'organization-ontology-core',
    name: 'Organization Ontology (Schema.org + PROV-O)',
    description:
      'Organization-focused knowledge graph ontology derived strictly from Schema.org Organization and W3C PROV-O Agent/Organization specifications.',
    ontologyIri: 'https://schema.org/Organization',
    owner: 'Ontology Architecture',
    domainTag: 'Organization',
    createdAt: now,
    updatedAt: now,
    entities,
  };
}

export const createDefaultValeoProject = createDefaultOrganizationProject;
