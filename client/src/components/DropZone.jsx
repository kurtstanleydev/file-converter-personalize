import React, { useState, useRef } from 'react';
import { UploadCloud, File, AlertCircle } from 'lucide-react';

export default function DropZone({ onFilesDropped }) {
  const [isDragActive, setIsDragActive] = useState(false);
  const fileInputRef = useRef(null);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragActive(true);
  };

  const handleDragLeave = () => {
    setIsDragActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesDropped(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesDropped(Array.from(e.target.files));
    }
  };

  const handleClick = () => {
    fileInputRef.current.click();
  };

  return (
    <div 
      className={`dropzone ${isDragActive ? 'dropzone-active' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleClick}
    >
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        multiple 
        style={{ display: 'none' }}
      />
      
      <div className="dropzone-content">
        <div className="dropzone-icon">
          <UploadCloud size={32} />
        </div>
        <h3 className="title-font" style={{ fontSize: '1.25rem', marginBottom: '0.25rem' }}>
          Drag & Drop Files Here
        </h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          or click to browse from your device
        </p>
        <div 
          style={{ 
            marginTop: '1rem', 
            fontSize: '0.75rem', 
            color: 'var(--text-muted)', 
            display: 'flex', 
            alignItems: 'center', 
            gap: '0.35rem' 
          }}
        >
          <AlertCircle size={12} />
          Supports Documents, Images, Audio, Video, & Archives up to 100MB
        </div>
      </div>
    </div>
  );
}
