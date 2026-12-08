import { useCallback, useEffect, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { deserializeProjectFromRtdb } from '../shared/firebaseCodec';
import { OntologyProject, ProjectSummary } from '../shared/types';
import { fetchProject, fetchProjects } from './api';
import { OntologyWorkspace } from './components/OntologyWorkspace';
import { ProjectDashboard } from './components/ProjectDashboard';
import { analyticsPromise, rtdb } from './firebase';

function summarizeProject(project: OntologyProject): ProjectSummary {
  let classes = 0;
  let objectProperties = 0;
  let dataProperties = 0;
  let individuals = 0;

  for (const entity of Object.values(project.entities)) {
    if (entity.type === 'Class') classes++;
    else if (entity.type === 'ObjectProperty') objectProperties++;
    else if (entity.type === 'DataProperty') dataProperties++;
    else if (entity.type === 'Individual') individuals++;
  }

  return {
    id: project.id,
    name: project.name,
    description: project.description,
    ontologyIri: project.ontologyIri,
    owner: project.owner,
    domainTag: project.domainTag,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    stats: { classes, objectProperties, dataProperties, individuals },
  };
}

export function App() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeProject, setActiveProject] = useState<OntologyProject | null>(null);
  const [rtdbConnected, setRtdbConnected] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchProjects();
      setProjects(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void analyticsPromise;
    void loadProjects();

    const connRef = ref(rtdb, '.info/connected');
    const unsubConn = onValue(connRef, (snap) => {
      setRtdbConnected(Boolean(snap.val()));
    });

    const projectsRef = ref(rtdb, 'projects');
    const unsubProjects = onValue(projectsRef, (snap) => {
      const val = snap.val() as Record<string, Record<string, unknown>> | null;
      if (!val) {
        setProjects([]);
        setLoading(false);
        return;
      }
      const list = Object.values(val)
        .map((raw) => summarizeProject(deserializeProjectFromRtdb(raw)))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      setProjects(list);
      setLoading(false);
    });

    return () => {
      unsubConn();
      unsubProjects();
    };
  }, [loadProjects]);

  const activeProjectId = activeProject?.id;
  useEffect(() => {
    if (!activeProjectId) return;
    const projectRef = ref(rtdb, `projects/${activeProjectId}`);
    const unsub = onValue(projectRef, (snap) => {
      const val = snap.val() as Record<string, unknown> | null;
      if (val) {
        setActiveProject(deserializeProjectFromRtdb(val));
      }
    });
    return () => unsub();
  }, [activeProjectId]);

  async function handleOpenProject(id: string) {
    const full = await fetchProject(id);
    setActiveProject(full);
  }

  if (activeProject) {
    return (
      <OntologyWorkspace
        project={activeProject}
        onProjectUpdate={setActiveProject}
        onBack={() => {
          setActiveProject(null);
          void loadProjects();
        }}
      />
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="app-header">
        <div className="brand-area">
          <span className="valeo-logo-wrap">
            <img src="/Valeo_Logo.svg" alt="Valeo" className="valeo-logo-img" />
          </span>
          <span className="brand-title">Ontology Studio</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12, color: '#94a3b8' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: rtdbConnected ? 'var(--valeo-green)' : '#f59e0b',
              }}
            />
            {rtdbConnected ? 'Firebase Live' : 'Connecting Firebase...'}
          </span>
          <span>OWL 2 · RDF/XML · Turtle</span>
        </div>
      </header>

      <ProjectDashboard
        projects={projects}
        loading={loading}
        onOpenProject={handleOpenProject}
        onRefresh={() => void loadProjects()}
      />
    </div>
  );
}
export default App;
