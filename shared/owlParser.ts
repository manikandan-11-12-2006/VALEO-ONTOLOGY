import { Parser as N3Parser, Writer as N3Writer, DataFactory } from 'n3';
import { XMLParser } from 'fast-xml-parser';
import {
  Annotation,
  EntityType,
  ExportFormat,
  OntologyEntity,
  OntologyProject,
} from './types.js';

const { namedNode, literal, quad } = DataFactory;

const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
const RDFS_SUBCLASS_OF = 'http://www.w3.org/2000/01/rdf-schema#subClassOf';
const RDFS_SUBPROPERTY_OF = 'http://www.w3.org/2000/01/rdf-schema#subPropertyOf';
const RDFS_DOMAIN = 'http://www.w3.org/2000/01/rdf-schema#domain';
const RDFS_RANGE = 'http://www.w3.org/2000/01/rdf-schema#range';
const RDFS_LABEL = 'http://www.w3.org/2000/01/rdf-schema#label';
const RDFS_COMMENT = 'http://www.w3.org/2000/01/rdf-schema#comment';
const OWL_ONTOLOGY = 'http://www.w3.org/2002/07/owl#Ontology';
const OWL_CLASS = 'http://www.w3.org/2002/07/owl#Class';
const RDFS_CLASS = 'http://www.w3.org/2000/01/rdf-schema#Class';
const OWL_OBJECT_PROPERTY = 'http://www.w3.org/2002/07/owl#ObjectProperty';
const OWL_DATA_PROPERTY = 'http://www.w3.org/2002/07/owl#DatatypeProperty';
const OWL_NAMED_INDIVIDUAL = 'http://www.w3.org/2002/07/owl#NamedIndividual';
const OWL_DISJOINT_WITH = 'http://www.w3.org/2002/07/owl#disjointWith';
const OWL_THING = 'http://www.w3.org/2002/07/owl#Thing';
const SKOS_DEFINITION = 'http://www.w3.org/2004/02/skos/core#definition';

export function extractLocalName(iri: string): string {
  const hashIdx = iri.lastIndexOf('#');
  if (hashIdx >= 0 && hashIdx < iri.length - 1) {
    return iri.slice(hashIdx + 1);
  }
  const slashIdx = iri.lastIndexOf('/');
  if (slashIdx >= 0 && slashIdx < iri.length - 1) {
    return iri.slice(slashIdx + 1);
  }
  return iri;
}

function compactPredicate(iri: string): string {
  if (iri === RDFS_LABEL) return 'rdfs:label';
  if (iri === RDFS_COMMENT) return 'rdfs:comment';
  if (iri === SKOS_DEFINITION) return 'skos:definition';
  if (iri.startsWith('http://www.w3.org/2000/01/rdf-schema#')) {
    return 'rdfs:' + iri.slice('http://www.w3.org/2000/01/rdf-schema#'.length);
  }
  if (iri.startsWith('http://www.w3.org/2004/02/skos/core#')) {
    return 'skos:' + iri.slice('http://www.w3.org/2004/02/skos/core#'.length);
  }
  if (iri.startsWith('http://purl.org/dc/elements/1.1/')) {
    return 'dc:' + iri.slice('http://purl.org/dc/elements/1.1/'.length);
  }
  return extractLocalName(iri);
}

function expandPredicate(prop: string, baseIri: string): string {
  if (prop.startsWith('http://') || prop.startsWith('https://')) return prop;
  if (prop === 'rdfs:label') return RDFS_LABEL;
  if (prop === 'rdfs:comment') return RDFS_COMMENT;
  if (prop === 'skos:definition') return SKOS_DEFINITION;
  if (prop.startsWith('rdfs:')) return 'http://www.w3.org/2000/01/rdf-schema#' + prop.slice(5);
  if (prop.startsWith('skos:')) return 'http://www.w3.org/2004/02/skos/core#' + prop.slice(5);
  if (prop.startsWith('dc:')) return 'http://purl.org/dc/elements/1.1/' + prop.slice(3);
  const sep = baseIri.endsWith('#') || baseIri.endsWith('/') ? '' : '#';
  return `${baseIri}${sep}${prop}`;
}

function ensureEntity(
  map: Record<string, OntologyEntity>,
  iri: string,
  type: EntityType
): OntologyEntity {
  if (!map[iri]) {
    const localName = extractLocalName(iri);
    map[iri] = {
      iri,
      localName,
      label: localName,
      type,
      parents: [],
      annotations: [],
      domains: type === 'ObjectProperty' || type === 'DataProperty' ? [] : undefined,
      ranges: type === 'ObjectProperty' || type === 'DataProperty' ? [] : undefined,
      propertyAssertions: type === 'Individual' ? [] : undefined,
      disjointWith: type === 'Class' ? [] : undefined,
    };
  }
  return map[iri];
}

function addUnique(arr: string[] | undefined, val: string): string[] {
  const target = arr ?? [];
  if (!target.includes(val)) {
    target.push(val);
  }
  return target;
}

export function parseOntologyContent(
  content: string,
  filename: string,
  fallbackBaseIri = 'http://valeo.com/ontology#'
): { ontologyIri: string; entities: Record<string, OntologyEntity> } {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.owl') || lower.endsWith('.rdf') || lower.endsWith('.xml') || content.trimStart().startsWith('<')) {
    return parseRdfXml(content, fallbackBaseIri);
  }
  return parseTurtle(content, fallbackBaseIri);
}

function parseTurtle(
  content: string,
  fallbackBaseIri: string
): { ontologyIri: string; entities: Record<string, OntologyEntity> } {
  const parser = new N3Parser();
  const quads = parser.parse(content);
  const entities: Record<string, OntologyEntity> = {};
  let ontologyIri = fallbackBaseIri;

  const subjectTypes = new Map<string, Set<string>>();
  for (const q of quads) {
    if (q.subject.termType !== 'NamedNode') continue;
    const s = q.subject.value;
    if (q.predicate.value === RDF_TYPE && q.object.termType === 'NamedNode') {
      if (q.object.value === OWL_ONTOLOGY) {
        ontologyIri = s;
        continue;
      }
      if (!subjectTypes.has(s)) subjectTypes.set(s, new Set());
      subjectTypes.get(s)!.add(q.object.value);
    }
  }

  for (const [iri, types] of subjectTypes.entries()) {
    if (types.has(OWL_CLASS) || types.has(RDFS_CLASS)) {
      ensureEntity(entities, iri, 'Class');
    } else if (types.has(OWL_OBJECT_PROPERTY)) {
      ensureEntity(entities, iri, 'ObjectProperty');
    } else if (types.has(OWL_DATA_PROPERTY)) {
      ensureEntity(entities, iri, 'DataProperty');
    } else {
      const entity = ensureEntity(entities, iri, 'Individual');
      for (const t of types) {
        if (t !== OWL_NAMED_INDIVIDUAL && t !== OWL_THING) {
          entity.parents = addUnique(entity.parents, t);
          ensureEntity(entities, t, 'Class');
        }
      }
    }
  }

  for (const q of quads) {
    if (q.subject.termType !== 'NamedNode') continue;
    const s = q.subject.value;
    if (s === ontologyIri && q.predicate.value === RDF_TYPE) continue;

    const p = q.predicate.value;
    const entity = entities[s];
    if (!entity) continue;

    if (p === RDFS_SUBCLASS_OF && q.object.termType === 'NamedNode') {
      if (q.object.value !== OWL_THING) {
        entity.parents = addUnique(entity.parents, q.object.value);
        ensureEntity(entities, q.object.value, 'Class');
      }
    } else if (p === RDFS_SUBPROPERTY_OF && q.object.termType === 'NamedNode') {
      entity.parents = addUnique(entity.parents, q.object.value);
    } else if (p === RDFS_DOMAIN && q.object.termType === 'NamedNode') {
      entity.domains = addUnique(entity.domains, q.object.value);
    } else if (p === RDFS_RANGE && q.object.termType === 'NamedNode') {
      entity.ranges = addUnique(entity.ranges, q.object.value);
    } else if (p === OWL_DISJOINT_WITH && q.object.termType === 'NamedNode') {
      entity.disjointWith = addUnique(entity.disjointWith, q.object.value);
    } else if (p === RDFS_LABEL && q.object.termType === 'Literal') {
      entity.label = q.object.value;
      entity.annotations.push({
        property: 'rdfs:label',
        value: q.object.value,
        lang: q.object.language || undefined,
      });
    } else if (
      (p === RDFS_COMMENT || p === SKOS_DEFINITION || q.object.termType === 'Literal') &&
      p !== RDF_TYPE
    ) {
      if (entity.type === 'Individual' && p !== RDFS_COMMENT && p !== SKOS_DEFINITION) {
        entity.propertyAssertions = entity.propertyAssertions ?? [];
        entity.propertyAssertions.push({
          property: p,
          value: q.object.value,
          isLiteral: q.object.termType === 'Literal',
        });
      } else if (q.object.termType === 'Literal') {
        entity.annotations.push({
          property: compactPredicate(p),
          value: q.object.value,
          lang: q.object.language || undefined,
        });
      }
    } else if (entity.type === 'Individual' && p !== RDF_TYPE && q.object.termType === 'NamedNode') {
      entity.propertyAssertions = entity.propertyAssertions ?? [];
      entity.propertyAssertions.push({
        property: p,
        value: q.object.value,
        isLiteral: false,
      });
    }
  }

  return { ontologyIri, entities };
}

function asArray<T = unknown>(val: unknown): T[] {
  if (!val) return [];
  return (Array.isArray(val) ? val : [val]) as T[];
}

function resolveRef(node: unknown, baseIri: string): string | undefined {
  if (!node || typeof node !== 'object') return undefined;
  const rec = node as Record<string, unknown>;
  const ref = (rec['@_rdf:resource'] ?? rec['@_rdf:about'] ?? rec['@_resource']) as string | undefined;
  if (!ref) return undefined;
  if (ref.startsWith('#')) {
    const cleanBase = baseIri.endsWith('#') ? baseIri.slice(0, -1) : baseIri;
    return `${cleanBase}${ref}`;
  }
  return ref;
}

function extractText(node: unknown): { value: string; lang?: string } | undefined {
  if (typeof node === 'string' || typeof node === 'number') {
    return { value: String(node) };
  }
  if (node && typeof node === 'object') {
    const rec = node as Record<string, unknown>;
    const text = rec['#text'];
    if (text !== undefined) {
      return {
        value: String(text),
        lang: (rec['@_xml:lang'] as string | undefined) || undefined,
      };
    }
  }
  return undefined;
}

function parseRdfXml(
  content: string,
  fallbackBaseIri: string
): { ontologyIri: string; entities: Record<string, OntologyEntity> } {
  const xmlParser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    removeNSPrefix: false,
  });
  const parsed = xmlParser.parse(content) as Record<string, unknown>;
  const rdfRoot = (parsed['rdf:RDF'] ?? parsed['RDF'] ?? {}) as Record<string, unknown>;

  const baseIri =
    (rdfRoot['@_xml:base'] as string | undefined) ||
    (rdfRoot['@_xmlns'] as string | undefined) ||
    fallbackBaseIri;

  let ontologyIri = baseIri;
  const ontNodes = asArray<Record<string, unknown>>(rdfRoot['owl:Ontology']);
  if (ontNodes.length > 0 && ontNodes[0]['@_rdf:about']) {
    ontologyIri = String(ontNodes[0]['@_rdf:about']);
  }

  const entities: Record<string, OntologyEntity> = {};

  const normalizeIri = (raw: string): string => {
    if (raw.startsWith('#')) {
      const cleanBase = baseIri.endsWith('#') ? baseIri.slice(0, -1) : baseIri;
      return `${cleanBase}${raw}`;
    }
    return raw;
  };

  const processAnnotations = (node: Record<string, unknown>, entity: OntologyEntity) => {
    for (const labelNode of asArray(node['rdfs:label'])) {
      const txt = extractText(labelNode);
      if (txt) {
        entity.label = txt.value;
        entity.annotations.push({ property: 'rdfs:label', value: txt.value, lang: txt.lang });
      }
    }
    for (const commentNode of asArray(node['rdfs:comment'])) {
      const txt = extractText(commentNode);
      if (txt) {
        entity.annotations.push({ property: 'rdfs:comment', value: txt.value, lang: txt.lang });
      }
    }
    for (const defNode of asArray(node['skos:definition'])) {
      const txt = extractText(defNode);
      if (txt) {
        entity.annotations.push({ property: 'skos:definition', value: txt.value, lang: txt.lang });
      }
    }
  };

  for (const cls of asArray<Record<string, unknown>>(rdfRoot['owl:Class'])) {
    const rawIri = cls['@_rdf:about'] as string | undefined;
    if (!rawIri) continue;
    const iri = normalizeIri(rawIri);
    const entity = ensureEntity(entities, iri, 'Class');
    processAnnotations(cls, entity);
    for (const sub of asArray(cls['rdfs:subClassOf'])) {
      const parentIri = resolveRef(sub, baseIri);
      if (parentIri && parentIri !== OWL_THING) {
        entity.parents = addUnique(entity.parents, parentIri);
        ensureEntity(entities, parentIri, 'Class');
      }
    }
    for (const disj of asArray(cls['owl:disjointWith'])) {
      const dIri = resolveRef(disj, baseIri);
      if (dIri) entity.disjointWith = addUnique(entity.disjointWith, dIri);
    }
  }

  for (const prop of asArray<Record<string, unknown>>(rdfRoot['owl:ObjectProperty'])) {
    const rawIri = prop['@_rdf:about'] as string | undefined;
    if (!rawIri) continue;
    const iri = normalizeIri(rawIri);
    const entity = ensureEntity(entities, iri, 'ObjectProperty');
    processAnnotations(prop, entity);
    for (const sub of asArray(prop['rdfs:subPropertyOf'])) {
      const pIri = resolveRef(sub, baseIri);
      if (pIri) entity.parents = addUnique(entity.parents, pIri);
    }
    for (const dom of asArray(prop['rdfs:domain'])) {
      const dIri = resolveRef(dom, baseIri);
      if (dIri) entity.domains = addUnique(entity.domains, dIri);
    }
    for (const rng of asArray(prop['rdfs:range'])) {
      const rIri = resolveRef(rng, baseIri);
      if (rIri) entity.ranges = addUnique(entity.ranges, rIri);
    }
  }

  for (const prop of asArray<Record<string, unknown>>(rdfRoot['owl:DatatypeProperty'])) {
    const rawIri = prop['@_rdf:about'] as string | undefined;
    if (!rawIri) continue;
    const iri = normalizeIri(rawIri);
    const entity = ensureEntity(entities, iri, 'DataProperty');
    processAnnotations(prop, entity);
    for (const sub of asArray(prop['rdfs:subPropertyOf'])) {
      const pIri = resolveRef(sub, baseIri);
      if (pIri) entity.parents = addUnique(entity.parents, pIri);
    }
    for (const dom of asArray(prop['rdfs:domain'])) {
      const dIri = resolveRef(dom, baseIri);
      if (dIri) entity.domains = addUnique(entity.domains, dIri);
    }
    for (const rng of asArray(prop['rdfs:range'])) {
      const rIri = resolveRef(rng, baseIri);
      if (rIri) entity.ranges = addUnique(entity.ranges, rIri);
    }
  }

  for (const ind of asArray<Record<string, unknown>>(rdfRoot['owl:NamedIndividual'])) {
    const rawIri = ind['@_rdf:about'] as string | undefined;
    if (!rawIri) continue;
    const iri = normalizeIri(rawIri);
    const entity = ensureEntity(entities, iri, 'Individual');
    processAnnotations(ind, entity);
    for (const t of asArray(ind['rdf:type'])) {
      const tIri = resolveRef(t, baseIri);
      if (tIri && tIri !== OWL_NAMED_INDIVIDUAL && tIri !== OWL_THING) {
        entity.parents = addUnique(entity.parents, tIri);
        ensureEntity(entities, tIri, 'Class');
      }
    }
  }

  return { ontologyIri, entities };
}

export function serializeOntology(project: OntologyProject, format: ExportFormat): string {
  if (format === 'jsonld') {
    return serializeJsonLd(project);
  }
  if (format === 'rdfxml') {
    return serializeRdfXml(project);
  }
  return serializeTurtle(project);
}

function serializeTurtle(project: OntologyProject): string {
  const basePrefix = project.ontologyIri.endsWith('#') || project.ontologyIri.endsWith('/')
    ? project.ontologyIri
    : `${project.ontologyIri}#`;

  const writer = new N3Writer({
    prefixes: {
      '': basePrefix,
      owl: 'http://www.w3.org/2002/07/owl#',
      rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
      rdfs: 'http://www.w3.org/2000/01/rdf-schema#',
      xsd: 'http://www.w3.org/2001/XMLSchema#',
      skos: 'http://www.w3.org/2004/02/skos/core#',
    },
  });

  writer.addQuad(quad(namedNode(project.ontologyIri), namedNode(RDF_TYPE), namedNode(OWL_ONTOLOGY)));
  writer.addQuad(quad(namedNode(project.ontologyIri), namedNode(RDFS_LABEL), literal(project.name, 'en')));
  if (project.description) {
    writer.addQuad(
      quad(namedNode(project.ontologyIri), namedNode(RDFS_COMMENT), literal(project.description, 'en'))
    );
  }

  for (const entity of Object.values(project.entities)) {
    const subj = namedNode(entity.iri);
    const typeIri =
      entity.type === 'Class'
        ? OWL_CLASS
        : entity.type === 'ObjectProperty'
        ? OWL_OBJECT_PROPERTY
        : entity.type === 'DataProperty'
        ? OWL_DATA_PROPERTY
        : OWL_NAMED_INDIVIDUAL;

    writer.addQuad(quad(subj, namedNode(RDF_TYPE), namedNode(typeIri)));

    for (const parent of entity.parents) {
      const rel =
        entity.type === 'Class'
          ? RDFS_SUBCLASS_OF
          : entity.type === 'Individual'
          ? RDF_TYPE
          : RDFS_SUBPROPERTY_OF;
      writer.addQuad(quad(subj, namedNode(rel), namedNode(parent)));
    }

    for (const dom of entity.domains ?? []) {
      writer.addQuad(quad(subj, namedNode(RDFS_DOMAIN), namedNode(dom)));
    }
    for (const rng of entity.ranges ?? []) {
      writer.addQuad(quad(subj, namedNode(RDFS_RANGE), namedNode(rng)));
    }
    for (const disj of entity.disjointWith ?? []) {
      writer.addQuad(quad(subj, namedNode(OWL_DISJOINT_WITH), namedNode(disj)));
    }

    const hasLabelAnnotation = entity.annotations.some((a) => a.property === 'rdfs:label');
    if (!hasLabelAnnotation && entity.label) {
      writer.addQuad(quad(subj, namedNode(RDFS_LABEL), literal(entity.label, 'en')));
    }

    for (const ann of entity.annotations) {
      const predIri = expandPredicate(ann.property, basePrefix);
      writer.addQuad(quad(subj, namedNode(predIri), literal(ann.value, ann.lang || undefined)));
    }

    for (const assertion of entity.propertyAssertions ?? []) {
      const predIri = expandPredicate(assertion.property, basePrefix);
      const obj = assertion.isLiteral ? literal(assertion.value) : namedNode(assertion.value);
      writer.addQuad(quad(subj, namedNode(predIri), obj));
    }
  }

  let result = '';
  writer.end((_err, output) => {
    result = output || '';
  });
  return result;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function serializeRdfXml(project: OntologyProject): string {
  const basePrefix = project.ontologyIri.endsWith('#') || project.ontologyIri.endsWith('/')
    ? project.ontologyIri
    : `${project.ontologyIri}#`;

  const lines: string[] = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rdf:RDF xmlns="${escapeXml(basePrefix)}"`,
    `     xml:base="${escapeXml(project.ontologyIri)}"`,
    `     xmlns:owl="http://www.w3.org/2002/07/owl#"`,
    `     xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"`,
    `     xmlns:rdfs="http://www.w3.org/2000/01/rdf-schema#"`,
    `     xmlns:xsd="http://www.w3.org/2001/XMLSchema#"`,
    `     xmlns:skos="http://www.w3.org/2004/02/skos/core#">`,
    `    <owl:Ontology rdf:about="${escapeXml(project.ontologyIri)}">`,
    `        <rdfs:label xml:lang="en">${escapeXml(project.name)}</rdfs:label>`,
    project.description
      ? `        <rdfs:comment xml:lang="en">${escapeXml(project.description)}</rdfs:comment>`
      : '',
    `    </owl:Ontology>`,
  ].filter(Boolean);

  for (const entity of Object.values(project.entities)) {
    const tag =
      entity.type === 'Class'
        ? 'owl:Class'
        : entity.type === 'ObjectProperty'
        ? 'owl:ObjectProperty'
        : entity.type === 'DataProperty'
        ? 'owl:DatatypeProperty'
        : 'owl:NamedIndividual';

    lines.push(`    <${tag} rdf:about="${escapeXml(entity.iri)}">`);
    for (const parent of entity.parents) {
      const rel =
        entity.type === 'Class'
          ? 'rdfs:subClassOf'
          : entity.type === 'Individual'
          ? 'rdf:type'
          : 'rdfs:subPropertyOf';
      lines.push(`        <${rel} rdf:resource="${escapeXml(parent)}"/>`);
    }
    for (const dom of entity.domains ?? []) {
      lines.push(`        <rdfs:domain rdf:resource="${escapeXml(dom)}"/>`);
    }
    for (const rng of entity.ranges ?? []) {
      lines.push(`        <rdfs:range rdf:resource="${escapeXml(rng)}"/>`);
    }
    for (const disj of entity.disjointWith ?? []) {
      lines.push(`        <owl:disjointWith rdf:resource="${escapeXml(disj)}"/>`);
    }

    const hasLabel = entity.annotations.some((a) => a.property === 'rdfs:label');
    if (!hasLabel && entity.label) {
      lines.push(`        <rdfs:label xml:lang="en">${escapeXml(entity.label)}</rdfs:label>`);
    }
    for (const ann of entity.annotations) {
      const tagName = ann.property.includes(':') ? ann.property : `rdfs:comment`;
      const langAttr = ann.lang ? ` xml:lang="${escapeXml(ann.lang)}"` : '';
      lines.push(`        <${tagName}${langAttr}>${escapeXml(ann.value)}</${tagName}>`);
    }
    for (const assertion of entity.propertyAssertions ?? []) {
      const predName = extractLocalName(assertion.property);
      if (assertion.isLiteral) {
        lines.push(`        <${predName}>${escapeXml(assertion.value)}</${predName}>`);
      } else {
        lines.push(`        <${predName} rdf:resource="${escapeXml(assertion.value)}"/>`);
      }
    }
    lines.push(`    </${tag}>`);
  }

  lines.push(`</rdf:RDF>`);
  return lines.join('\n');
}

function serializeJsonLd(project: OntologyProject): string {
  const graph = Object.values(project.entities).map((entity) => ({
    '@id': entity.iri,
    '@type':
      entity.type === 'Class'
        ? 'owl:Class'
        : entity.type === 'ObjectProperty'
        ? 'owl:ObjectProperty'
        : entity.type === 'DataProperty'
        ? 'owl:DatatypeProperty'
        : ['owl:NamedIndividual', ...entity.parents],
    'rdfs:label': entity.label,
    ...(entity.type === 'Class' && entity.parents.length
      ? { 'rdfs:subClassOf': entity.parents.map((p) => ({ '@id': p })) }
      : {}),
    ...((entity.type === 'ObjectProperty' || entity.type === 'DataProperty') && entity.parents.length
      ? { 'rdfs:subPropertyOf': entity.parents.map((p) => ({ '@id': p })) }
      : {}),
    ...(entity.domains?.length ? { 'rdfs:domain': entity.domains.map((d) => ({ '@id': d })) } : {}),
    ...(entity.ranges?.length ? { 'rdfs:range': entity.ranges.map((r) => ({ '@id': r })) } : {}),
    annotations: entity.annotations,
  }));

  return JSON.stringify(
    {
      '@context': {
        owl: 'http://www.w3.org/2002/07/owl#',
        rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
        rdfs: 'http://www.w3.org/2000/01/rdf-schema#',
        skos: 'http://www.w3.org/2004/02/skos/core#',
      },
      '@id': project.ontologyIri,
      name: project.name,
      '@graph': graph,
    },
    null,
    2
  );
}

export function buildAnnotations(annotations: Annotation[]): Annotation[] {
  return annotations.filter((a) => a.property.trim() && a.value.trim());
}
