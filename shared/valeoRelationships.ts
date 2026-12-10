import {
  ORGANIZATION_CATEGORIES,
  ORGANIZATION_PREDICATES,
  OrganizationCategory,
  OrganizationPredicate,
  PredicateType,
  RelationshipDirection,
  SourceOntology,
} from './organizationPredicates.js';

export type {
  OrganizationCategory,
  OrganizationPredicate,
  PredicateType,
  RelationshipDirection,
  SourceOntology,
};

export interface PredefinedRelationship {
  localName: string;
  predicateName?: string;
  label: string;
  namespace?: string;
  iri?: string;
  domain?: string[];
  range?: string[];
  predicateType?: PredicateType;
  category: OrganizationCategory;
  description: string;
  inverse?: string;
  sourceOntology?: SourceOntology;
  direction?: RelationshipDirection;
  characteristics?: ('Symmetric' | 'Transitive' | 'Functional' | 'Asymmetric')[];
}

export const VALEO_RELATIONSHIP_CATEGORIES: OrganizationCategory[] = ORGANIZATION_CATEGORIES;

export const VALEO_PREDEFINED_RELATIONSHIPS: PredefinedRelationship[] =
  ORGANIZATION_PREDICATES.map((p) => ({
    localName: p.localName,
    predicateName: p.predicateName,
    label: p.label,
    namespace: p.namespace,
    iri: p.iri,
    domain: p.domain,
    range: p.range,
    predicateType: p.predicateType,
    category: p.category,
    description: p.description,
    ...(p.inverseProperty ? { inverse: p.inverseProperty.replace(/^(schema|prov):/, '') } : {}),
    sourceOntology: p.sourceOntology,
    direction: p.direction,
  }));
