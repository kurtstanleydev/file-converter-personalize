import React, { useState, useEffect } from 'react';
import { X, Crop, Sliders, Music, FileText, Globe, EyeOff, Scissors, Settings, Archive } from 'lucide-react';

export default function EditorDrawer({ isOpen, onClose, file, onSaveSettings }) {
  const [activeTab, setActiveTab] = useState('tweaks'); // 'tweaks' or 'metadata'

  const isImage = file?.name.match(/\.(jpg|jpeg|png|webp|heic|heif|svg)$/i);
  const isVideo = file?.name.match(/\.(mp4|mkv|avi|mov)$/i);
  const isAudio = file?.name.match(/\.(mp3|wav|flac|m4a)$/i);
  const isDocument = file?.name.match(/\.(pdf|docx|txt)$/i);
  const isArchive = file?.name.match(/\.(zip|rar|7z)$/i);
  
  // Custom states matching converter features
  const [outputName, setOutputName] = useState('');
  const [quality, setQuality] = useState(80);
  const [stripMetadata, setStripMetadata] = useState(true);
  const [resizeWidth, setResizeWidth] = useState('');
  const [resizeHeight, setResizeHeight] = useState('');
  const [cropData, setCropData] = useState({ x: 0, y: 0, width: 200, height: 200 });

  // Advanced Image Operations
  const [grayscale, setGrayscale] = useState(false);
  const [invert, setInvert] = useState(false);
  const [rotate, setRotate] = useState('');
  const [flipHorizontal, setFlipHorizontal] = useState(false);
  const [flipVertical, setFlipVertical] = useState(false);

  // Video / Audio Tweaks
  const [trimStart, setTrimStart] = useState('00:00:00');
  const [trimDuration, setTrimDuration] = useState('');
  const [videoResolution, setVideoResolution] = useState('');
  const [fps, setFps] = useState('');
  const [videoBitrate, setVideoBitrate] = useState('');
  
  // Audio Tweaks
  const [audioBitrate, setAudioBitrate] = useState('');
  const [sampleRate, setSampleRate] = useState('');
  const [channels, setChannels] = useState('');

  // OCR
  const [ocrEnabled, setOcrEnabled] = useState(false);
  const [ocrLanguage, setOcrLanguage] = useState('eng');

  // Metadata tags (audio / documents)
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [genre, setGenre] = useState('');

  const [previewUrl, setPreviewUrl] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const playerRef = React.useRef(null);
  const containerRef = React.useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Generate object URL for image preview
  useEffect(() => {
    if (file && file.fileObject && isImage) {
      if (file.fileObject.isMock) {
        setPreviewUrl('https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=400');
      } else {
        const url = URL.createObjectURL(file.fileObject);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
      }
    } else {
      setPreviewUrl('');
    }
  }, [file, isOpen]);

  // Generate object URL for media player preview
  useEffect(() => {
    if (file && file.fileObject && (isVideo || isAudio)) {
      if (file.fileObject.isMock) {
        setMediaUrl('https://www.w3schools.com/html/mov_bbb.mp4');
      } else {
        const url = URL.createObjectURL(file.fileObject);
        setMediaUrl(url);
        return () => URL.revokeObjectURL(url);
      }
    } else {
      setMediaUrl('');
    }
  }, [file, isOpen]);

  const handleMouseDown = (e) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({
      x: e.clientX - cropData.x,
      y: e.clientY - cropData.y
    });
  };

  const handleMouseMove = (e) => {
    if (!isDragging || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    
    let newX = e.clientX - dragStart.x;
    let newY = e.clientY - dragStart.y;
    
    const maxW = Math.max(0, rect.width - cropData.width);
    const maxH = Math.max(0, rect.height - cropData.height);
    
    newX = Math.max(0, Math.min(newX, maxW));
    newY = Math.max(0, Math.min(newY, maxH));
    
    setCropData(prev => ({
      ...prev,
      x: Math.round(newX),
      y: Math.round(newY)
    }));
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    } else {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragStart, cropData]);

  // Synchronize options when file changes
  useEffect(() => {
    if (file) {
      const opts = file.options || {};
      setOutputName(opts.outputName || file.name.substring(0, file.name.lastIndexOf('.')) || file.name);
      setQuality(opts.quality !== undefined ? opts.quality : 80);
      setStripMetadata(opts.stripMetadata !== undefined ? opts.stripMetadata : true);
      setResizeWidth(opts.resize?.width || '');
      setResizeHeight(opts.resize?.height || '');
      setCropData(opts.crop || { x: 0, y: 0, width: 200, height: 200 });

      setGrayscale(opts.grayscale || false);
      setInvert(opts.invert || false);
      setRotate(opts.rotate || '');
      setFlipHorizontal(opts.flipHorizontal || false);
      setFlipVertical(opts.flipVertical || false);

      setTrimStart(opts.trim?.start || '00:00:00');
      setTrimDuration(opts.trim?.duration || '');
      setVideoResolution(opts.resolution || '');
      setFps(opts.fps || '');
      setVideoBitrate(opts.videoBitrate || '');

      setAudioBitrate(opts.audioBitrate || '');
      setSampleRate(opts.sampleRate || '');
      setChannels(opts.channels || '');

      setOcrEnabled(opts.ocrEnabled || false);
      setOcrLanguage(opts.language || 'eng');

      // Sync metadata from the file's read metadata
      const meta = file.metadata || {};
      setTitle(opts.tags?.title || meta.title || '');
      setArtist(opts.tags?.artist || meta.artist || '');
      setAlbum(opts.tags?.album || meta.album || '');
      setGenre(opts.tags?.genre || meta.genre || '');

      // Reset tab if the file type doesn't support metadata
      const isDoc = file.name.match(/\.(pdf|docx|txt)$/i);
      const isAud = file.name.match(/\.(mp3|wav|flac|m4a)$/i);
      if (!(isAud || isDoc)) {
        setActiveTab('tweaks');
      }
    }
  }, [file, isOpen]);

  if (!isOpen || !file) return null;

  const handleSave = () => {
    const updatedOptions = {
      outputName,
      quality,
      stripMetadata,
      ocrEnabled,
      language: ocrLanguage,
      grayscale,
      invert,
      rotate,
      flipHorizontal,
      flipVertical
    };

    if (resizeWidth || resizeHeight) {
      updatedOptions.resize = {
        width: resizeWidth ? parseInt(resizeWidth) : null,
        height: resizeHeight ? parseInt(resizeHeight) : null
      };
    }

    if (isImage && cropData) {
      updatedOptions.crop = cropData;
    }

    if (trimStart !== '00:00:00' || trimDuration) {
      updatedOptions.trim = {
        start: trimStart,
        duration: trimDuration ? parseFloat(trimDuration) : null
      };
    }

    if (isVideo) {
      if (videoResolution) updatedOptions.resolution = videoResolution;
      if (fps) updatedOptions.fps = fps;
      if (videoBitrate) updatedOptions.videoBitrate = videoBitrate;
    }

    if (isVideo || isAudio) {
      if (audioBitrate) updatedOptions.audioBitrate = audioBitrate;
      if (sampleRate) updatedOptions.sampleRate = sampleRate;
      if (channels) updatedOptions.channels = channels;
    }

    if (title || artist || album || genre) {
      updatedOptions.tags = { title, artist, album, genre };
    }

    onSaveSettings(file.id, updatedOptions);
    onClose();
  };

  const filterStyle = [
    grayscale ? 'grayscale(100%)' : '',
    invert ? 'invert(100%)' : ''
  ].filter(Boolean).join(' ') || 'none';

  const transformStyle = [
    rotate ? `rotate(${rotate}deg)` : '',
    flipHorizontal ? 'scaleX(-1)' : '',
    flipVertical ? 'scaleY(-1)' : ''
  ].filter(Boolean).join(' ') || 'none';

  return (
    <div className={`drawer-backdrop ${isOpen ? 'active' : ''}`} onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <h3 className="drawer-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Settings size={20} className="text-indigo" />
            Configure File Settings
          </h3>
          <button onClick={onClose} className="btn btn-secondary btn-icon" style={{ padding: '0.2rem' }}>
            <X size={18} />
          </button>
        </div>

        {/* Tab navigation (only shown when metadata tags are supported by file category) */}
        {(isAudio || isDocument) && (
          <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
            <button 
              className={`btn ${activeTab === 'tweaks' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1, padding: '0.5rem' }}
              onClick={() => setActiveTab('tweaks')}
            >
              <Sliders size={16} /> Tweaks
            </button>
            <button 
              className={`btn ${activeTab === 'metadata' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1, padding: '0.5rem' }}
              onClick={() => setActiveTab('metadata')}
            >
              <Music size={16} /> Metadata Tags
            </button>
          </div>
        )}

        <div className="drawer-content">
          {activeTab === 'tweaks' ? (
            <>
              {/* Universal Output Renamer */}
              <div className="form-group" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '1.25rem', marginBottom: '0.5rem' }}>
                <label style={{ fontWeight: 600 }}>Custom Output Filename</label>
                <input 
                  type="text" 
                  value={outputName} 
                  onChange={(e) => setOutputName(e.target.value)} 
                  className="form-input" 
                  placeholder="Enter target output filename"
                />
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  Rename the output file without losing extension targets.
                </span>
              </div>

              {/* IMAGE TWEAKS */}
              {isImage && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <h4 className="title-font" style={{ fontSize: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.25rem' }}>
                    Image Dimensions & Quality
                  </h4>
                  
                  {/* Visual Cropper */}
                  <div className="form-group">
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Crop size={14} /> Crop Boundary (Drag to Position)
                    </label>
                    <div 
                      className="crop-preview-box" 
                      ref={containerRef}
                      style={{ position: 'relative', overflow: 'hidden', userSelect: 'none', background: '#09090b', height: '220px' }}
                    >
                      {previewUrl ? (
                        <img 
                          src={previewUrl} 
                          alt="Preview" 
                          style={{ 
                            width: '100%', 
                            height: '100%', 
                            objectFit: 'contain', 
                            pointerEvents: 'none',
                            filter: filterStyle,
                            transform: transformStyle,
                            transition: 'filter 0.15s ease, transform 0.15s ease'
                          }}
                        />
                      ) : (
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>HEIC/Document preview not supported</div>
                      )}
                      
                      {previewUrl && (
                        <div 
                          className="crop-overlay-grid" 
                          onMouseDown={handleMouseDown}
                          style={{ 
                            position: 'absolute',
                            left: `${cropData.x}px`, 
                            top: `${cropData.y}px`, 
                            width: `${cropData.width}px`, 
                            height: `${cropData.height}px`,
                            border: '1px dashed #ffffff',
                            background: 'rgba(255, 255, 255, 0.1)',
                            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.5)',
                            cursor: 'move'
                          }} 
                        />
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div className="form-group">
                      <label>Crop Width (px)</label>
                      <input 
                        type="number" 
                        value={cropData.width} 
                        onChange={(e) => setCropData(prev => ({ ...prev, width: Math.max(20, parseInt(e.target.value) || 20) }))} 
                        className="form-input"
                      />
                    </div>
                    <div className="form-group">
                      <label>Crop Height (px)</label>
                      <input 
                        type="number" 
                        value={cropData.height} 
                        onChange={(e) => setCropData(prev => ({ ...prev, height: Math.max(20, parseInt(e.target.value) || 20) }))} 
                        className="form-input"
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div className="form-group">
                      <label>Target Width (px)</label>
                      <input 
                        type="number" 
                        value={resizeWidth} 
                        onChange={(e) => setResizeWidth(e.target.value)} 
                        className="form-input" 
                        placeholder="Auto"
                      />
                    </div>
                    <div className="form-group">
                      <label>Target Height (px)</label>
                      <input 
                        type="number" 
                        value={resizeHeight} 
                        onChange={(e) => setResizeHeight(e.target.value)} 
                        className="form-input" 
                        placeholder="Auto"
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <label>Compression Quality ({quality}%)</label>
                    </div>
                    <input 
                      type="range" 
                      min="10" 
                      max="100" 
                      value={quality} 
                      onChange={(e) => setQuality(parseInt(e.target.value))} 
                      style={{ cursor: 'pointer', accentColor: 'var(--accent-indigo)' }}
                    />
                  </div>

                  <div className="form-group">
                    <div className="switch-container" onClick={() => setStripMetadata(!stripMetadata)}>
                      <div className={`switch ${stripMetadata ? 'switch-active' : ''}`} />
                      <div>
                        <div style={{ fontSize: '0.9rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <EyeOff size={14} /> Wipe EXIF Location Data
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          Stripped metadata ensures location and device privacy.
                        </div>
                      </div>
                    </div>
                  </div>

                  <h4 className="title-font" style={{ fontSize: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.25rem', marginTop: '0.5rem' }}>
                    Advanced Filter FX
                  </h4>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div className="form-group">
                      <label>Rotation</label>
                      <select value={rotate} onChange={(e) => setRotate(e.target.value)} className="form-input">
                        <option value="">None</option>
                        <option value="90">90° Clockwise</option>
                        <option value="180">180° Half-Turn</option>
                        <option value="270">270° Counter-Clockwise</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
                    <div className="switch-container" onClick={() => setGrayscale(!grayscale)}>
                      <div className={`switch ${grayscale ? 'switch-active' : ''}`} />
                      <div>
                        <div style={{ fontSize: '0.875rem', fontWeight: 600 }}>Grayscale Filter</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Convert image color tones to monochrome.</div>
                      </div>
                    </div>

                    <div className="switch-container" onClick={() => setInvert(!invert)}>
                      <div className={`switch ${invert ? 'switch-active' : ''}`} />
                      <div>
                        <div style={{ fontSize: '0.875rem', fontWeight: 600 }}>Invert Colors</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Invert color values (negate).</div>
                      </div>
                    </div>

                    <div className="switch-container" onClick={() => setFlipHorizontal(!flipHorizontal)}>
                      <div className={`switch ${flipHorizontal ? 'switch-active' : ''}`} />
                      <div>
                        <div style={{ fontSize: '0.875rem', fontWeight: 600 }}>Horizontal Flip</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Flops the image horizontally.</div>
                      </div>
                    </div>

                    <div className="switch-container" onClick={() => setFlipVertical(!flipVertical)}>
                      <div className={`switch ${flipVertical ? 'switch-active' : ''}`} />
                      <div>
                        <div style={{ fontSize: '0.875rem', fontWeight: 600 }}>Vertical Flip</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Flips the image vertically.</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* VIDEO & AUDIO TWEAKS */}
              {(isVideo || isAudio) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <div className="form-group">
                    <label style={{ fontWeight: 600 }}>Media Player Preview</label>
                    {isVideo ? (
                      <div style={{ background: '#09090b', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--border-color)', marginBottom: '0.5rem' }}>
                        <video ref={playerRef} src={mediaUrl} controls style={{ width: '100%', maxHeight: '160px', display: 'block' }} />
                      </div>
                    ) : (
                      <div style={{ background: '#09090b', borderRadius: '8px', padding: '0.75rem', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'center', marginBottom: '0.5rem' }}>
                        <audio ref={playerRef} src={mediaUrl} controls style={{ width: '100%' }} />
                      </div>
                    )}
                  </div>

                  <h4 className="title-font" style={{ fontSize: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.25rem' }}>
                    <Scissors size={15} style={{ marginRight: '0.35rem' }} /> Trim Media Length
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div className="form-group">
                      <label>Start Position</label>
                      <input 
                        type="text" 
                        value={trimStart} 
                        onChange={(e) => setTrimStart(e.target.value)} 
                        className="form-input" 
                        placeholder="e.g. 00:00:10"
                      />
                      <button 
                        type="button" 
                        onClick={() => {
                          if (playerRef.current) {
                            const time = playerRef.current.currentTime;
                            const hrs = Math.floor(time / 3600).toString().padStart(2, '0');
                            const mins = Math.floor((time % 3600) / 60).toString().padStart(2, '0');
                            const secs = Math.floor(time % 60).toString().padStart(2, '0');
                            setTrimStart(`${hrs}:${mins}:${secs}`);
                          }
                        }}
                        className="btn btn-secondary"
                        style={{ padding: '0.35rem 0.6rem', fontSize: '0.7rem', marginTop: '0.35rem', width: 'fit-content' }}
                      >
                        Set Current Time
                      </button>
                    </div>
                    <div className="form-group">
                      <label>Duration (seconds)</label>
                      <input 
                        type="number" 
                        value={trimDuration} 
                        onChange={(e) => setTrimDuration(e.target.value)} 
                        className="form-input" 
                        placeholder="e.g. 15"
                      />
                    </div>
                  </div>

                  <h4 className="title-font" style={{ fontSize: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.25rem', marginTop: '0.5rem' }}>
                    Codec & Bitrates
                  </h4>

                  {isVideo && (
                    <>
                      <div className="form-group">
                        <label>Resolution</label>
                        <select 
                          value={videoResolution} 
                          onChange={(e) => setVideoResolution(e.target.value)} 
                          className="form-input"
                        >
                          <option value="">Default (Source)</option>
                          <option value="1920x1080">1080p (Full HD)</option>
                          <option value="1280x720">720p (HD)</option>
                          <option value="854x480">480p (SD)</option>
                          <option value="640x360">360p</option>
                        </select>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div className="form-group">
                          <label>Video Framerate (FPS)</label>
                          <select value={fps} onChange={(e) => setFps(e.target.value)} className="form-input">
                            <option value="">Default</option>
                            <option value="24">24 FPS</option>
                            <option value="30">30 FPS</option>
                            <option value="60">60 FPS</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label>Video Bitrate</label>
                          <select value={videoBitrate} onChange={(e) => setVideoBitrate(e.target.value)} className="form-input">
                            <option value="">Default</option>
                            <option value="5000k">5000 kbps (High)</option>
                            <option value="2500k">2500 kbps (Medium)</option>
                            <option value="1000k">1000 kbps (Low/Compress)</option>
                          </select>
                        </div>
                      </div>
                    </>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div className="form-group">
                      <label>Audio Bitrate</label>
                      <select value={audioBitrate} onChange={(e) => setAudioBitrate(e.target.value)} className="form-input">
                        <option value="">Default</option>
                        <option value="320k">320 kbps (Studio)</option>
                        <option value="192k">192 kbps (High)</option>
                        <option value="128k">128 kbps (Standard)</option>
                        <option value="96k">96 kbps (Compress)</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Sample Rate</label>
                      <select value={sampleRate} onChange={(e) => setSampleRate(e.target.value)} className="form-input">
                        <option value="">Default</option>
                        <option value="48000">48000 Hz</option>
                        <option value="44100">44100 Hz</option>
                        <option value="22050">22050 Hz</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Audio Channels</label>
                    <select value={channels} onChange={(e) => setChannels(e.target.value)} className="form-input">
                      <option value="">Default</option>
                      <option value="2">Stereo (2 Channels)</option>
                      <option value="1">Mono (1 Channel)</option>
                    </select>
                  </div>
                </div>
              )}

              {/* OCR (Only for images or PDFs) */}
              {(isImage || file?.name.toLowerCase().endsWith('.pdf')) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <h4 className="title-font" style={{ fontSize: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.25rem' }}>
                    <Globe size={15} style={{ marginRight: '0.35rem' }} /> OCR (Optical Character Recognition)
                  </h4>
                  
                  <div className="form-group">
                    <div className="switch-container" onClick={() => setOcrEnabled(!ocrEnabled)}>
                      <div className={`switch ${ocrEnabled ? 'switch-active' : ''}`} />
                      <div>
                        <div style={{ fontSize: '0.9rem', fontWeight: 600 }}>Enable OCR Extractor</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          Reads layouts from flat images/scanned PDFs to editable formats.
                        </div>
                      </div>
                    </div>
                  </div>

                  {ocrEnabled && (
                    <div className="form-group">
                      <label>OCR Language Model</label>
                      <select 
                        value={ocrLanguage} 
                        onChange={(e) => setOcrLanguage(e.target.value)} 
                        className="form-input"
                      >
                        <option value="eng">English</option>
                        <option value="spa">Spanish (Español)</option>
                        <option value="fra">French (Français)</option>
                        <option value="deu">German (Deutsch)</option>
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* ARCHIVE EXCLUSIVE MESSAGE */}
              {isArchive && (
                <div className="cleanup-info" style={{ color: 'var(--text-secondary)', border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '1rem' }}>
                  <Archive size={14} />
                  <span>No advanced adjustments available for archive files.</span>
                </div>
              )}
            </>
          ) : (
            <>
              {/* METADATA EDITOR FIELDS */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <h4 className="title-font" style={{ fontSize: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.25rem' }}>
                  Edit Embedded Document / Audio Tags
                </h4>

                <div className="form-group">
                  <label>Title</label>
                  <input 
                    type="text" 
                    value={title} 
                    onChange={(e) => setTitle(e.target.value)} 
                    className="form-input" 
                    placeholder="Enter document/audio title"
                  />
                </div>

                <div className="form-group">
                  <label>Artist / Author</label>
                  <input 
                    type="text" 
                    value={artist} 
                    onChange={(e) => setArtist(e.target.value)} 
                    className="form-input" 
                    placeholder="Enter artist or author name"
                  />
                </div>

                <div className="form-group">
                  <label>Album / Collection</label>
                  <input 
                    type="text" 
                    value={album} 
                    onChange={(e) => setAlbum(e.target.value)} 
                    className="form-input" 
                    placeholder="Enter album or collection"
                  />
                </div>

                <div className="form-group">
                  <label>Genre / Subject</label>
                  <input 
                    type="text" 
                    value={genre} 
                    onChange={(e) => setGenre(e.target.value)} 
                    className="form-input" 
                    placeholder="e.g. Pop, Business, Science"
                  />
                </div>

                <div className="cleanup-info" style={{ color: 'var(--text-secondary)', border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)' }}>
                  <Music size={14} />
                  Editing tags formats metadata in matching formats (like MP3 ID3 tags).
                </div>
              </div>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
          <button onClick={onClose} className="btn btn-secondary" style={{ flex: 1 }}>
            Cancel
          </button>
          <button onClick={handleSave} className="btn btn-primary" style={{ flex: 2 }}>
            Apply Settings
          </button>
        </div>
      </div>
    </div>
  );
}
