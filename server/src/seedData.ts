import { OntologyProject } from '../../shared/types.js';

const BASE = 'http://valeo.com/ontology/automotive#';

export function createDefaultValeoProject(): OntologyProject {
  const now = new Date().toISOString();
  return {
    id: 'valeo-adas-core',
    name: 'Valeo Automotive & ADAS Ontology',
    description:
      'Reference ontology for Valeo automotive systems, ADAS perception sensors, powertrain components, and ECUs.',
    ontologyIri: 'http://valeo.com/ontology/automotive',
    owner: 'Valeo Engineering',
    domainTag: 'ADAS & Mobility',
    createdAt: now,
    updatedAt: now,
    entities: {
      [`${BASE}AutomotiveSystem`]: {
        iri: `${BASE}AutomotiveSystem`,
        localName: 'AutomotiveSystem',
        label: 'Automotive System',
        type: 'Class',
        parents: [],
        annotations: [
          { property: 'rdfs:label', value: 'Automotive System', lang: 'en' },
          {
            property: 'rdfs:comment',
            value: 'Top-level classification for vehicle subsystems engineered by Valeo.',
            lang: 'en',
          },
        ],
        disjointWith: [],
      },
      [`${BASE}ADAS`]: {
        iri: `${BASE}ADAS`,
        localName: 'ADAS',
        label: 'Advanced Driver Assistance System',
        type: 'Class',
        parents: [`${BASE}AutomotiveSystem`],
        annotations: [
          { property: 'rdfs:label', value: 'Advanced Driver Assistance System', lang: 'en' },
          {
            property: 'skos:definition',
            value: 'Electronic systems that assist drivers in driving and parking functions.',
            lang: 'en',
          },
        ],
        disjointWith: [],
      },
      [`${BASE}PowertrainSystem`]: {
        iri: `${BASE}PowertrainSystem`,
        localName: 'PowertrainSystem',
        label: 'Powertrain System',
        type: 'Class',
        parents: [`${BASE}AutomotiveSystem`],
        annotations: [
          { property: 'rdfs:label', value: 'Powertrain System', lang: 'en' },
          {
            property: 'rdfs:comment',
            value: 'Electrified and hybrid propulsion subsystems including 48V and high-voltage eAxles.',
            lang: 'en',
          },
        ],
        disjointWith: [],
      },
      [`${BASE}ThermalSystem`]: {
        iri: `${BASE}ThermalSystem`,
        localName: 'ThermalSystem',
        label: 'Thermal Management System',
        type: 'Class',
        parents: [`${BASE}AutomotiveSystem`],
        annotations: [
          { property: 'rdfs:label', value: 'Thermal Management System', lang: 'en' },
          {
            property: 'rdfs:comment',
            value: 'Cabin comfort, battery thermal management, and powertrain cooling modules.',
            lang: 'en',
          },
        ],
        disjointWith: [],
      },
      [`${BASE}VisibilitySystem`]: {
        iri: `${BASE}VisibilitySystem`,
        localName: 'VisibilitySystem',
        label: 'Visibility & Lighting System',
        type: 'Class',
        parents: [`${BASE}AutomotiveSystem`],
        annotations: [
          { property: 'rdfs:label', value: 'Visibility & Lighting System', lang: 'en' },
        ],
        disjointWith: [],
      },
      [`${BASE}VehicleComponent`]: {
        iri: `${BASE}VehicleComponent`,
        localName: 'VehicleComponent',
        label: 'Vehicle Component',
        type: 'Class',
        parents: [],
        annotations: [
          { property: 'rdfs:label', value: 'Vehicle Component', lang: 'en' },
          {
            property: 'rdfs:comment',
            value: 'Physical hardware or embedded software unit within a vehicle system.',
            lang: 'en',
          },
        ],
        disjointWith: [],
      },
      [`${BASE}PerceptionSensor`]: {
        iri: `${BASE}PerceptionSensor`,
        localName: 'PerceptionSensor',
        label: 'Perception Sensor',
        type: 'Class',
        parents: [`${BASE}VehicleComponent`],
        annotations: [
          { property: 'rdfs:label', value: 'Perception Sensor', lang: 'en' },
          {
            property: 'rdfs:comment',
            value: 'Environmental sensing unit for automated driving and parking.',
            lang: 'en',
          },
        ],
        disjointWith: [],
      },
      [`${BASE}LiDAR`]: {
        iri: `${BASE}LiDAR`,
        localName: 'LiDAR',
        label: 'LiDAR Sensor',
        type: 'Class',
        parents: [`${BASE}PerceptionSensor`],
        annotations: [
          { property: 'rdfs:label', value: 'LiDAR Sensor', lang: 'en' },
          {
            property: 'skos:definition',
            value: 'Light Detection and Ranging 3D laser scanner.',
            lang: 'en',
          },
        ],
        disjointWith: [`${BASE}Radar`],
      },
      [`${BASE}Radar`]: {
        iri: `${BASE}Radar`,
        localName: 'Radar',
        label: 'Radar Sensor',
        type: 'Class',
        parents: [`${BASE}PerceptionSensor`],
        annotations: [
          { property: 'rdfs:label', value: 'Radar Sensor', lang: 'en' },
        ],
        disjointWith: [`${BASE}LiDAR`],
      },
      [`${BASE}CameraSensor`]: {
        iri: `${BASE}CameraSensor`,
        localName: 'CameraSensor',
        label: 'Camera Sensor',
        type: 'Class',
        parents: [`${BASE}PerceptionSensor`],
        annotations: [
          { property: 'rdfs:label', value: 'Camera Sensor', lang: 'en' },
        ],
        disjointWith: [],
      },
      [`${BASE}UltrasonicSensor`]: {
        iri: `${BASE}UltrasonicSensor`,
        localName: 'UltrasonicSensor',
        label: 'Ultrasonic Sensor',
        type: 'Class',
        parents: [`${BASE}PerceptionSensor`],
        annotations: [
          { property: 'rdfs:label', value: 'Ultrasonic Sensor', lang: 'en' },
        ],
        disjointWith: [],
      },
      [`${BASE}ElectronicControlUnit`]: {
        iri: `${BASE}ElectronicControlUnit`,
        localName: 'ElectronicControlUnit',
        label: 'Electronic Control Unit (ECU)',
        type: 'Class',
        parents: [`${BASE}VehicleComponent`],
        annotations: [
          { property: 'rdfs:label', value: 'Electronic Control Unit (ECU)', lang: 'en' },
          {
            property: 'rdfs:comment',
            value: 'Embedded domain controller executing sensor fusion and actuation.',
            lang: 'en',
          },
        ],
        disjointWith: [],
      },
      [`${BASE}hasComponent`]: {
        iri: `${BASE}hasComponent`,
        localName: 'hasComponent',
        label: 'has component',
        type: 'ObjectProperty',
        parents: [],
        domains: [`${BASE}AutomotiveSystem`],
        ranges: [`${BASE}VehicleComponent`],
        annotations: [
          { property: 'rdfs:label', value: 'has component', lang: 'en' },
          {
            property: 'rdfs:comment',
            value: 'Relates an automotive system to its constituent hardware/software components.',
            lang: 'en',
          },
        ],
      },
      [`${BASE}hasSensor`]: {
        iri: `${BASE}hasSensor`,
        localName: 'hasSensor',
        label: 'has sensor',
        type: 'ObjectProperty',
        parents: [`${BASE}hasComponent`],
        domains: [`${BASE}ADAS`],
        ranges: [`${BASE}PerceptionSensor`],
        annotations: [
          { property: 'rdfs:label', value: 'has sensor', lang: 'en' },
        ],
      },
      [`${BASE}controlledBy`]: {
        iri: `${BASE}controlledBy`,
        localName: 'controlledBy',
        label: 'controlled by',
        type: 'ObjectProperty',
        parents: [],
        domains: [`${BASE}VehicleComponent`],
        ranges: [`${BASE}ElectronicControlUnit`],
        annotations: [
          { property: 'rdfs:label', value: 'controlled by', lang: 'en' },
        ],
      },
      [`${BASE}partNumber`]: {
        iri: `${BASE}partNumber`,
        localName: 'partNumber',
        label: 'part number',
        type: 'DataProperty',
        parents: [],
        domains: [`${BASE}VehicleComponent`],
        ranges: ['http://www.w3.org/2001/XMLSchema#string'],
        annotations: [
          { property: 'rdfs:label', value: 'part number', lang: 'en' },
        ],
      },
      [`${BASE}asilRating`]: {
        iri: `${BASE}asilRating`,
        localName: 'asilRating',
        label: 'ASIL rating',
        type: 'DataProperty',
        parents: [],
        domains: [`${BASE}VehicleComponent`],
        ranges: ['http://www.w3.org/2001/XMLSchema#string'],
        annotations: [
          { property: 'rdfs:label', value: 'ASIL rating', lang: 'en' },
          {
            property: 'rdfs:comment',
            value: 'ISO 26262 Automotive Safety Integrity Level (QM, A, B, C, D).',
            lang: 'en',
          },
        ],
      },
      [`${BASE}detectionRangeMeters`]: {
        iri: `${BASE}detectionRangeMeters`,
        localName: 'detectionRangeMeters',
        label: 'detection range (m)',
        type: 'DataProperty',
        parents: [],
        domains: [`${BASE}PerceptionSensor`],
        ranges: ['http://www.w3.org/2001/XMLSchema#decimal'],
        annotations: [
          { property: 'rdfs:label', value: 'detection range (m)', lang: 'en' },
        ],
      },
      [`${BASE}SCALA_Gen3_LiDAR`]: {
        iri: `${BASE}SCALA_Gen3_LiDAR`,
        localName: 'SCALA_Gen3_LiDAR',
        label: 'Valeo SCALA 3 LiDAR',
        type: 'Individual',
        parents: [`${BASE}LiDAR`],
        annotations: [
          { property: 'rdfs:label', value: 'Valeo SCALA 3 LiDAR', lang: 'en' },
          {
            property: 'rdfs:comment',
            value: '3rd-generation automotive-grade high-resolution LiDAR for Level 3+ autonomy.',
            lang: 'en',
          },
        ],
        propertyAssertions: [
          { property: `${BASE}partNumber`, value: 'VL-SCALA-300', isLiteral: true },
          { property: `${BASE}asilRating`, value: 'ASIL-B', isLiteral: true },
          { property: `${BASE}detectionRangeMeters`, value: '200', isLiteral: true },
        ],
      },
      [`${BASE}DomainController_ADAS_ECU`]: {
        iri: `${BASE}DomainController_ADAS_ECU`,
        localName: 'DomainController_ADAS_ECU',
        label: 'Valeo ADAS Domain Controller',
        type: 'Individual',
        parents: [`${BASE}ElectronicControlUnit`],
        annotations: [
          { property: 'rdfs:label', value: 'Valeo ADAS Domain Controller', lang: 'en' },
        ],
        propertyAssertions: [
          { property: `${BASE}partNumber`, value: 'VL-ECU-ADAS-01', isLiteral: true },
          { property: `${BASE}asilRating`, value: 'ASIL-D', isLiteral: true },
        ],
      },
    },
  };
}
