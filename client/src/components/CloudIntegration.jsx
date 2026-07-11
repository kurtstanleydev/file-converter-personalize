import React, { useState } from 'react';
import { X, Cloud, HardDrive, CheckCircle2, ChevronRight, Loader2 } from 'lucide-react';

const mockCloudFiles = {
  gdrive: [
    { name: 'Project_Proposal.txt', size: 160, type: 'txt' },
    { name: 'Invoice_Scanned.png', size: 1200, type: 'png' },
    { name: 'Audited_Ledger.pdf', size: 300, type: 'pdf' },
  ],
  dropbox: [
    { name: 'Family_Photo.png', size: 1200, type: 'png' },
    { name: 'Soundtrack_Master.wav', size: 44, type: 'wav' },
    { name: 'Archive_Backup.zip', size: 22, type: 'zip' },
  ],
  onedrive: [
    { name: 'Notes_Scanned.png', size: 1200, type: 'png' },
    { name: 'Podcast_Episode.mp3', size: 64, type: 'mp3' },
    { name: 'Ebook_Draft.txt', size: 160, type: 'txt' },
  ]
};

const providers = [
  { id: 'gdrive', name: 'Google Drive', color: '#34a853' },
  { id: 'dropbox', name: 'Dropbox', color: '#0061ff' },
  { id: 'onedrive', name: 'OneDrive', color: '#0078d4' }
];

export default function CloudIntegration({ isOpen, onClose, onFilePicked, mode = 'import', exportFile = null }) {
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [loadingFile, setLoadingFile] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const handleSelectProvider = (providerId) => {
    setSelectedProvider(providerId);
    setSuccessMsg('');
  };

  // Convert base64 binary strings to actual Blobs to ensure backend conversions succeed
  const base64ToBlob = (base64, type) => {
    const binaryString = window.atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return new Blob([bytes], { type });
  };

  const handleFileClick = (file) => {
    setLoadingFile(file.name);
    
    // Simulate importing from Cloud storage
    setTimeout(() => {
      let blob;
      
      if (file.type === 'png') {
        // 1x1 transparent PNG base64
        blob = base64ToBlob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'image/png');
      } else if (file.type === 'zip') {
        // Empty zip archive base64
        blob = base64ToBlob('UEsFBgAAAAAAAAAAAAAAAAAAAAAAAA==', 'application/zip');
      } else if (file.type === 'wav') {
        // Valid 44-byte silent WAV header base64
        blob = base64ToBlob('UklGRigAAABXQVZFZm10IBIAAAABAAERK28AAEsdAABkAQAAAQAAAAAAdWRhdGEAAAAA', 'audio/wav');
      } else if (file.type === 'mp3') {
        // Silent MP3 frame header base64
        blob = base64ToBlob('SUQzBAAAAAAAI1RTU0UAAAAPAAADTGFtZTMuOTguNFVVVVVVVVVVVVVV', 'audio/mp3');
      } else if (file.type === 'pdf') {
        // Minimal 1-page blank PDF base64
        blob = base64ToBlob('JVBERi0xLjQKMSAwIG9iagogIDw8IC9UeXBlIC9DYXRhbG9nIC9QYWdlcyAyIDAgUiA+PgplbmRvYgoyIDAgb2JqCiAgPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFsgMyAwIFIgXSAvQ291bnQgMSA+PgplbmRvYgozIDAgb2JqCiAgPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWyAwIDAgNTk1IDg0MiBdIC9Db250ZW50cyA0IDAgUiA+PgplbmRvYgo0IDAgb2JqCiAgPDwgL0xlbmd0aCAwID4+CnN0cmVhbQplbmRzdHJlYW0KZW5kb2JqCnhyZWYKMCA1CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAxOCAwMDAwMCBuIAowMDAwMDAwMDc5IDAwMDAwIG4gCjAwMDAwMDAxMzkgMDAwMDAgb2JqIAowMDAwMDAwMjIyIDAwMDAwIG4gCnRyYWlsZXIKICA8PCAvU2l6ZSA1IC9Sb290IDEgMCBSID4+CnN0YXJ0eHJlZgoyNzIKJSVFT0YK', 'application/pdf');
      } else {
        // Plain text Blob
        blob = new Blob(['This is a mock text file imported from cloud storage. It contains some sample sentences to test text to PDF, text to Word, and text to EPUB conversions.'], { type: 'text/plain' });
      }

      const mockFile = {
        name: file.name,
        size: blob.size,
        type: blob.type,
        isMock: true,
        mockType: file.type,
        content: blob
      };
      
      onFilePicked(mockFile);
      setLoadingFile(null);
      setSuccessMsg(`"${file.name}" imported successfully from cloud storage!`);
      setTimeout(() => {
        setSuccessMsg('');
        onClose();
      }, 1500);
    }, 1200);
  };

  const handleExport = () => {
    setLoadingFile(exportFile.name);
    
    // Simulate exporting to Cloud
    setTimeout(() => {
      setLoadingFile(null);
      setSuccessMsg(`"${exportFile.name}" successfully saved to your ${providers.find(p => p.id === selectedProvider).name}!`);
      setTimeout(() => {
        setSuccessMsg('');
        onClose();
      }, 1800);
    }, 1500);
  };

  return (
    <div className={`cloud-modal-overlay ${isOpen ? 'active' : ''}`}>
      <div className="cloud-modal">
        <div className="drawer-header">
          <h3 className="drawer-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Cloud size={20} className="text-indigo" />
            {mode === 'import' ? 'Import from Cloud' : `Export "${exportFile?.name}" to Cloud`}
          </h3>
          <button onClick={onClose} className="btn btn-secondary btn-icon" style={{ padding: '0.2rem' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ marginTop: '1.5rem' }}>
          {successMsg ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3rem 1rem', textAlign: 'center', gap: '1rem' }}>
              <CheckCircle2 size={48} style={{ color: 'var(--accent-success)' }} />
              <h4 className="title-font" style={{ fontSize: '1.2rem' }}>Success!</h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{successMsg}</p>
            </div>
          ) : !selectedProvider ? (
            <div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
                Select a cloud storage provider to connect:
              </p>
              <div className="cloud-grid">
                {providers.map((p) => (
                  <div key={p.id} className="cloud-card" onClick={() => handleSelectProvider(p.id)}>
                    <div 
                      style={{ 
                        width: '48px', 
                        height: '48px', 
                        borderRadius: '12px', 
                        background: 'rgba(255,255,255,0.03)', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        color: p.color
                      }}
                    >
                      <Cloud size={28} />
                    </div>
                    <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{p.name}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                <button 
                  onClick={() => setSelectedProvider(null)}
                  className="btn btn-secondary"
                  style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', borderRadius: '8px' }}
                >
                  Change Provider
                </button>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Connected to: <strong>{providers.find(p => p.id === selectedProvider).name}</strong>
                </span>
              </div>

              {mode === 'import' ? (
                <div>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '0.75rem' }}>
                    Select a file to load into the converter queue:
                  </p>
                  
                  <div className="cloud-file-list">
                    {mockCloudFiles[selectedProvider].map((file) => (
                      <div 
                        key={file.name} 
                        className="cloud-file-row" 
                        onClick={() => !loadingFile && handleFileClick(file)}
                        style={{ opacity: loadingFile && loadingFile !== file.name ? 0.5 : 1 }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <HardDrive size={16} style={{ color: 'var(--accent-indigo)' }} />
                          <div style={{ textAlign: 'left' }}>
                            <div style={{ fontSize: '0.9rem', fontWeight: 500 }}>{file.name}</div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                              {file.size} Bytes • {file.type.toUpperCase()}
                            </div>
                          </div>
                        </div>
                        
                        {loadingFile === file.name ? (
                          <Loader2 size={16} className="animate-spin text-indigo" />
                        ) : (
                          <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '1rem 0' }}>
                  <div style={{ background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '10px', border: '1px dashed var(--border-color)', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ background: 'var(--bg-secondary)', width: '40px', height: '40px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-indigo)' }}>
                      <HardDrive size={20} />
                    </div>
                    <div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 500 }}>{exportFile.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        Ready to export
                      </div>
                    </div>
                  </div>

                  <button 
                    onClick={handleExport}
                    disabled={loadingFile}
                    className="btn btn-primary"
                    style={{ width: '100%', padding: '0.9rem' }}
                  >
                    {loadingFile ? (
                      <>
                        <Loader2 size={18} className="animate-spin" />
                        Saving to Cloud...
                      </>
                    ) : (
                      `Save to ${providers.find(p => p.id === selectedProvider).name}`
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
