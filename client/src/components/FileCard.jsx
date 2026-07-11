import React, { useEffect, useState } from 'react';
import { 
  FileText, Image, Video, Music, Archive, Settings, Trash2, 
  RefreshCw, Download, CloudUpload, AlertTriangle, CheckCircle2, Clock 
} from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const formatOptions = {
  image: ['webp', 'png', 'jpeg', 'svg'],
  video: ['mp4', 'mkv', 'avi', 'mov', 'mp3', 'wav', 'flac'],
  audio: ['mp3', 'wav', 'flac', 'm4a'],
  document: ['pdf', 'docx', 'epub', 'txt'],
  archive: ['zip', '7z', 'unpack']
};

export default function FileCard({ 
  file, 
  onFormatChange, 
  onConfigure, 
  onRemove, 
  onConvert, 
  onCloudUpload 
}) {
  const [countdown, setCountdown] = useState(3600); // 1 hour countdown in seconds

  useEffect(() => {
    let timer;
    if (file.status === 'completed') {
      timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [file.status]);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getCategory = (filename) => {
    const ext = filename.split('.').pop().toLowerCase();
    if (['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'svg'].includes(ext)) return 'image';
    if (['mp4', 'mkv', 'avi', 'mov'].includes(ext)) return 'video';
    if (['mp3', 'wav', 'flac', 'm4a'].includes(ext)) return 'audio';
    if (['pdf', 'docx', 'txt', 'epub'].includes(ext)) return 'document';
    if (['zip', 'rar', '7z'].includes(ext)) return 'archive';
    return 'document';
  };

  const category = getCategory(file.name);
  const options = formatOptions[category] || [];

  const getFileIcon = () => {
    const size = 20;
    switch (category) {
      case 'image': return <Image size={size} />;
      case 'video': return <Video size={size} />;
      case 'audio': return <Music size={size} />;
      case 'archive': return <Archive size={size} />;
      default: return <FileText size={size} />;
    }
  };

  const formatSize = (bytes) => {
    if (!bytes) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="file-card">
      <div className="file-card-main">
        <div className="file-info">
          <div className="file-icon-wrapper">
            {getFileIcon()}
          </div>
          <div className="file-details">
            <span className="file-name" title={file.name}>{file.name}</span>
            <span className="file-meta">
              {formatSize(file.size)}
              {file.status === 'idle' && (
                <>
                  <span style={{ color: 'var(--text-muted)' }}>•</span>
                  <span style={{ textTransform: 'uppercase' }}>{file.name.split('.').pop()}</span>
                </>
              )}
            </span>
          </div>
        </div>

        {/* Format Select (only if not converting/completed) */}
        {file.status === 'idle' && (
          <div className="file-config">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Convert to:</span>
            <select 
              value={file.targetFormat} 
              onChange={(e) => onFormatChange(file.id, e.target.value)} 
              className="format-select"
            >
              {options.map(opt => (
                <option key={opt} value={opt}>
                  {opt === 'unpack' ? 'Unpack Archive' : opt.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Action Controls */}
        <div className="file-actions">
          {file.status === 'idle' && (
            <>
              <button 
                onClick={() => onConfigure(file.id)} 
                className="btn btn-secondary btn-icon" 
                title="Edit properties, crop, trim, or configure OCR"
              >
                <Settings size={16} />
              </button>
              <button 
                onClick={() => onConvert(file.id)} 
                className="btn btn-primary"
                style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
              >
                Convert
              </button>
              <button 
                onClick={() => onRemove(file.id)} 
                className="btn btn-secondary btn-icon" 
                style={{ color: 'var(--accent-danger)' }}
                title="Remove"
              >
                <Trash2 size={16} />
              </button>
            </>
          )}

          {file.status === 'processing' && (
            <div className="status-badge status-processing">
              <RefreshCw size={12} className="animate-spin" />
              Converting
            </div>
          )}

          {file.status === 'completed' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div className="status-badge status-completed" style={{ marginRight: '0.5rem' }}>
                <CheckCircle2 size={12} />
                Ready
              </div>

              <a 
                href={`${API_BASE_URL}${file.downloadUrl}`} 
                download
                className="btn btn-cyan btn-icon"
                title="Download file"
              >
                <Download size={16} />
              </a>

              <button 
                onClick={() => onCloudUpload(file)}
                className="btn btn-secondary btn-icon"
                title="Upload to Cloud Drive"
              >
                <CloudUpload size={16} />
              </button>

              <button 
                onClick={() => onRemove(file.id)} 
                className="btn btn-secondary btn-icon" 
                style={{ color: 'var(--text-muted)' }}
                title="Wipe from server now"
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}

          {file.status === 'failed' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div className="status-badge status-failed">
                <AlertTriangle size={12} />
                Failed
              </div>
              <button 
                onClick={() => onConvert(file.id)} 
                className="btn btn-secondary btn-icon" 
                title="Retry conversion"
              >
                <RefreshCw size={14} />
              </button>
              <button 
                onClick={() => onRemove(file.id)} 
                className="btn btn-secondary btn-icon" 
                title="Remove"
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Progress rendering */}
      {file.status === 'processing' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <div className="progress-container">
            <div 
              className="progress-bar progress-pulse" 
              style={{ transform: `scaleX(${(file.progress || 10) / 100})`, transformOrigin: 'left', width: '100%' }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
            <span>Applying converters...</span>
            <span>{file.progress || 10}%</span>
          </div>
        </div>
      )}

      {/* Error message */}
      {file.status === 'failed' && file.error && (
        <div style={{ background: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.15)', padding: '0.5rem 0.75rem', borderRadius: '8px', fontSize: '0.75rem', color: 'var(--accent-danger)' }}>
          Error: {file.error}
        </div>
      )}

      {/* Auto-destruct warning countdown */}
      {file.status === 'completed' && (
        <div 
          style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            fontSize: '0.72rem', 
            color: 'var(--accent-warning)',
            background: 'rgba(245, 158, 11, 0.03)',
            border: '1px solid rgba(245, 158, 11, 0.1)',
            padding: '0.4rem 0.75rem',
            borderRadius: '8px'
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <Clock size={12} />
            Auto-destruct countdown:
          </span>
          <span style={{ fontWeight: 'bold' }}>{formatTime(countdown)} remaining</span>
        </div>
      )}
    </div>
  );
}
