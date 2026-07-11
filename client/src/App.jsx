import React, { useState, useEffect } from 'react';
import { 
  FolderOpen, Cloud, Trash2, Layers, Cpu, Play, CheckCircle2, 
  Clock, AlertTriangle, ShieldAlert, Sparkles, HardDrive 
} from 'lucide-react';
import DropZone from './components/DropZone';
import FileCard from './components/FileCard';
import EditorDrawer from './components/EditorDrawer';
import CloudIntegration from './components/CloudIntegration';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

export default function App() {
  const [sessionJobId] = useState(() => generateUUID());
  const [files, setFiles] = useState([]);
  const [isCloudOpen, setIsCloudOpen] = useState(false);
  const [cloudMode, setCloudMode] = useState('import'); // 'import' or 'export'
  const [exportFile, setExportFile] = useState(null);
  
  // Drawer state
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerFileId, setDrawerFileId] = useState(null);

  // Batch config state
  const [batchImageFormat, setBatchImageFormat] = useState('webp');
  const [batchVideoFormat, setBatchVideoFormat] = useState('mp4');
  const [batchAudioFormat, setBatchAudioFormat] = useState('mp3');
  const [batchDocFormat, setBatchDocFormat] = useState('pdf');
  const [batchArchiveFormat, setBatchArchiveFormat] = useState('zip');

  // Stats
  const [stats, setStats] = useState({
    convertedCount: 0,
    wipedCount: 0,
    totalBytesProcessed: 0
  });

  // Load stats from localStorage
  useEffect(() => {
    const savedStats = localStorage.getItem('file_converter_stats');
    if (savedStats) {
      setStats(JSON.parse(savedStats));
    }
  }, []);

  // Apply batch formats to queue when state changes
  useEffect(() => {
    setFiles((prev) => 
      prev.map((f) => {
        if (f.status !== 'idle') return f;
        const cat = getCategory(f.name);
        if (cat === 'image') return { ...f, targetFormat: batchImageFormat };
        if (cat === 'video') return { ...f, targetFormat: batchVideoFormat };
        if (cat === 'audio') return { ...f, targetFormat: batchAudioFormat };
        if (cat === 'document') return { ...f, targetFormat: batchDocFormat };
        if (cat === 'archive') return { ...f, targetFormat: batchArchiveFormat };
        return f;
      })
    );
  }, [batchImageFormat, batchVideoFormat, batchAudioFormat, batchDocFormat, batchArchiveFormat]);

  const updateStats = (newStats) => {
    const updated = { ...stats, ...newStats };
    setStats(updated);
    localStorage.setItem('file_converter_stats', JSON.stringify(updated));
  };

  // Helper to retrieve category
  const getCategory = (filename) => {
    const ext = filename.split('.').pop().toLowerCase();
    if (['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'svg'].includes(ext)) return 'image';
    if (['mp4', 'mkv', 'avi', 'mov'].includes(ext)) return 'video';
    if (['mp3', 'wav', 'flac', 'm4a'].includes(ext)) return 'audio';
    if (['pdf', 'docx', 'txt', 'epub'].includes(ext)) return 'document';
    if (['zip', 'rar', '7z'].includes(ext)) return 'archive';
    return 'document';
  };

  // Handle uploaded files
  const handleFilesDropped = async (droppedFiles) => {
    const newFiles = droppedFiles.map((file) => {
      const category = getCategory(file.name);
      
      // Select default format based on category presets
      let defaultFormat = 'webp';
      if (category === 'image') defaultFormat = batchImageFormat;
      if (category === 'video') defaultFormat = batchVideoFormat;
      if (category === 'audio') defaultFormat = batchAudioFormat;
      if (category === 'document') defaultFormat = batchDocFormat;
      if (category === 'archive') defaultFormat = batchArchiveFormat;

      return {
        id: `${file.name}-${Date.now()}-${Math.random()}`,
        name: file.name,
        size: file.size,
        fileObject: file, // Raw File or mock
        status: 'idle',
        progress: 0,
        targetFormat: defaultFormat,
        options: {
          quality: 80,
          stripMetadata: true,
          ocrEnabled: false,
          language: 'eng'
        },
        jobId: null,
        downloadUrl: null,
        error: null
      };
    });

    setFiles((prev) => [...prev, ...newFiles]);

    // Perform actual file uploads to Express server in the background
    for (const f of newFiles) {
      try {
        const formData = new FormData();
        
        // Append jobId FIRST so Multer parses req.body before reading the file streams!
        formData.append('jobId', sessionJobId);
        
        // If file is mocked from Cloud, construct binary file
        if (f.fileObject.isMock) {
          const blob = f.fileObject.content;
          formData.append('file', blob, f.name);
        } else {
          formData.append('file', f.fileObject);
        }

        const response = await fetch(`${API_BASE_URL}/api/upload`, {
          method: 'POST',
          body: formData
        });

        if (!response.ok) throw new Error('Upload failed');
        const data = await response.json();

        // Update file with server references
        setFiles((prev) => 
          prev.map((item) => 
            item.id === f.id 
              ? { ...item, jobId: data.jobId, metadata: data.metadata } 
              : item
          )
        );
      } catch (err) {
        console.error(`Upload failed for ${f.name}:`, err);
        setFiles((prev) => 
          prev.map((item) => 
            item.id === f.id 
              ? { ...item, status: 'failed', error: 'Upload failed' } 
              : item
          )
        );
      }
    }
  };

  const handleFormatChange = (id, targetFormat) => {
    setFiles((prev) => 
      prev.map(f => f.id === id ? { ...f, targetFormat } : f)
    );
  };

  const handleConfigure = (id) => {
    setDrawerFileId(id);
    setIsDrawerOpen(true);
  };

  const handleSaveSettings = (id, options) => {
    setFiles((prev) => 
      prev.map(f => f.id === id ? { ...f, options: { ...f.options, ...options } } : f)
    );
  };

  const handleRemove = async (id) => {
    const fileToRemove = files.find(f => f.id === id);
    if (!fileToRemove) return;

    // Call server to delete files for privacy / auto-destruct bypass
    if (fileToRemove.jobId) {
      try {
        await fetch(`${API_BASE_URL}/api/delete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jobId: fileToRemove.jobId,
            filename: fileToRemove.name,
            isConverted: false
          })
        });

        if (fileToRemove.status === 'completed' && fileToRemove.downloadUrl) {
          const convertedName = fileToRemove.downloadUrl.split('/').pop();
          await fetch(`${API_BASE_URL}/api/delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              jobId: fileToRemove.jobId,
              filename: convertedName,
              isConverted: true
            })
          });
          updateStats({ wipedCount: stats.wipedCount + 1 });
        }
      } catch (e) {
        console.error("Error wiping file from server:", e);
      }
    }

    setFiles((prev) => prev.filter(f => f.id !== id));
  };

  const triggerConversion = async (id) => {
    const file = files.find(f => f.id === id);
    if (!file) return;

    if (!file.jobId) {
      // Still uploading, wait or fail
      setFiles((prev) => 
        prev.map(f => f.id === id ? { ...f, status: 'failed', error: 'Upload in progress or failed. Retrying...' } : f)
      );
      return;
    }

    setFiles((prev) => 
      prev.map(f => f.id === id ? { ...f, status: 'processing', progress: 10, error: null } : f)
    );

    try {
      const response = await fetch(`${API_BASE_URL}/api/convert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: file.jobId,
          filename: file.name,
          targetFormat: file.targetFormat,
          options: {
            ...file.options,
            mode: file.targetFormat === 'unpack' ? 'unpack' : 'pack'
          }
        })
      });

      if (!response.ok) throw new Error('Conversion trigger failed');
      const data = await response.json();

      // Start status polling
      pollConversionStatus(id, file.jobId, file.name);

    } catch (err) {
      setFiles((prev) => 
        prev.map(f => f.id === id ? { ...f, status: 'failed', error: err.message } : f)
      );
    }
  };

  // Poll Express conversion status endpoint
  const pollConversionStatus = (id, jobId, filename) => {
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/status/${jobId}/${filename}`);
        if (!res.ok) throw new Error('Failed to fetch status');
        
        const data = await res.json();

        setFiles((prev) => 
          prev.map((f) => {
            if (f.id !== id) return f;

            if (data.status === 'completed') {
              clearInterval(timer);
              updateStats({
                convertedCount: stats.convertedCount + 1,
                totalBytesProcessed: stats.totalBytesProcessed + f.size
              });
              return { 
                ...f, 
                status: 'completed', 
                progress: 100, 
                downloadUrl: data.downloadUrl,
                outputName: data.outputFilename
              };
            } else if (data.status === 'failed') {
              clearInterval(timer);
              return { ...f, status: 'failed', progress: 100, error: data.error };
            } else {
              // processing, update progress
              return { ...f, progress: data.progress };
            }
          })
        );
      } catch (err) {
        clearInterval(timer);
        setFiles((prev) => 
          prev.map(f => f.id === id ? { ...f, status: 'failed', error: 'Polling interrupted' } : f)
        );
      }
    }, 1500);
  };

  const handleConvertAll = () => {
    const idleFiles = files.filter(f => f.status === 'idle');
    idleFiles.forEach(f => triggerConversion(f.id));
  };

  const handleClearQueue = () => {
    files.forEach(f => handleRemove(f.id));
  };

  // Bulk set target formats by category
  const applyBatchSettings = () => {
    setFiles((prev) => 
      prev.map((f) => {
        if (f.status !== 'idle') return f;
        const category = getCategory(f.name);
        let target = f.targetFormat;
        if (category === 'image') target = batchImageFormat;
        if (category === 'video') target = batchVideoFormat;
        if (category === 'audio') target = batchAudioFormat;
        if (category === 'document') target = batchDocFormat;
        if (category === 'archive') target = batchArchiveFormat;
        return { ...f, targetFormat: target };
      })
    );
  };

  const handleCloudUpload = (file) => {
    setExportFile({
      name: file.outputName || file.name,
      jobId: file.jobId
    });
    setCloudMode('export');
    setIsCloudOpen(true);
  };

  const triggerCloudImport = () => {
    setCloudMode('import');
    setIsCloudOpen(true);
  };

  return (
    <div className="app-container">
      {/* Header Banner */}
      <header className="header">
        <div className="logo-section">
          <div className="logo-icon">
            <Cpu size={22} className="text-white" />
          </div>
          <div>
            <h1 className="logo-text">Converter Engine</h1>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>UNIVERSAL CODES PIPELINE V1.0.0</span>
          </div>
        </div>
        
        <div className="header-actions">
          <button onClick={triggerCloudImport} className="btn btn-secondary">
            <Cloud size={16} /> Load from Cloud
          </button>
          {files.length > 0 && (
            <button onClick={handleClearQueue} className="btn btn-secondary" style={{ color: 'var(--accent-danger)' }}>
              <Trash2 size={16} /> Clear All
            </button>
          )}
        </div>
      </header>

      {/* Main Panel Content */}
      <div className="dashboard-grid">
        <main style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          {/* Uploader panel */}
          <section className="panel">
            <h2 className="title-font" style={{ fontSize: '1.25rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <FolderOpen size={18} className="text-indigo" />
              File Queue Pipeline
            </h2>
            
            <DropZone onFilesDropped={handleFilesDropped} />

            {/* Queue listing */}
            {files.length > 0 && (
              <div className="queue-section">
                <div className="queue-header">
                  <h3 className="queue-title">
                    Queued Items
                    <span className="queue-badge">{files.length}</span>
                  </h3>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    {files.some(f => f.status === 'completed') && (
                      <a 
                        href={`${API_BASE_URL}/api/download-all/${sessionJobId}`} 
                        className="btn btn-cyan"
                        style={{ textDecoration: 'none' }}
                        download
                      >
                        Download All (ZIP)
                      </a>
                    )}
                    <button 
                      onClick={handleConvertAll} 
                      className="btn btn-primary"
                      disabled={!files.some(f => f.status === 'idle')}
                    >
                      <Play size={14} /> Process Batch Queue
                    </button>
                  </div>
                </div>
                {/* Batch metrics summary panel */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: '#09090b',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '0.65rem 0.85rem',
                  fontSize: '0.75rem',
                  color: 'var(--text-secondary)',
                  flexWrap: 'wrap',
                  gap: '0.5rem'
                }}>
                  <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span>Total Files: <strong style={{ color: 'var(--text-primary)' }}>{files.length}</strong></span>
                    <span style={{ color: 'var(--border-color)' }}>|</span>
                    <span>Total Queue Size: <strong style={{ color: 'var(--text-primary)' }}>{(files.reduce((acc, f) => acc + f.size, 0) / (1024 * 1024)).toFixed(2)} MB</strong></span>
                    <span style={{ color: 'var(--border-color)' }}>|</span>
                    <span>Converted: <strong style={{ color: 'var(--accent-success)' }}>{files.filter(f => f.status === 'completed').length}</strong></span>
                  </div>
                  {files.some(f => f.status === 'completed') && (
                    <button 
                      onClick={() => setFiles(prev => prev.filter(f => f.status !== 'completed'))}
                      className="btn btn-secondary"
                      style={{ padding: '0.25rem 0.5rem', fontSize: '0.7rem' }}
                    >
                      Clear Completed
                    </button>
                  )}
                </div>

                <div className="queue-list">
                  {files.map((file) => (
                    <FileCard 
                      key={file.id}
                      file={file}
                      onFormatChange={handleFormatChange}
                      onConfigure={handleConfigure}
                      onRemove={handleRemove}
                      onConvert={triggerConversion}
                      onCloudUpload={handleCloudUpload}
                    />
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Batch Setting Tools */}
          {files.some(f => f.status === 'idle') && (
            <section className="panel">
              <h2 className="title-font" style={{ fontSize: '1.25rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Layers size={18} className="text-indigo" />
                Apply Universal Batch Settings
              </h2>
              
              <div className="batch-config-panel">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '1rem' }}>
                  <div className="form-group">
                    <label>Images</label>
                    <select 
                      value={batchImageFormat} 
                      onChange={(e) => setBatchImageFormat(e.target.value)}
                      className="format-select"
                    >
                      <option value="webp">WEBP</option>
                      <option value="png">PNG</option>
                      <option value="jpeg">JPEG</option>
                      <option value="svg">SVG</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Videos</label>
                    <select 
                      value={batchVideoFormat} 
                      onChange={(e) => setBatchVideoFormat(e.target.value)}
                      className="format-select"
                    >
                      <option value="mp4">MP4</option>
                      <option value="mkv">MKV</option>
                      <option value="avi">AVI</option>
                      <option value="mov">MOV</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Audio</label>
                    <select 
                      value={batchAudioFormat} 
                      onChange={(e) => setBatchAudioFormat(e.target.value)}
                      className="format-select"
                    >
                      <option value="mp3">MP3</option>
                      <option value="wav">WAV</option>
                      <option value="flac">FLAC</option>
                      <option value="m4a">M4A</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Documents</label>
                    <select 
                      value={batchDocFormat} 
                      onChange={(e) => setBatchDocFormat(e.target.value)}
                      className="format-select"
                    >
                      <option value="pdf">PDF</option>
                      <option value="docx">DOCX</option>
                      <option value="epub">EPUB</option>
                      <option value="txt">TXT</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Archives</label>
                    <select 
                      value={batchArchiveFormat} 
                      onChange={(e) => setBatchArchiveFormat(e.target.value)}
                      className="format-select"
                    >
                      <option value="zip">ZIP</option>
                      <option value="7z">7Z</option>
                      <option value="unpack">Unpack</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                  <button onClick={applyBatchSettings} className="btn btn-secondary">
                    Apply to Queue
                  </button>
                </div>
              </div>
            </section>
          )}
        </main>

        {/* Sidebar Info Section */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          {/* Engine Status */}
          <section className="panel" style={{ padding: '1.5rem' }}>
            <h3 className="title-font" style={{ fontSize: '1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Cpu size={16} className="text-cyan" />
              Engine Status
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>FFmpeg Wasm Core:</span>
                <span className="text-white" style={{ fontWeight: 600 }}>Active</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Tesseract OCR:</span>
                <span className="text-white" style={{ fontWeight: 600 }}>Online</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Image Resampler:</span>
                <span style={{ color: 'var(--accent-success)', fontWeight: 600 }}>Sharp OS</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Archive Handler:</span>
                <span className="text-white" style={{ fontWeight: 600 }}>7-Zip Core</span>
              </div>
            </div>
          </section>

          {/* Privacy/Auto-Destruct Notice */}
          <section className="panel" style={{ padding: '1.5rem', borderColor: 'rgba(239, 68, 68, 0.2)' }}>
            <h3 className="title-font" style={{ fontSize: '1rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--accent-danger)' }}>
              <ShieldAlert size={16} />
              Privacy & Auto-Destruct
            </h3>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
              Files processed are held on the server workspace temporarily. A server-side scheduler wipes files automatically <strong>1 hour</strong> after upload.
            </p>
            <div className="cleanup-info">
              <Clock size={12} style={{ flexShrink: 0 }} />
              <span>Next engine sweep in ~10m</span>
            </div>
          </section>

          {/* Conversion Stats */}
          <section className="panel" style={{ padding: '1.5rem' }}>
            <h3 className="title-font" style={{ fontSize: '1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Sparkles size={16} className="text-purple" />
              Your Session Stats
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Converted:</span>
                <strong className="text-white">{stats.convertedCount} files</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Manually Wiped:</span>
                <strong className="text-white">{stats.wipedCount} files</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Data Processed:</span>
                <strong className="text-white">
                  {(stats.totalBytesProcessed / (1024 * 1024)).toFixed(1)} MB
                </strong>
              </div>
            </div>
          </section>
        </aside>
      </div>

      {/* Editor drawer for tweaks */}
      <EditorDrawer 
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        file={files.find(f => f.id === drawerFileId)}
        onSaveSettings={handleSaveSettings}
      />

      {/* Cloud picking and exporting mock */}
      <CloudIntegration 
        isOpen={isCloudOpen}
        onClose={() => setIsCloudOpen(false)}
        onFilePicked={(mockFile) => handleFilesDropped([mockFile])}
        mode={cloudMode}
        exportFile={exportFile}
      />
    </div>
  );
}
