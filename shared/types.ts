export type EntityType = 'Class' | 'ObjectProperty' | 'DataProperty' | 'Individual';

export interface Annotation {
  property: string; // e.g. "rdfs:label", "rdfs:comment", "skos:definition"
  value: string;
  lang?: string;
}

export interface PropertyAssertion {
  property: string; // IRI or prefixed name
  value: string;    // IRI or literal value
  isLiteral: boolean;
}

export interface OntologyEntity {
  iri: string;
  localName: string;
  label: string;
  type: EntityType;
  parents: string[]; // Superclasses, superproperties, or rdf:type classes for individuals
  annotations: Annotation[];
  domains?: string[];
  ranges?: string[];
  propertyAssertions?: PropertyAssertion[];
  disjointWith?: string[];
}

export interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  ontologyIri: string;
  owner: string;
  domainTag: string;
  createdAt: string;
  updatedAt: string;
  stats: {
    classes: number;
    objectProperties: number;
    dataProperties: number;
    individuals: number;
  };
}

export interface OntologyProject extends Omit<ProjectSummary, 'stats'> {
  entities: Record<string, OntologyEntity>;
}

export type ExportFormat = 'turtle' | 'rdfxml' | 'jsonld';
