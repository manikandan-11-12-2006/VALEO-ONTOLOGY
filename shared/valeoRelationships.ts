export interface PredefinedRelationship {
  localName: string;
  label: string;
  category:
    | 'Topology & Connectivity'
    | 'Structure & Composition'
    | 'Control, Sensing & ADAS'
    | 'Thermal, Powertrain & Lighting'
    | 'Diagnostics & Safety'
    | 'Engineering, PLM & Supply Chain';
  description: string;
  inverse?: string;
  characteristics?: ('Symmetric' | 'Transitive' | 'Functional' | 'Asymmetric')[];
}

export const VALEO_RELATIONSHIP_CATEGORIES: PredefinedRelationship['category'][] = [
  'Topology & Connectivity',
  'Structure & Composition',
  'Control, Sensing & ADAS',
  'Thermal, Powertrain & Lighting',
  'Diagnostics & Safety',
  'Engineering, PLM & Supply Chain',
];

export const VALEO_PREDEFINED_RELATIONSHIPS: PredefinedRelationship[] = [
  // Topology & Connectivity
  {
    localName: 'connectedTo',
    label: 'connected to',
    category: 'Topology & Connectivity',
    description: 'Physical, electrical, or logical connection between two components or systems.',
    inverse: 'connectedTo',
    characteristics: ['Symmetric'],
  },
  {
    localName: 'wiredTo',
    label: 'wired to',
    category: 'Topology & Connectivity',
    description: 'Direct wiring harness or electrical cable connection.',
    inverse: 'wiredTo',
    characteristics: ['Symmetric'],
  },
  {
    localName: 'coupledTo',
    label: 'coupled to',
    category: 'Topology & Connectivity',
    description: 'Mechanical, magnetic, or fluidic coupling between two assemblies.',
    inverse: 'coupledTo',
    characteristics: ['Symmetric'],
  },
  {
    localName: 'communicatesWith',
    label: 'communicates with',
    category: 'Topology & Connectivity',
    description: 'Exchanges messages or frames over CAN, LIN, FlexRay, or Automotive Ethernet.',
    inverse: 'communicatesWith',
    characteristics: ['Symmetric'],
  },
  {
    localName: 'sendsSignalTo',
    label: 'sends signal to',
    category: 'Topology & Connectivity',
    description: 'Transmits an analog, PWM, or digital signal to a receiving component.',
    inverse: 'receivesSignalFrom',
  },
  {
    localName: 'receivesSignalFrom',
    label: 'receives signal from',
    category: 'Topology & Connectivity',
    description: 'Receives an analog, PWM, or digital signal from a source component.',
    inverse: 'sendsSignalTo',
  },
  {
    localName: 'transmitsOver',
    label: 'transmits over',
    category: 'Topology & Connectivity',
    description: 'Sends data or power over a specific bus, harness, or channel.',
  },
  {
    localName: 'poweredBy',
    label: 'powered by',
    category: 'Topology & Connectivity',
    description: 'Receives electrical power (12V, 48V, or HV) from a power source or converter.',
    inverse: 'suppliesPowerTo',
  },
  {
    localName: 'suppliesPowerTo',
    label: 'supplies power to',
    category: 'Topology & Connectivity',
    description: 'Provides electrical power to a downstream load or ECU.',
    inverse: 'poweredBy',
  },
  {
    localName: 'groundedTo',
    label: 'grounded to',
    category: 'Topology & Connectivity',
    description: 'Electrically bonded to a chassis ground point or reference plane.',
  },
  {
    localName: 'interfacesWith',
    label: 'interfaces with',
    category: 'Topology & Connectivity',
    description: 'Shares a hardware, software, or mechanical interface boundary.',
    inverse: 'interfacesWith',
    characteristics: ['Symmetric'],
  },
  {
    localName: 'routedThrough',
    label: 'routed through',
    category: 'Topology & Connectivity',
    description: 'Signal, harness, or fluid path routed via an intermediate connector or junction.',
  },

  // Structure & Composition
  {
    localName: 'hasComponent',
    label: 'has component',
    category: 'Structure & Composition',
    description: 'Relates a system or assembly to one of its constituent components.',
    inverse: 'partOf',
    characteristics: ['Transitive'],
  },
  {
    localName: 'partOf',
    label: 'part of',
    category: 'Structure & Composition',
    description: 'Indicates a component belongs to a parent system or assembly.',
    inverse: 'hasComponent',
    characteristics: ['Transitive'],
  },
  {
    localName: 'isComposedOf',
    label: 'is composed of',
    category: 'Structure & Composition',
    description: 'Whole-part composition where child parts are integral to the parent.',
    inverse: 'partOf',
  },
  {
    localName: 'contains',
    label: 'contains',
    category: 'Structure & Composition',
    description: 'Physical or logical containment within an enclosure or module.',
    inverse: 'containedIn',
    characteristics: ['Transitive'],
  },
  {
    localName: 'containedIn',
    label: 'contained in',
    category: 'Structure & Composition',
    description: 'Located inside a housing, ECU, or vehicle zone.',
    inverse: 'contains',
  },
  {
    localName: 'mountedOn',
    label: 'mounted on',
    category: 'Structure & Composition',
    description: 'Physically fastened or bracketed onto a vehicle structure or surface.',
  },
  {
    localName: 'installedIn',
    label: 'installed in',
    category: 'Structure & Composition',
    description: 'Installed within a vehicle platform, cockpit, bumper, or powertrain bay.',
  },
  {
    localName: 'integratedWith',
    label: 'integrated with',
    category: 'Structure & Composition',
    description: 'Co-packaged or tightly integrated into a unified module.',
    inverse: 'integratedWith',
    characteristics: ['Symmetric'],
  },
  {
    localName: 'housedIn',
    label: 'housed in',
    category: 'Structure & Composition',
    description: 'Protected or enclosed within a mechanical housing or IP-rated casing.',
  },
  {
    localName: 'attachedTo',
    label: 'attached to',
    category: 'Structure & Composition',
    description: 'Mechanically attached or clipped to an adjacent part.',
  },

  // Control, Sensing & ADAS
  {
    localName: 'controlledBy',
    label: 'controlled by',
    category: 'Control, Sensing & ADAS',
    description: 'Actuated or governed by an Electronic Control Unit or controller.',
    inverse: 'controls',
  },
  {
    localName: 'controls',
    label: 'controls',
    category: 'Control, Sensing & ADAS',
    description: 'Issues commands or regulates the behavior of an actuator or subsystem.',
    inverse: 'controlledBy',
  },
  {
    localName: 'monitoredBy',
    label: 'monitored by',
    category: 'Control, Sensing & ADAS',
    description: 'Observed or supervised by a sensor, watchdog, or diagnostic monitor.',
    inverse: 'monitors',
  },
  {
    localName: 'monitors',
    label: 'monitors',
    category: 'Control, Sensing & ADAS',
    description: 'Continuously tracks state, health, or physical parameters of a target.',
    inverse: 'monitoredBy',
  },
  {
    localName: 'actuatedBy',
    label: 'actuated by',
    category: 'Control, Sensing & ADAS',
    description: 'Driven mechanically or electro-hydraulically by an actuator.',
    inverse: 'actuates',
  },
  {
    localName: 'actuates',
    label: 'actuates',
    category: 'Control, Sensing & ADAS',
    description: 'Converts control energy into physical motion or force on a target.',
    inverse: 'actuatedBy',
  },
  {
    localName: 'measuredBy',
    label: 'measured by',
    category: 'Control, Sensing & ADAS',
    description: 'Physical quantity or state measured by a specific sensor.',
    inverse: 'measures',
  },
  {
    localName: 'measures',
    label: 'measures',
    category: 'Control, Sensing & ADAS',
    description: 'Captures physical measurements (speed, pressure, temperature, distance).',
    inverse: 'measuredBy',
  },
  {
    localName: 'hasSensor',
    label: 'has sensor',
    category: 'Control, Sensing & ADAS',
    description: 'Equips a system or ADAS function with a perception or physical sensor.',
  },
  {
    localName: 'hasActuator',
    label: 'has actuator',
    category: 'Control, Sensing & ADAS',
    description: 'Equips a system with an electromechanical or hydraulic actuator.',
  },
  {
    localName: 'hasECU',
    label: 'has ECU',
    category: 'Control, Sensing & ADAS',
    description: 'Associates a vehicle system with its Electronic Control Unit.',
  },
  {
    localName: 'detects',
    label: 'detects',
    category: 'Control, Sensing & ADAS',
    description: 'Identifies objects, obstacles, lanes, or events in the environment.',
  },
  {
    localName: 'tracks',
    label: 'tracks',
    category: 'Control, Sensing & ADAS',
    description: 'Continuously estimates position and velocity of detected targets.',
  },
  {
    localName: 'fusesDataFrom',
    label: 'fuses data from',
    category: 'Control, Sensing & ADAS',
    description: 'Combines multi-sensor inputs (LiDAR, Radar, Camera) into a unified model.',
  },
  {
    localName: 'processesDataFrom',
    label: 'processes data from',
    category: 'Control, Sensing & ADAS',
    description: 'Ingests and computes over raw or pre-processed sensor streams.',
  },
  {
    localName: 'calibrates',
    label: 'calibrates',
    category: 'Control, Sensing & ADAS',
    description: 'Aligns intrinsic or extrinsic parameters of a sensor or actuator.',
  },
  {
    localName: 'triggers',
    label: 'triggers',
    category: 'Control, Sensing & ADAS',
    description: 'Initiates an action, event, or safety intervention.',
    inverse: 'triggeredBy',
  },
  {
    localName: 'triggeredBy',
    label: 'triggered by',
    category: 'Control, Sensing & ADAS',
    description: 'Activated in response to a preceding event or condition.',
    inverse: 'triggers',
  },

  // Thermal, Powertrain & Lighting (Valeo Core)
  {
    localName: 'cools',
    label: 'cools',
    category: 'Thermal, Powertrain & Lighting',
    description: 'Removes heat from a battery, inverter, e-motor, or cabin zone.',
    inverse: 'cooledBy',
  },
  {
    localName: 'cooledBy',
    label: 'cooled by',
    category: 'Thermal, Powertrain & Lighting',
    description: 'Thermally managed by a chiller, radiator, heat pump, or coolant loop.',
    inverse: 'cools',
  },
  {
    localName: 'heats',
    label: 'heats',
    category: 'Thermal, Powertrain & Lighting',
    description: 'Provides thermal energy for cabin comfort or battery pre-conditioning.',
  },
  {
    localName: 'circulatesThrough',
    label: 'circulates through',
    category: 'Thermal, Powertrain & Lighting',
    description: 'Refrigerant or coolant flow path through thermal valves and heat exchangers.',
  },
  {
    localName: 'illuminates',
    label: 'illuminates',
    category: 'Thermal, Powertrain & Lighting',
    description: 'Projects adaptive lighting or Matrix LED beams onto a road zone.',
  },
  {
    localName: 'cleans',
    label: 'cleans',
    category: 'Thermal, Powertrain & Lighting',
    description: 'Wipes or washes windshields, cameras, or LiDAR optical windows.',
  },
  {
    localName: 'assists',
    label: 'assists',
    category: 'Thermal, Powertrain & Lighting',
    description: 'Provides driver assistance (AEB, LKA, Park4U) or torque boost.',
  },
  {
    localName: 'convertsPowerFor',
    label: 'converts power for',
    category: 'Thermal, Powertrain & Lighting',
    description: 'Transforms AC/DC or HV/LV electrical power for a powertrain load.',
  },

  // Diagnostics & Safety
  {
    localName: 'diagnoses',
    label: 'diagnoses',
    category: 'Diagnostics & Safety',
    description: 'Evaluates health and isolates faults in a component or subsystem.',
    inverse: 'diagnosedBy',
  },
  {
    localName: 'diagnosedBy',
    label: 'diagnosed by',
    category: 'Diagnostics & Safety',
    description: 'Covered by a diagnostic routine, ODX service, or fault tree.',
    inverse: 'diagnoses',
  },
  {
    localName: 'causes',
    label: 'causes',
    category: 'Diagnostics & Safety',
    description: 'Root-cause relationship from a fault mode to a symptom or failure.',
    inverse: 'causedBy',
  },
  {
    localName: 'causedBy',
    label: 'caused by',
    category: 'Diagnostics & Safety',
    description: 'Links a symptom, DTC, or failure mode back to its root cause.',
    inverse: 'causes',
  },
  {
    localName: 'reportsFaultTo',
    label: 'reports fault to',
    category: 'Diagnostics & Safety',
    description: 'Sends diagnostic trouble codes (DTCs) or health alerts to a gateway/ECU.',
  },
  {
    localName: 'triggersDTC',
    label: 'triggers DTC',
    category: 'Diagnostics & Safety',
    description: 'Raises a specific Diagnostic Trouble Code when a threshold is violated.',
  },
  {
    localName: 'mitigates',
    label: 'mitigates',
    category: 'Diagnostics & Safety',
    description: 'Reduces risk or enters a safe fallback state for a hazard.',
  },
  {
    localName: 'isolates',
    label: 'isolates',
    category: 'Diagnostics & Safety',
    description: 'Electrically or logically disconnects a faulty branch to preserve safety.',
  },
  {
    localName: 'protects',
    label: 'protects',
    category: 'Diagnostics & Safety',
    description: 'Guards a component or occupant against overcurrent, thermal, or collision hazards.',
  },

  // Engineering, PLM & Supply Chain
  {
    localName: 'manufacturedBy',
    label: 'manufactured by',
    category: 'Engineering, PLM & Supply Chain',
    description: 'Produced by a Valeo Business Group, plant, or manufacturing partner.',
  },
  {
    localName: 'suppliedBy',
    label: 'supplied by',
    category: 'Engineering, PLM & Supply Chain',
    description: 'Sourced from a Tier-1/Tier-2 supplier or internal division.',
    inverse: 'supplies',
  },
  {
    localName: 'supplies',
    label: 'supplies',
    category: 'Engineering, PLM & Supply Chain',
    description: 'Delivers a part, module, or software artifact to an OEM or system.',
    inverse: 'suppliedBy',
  },
  {
    localName: 'testedBy',
    label: 'tested by',
    category: 'Engineering, PLM & Supply Chain',
    description: 'Verified by a HIL bench, environmental test, or automated test suite.',
  },
  {
    localName: 'validatedBy',
    label: 'validated by',
    category: 'Engineering, PLM & Supply Chain',
    description: 'Approved against homologation or OEM validation criteria.',
  },
  {
    localName: 'compliesWith',
    label: 'complies with',
    category: 'Engineering, PLM & Supply Chain',
    description: 'Adheres to a standard such as ISO 26262, ASPICE, ISO 21434, or UNECE.',
  },
  {
    localName: 'dependsOn',
    label: 'depends on',
    category: 'Engineering, PLM & Supply Chain',
    description: 'Requires another component, signal, or software service to operate.',
    inverse: 'requiredBy',
  },
  {
    localName: 'requiredBy',
    label: 'required by',
    category: 'Engineering, PLM & Supply Chain',
    description: 'Needed as a prerequisite by a dependent system or function.',
    inverse: 'dependsOn',
  },
  {
    localName: 'runsOn',
    label: 'runs on',
    category: 'Engineering, PLM & Supply Chain',
    description: 'Software application or AUTOSAR SWC executing on a target ECU/SoC.',
  },
  {
    localName: 'replaces',
    label: 'replaces',
    category: 'Engineering, PLM & Supply Chain',
    description: 'Supersedes an earlier hardware revision or legacy part number.',
    inverse: 'replacedBy',
  },
  {
    localName: 'replacedBy',
    label: 'replaced by',
    category: 'Engineering, PLM & Supply Chain',
    description: 'Superseded by a newer hardware or software generation.',
    inverse: 'replaces',
  },
];
