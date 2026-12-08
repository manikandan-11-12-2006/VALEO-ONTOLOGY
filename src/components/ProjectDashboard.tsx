import React, { useState } from 'react';
import { FolderOpen, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { ProjectSummary } from '../../shared/types';
import { createProject, deleteProject, uploadOntology } from '../api';

interface Props {
  projects: ProjectSummary[];
  loading: boolean;
  onOpenProject: (id: string) => void;
  onRefresh: () => void;
}

export function ProjectDashboard({ projects, loading, onOpenProject, onRefresh }: Props) {
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Create form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [ontologyIri, setOntologyIri] = useState('');
  const [domainTag, setDomainTag] = useState('ADAS & Mobility');
  const [owner, setOwner] = useState('Valeo Engineering');

  // Upload form state
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadName, setUploadName] = useState('');
  const [uploadDomain, setUploadDomain] = useState('Imported');

  const filtered = projects.filter((p) => {
    const q = search.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.domainTag.toLowerCase().includes(q)
    );
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const created = await createProject({
        name,
        description,
        ontologyIri,
        owner,
        domainTag,
      });
      setShowCreate(false);
      setName('');
      setDescription('');
      setOntologyIri('');
      onRefresh();
      onOpenProject(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile) {
      setError('Please select a .ttl, .owl, or .rdf file');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      if (uploadName.trim()) fd.append('name', uploadName.trim());
      fd.append('domainTag', uploadDomain);
      const created = await uploadOntology(fd);
      setShowUpload(false);
      setUploadFile(null);
      setUploadName('');
      onRefresh();
      onOpenProject(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload ontology');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string, projectName: string) {
    if (!window.confirm(`Delete project "${projectName}"?`)) return;
    await deleteProject(id);
    onRefresh();
  }

  return (
    <div className="dashboard-container">
      <div className="dashboard-toolbar">
        <div>
          <h1 style={{ margin: 0, fontSize: 22, color: 'var(--valeo-navy)' }}>
            Ontology Projects
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
            Collaborative OWL 2 / RDF ontology workspace for Valeo engineering teams
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="search-box">
            <Search size={15} />
            <input
              className="search-input"
              placeholder="Search Valeo ontologies..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button className="btn" onClick={() => { setError(''); setShowUpload(true); }}>
            <Upload size={15} />
            Upload Ontology
          </button>

          <button className="btn btn-primary" onClick={() => { setError(''); setShowCreate(true); }}>
            <Plus size={15} />
            New Project
          </button>
        </div>
      </div>

      {loading ? (
        <div className="empty-state">Loading Valeo ontology projects...</div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          No matching ontology projects found. Create a new project or upload a `.ttl` / `.owl` file.
        </div>
      ) : (
        <div className="projects-grid">
          {filtered.map((p) => (
            <div key={p.id} className="project-card">
              <div className="project-card-header">
                <h3 className="project-title">{p.name}</h3>
                <span className="domain-pill">{p.domainTag}</span>
              </div>

              <p className="project-desc">{p.description || 'No description provided.'}</p>
              <div className="project-iri mono">{p.ontologyIri}</div>

              <div className="stats-row">
                <div className="stat-item">
                  <span className="stat-val">{p.stats.classes}</span>
                  <span className="stat-lbl">Classes</span>
                </div>
                <div className="stat-item">
                  <span className="stat-val">{p.stats.objectProperties}</span>
                  <span className="stat-lbl">Obj Props</span>
                </div>
                <div className="stat-item">
                  <span className="stat-val">{p.stats.dataProperties}</span>
                  <span className="stat-lbl">Data Props</span>
                </div>
                <div className="stat-item">
                  <span className="stat-val">{p.stats.individuals}</span>
                  <span className="stat-lbl">Individuals</span>
                </div>
              </div>

              <div className="project-actions">
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => handleDelete(p.id, p.name)}
                  title="Delete project"
                >
                  <Trash2 size={13} />
                  Delete
                </button>
                <button className="btn btn-primary btn-sm" onClick={() => onOpenProject(p.id)}>
                  <FolderOpen size={14} />
                  Open Workspace
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div className="modal-header">
              <h3>Create New Ontology Project</h3>
              <button className="btn btn-icon" onClick={() => setShowCreate(false)}>
                <X size={16} />
              </button>
            </div>
            {error && (
              <div style={{ color: 'var(--danger)', fontSize: 13, marginBottom: 12 }}>{error}</div>
            )}
            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label className="form-label">Project Name *</label>
                <input
                  className="form-control"
                  required
                  placeholder="e.g. Valeo Thermal Systems Ontology"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Ontology IRI</label>
                <input
                  className="form-control mono"
                  placeholder="http://valeo.com/ontology/thermal"
                  value={ontologyIri}
                  onChange={(e) => setOntologyIri(e.target.value)}
                />
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Domain</label>
                  <input
                    className="form-control"
                    value={domainTag}
                    onChange={(e) => setDomainTag(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Owner</label>
                  <input
                    className="form-control"
                    value={owner}
                    onChange={(e) => setOwner(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn" onClick={() => setShowCreate(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showUpload && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div className="modal-header">
              <h3>Upload OWL / RDF / Turtle Ontology</h3>
              <button className="btn btn-icon" onClick={() => setShowUpload(false)}>
                <X size={16} />
              </button>
            </div>
            {error && (
              <div style={{ color: 'var(--danger)', fontSize: 13, marginBottom: 12 }}>{error}</div>
            )}
            <form onSubmit={handleUpload}>
              <div className="form-group">
                <label className="form-label">Ontology File (.ttl, .owl, .rdf, .nt) *</label>
                <input
                  type="file"
                  accept=".ttl,.owl,.rdf,.xml,.nt"
                  className="form-control"
                  onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Project Name (optional)</label>
                <input
                  className="form-control"
                  placeholder="Derived from filename if blank"
                  value={uploadName}
                  onChange={(e) => setUploadName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Domain Tag</label>
                <input
                  className="form-control"
                  value={uploadDomain}
                  onChange={(e) => setUploadDomain(e.target.value)}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn" onClick={() => setShowUpload(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Importing...' : 'Upload & Import'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
